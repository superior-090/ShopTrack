import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MessageCircle,
  PlusCircle,
  Printer,
  Calendar,
  CreditCard,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Receipt,
} from 'lucide-react';
import { customersApi } from '../api';
import { formatINR, formatDateTime, formatDate } from '../utils/formatters';

export const CustomerLedgerPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [ledgerData, setLedgerData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Record Payment Modal
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentNote, setPaymentNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    if (id) loadLedger(id);
  }, [id]);

  const loadLedger = async (customerId: string) => {
    try {
      setIsLoading(true);
      const data = await customersApi.getLedger(customerId);
      setLedgerData(data);
    } catch {
      // err
    } finally {
      setIsLoading(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(paymentAmount);
    if (isNaN(amt) || amt <= 0) {
      setModalError('Please enter a valid payment amount');
      return;
    }

    try {
      setIsSubmitting(true);
      setModalError(null);
      await customersApi.recordPayment(id!, {
        amount: amt,
        method: paymentMethod,
        note: paymentNote.trim() || undefined,
      });

      setIsPaymentOpen(false);
      setPaymentAmount('');
      setPaymentNote('');
      if (id) loadLedger(id);
    } catch (err: any) {
      setModalError(err.response?.data?.error?.message || 'Failed to record payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendReminder = async () => {
    if (!id) return;
    try {
      const res = await customersApi.getReminder(id);
      window.open(res.whatsappUrl, '_blank');
    } catch {
      // err
    }
  };

  if (isLoading || !ledgerData) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        Loading customer ledger account...
      </div>
    );
  }

  const { customer, currentBalance, ledger } = ledgerData;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* Top Navigation & Profile Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:border-none print:shadow-none">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/customers')}
            className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors print:hidden"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">{customer.name}</h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              WhatsApp: {customer.whatsappNumber} • Customer since {formatDate(customer.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          {currentBalance > 0 && (
            <button
              onClick={handleSendReminder}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-bold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Reminder</span>
            </button>
          )}

          <button
            onClick={() => setIsPaymentOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Payment</span>
          </button>

          <button
            onClick={() => window.print()}
            className="p-2.5 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            title="Print Account Statement"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Balance Summary Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Current Pending Balance
          </span>
          <p
            className={`text-3xl font-black mt-2 ${
              currentBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatINR(currentBalance)}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {currentBalance > 0 ? 'Amount payable by customer' : 'All accounts settled'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Bills Issued
          </span>
          <p className="text-3xl font-black text-slate-900 mt-2">
            {ledgerData.totalSalesCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Invoices in ledger history</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Payments Made
          </span>
          <p className="text-3xl font-black text-slate-900 mt-2">
            {ledgerData.totalPaymentsCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Settlement receipts recorded</p>
        </div>
      </div>

      {/* Unified Chronological Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <h3 className="font-bold text-slate-900 text-sm">Account Transaction History (Khata)</h3>
          <span className="text-xs text-slate-500 font-medium">Newest first</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Description / Items</th>
                <th className="py-3 px-4 text-right">Debit (Bill)</th>
                <th className="py-3 px-4 text-right">Credit (Paid)</th>
                <th className="py-3 px-4 text-right">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-400">
                    No transactions recorded for this customer yet.
                  </td>
                </tr>
              ) : (
                ledger.map((entry: any) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-mono">
                      {formatDateTime(entry.date)}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-bold text-[10px] ${
                          entry.type === 'SALE'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {entry.type}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{entry.description}</p>
                      {entry.itemsSummary && (
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {entry.itemsSummary}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-medium text-slate-700 whitespace-nowrap">
                      {entry.debit > 0 ? formatINR(entry.debit) : '-'}
                    </td>

                    <td className="py-3.5 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                      {entry.credit > 0 ? formatINR(entry.credit) : '-'}
                    </td>

                    <td className="py-3.5 px-4 text-right font-black text-slate-900 whitespace-nowrap">
                      {formatINR(entry.runningBalance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {isPaymentOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">Record Payment Receipt</h3>
              <button
                onClick={() => setIsPaymentOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">{modalError}</div>
              )}

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Current Outstanding Balance</p>
                <p className="text-xl font-black text-amber-700 mt-0.5">
                  {formatINR(currentBalance)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Amount Received (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  autoFocus
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-bold text-lg focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-brand-500"
                >
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI / GPay / PhonePe / Paytm</option>
                  <option value="BANK_TRANSFER">Bank IMPS / NEFT</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Reference / Note (Optional)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="e.g. Received via GPay / UPI ref #..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPaymentOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm disabled:opacity-50"
                >
                  {isSubmitting ? 'Recording...' : 'Confirm Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
