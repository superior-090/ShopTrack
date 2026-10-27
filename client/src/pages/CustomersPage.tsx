import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserPlus,
  Search,
  MessageCircle,
  IndianRupee,
  Clock,
  ArrowRight,
  Download,
  AlertCircle,
} from 'lucide-react';
import { customersApi } from '../api';
import { formatINR, formatDate } from '../utils/formatters';

export const CustomersPage: React.FC = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    totalCustomers: 0,
    totalOutstandingDues: 0,
    customersWithDuesCount: 0,
  });
  const [search, setSearch] = useState('');
  const [hasDuesOnly, setHasDuesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'balance' | 'oldest_due' | 'name'>('balance');
  const [isLoading, setIsLoading] = useState(true);

  // New Customer Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCustomers();
  }, [search, hasDuesOnly, sortBy]);

  const loadCustomers = async () => {
    try {
      setIsLoading(true);
      const data = await customersApi.list({
        search: search.trim() || undefined,
        hasDuesOnly,
        sortBy,
      });
      setCustomers(data.customers);
      setSummary(data.summary);
    } catch {
      // err
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      await customersApi.create({
        name: name.trim(),
        whatsappNumber: whatsappNumber.trim(),
      });
      setIsAddOpen(false);
      setName('');
      setWhatsappNumber('');
      loadCustomers();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to create customer');
    }
  };

  const handleSendReminder = async (customer: any) => {
    try {
      const res = await customersApi.getReminder(customer.id);
      window.open(res.whatsappUrl, '_blank');
    } catch {
      // fallback to basic wa.me
      const clean = customer.cleanWhatsAppNumber || customer.whatsappNumber.replace(/[^\d]/g, '');
      const msg = encodeURIComponent(
        `Hello ${customer.name}, friendly reminder that your pending balance is ₹${customer.pendingBalance}. Please settle at your convenience. Thank you!`
      );
      window.open(`https://wa.me/${clean}?text=${msg}`, '_blank');
    }
  };

  const handleExportCSV = () => {
    window.open('/api/v1/reports/export/customers-csv', '_blank');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-600" />
            Khata Credit Ledger & Customer Dues
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage customer credit balances, track payment aging, and send 1-click WhatsApp reminders.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Dues CSV</span>
          </button>
          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Outstanding Dues
          </span>
          <p className="text-2xl font-black text-amber-600 mt-2">
            {formatINR(summary.totalOutstandingDues)}
          </p>
          <p className="text-xs text-slate-400 mt-1">Pending collection across all customers</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Customers with Dues
          </span>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {summary.customersWithDuesCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Out of {summary.totalCustomers} registered customers
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            WhatsApp Recovery
          </span>
          <p className="text-sm font-semibold text-emerald-700 mt-2">
            Click-to-chat Reminders Active
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Polite payment reminder links with custom shop text
          </p>
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="w-full sm:w-80 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name or phone..."
            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setHasDuesOnly(false)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              !hasDuesOnly ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            All Customers
          </button>
          <button
            onClick={() => setHasDuesOnly(true)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              hasDuesOnly
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            Pending Dues Only ({summary.customersWithDuesCount})
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none"
          >
            <option value="balance">Sort: Highest Dues</option>
            <option value="oldest_due">Sort: Oldest Dues First</option>
            <option value="name">Sort: Name (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Customers List Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Customer Name</th>
                <th className="py-3 px-4">WhatsApp Phone</th>
                <th className="py-3 px-4 text-right">Total Purchases</th>
                <th className="py-3 px-4 text-right">Total Paid</th>
                <th className="py-3 px-4 text-right">Pending Khata Dues</th>
                <th className="py-3 px-4 text-center">Due Aging</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    Loading customers...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    No customers found matching criteria.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => navigate(`/customers/${c.id}`)}
                        className="font-bold text-slate-900 text-sm hover:text-brand-600 hover:underline text-left block"
                      >
                        {c.name}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {c.whatsappNumber}
                    </td>

                    <td className="py-3.5 px-4 text-right font-medium text-slate-700 whitespace-nowrap">
                      {formatINR(c.totalCreditSales)}
                    </td>

                    <td className="py-3.5 px-4 text-right font-medium text-emerald-700 whitespace-nowrap">
                      {formatINR(c.totalPayments)}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <span
                        className={`font-black text-sm ${
                          c.pendingBalance > 0 ? 'text-amber-700' : 'text-slate-400'
                        }`}
                      >
                        {formatINR(c.pendingBalance)}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {c.pendingBalance > 0 ? (
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            c.dueDays > 30
                              ? 'bg-red-100 text-red-800'
                              : c.dueDays > 15
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          {c.dueDays} days ({c.agingCategory.replace('_', ' ')})
                        </span>
                      ) : (
                        <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full">
                          All Settled
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {c.pendingBalance > 0 && (
                          <button
                            onClick={() => handleSendReminder(c)}
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-xl font-bold flex items-center gap-1 transition-colors"
                            title="Open WhatsApp with prefilled payment reminder message"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Remind</span>
                          </button>
                        )}

                        <button
                          onClick={() => navigate(`/customers/${c.id}`)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold flex items-center gap-1 transition-colors"
                        >
                          <span>Ledger</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Customer Modal */}
      {isAddOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">Add New Customer</h3>
              <button
                onClick={() => setIsAddOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="p-6 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">{error}</div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Customer Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Patel"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  WhatsApp Number (Indian Mobile) <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="10-digit mobile number or +91XXXXXXXXXX"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:border-brand-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Standardized automatically to E.164 (+91...) format for click-to-chat reminders.
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-sm"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
