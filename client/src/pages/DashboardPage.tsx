import React, { useState, useEffect } from 'react';
import {
  IndianRupee,
  TrendingUp,
  Receipt,
  AlertTriangle,
  Calendar,
  CreditCard,
  Banknote,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { dashboardApi } from '../api';
import { formatINR } from '../utils/formatters';

export const DashboardPage: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [metrics, setMetrics] = useState<any>(null);
  const [trendView, setTrendView] = useState<'7d' | '30d'>('7d');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDashboard(selectedDate);
  }, [selectedDate]);

  const loadDashboard = async (date: string) => {
    try {
      setIsLoading(true);
      const data = await dashboardApi.getDailyMetrics(date);
      setMetrics(data);
    } catch {
      // err
    } finally {
      setIsLoading(false);
    }
  };

  const COLORS = ['#10b981', '#6366f1', '#f59e0b', '#8b5cf6'];

  if (isLoading && !metrics) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        Loading analytics dashboard...
      </div>
    );
  }

  const summary = metrics?.summary || {
    totalSales: 0,
    totalProfit: 0,
    profitMarginPct: 0,
    billCount: 0,
    averageBillValue: 0,
    lowStockCount: 0,
  };

  const trendData = trendView === '7d' ? metrics?.sevenDayTrend : metrics?.thirtyDayTrend;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Top Header with Date Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Sales & Profit Dashboard</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time daily turnover, gross margin, payment splits, and historical trends.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-500" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:border-brand-500"
          />
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sales Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Revenue
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {formatINR(summary.totalSales)}
          </p>
          <div className="flex items-center gap-1 mt-1 text-xs text-slate-500">
            <span>Avg ticket: <b>{formatINR(summary.averageBillValue)}</b></span>
          </div>
        </div>

        {/* Total Profit Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Gross Profit
            </span>
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-brand-700 mt-2">
            {formatINR(summary.totalProfit)}
          </p>
          <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-semibold">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Margin: {summary.profitMarginPct.toFixed(1)}%</span>
          </div>
        </div>

        {/* Bill Count Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Invoices / Bills
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{summary.billCount}</p>
          <p className="text-xs text-slate-400 mt-1">Processed on {selectedDate}</p>
        </div>

        {/* Low Stock Warning Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Stock Warnings
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-amber-600 mt-2">{summary.lowStockCount}</p>
          <p className="text-xs text-slate-500 mt-1">
            {summary.outOfStockCount || 0} items currently out of stock
          </p>
        </div>
      </div>

      {/* Hourly Sales Bar Chart & Payment Mode Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hourly Chart (8 cols) */}
        <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-600" />
              <h3 className="font-bold text-slate-900 text-sm">Hourly Sales Distribution</h3>
            </div>
            <span className="text-xs text-slate-400">Peak hours breakdown</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics?.hourlySales || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip
                  formatter={(value: any) => [formatINR(value), 'Sales']}
                  labelFormatter={(label) => `Time: ${label}`}
                  contentStyle={{
                    borderRadius: '12px',
                    backgroundColor: '#1e293b',
                    color: '#fff',
                    border: 'none',
                  }}
                />
                <Bar dataKey="sales" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Type Split (4 cols) */}
        <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm mb-3">Payment Split</h3>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics?.paymentSplit || []}
                    dataKey="amount"
                    nameKey="type"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={4}
                  >
                    {metrics?.paymentSplit?.map((_: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: any) => formatINR(value)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
            {metrics?.paymentSplit?.map((item: any, idx: number) => (
              <div key={item.type} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                  ></span>
                  <span className="font-medium text-slate-700">{item.type}</span>
                </div>
                <span className="font-bold text-slate-900">{formatINR(item.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 7/30-Day Revenue & Profit Trend Chart */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Revenue & Profit Historical Trend</h3>
            <p className="text-xs text-slate-400">Track multi-day store performance</p>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setTrendView('7d')}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                trendView === '7d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => setTrendView('30d')}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                trendView === '30d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Last 30 Days
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData || []}>
              <defs>
                <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickFormatter={(val) => `₹${val}`}
              />
              <Tooltip
                formatter={(val: any, name: any) => [
                  formatINR(val),
                  name === 'sales' ? 'Revenue' : 'Profit',
                ]}
                contentStyle={{
                  borderRadius: '12px',
                  backgroundColor: '#1e293b',
                  color: '#fff',
                  border: 'none',
                }}
              />
              <Area
                type="monotone"
                dataKey="sales"
                stroke="#10b981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#salesGrad)"
              />
              <Area
                type="monotone"
                dataKey="profit"
                stroke="#6366f1"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#profitGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
