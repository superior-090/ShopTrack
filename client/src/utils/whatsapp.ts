import { formatINR, formatDateTime } from './formatters';

export interface WhatsAppMessageResult {
  messageText: string;
  whatsappUrl: string;
  phone: string;
}

/**
 * Generates a polite, detailed WhatsApp payment reminder message for credit purchases
 * including customer name, date/time, detailed item list with quantities and rates,
 * outstanding credit amount, and a courteous payment request.
 */
export function buildCreditReminderWhatsAppMessage(
  sale: any,
  shop?: any
): WhatsAppMessageResult {
  const customerName = sale.customer?.name || 'Customer';
  const shopName = shop?.name || 'ShopTrack Kirana';
  const formattedDate = formatDateTime(sale.soldAt);
  const dueAmount =
    sale.dueAmount !== undefined
      ? sale.dueAmount
      : sale.totalAmount - (sale.amountPaid || 0);

  let msg = `🙏 *Namaste ${customerName} ji,*\n\n`;
  msg += `Thank you for your visit to *${shopName}*!\n\n`;
  msg += `🧾 *Invoice No:* ${sale.invoiceNo}\n`;
  msg += `🗓️ *Purchase Date & Time:* ${formattedDate}\n`;
  msg += `💳 *Payment Mode:* ${
    sale.paymentType === 'PARTIAL' ? 'Partial Payment' : 'Khata (Credit)'
  }\n\n`;

  msg += `📦 *Details of Items Purchased on Credit:*\n`;
  msg += `─────────────────────────\n`;

  if (sale.items && sale.items.length > 0) {
    sale.items.forEach((item: any, idx: number) => {
      const lineTotal =
        item.lineTotal !== undefined
          ? item.lineTotal
          : item.qty * item.sellingRate;
      msg += `${idx + 1}. *${item.name}*\n`;
      msg += `   Qty: ${item.qty} ${item.unit || 'PCS'} × ${formatINR(
        item.sellingRate
      )} = *${formatINR(lineTotal)}*\n`;
    });
  } else {
    msg += `(General store items on credit)\n`;
  }

  msg += `─────────────────────────\n`;
  msg += `💰 *Total Bill:* ${formatINR(sale.totalAmount)}\n`;
  if (sale.amountPaid && sale.amountPaid > 0) {
    msg += `💵 *Amount Paid Today:* ${formatINR(sale.amountPaid)}\n`;
  }
  msg += `⚠️ *Outstanding Credit Due:* *${formatINR(dueAmount)}*\n\n`;

  msg += `🤝 *Gentle Payment Request:*\n`;
  msg += `This is a friendly and polite reminder regarding your pending balance of *${formatINR(
    dueAmount
  )}*. `;
  msg += `We kindly request you to please clear this amount at your earliest convenience.\n\n`;
  msg += `You can make payment directly via UPI or pay at the counter on your next visit.\n`;
  if (shop?.phone) {
    msg += `📞 Shop Contact: ${shop.phone}\n`;
  }
  msg += `\nThank you for your continuous trust, support, and cooperation! Have a wonderful day! 😊🙏`;

  const phone = sale.customer?.whatsappNumber
    ? sale.customer.whatsappNumber.replace(/[^\d]/g, '')
    : '';

  const encoded = encodeURIComponent(msg);
  const whatsappUrl = phone
    ? `https://wa.me/${phone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;

  return {
    messageText: msg,
    whatsappUrl,
    phone,
  };
}

/**
 * Standard WhatsApp receipt message for cash/UPI full payments
 */
export function buildGeneralReceiptWhatsAppMessage(
  sale: any,
  shop?: any
): WhatsAppMessageResult {
  const customerName = sale.customer?.name;
  const shopName = shop?.name || 'ShopTrack Kirana';
  const formattedDate = formatDateTime(sale.soldAt);

  let msg = `*Receipt from ${shopName}*\n`;
  msg += `🧾 *Invoice:* ${sale.invoiceNo}\n`;
  msg += `🗓️ *Date:* ${formattedDate}\n`;
  if (customerName) msg += `👤 *Customer:* ${customerName}\n`;
  msg += `─────────────────────────\n`;

  sale.items?.forEach((item: any, idx: number) => {
    const lineTotal =
      item.lineTotal !== undefined
        ? item.lineTotal
        : item.qty * item.sellingRate;
    msg += `${idx + 1}. ${item.name} (${item.qty} ${item.unit || 'PCS'}) = ${formatINR(
      lineTotal
    )}\n`;
  });

  msg += `─────────────────────────\n`;
  msg += `*Total Amount:* ${formatINR(sale.totalAmount)}\n`;
  msg += `*Payment (${sale.paymentType}):* ${formatINR(
    sale.amountPaid || sale.totalAmount
  )}\n`;
  msg += `\nThank you for shopping with us! Visit again soon! 😊`;

  const phone = sale.customer?.whatsappNumber
    ? sale.customer.whatsappNumber.replace(/[^\d]/g, '')
    : '';

  const encoded = encodeURIComponent(msg);
  const whatsappUrl = phone
    ? `https://wa.me/${phone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;

  return {
    messageText: msg,
    whatsappUrl,
    phone,
  };
}
