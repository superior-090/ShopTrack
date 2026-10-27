import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  Share2,
  Printer,
  AlertTriangle,
  Zap,
  Package,
  Calendar,
  Layers,
  ArrowRight,
  Download,
} from 'lucide-react';
import { forecastApi } from '../api';
import { formatINR } from '../utils/formatters';

export const WhatToBuyPage: React.FC = () => {
  const [forecastData, setForecastData] = useState<any>(null);
  const [whatToBuyData, setWhatToBuyData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'buy_list' | 'all_forecast' | 'dead_stock'>('buy_list');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadForecast();
  }, []);

  const loadForecast = async () => {
    try {
      setIsLoading(true);
      const [forecast, whatToBuy] = await Promise.all([
        forecastApi.getItems(),
        forecastApi.getWhatToBuy(),
      ]);
      setForecastData(forecast);
      setWhatToBuyData(whatToBuy);
    } catch {
      // err
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || !forecastData) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        Computing inventory velocity and restock recommendations...
      </div>
    );
  }

  const { items, summary, settings } = forecastData;
  const itemsToBuy = whatToBuyData?.itemsToBuy || [];
  const deadStockItems = items.filter((i: any) => i.velocityCategory === 'DEAD_STOCK');

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs print:border-none print:shadow-none">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-brand-600" />
            Demand Forecasting & "What to Buy"
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Weighted sales velocity analytics (7-day weighted x2) and automated purchase order generation.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          {whatToBuyData?.whatsappShareUrl && (
            <a
              href={whatToBuyData.whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Order on WhatsApp</span>
            </a>
          )}

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print PO</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 print:grid-cols-2">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Suggested Restock Items
          </span>
          <p className="text-2xl font-black text-brand-700 mt-2">{summary.itemsToReorderCount}</p>
          <p className="text-xs text-slate-400 mt-1">Requires inward replenishment</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Estimated Restock Cost
          </span>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {formatINR(summary.totalEstimatedRestockCost)}
          </p>
          <p className="text-xs text-slate-400 mt-1">Based on current average cost rates</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Fast-Moving Items
          </span>
          <p className="text-2xl font-black text-emerald-600 mt-2">{summary.fastMovingCount}</p>
          <p className="text-xs text-slate-400 mt-1">High sales velocity items</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Dead Stock Items
          </span>
          <p className="text-2xl font-black text-amber-600 mt-2">{summary.deadStockCount}</p>
          <p className="text-xs text-slate-400 mt-1">Zero sales in the past 30 days</p>
        </div>
      </div>

      {/* Navigation Tabs - Hidden in print */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 print:hidden">
        <button
          onClick={() => setActiveTab('buy_list')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'buy_list'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Suggested Purchase Order ({itemsToBuy.length})
        </button>
        <button
          onClick={() => setActiveTab('all_forecast')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'all_forecast'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          All Items Velocity & Days Left ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('dead_stock')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'dead_stock'
              ? 'bg-amber-600 text-white'
              : 'text-amber-700 hover:bg-amber-50'
          }`}
        >
          Dead / Slow Stock Alert ({deadStockItems.length})
        </button>
      </div>

      {/* Active Tab View */}
      {activeTab === 'buy_list' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50/70 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Supplier Purchase Order Recommendations
              </h3>
              <p className="text-xs text-slate-500">
                Formula: Max(0, Ceil(Avg Daily Sales × {settings.daysUntilNextRestock} lead days + {settings.safetyBufferPct}% buffer - current stock))
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Item & Code</th>
                  <th className="py-3 px-4 text-center">Urgency</th>
                  <th className="py-3 px-4 text-center">Current Stock</th>
                  <th className="py-3 px-4 text-center">Avg Sales / Day</th>
                  <th className="py-3 px-4 text-center">Days Stock Left</th>
                  <th className="py-3 px-4 text-center font-black text-brand-700">
                    Suggested Order
                  </th>
                  <th className="py-3 px-4 text-right">Unit Cost</th>
                  <th className="py-3 px-4 text-right">Est. Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemsToBuy.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-slate-400">
                      All inventory is currently well-stocked. No restock needed!
                    </td>
                  </tr>
                ) : (
                  itemsToBuy.map((it: any) => (
                    <tr key={it.itemId} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 text-sm">{it.name}</p>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          Code: {it.internalCode} {it.barcode && `| Barcode: ${it.barcode}`}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            it.urgency === 'OUT_OF_STOCK'
                              ? 'bg-red-100 text-red-800'
                              : it.urgency === 'CRITICAL'
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {it.urgency.replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap font-semibold">
                        {it.currentStock} {it.unit}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap font-mono">
                        {it.avgDailySalesWeighted.toFixed(2)} / day
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap font-semibold">
                        {it.daysOfStockLeft !== null ? `${it.daysOfStockLeft} days` : '0 days'}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="font-black text-sm text-white bg-brand-600 px-3 py-1 rounded-xl shadow-xs">
                          {it.suggestedQty} {it.unit}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-medium text-slate-600 whitespace-nowrap">
                        {formatINR(it.purchaseRate)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatINR(it.estimatedCost)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* All Items Velocity & Days Left Tab */}
      {activeTab === 'all_forecast' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Item Name</th>
                  <th className="py-3 px-4 text-center">Velocity</th>
                  <th className="py-3 px-4 text-center">Current Stock</th>
                  <th className="py-3 px-4 text-center">30-Day Sales</th>
                  <th className="py-3 px-4 text-center">7-Day Sales</th>
                  <th className="py-3 px-4 text-center">Days Left</th>
                  <th className="py-3 px-4 text-center">Suggested Reorder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it: any) => (
                  <tr key={it.itemId} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-bold text-slate-900">{it.name}</td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          it.velocityCategory === 'FAST_MOVING'
                            ? 'bg-emerald-100 text-emerald-800'
                            : it.velocityCategory === 'DEAD_STOCK'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {it.velocityCategory.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-medium">
                      {it.currentStock} {it.unit}
                    </td>
                    <td className="py-3 px-4 text-center">{it.salesLast30Days}</td>
                    <td className="py-3 px-4 text-center font-semibold text-brand-700">
                      {it.salesLast7Days}
                    </td>
                    <td className="py-3 px-4 text-center font-bold">
                      {it.daysOfStockLeft !== null ? `${it.daysOfStockLeft}d` : 'No Sales'}
                    </td>
                    <td className="py-3 px-4 text-center font-black">
                      {it.suggestedQty > 0 ? (
                        <span className="text-brand-700 font-bold">
                          +{it.suggestedQty} {it.unit}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal">Sufficient</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dead Stock Alert Tab */}
      {activeTab === 'dead_stock' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 bg-amber-50/60 border-b border-amber-100 flex items-center gap-2 text-amber-900 text-xs font-medium">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              The items below have generated 0 sales in the past 30 days. Consider running promotions, bundle discounts, or avoiding restocking.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Dead Stock Item</th>
                  <th className="py-3 px-4 text-center">Current Idle Stock</th>
                  <th className="py-3 px-4 text-right">Locked Capital (Avg Cost)</th>
                  <th className="py-3 px-4 text-center">Days Inactive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deadStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-10 text-slate-400">
                      Great news! No dead stock detected in inventory.
                    </td>
                  </tr>
                ) : (
                  deadStockItems.map((it: any) => (
                    <tr key={it.itemId} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-bold text-slate-900">{it.name}</td>
                      <td className="py-3 px-4 text-center font-medium">
                        {it.currentStock} {it.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {formatINR(it.currentStock * it.purchaseRate)}
                      </td>
                      <td className="py-3 px-4 text-center text-amber-700 font-bold">
                        30+ days
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
