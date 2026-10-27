import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Plus,
  Search,
  AlertTriangle,
  QrCode,
  SlidersHorizontal,
  Download,
  Edit2,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { itemsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/formatters';
import { QuickAddItemModal } from '../components/QuickAddItemModal';
import { AdjustStockModal } from '../components/AdjustStockModal';
import { BarcodePrintModal } from '../components/BarcodePrintModal';

export const InventoryPage: React.FC = () => {
  const { shop } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState<any | null>(null);
  const [printItem, setPrintItem] = useState<any | null>(null);

  useEffect(() => {
    loadItems();
  }, [search, filterLowStock]);

  const loadItems = async () => {
    try {
      setIsLoading(true);
      const data = await itemsApi.list({
        search: search.trim() || undefined,
        lowStockOnly: filterLowStock,
        onlyActive: false,
        limit: 100,
      });
      setItems(data.items);
    } catch {
      // err
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleActive = async (item: any) => {
    try {
      await itemsApi.toggleActive(item.id);
      loadItems();
    } catch {
      // err
    }
  };

  const handleExportCSV = () => {
    window.open('/api/v1/reports/export/inventory-csv', '_blank');
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Boxes className="w-5 h-5 text-brand-600" />
            Inventory & Catalog Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor stock levels, weighted purchase costs, barcodes and reorder thresholds.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="w-full sm:w-80 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items by name, barcode, code..."
            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setFilterLowStock(false)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              !filterLowStock
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Items
          </button>
          <button
            onClick={() => setFilterLowStock(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              filterLowStock
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Low / Out of Stock</span>
          </button>
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Item Code & Name</th>
                <th className="py-3 px-4">Barcode</th>
                <th className="py-3 px-4 text-right">Avg Cost</th>
                <th className="py-3 px-4 text-right">Selling Price</th>
                <th className="py-3 px-4 text-center">Current Stock</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    Loading inventory...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    No items found matching criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isOutOfStock = Number(item.stock_qty) <= 0;
                  const isLow = Number(item.stock_qty) <= Number(item.reorder_level);

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        !item.is_active ? 'opacity-50 bg-slate-50/40' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {item.internal_code}
                          </span>
                          <span className="font-bold text-slate-900 text-sm">{item.name}</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-600">
                        {item.barcode ? (
                          <span>{item.barcode}</span>
                        ) : (
                          <span className="text-slate-400 italic">No Barcode</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-medium text-slate-600 whitespace-nowrap">
                        {formatINR(item.purchase_rate)}
                      </td>

                      <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatINR(item.selling_rate)}
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full font-bold text-xs ${
                            isOutOfStock
                              ? 'bg-red-100 text-red-700'
                              : isLow
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.stock_qty} {item.unit}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleToggleActive(item)}
                          className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                            item.is_active
                              ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                              : 'text-slate-500 bg-slate-100 hover:bg-slate-200'
                          }`}
                          title="Click to toggle active status"
                        >
                          {item.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Print Barcode Label */}
                          <button
                            onClick={() => setPrintItem(item)}
                            className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                            title="Print Barcode Label"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>

                          {/* Adjust Stock */}
                          <button
                            onClick={() => setAdjustItem(item)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Adjust Stock Quantity (Audit Trail)"
                          >
                            <SlidersHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Add Modal */}
      <QuickAddItemModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onItemCreated={() => loadItems()}
      />

      {/* Adjust Stock Modal */}
      <AdjustStockModal
        isOpen={!!adjustItem}
        onClose={() => setAdjustItem(null)}
        item={adjustItem}
        onAdjusted={() => loadItems()}
      />

      {/* Barcode Print Label Modal */}
      <BarcodePrintModal
        isOpen={!!printItem}
        onClose={() => setPrintItem(null)}
        item={printItem}
        shopName={shop?.name || ''}
      />
    </div>
  );
};
