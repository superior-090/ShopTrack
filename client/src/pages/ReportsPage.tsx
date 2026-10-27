import React, { useState, useEffect } from 'react';
import {
  FileBarChart2,
  Download,
  Calendar,
  TrendingUp,
  PackageCheck,
  ShoppingBag,
} from 'lucide-react';
import { reportsApi } from '../api';
import { formatINR } from '../utils/formatters';

export const ReportsPage: React.FC = () => {
  const [topSelling, setTopSelling] = useState<any[]>([]);
  const [mostPurchased, setMostPurchased] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      setIsLoading(true);
      const [top, purchased] = await Promise.all([
        reportsApi.getTopSelling({ limit: 15 }),
        reportsApi.getMostPurchased({ limit: 15 }),
      ]);
      setTopSelling(top);
      setMostPurchased(purchased);
    } catch {
      // err
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = (type: 'sales' | 'inventory' | 'customers') => {
    window.open(`/api/v1/reports/export/${type}-csv`, '_blank');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FileBarChart2 className="w-5 h-5 text-brand-600" />
            Business Reports & CSV Exports
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Analyze product margins, top revenue generators, supplier volumes, and download audits.
          </p>
        </div>

        {/* Quick CSV Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleDownload('sales')}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-brand-400" />
            <span>Sales CSV</span>
          </button>
          <button
            onClick={() => handleDownload('inventory')}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-brand-400" />
            <span>Inventory CSV</span>
          </button>
          <button
            onClick={() => handleDownload('customers')}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-brand-400" />
            <span>Khata Dues CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top-Selling Items Report */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-slate-900 text-sm">Top-Selling Items</h3>
            </div>
            <span className="text-xs text-slate-400">By quantity sold</span>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Item</th>
                  <th className="py-2.5 px-3 text-center">Qty Sold</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                  <th className="py-2.5 px-3 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400">
                      Loading sales data...
                    </td>
                  </tr>
                ) : topSelling.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400">
                      No sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  topSelling.map((it) => (
                    <tr key={it.itemId} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{it.name}</td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap font-bold text-brand-700">
                        {it.totalQty} {it.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap font-medium text-slate-700">
                        {formatINR(it.totalRevenue)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap font-bold text-emerald-700">
                        {formatINR(it.totalProfit)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Most Purchased Items Report */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-indigo-600" />
              <h3 className="font-bold text-slate-900 text-sm">Most Inward Purchased Items</h3>
            </div>
            <span className="text-xs text-slate-400">By supplier volume</span>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Item</th>
                  <th className="py-2.5 px-3 text-center">Inward Qty</th>
                  <th className="py-2.5 px-3 text-right">Total Spent</th>
                  <th className="py-2.5 px-3 text-center">Batches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400">
                      Loading purchase data...
                    </td>
                  </tr>
                ) : mostPurchased.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400">
                      No purchases recorded yet.
                    </td>
                  </tr>
                ) : (
                  mostPurchased.map((it) => (
                    <tr key={it.itemId} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{it.name}</td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap font-bold text-indigo-700">
                        {it.totalQty} {it.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap font-medium text-slate-700">
                        {formatINR(it.totalSpent)}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap text-slate-500 font-medium">
                        {it.purchaseCount}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
