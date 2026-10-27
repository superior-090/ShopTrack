import { Decimal } from 'decimal.js';
import prisma from '../config/db';
import { AppError } from '../middleware/error.middleware';
import { MoneyUtil } from '../utils/money';
import { PhoneUtil } from '../utils/phone';

export class CustomerService {
  /**
   * Create customer with validated E.164 WhatsApp number
   */
  static async createCustomer(
    shopId: string,
    data: { name: string; whatsappNumber: string }
  ) {
    if (!data.name || !data.name.trim()) {
      throw new AppError('Customer name is required', 400, 'NAME_REQUIRED');
    }

    const formattedPhone = PhoneUtil.formatToE164(data.whatsappNumber);

    const customer = await prisma.customer.create({
      data: {
        shop_id: shopId,
        name: data.name.trim(),
        whatsapp_number: formattedPhone,
      },
    });

    return customer;
  }

  /**
   * Update customer details
   */
  static async updateCustomer(
    shopId: string,
    customerId: string,
    data: { name?: string; whatsappNumber?: string }
  ) {
    const existing = await prisma.customer.findFirst({
      where: { id: customerId, shop_id: shopId },
    });

    if (!existing) {
      throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');
    }

    const updatePayload: any = {};
    if (data.name) updatePayload.name = data.name.trim();
    if (data.whatsappNumber) {
      updatePayload.whatsapp_number = PhoneUtil.formatToE164(data.whatsappNumber);
    }

    const updated = await prisma.customer.update({
      where: { id: customerId },
      data: updatePayload,
    });

    return updated;
  }

