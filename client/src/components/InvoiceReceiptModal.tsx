import React from 'react';
import { X, Printer, Share2, CheckCircle2, MessageCircle } from 'lucide-react';
import { formatINR, formatDateTime } from '../utils/formatters';
import {
  buildCreditReminderWhatsAppMessage,
  buildGeneralReceiptWhatsAppMessage,
} from '../utils/whatsapp';

interface InvoiceReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: any;
  shop: any;
}

export const InvoiceReceiptModal: React.FC<InvoiceReceiptModalProps> = ({
  isOpen,
  onClose,
  sale,
  shop,
}) => {
  if (!isOpen || !sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const isCreditSale =
    sale.paymentType === 'CREDIT' ||
    sale.paymentType === 'PARTIAL' ||
    (sale.dueAmount && sale.dueAmount > 0);

  const whatsAppData = isCreditSale
    ? buildCreditReminderWhatsAppMessage(sale, shop)
    : buildGeneralReceiptWhatsAppMessage(sale, shop);

  const getWhatsAppShareUrl = () => whatsAppData.whatsappUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm print:p-0 print:bg-white"
    >
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200 print:shadow-none print:border-none print:w-full print:max-w-none">
        {/* Header - Hidden in print */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50 print:hidden">
          <div className="flex items-center gap-2 text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
            <h3 className="font-semibold text-slate-800 text-lg">Sale Successful</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 font-mono text-xs text-slate-800 space-y-3 print:p-2">
          {/* Shop Header */}
          <div className="text-center space-y-1 border-b border-dashed border-slate-300 pb-3">
            <h2 className="text-base font-bold text-slate-900 tracking-tight font-sans">
              {shop?.name || 'ShopTrack Kirana'}
            </h2>
            {shop?.address && <p className="text-[11px] text-slate-600">{shop.address}</p>}
            {shop?.phone && <p className="text-[11px] text-slate-600">Phone: {shop.phone}</p>}
          </div>

          {/* Invoice Meta */}
          <div className="flex justify-between py-1 border-b border-dashed border-slate-300 text-[11px]">
            <div>
              <p>Invoice: <span className="font-bold">{sale.invoiceNo}</span></p>
              <p>Date: {formatDateTime(sale.soldAt)}</p>
            </div>
            <div className="text-right">
              <p>Pay: <span className="font-bold uppercase">{sale.paymentType}</span></p>
              {sale.customer && <p>Cust: {sale.customer.name}</p>}
            </div>
          </div>

          {/* Items Table */}
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-300 text-[10px] uppercase text-slate-500">
                <th className="py-1">Item</th>
                <th className="py-1 text-right">Qty</th>
                <th className="py-1 text-right">Rate</th>
                <th className="py-1 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {sale.items?.map((item: any, idx: number) => (
                <tr key={idx} className="py-1">
                  <td className="py-1.5 font-medium pr-1">{item.name}</td>
                  <td className="py-1.5 text-right whitespace-nowrap">
                    {item.qty} {item.unit}
                  </td>
                  <td className="py-1.5 text-right whitespace-nowrap">{formatINR(item.sellingRate)}</td>
                  <td className="py-1.5 text-right font-semibold whitespace-nowrap">
                    {formatINR(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Financial Summary */}
          <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-right">
            <div className="flex justify-between font-bold text-sm text-slate-900 border-b border-slate-200 pb-1 font-sans">
              <span>Grand Total:</span>
              <span className="text-brand-700">{formatINR(sale.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[11px] pt-1">
              <span>Amount Paid:</span>
              <span>{formatINR(sale.amountPaid)}</span>
            </div>
            {sale.dueAmount > 0 && (
              <div className="flex justify-between text-xs font-bold text-amber-700 pt-0.5">
                <span>Khata Balance Due:</span>
                <span>{formatINR(sale.dueAmount)}</span>
              </div>
            )}
          </div>

          {/* Footer Note */}
          <div className="text-center pt-3 text-[10px] text-slate-500 border-t border-dashed border-slate-300">
            <p>Thank you for your visit!</p>
            <p>Goods once sold can be exchanged within 2 days with bill.</p>
          </div>
        </div>

        {/* Credit WhatsApp Reminder Banner */}
        {isCreditSale && (
          <div className="mx-6 mb-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 print:hidden">
            <div className="min-w-0">
              <p className="font-bold text-xs text-emerald-900 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                Credit Purchase Recorded
              </p>
              <p className="text-[11px] text-emerald-700 truncate">
                Detailed credit items & polite payment reminder ready for {sale.customer?.name || 'customer'}
              </p>
            </div>
            <a
              href={getWhatsAppShareUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shrink-0 flex items-center gap-1 shadow-xs transition-colors"
            >
              Open WhatsApp
            </a>
          </div>
        )}

        {/* Action Buttons - Hidden in print */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 print:hidden">
          <a
            href={getWhatsAppShareUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            {isCreditSale ? 'WhatsApp Credit Reminder' : 'WhatsApp Bill'}
          </a>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors shadow-sm"
            >
              New Bill (F2)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
