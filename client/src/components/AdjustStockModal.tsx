import React, { useState } from 'react';
import { X, SlidersHorizontal, AlertCircle } from 'lucide-react';
import { stockApi } from '../api';

interface AdjustStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: any;
  onAdjusted: () => void;
}

export const AdjustStockModal: React.FC<AdjustStockModalProps> = ({
  isOpen,
  onClose,
  item,
  onAdjusted,
}) => {
  const [newQty, setNewQty] = useState<string>(item ? String(item.stock_qty) : '0');
  const [reason, setReason] = useState<string>('Physical Count Correction');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !item) return null;

  const currentQty = Number(item.stock_qty || 0);
  const targetQty = parseFloat(newQty) || 0;
  const diff = targetQty - currentQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(targetQty) || targetQty < 0) {
      setError('Please enter a valid stock quantity');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await stockApi.adjustStock({
        itemId: item.id,
        newQty: targetQty,
        reason: reason.trim(),
      });
      onAdjusted();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to adjust stock');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-brand-600" />
            <h3 className="font-semibold text-slate-800 text-lg">Adjust Stock Quantity</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
              {error}
            </div>
          )}

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <p className="text-xs text-slate-500 font-medium">Item Details</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5">{item.name}</p>
            <div className="flex items-center gap-4 mt-2 text-xs text-slate-600">
              <span>Code: <b>{item.internal_code}</b></span>
              <span>Unit: <b>{item.unit}</b></span>
              <span>Current Stock: <b>{currentQty}</b></span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              New Verified Stock Quantity <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              min="0"
              required
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-bold text-base focus:outline-none focus:border-brand-500"
            />
            <div className="flex justify-between items-center text-xs mt-1.5 px-0.5">
              <span className="text-slate-500">Adjustment delta:</span>
              <span
                className={`font-semibold ${
                  diff > 0 ? 'text-emerald-600' : diff < 0 ? 'text-red-600' : 'text-slate-500'
                }`}
              >
                {diff > 0 ? `+${diff}` : diff} {item.unit}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Audit Reason <span className="text-red-500">*</span>
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-brand-500"
            >
              <option value="Physical Count Correction">Physical Count Correction</option>
              <option value="Damaged / Broken Goods">Damaged / Broken Goods</option>
              <option value="Expired Stock Removed">Expired Stock Removed</option>
              <option value="Theft / Pilferage">Theft / Pilferage</option>
              <option value="Supplier Replacement Returned">Supplier Replacement Returned</option>
              <option value="Personal / Shop Consumption">Personal / Shop Consumption</option>
            </select>
          </div>

          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/60 flex items-start gap-2.5 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              This manual adjustment is permanently recorded in the audit trail log with your user ID and timestamp.
            </p>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50 rounded-xl shadow-sm transition-colors"
            >
              {isSubmitting ? 'Recording...' : 'Update & Log Audit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
