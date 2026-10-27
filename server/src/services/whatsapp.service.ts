import prisma from '../config/db';
import { AppError } from '../middleware/error.middleware';
import { MoneyUtil } from '../utils/money';
import { PhoneUtil } from '../utils/phone';

export interface WhatsAppReminderPayload {
  customerName: string;
  whatsappNumber: string;
  shopName: string;
  pendingBalance: number;
  customTemplate?: string;
}

export interface IWhatsAppReminderProvider {
  generateReminder(payload: WhatsAppReminderPayload): {
    whatsappUrl: string;
    cleanNumber: string;
    messageText: string;
  };
  // Hook for future direct Cloud API sending
  sendViaCloudApi?(payload: WhatsAppReminderPayload): Promise<boolean>;
}

export class ClickToChatWhatsAppProvider implements IWhatsAppReminderProvider {
  generateReminder(payload: WhatsAppReminderPayload) {
    const cleanNumber = PhoneUtil.getWhatsAppCleanNumber(payload.whatsappNumber);
    const template =
      payload.customTemplate ||
      'Hello {name}, this is a friendly reminder from {shop}. Your pending balance is ₹{amount}. Please pay at your convenience. Thank you!';

    const messageText = template
      .replace(/{name}/g, payload.customerName)
      .replace(/{shop}/g, payload.shopName)
      .replace(/{amount}/g, MoneyUtil.formatINR(payload.pendingBalance).replace('₹', '').trim());

    const encoded = encodeURIComponent(messageText);
    const whatsappUrl = `https://wa.me/${cleanNumber}?text=${encoded}`;

    return {
      whatsappUrl,
      cleanNumber,
      messageText,
    };
  }
}

export class WhatsAppReminderService {
  private static provider: IWhatsAppReminderProvider = new ClickToChatWhatsAppProvider();

  /**
   * Set custom provider (e.g. WhatsApp Business Cloud API)
   */
  static setProvider(newProvider: IWhatsAppReminderProvider) {
    this.provider = newProvider;
  }

  /**
   * Build reminder link and message for a specific customer
   */
  static async getCustomerReminder(shopId: string, customerId: string) {
    const [shop, customer] = await Promise.all([
      prisma.shop.findUnique({
        where: { id: shopId },
        select: { name: true, whatsapp_template: true },
      }),
      prisma.customer.findFirst({
        where: { id: customerId, shop_id: shopId },
        include: {
          sales: {
            select: { total_amount: true, amount_paid: true },
          },
          payments: {
            select: { amount: true },
          },
        },
      }),
    ]);

    if (!shop) throw new AppError('Shop not found', 404, 'SHOP_NOT_FOUND');
    if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

    // Compute balance
    let totalCredit = 0;
    for (const s of customer.sales) {
      const creditPart = MoneyUtil.toNumber(s.total_amount) - MoneyUtil.toNumber(s.amount_paid);
      if (creditPart > 0) totalCredit += creditPart;
    }

    const totalPaid = customer.payments.reduce(
      (sum, p) => sum + MoneyUtil.toNumber(p.amount),
      0
    );

    const pendingBalance = Math.max(0, totalCredit - totalPaid);

    const result = this.provider.generateReminder({
      customerName: customer.name,
      whatsappNumber: customer.whatsapp_number,
      shopName: shop.name,
      pendingBalance,
      customTemplate: shop.whatsapp_template || undefined,
    });

    return {
      customerId: customer.id,
      customerName: customer.name,
      whatsappNumber: customer.whatsapp_number,
      pendingBalance,
      ...result,
    };
  }

  /**
   * Preview custom template output
   */
  static previewTemplate(template: string, shopName: string) {
    return template
      .replace(/{name}/g, 'Rahul Sharma')
      .replace(/{shop}/g, shopName)
      .replace(/{amount}/g, '1,450.00');
  }
}