  /**
   * List customers with current pending balance and aging
   */
  static async listCustomers(
    shopId: string,
    options: {
      search?: string;
      page?: number;
      limit?: number;
      hasDuesOnly?: boolean;
      sortBy?: 'balance' | 'oldest_due' | 'name';
    }
  ) {
    const where: any = { shop_id: shopId };

    if (options.search) {
      const q = options.search.trim();
      where.OR = [
        { name: { contains: q } },
        { whatsapp_number: { contains: q } },
      ];
    }

    // Fetch customers with their sales and payments
    const customers = await prisma.customer.findMany({
      where,
      include: {
        sales: {
          select: {
            id: true,
            total_amount: true,
            amount_paid: true,
            sold_at: true,
            payment_type: true,
          },
        },
        payments: {
          select: {
            id: true,
            amount: true,
            paid_at: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    const now = new Date();

    const formatted = customers.map((c) => {
      // Pending balance = SUM(credit portion of sales) - SUM(payments)
      let totalCreditIssued = new Decimal(0);
      let oldestUnpaidDate: Date | null = null;

      for (const s of c.sales) {
        const total = new Decimal(s.total_amount);
        const paid = new Decimal(s.amount_paid);
        const creditPortion = total.minus(paid);

        if (creditPortion.greaterThan(0)) {
          totalCreditIssued = totalCreditIssued.plus(creditPortion);
          if (!oldestUnpaidDate || s.sold_at < oldestUnpaidDate) {
            oldestUnpaidDate = s.sold_at;
          }
        }
      }

      const totalPaymentsReceived = c.payments.reduce(
        (acc, p) => acc.plus(new Decimal(p.amount)),
        new Decimal(0)
      );

      const pendingBalance = totalCreditIssued.minus(totalPaymentsReceived);
      const balanceNum = Math.max(0, MoneyUtil.toNumber(pendingBalance));

      let dueDays = 0;
      let agingCategory: 'NONE' | '0-15_DAYS' | '16-30_DAYS' | '30+_DAYS' = 'NONE';

      if (balanceNum > 0 && oldestUnpaidDate) {
        const diffMs = now.getTime() - new Date(oldestUnpaidDate).getTime();
        dueDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

        if (dueDays <= 15) {
          agingCategory = '0-15_DAYS';
        } else if (dueDays <= 30) {
          agingCategory = '16-30_DAYS';
        } else {
          agingCategory = '30+_DAYS';
        }
      }

      return {
        id: c.id,
        name: c.name,
        whatsappNumber: c.whatsapp_number,
        cleanWhatsAppNumber: PhoneUtil.getWhatsAppCleanNumber(c.whatsapp_number),
        totalCreditSales: MoneyUtil.toNumber(totalCreditIssued),
        totalPayments: MoneyUtil.toNumber(totalPaymentsReceived),
        pendingBalance: balanceNum,
        oldestUnpaidDate,
        dueDays,
        agingCategory,
        createdAt: c.created_at,
      };
    });

    let results = formatted;

    if (options.hasDuesOnly) {
      results = results.filter((c) => c.pendingBalance > 0);
    }

    if (options.sortBy === 'balance') {
      results.sort((a, b) => b.pendingBalance - a.pendingBalance);
    } else if (options.sortBy === 'oldest_due') {
      results.sort((a, b) => b.dueDays - a.dueDays);
    }

    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 50));
    const skip = (page - 1) * limit;
    const paginated = results.slice(skip, skip + limit);

    return {
      customers: paginated,
      summary: {
        totalCustomers: formatted.length,
        totalOutstandingDues: MoneyUtil.toNumber(
          formatted.reduce((acc, c) => acc + c.pendingBalance, 0)
        ),
        customersWithDuesCount: formatted.filter((c) => c.pendingBalance > 0).length,
      },
      pagination: {
        total: results.length,
        page,
        limit,
        totalPages: Math.ceil(results.length / limit),
      },
    };
  }

  /**
   * Get customer details and complete ledger (all sales + payments combined chronologically)
   */
  static async getCustomerLedger(shopId: string, customerId: string) {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, shop_id: shopId },
      include: {
        sales: {
          orderBy: { sold_at: 'asc' },
          include: {
            items: {
              include: { item: true },
            },
          },
        },
        payments: {
          orderBy: { paid_at: 'asc' },
        },
      },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');
    }

    // Merge transactions (sales and payments) into unified chronological ledger
    interface LedgerEntry {
      id: string;
      date: Date;
      type: 'SALE' | 'PAYMENT';
      invoiceNo?: string;
      description: string;
      debit: number; // Bill amount
      credit: number; // Amount paid/settled
      runningBalance: number;
      paymentMethod?: string;
      itemsSummary?: string;
    }

    const ledger: LedgerEntry[] = [];
    let runningBalance = new Decimal(0);

    // Combine sales and payments
    const events: Array<{
      date: Date;
      type: 'SALE' | 'PAYMENT';
      data: any;
    }> = [
      ...customer.sales.map((s) => ({ date: s.sold_at, type: 'SALE' as const, data: s })),
      ...customer.payments.map((p) => ({ date: p.paid_at, type: 'PAYMENT' as const, data: p })),
    ];

    // Sort chronologically
    events.sort((a, b) => a.date.getTime() - b.date.getTime());

    for (const ev of events) {
      if (ev.type === 'SALE') {
        const s = ev.data;
        const total = new Decimal(s.total_amount);
        const paidAtSale = new Decimal(s.amount_paid);
        const creditDue = total.minus(paidAtSale);

        runningBalance = runningBalance.plus(creditDue);

        const itemsSummary = s.items
          ?.map((i: any) => `${i.item?.name || 'Item'} (${MoneyUtil.toNumber(i.qty)})`)
          .join(', ');

        ledger.push({
          id: s.id,
          date: s.sold_at,
          type: 'SALE',
          invoiceNo: s.invoice_no,
          description: `Sale ${s.invoice_no} (${s.payment_type})`,
          debit: MoneyUtil.toNumber(total),
          credit: MoneyUtil.toNumber(paidAtSale),
          runningBalance: MoneyUtil.toNumber(runningBalance),
          paymentMethod: s.payment_type,
          itemsSummary,
        });
      } else {
        const p = ev.data;
        const paymentAmt = new Decimal(p.amount);
        runningBalance = runningBalance.minus(paymentAmt);

        ledger.push({
          id: p.id,
          date: p.paid_at,
          type: 'PAYMENT',
          description: p.note ? `Payment Received: ${p.note}` : 'Payment Received',
          debit: 0,
          credit: MoneyUtil.toNumber(paymentAmt),
          runningBalance: MoneyUtil.toNumber(runningBalance),
          paymentMethod: p.method,
        });
      }
    }

    return {
      customer: {
        id: customer.id,
        name: customer.name,
        whatsappNumber: customer.whatsapp_number,
        cleanWhatsAppNumber: PhoneUtil.getWhatsAppCleanNumber(customer.whatsapp_number),
        createdAt: customer.created_at,
      },
      currentBalance: MoneyUtil.toNumber(runningBalance),
      totalSalesCount: customer.sales.length,
      totalPaymentsCount: customer.payments.length,
      ledger: ledger.reverse(), // Show newest first for ledger view
    };
  }

  /**
   * Record a payment from a customer
   */
  static async recordPayment(
    shopId: string,
    customerId: string,
    data: {
      amount: number;
      method?: string;
      note?: string;
      paidAt?: Date;
    }
  ) {
    if (data.amount <= 0) {
      throw new AppError('Payment amount must be greater than zero', 400, 'INVALID_AMOUNT');
    }

    const customer = await prisma.customer.findFirst({
      where: { id: customerId, shop_id: shopId },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');
    }

    const payment = await prisma.payment.create({
      data: {
        shop_id: shopId,
        customer_id: customerId,
        amount: MoneyUtil.toFixed(data.amount),
        method: data.method || 'CASH',
        note: data.note?.trim() || null,
        paid_at: data.paidAt || new Date(),
      },
    });

    // Compute updated balance
    const updatedLedger = await this.getCustomerLedger(shopId, customerId);

    return {
      payment: {
        id: payment.id,
        customerId: payment.customer_id,
        amount: MoneyUtil.toNumber(payment.amount),
        method: payment.method,
        note: payment.note,
        paidAt: payment.paid_at,
      },
      newBalance: updatedLedger.currentBalance,
    };
  }
}
