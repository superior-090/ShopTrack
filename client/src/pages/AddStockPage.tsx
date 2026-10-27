import React, { useState, useEffect } from 'react';
import {
  PackagePlus,
  Scan,
  Camera,
  Search,
  CheckCircle2,
  AlertCircle,
  Truck,
  ArrowRight,
} from 'lucide-react';
import { stockApi, itemsApi } from '../api';
import { formatINR, formatDateTime } from '../utils/formatters';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { useBeepSound } from '../hooks/useBeepSound';

export const AddStockPage: React.FC = () => {
  const { playSuccess, playError } = useBeepSound();

  // Item identification
  const [barcode, setBarcode] = useState('');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [itemName, setItemName] = useState('');
  const [unit, setUnit] = useState('PCS');

  // Purchase details
  const [qty, setQty] = useState('');
  const [purchaseRate, setPurchaseRate] = useState('');
  const [sellingRate, setSellingRate] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [notes, setNotes] = useState('');

  // Modals & UI states
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Recent purchases
  const [recentPurchases, setRecentPurchases] = useState<any[]>([]);

  useEffect(() => {
    loadRecentPurchases();
  }, []);

  const loadRecentPurchases = async () => {
    try {
      const data = await stockApi.listPurchases({ limit: 10 });
      setRecentPurchases(data.purchases);
    } catch {
      // err
    }
  };

  const formRef = React.useRef<HTMLDivElement>(null);

  const handleLookupBarcode = async (scannedCode: string) => {
    const code = scannedCode.trim();
    if (!code) return;

    try {
      setBarcode(code);
      const item = await itemsApi.getByBarcode(code);
      if (item) {
        setErrorMessage(null);
        setSelectedItem(item);
        setItemName(item.name);
        setUnit(item.unit);
        setPurchaseRate(String(item.purchase_rate));
        setSellingRate(String(item.selling_rate));
        playSuccess();
      } else {
        // Unknown item - prepare inline creation
        setSelectedItem(null);
        setItemName('');
        setPurchaseRate('');
        setSellingRate('');
        playError();
        setErrorMessage(`Barcode "${code}" is not registered yet. Enter name and details below to create it.`);
      }
      // Auto-scroll to form on mobile so user sees the result
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } catch {
      playError();
      setErrorMessage('Error fetching item details');
    }
  };

  // Live calculation of new weighted average cost
  let previewNewAvgCost = 0;
  let previewNewTotalStock = 0;
  if (selectedItem && parseFloat(qty) > 0 && parseFloat(purchaseRate) >= 0) {
    const oldQty = Number(selectedItem.stock_qty);
    const oldAvg = Number(selectedItem.purchase_rate);
    const inQty = parseFloat(qty);
    const inRate = parseFloat(purchaseRate);

    previewNewTotalStock = oldQty + inQty;
    if (oldQty <= 0) {
      previewNewAvgCost = inRate;
    } else {
      previewNewAvgCost = (oldQty * oldAvg + inQty * inRate) / previewNewTotalStock;
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const inQty = parseFloat(qty);
    const inRate = parseFloat(purchaseRate);
    const inSelling = parseFloat(sellingRate);

    if (isNaN(inQty) || inQty <= 0) {
      setErrorMessage('Please enter a valid inward quantity greater than 0');
      return;
    }
    if (isNaN(inRate) || inRate < 0) {
      setErrorMessage('Please enter a valid purchase rate');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const res = await stockApi.addStock({
        itemId: selectedItem?.id,
        barcode: barcode.trim() || undefined,
        name: selectedItem ? selectedItem.name : itemName.trim(),
        unit,
        qty: inQty,
        purchaseRate: inRate,
        sellingRate: !isNaN(inSelling) && inSelling > 0 ? inSelling : undefined,
        supplierName: supplierName.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      playSuccess();
      setSuccessMessage(
        `Added ${inQty} ${unit} of "${res.item.name}". New weighted average cost: ${formatINR(
          res.item.newAvgCost
        )}.`
      );

      // Reset form
      setBarcode('');
      setSelectedItem(null);
      setItemName('');
      setQty('');
      setPurchaseRate('');
      setSellingRate('');
      setSupplierName('');
      setNotes('');

      loadRecentPurchases();
    } catch (err: any) {
      playError();
      setErrorMessage(err.response?.data?.error?.message || 'Failed to add stock');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <PackagePlus className="w-5 h-5 text-brand-600" />
            Inward Stock & Purchase Entry
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Log supplier deliveries, automatically recalculate weighted average costs, and update inventory.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inward Form (7 cols) */}
        <div ref={formRef} className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3">
            Inward Stock Entry
          </h3>

          {successMessage && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Barcode scan input */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Scan or Enter Barcode
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Scan className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleLookupBarcode(barcode);
                      }
                    }}
                    placeholder="Scan product barcode (or type and press Enter)..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:border-brand-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleLookupBarcode(barcode)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                >
                  Lookup
                </button>
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Camera className="w-3.5 h-3.5 text-brand-400" />
                  <span>Camera</span>
                </button>
              </div>
            </div>

            {/* Selected Item / Name */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Item Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={selectedItem ? selectedItem.name : itemName}
                onChange={(e) => setItemName(e.target.value)}
                readOnly={!!selectedItem}
                placeholder="Product name (e.g. Tata Salt 1kg)"
                className={`w-full px-3.5 py-2.5 border rounded-xl text-sm font-semibold ${
                  selectedItem
                    ? 'bg-slate-100 text-slate-800 border-slate-300'
                    : 'bg-white text-slate-900 border-slate-300 focus:outline-none focus:border-brand-500'
                }`}
              />
              {selectedItem && (
                <p className="text-xs text-brand-700 font-medium mt-1">
                  ✓ Existing Item: Current Stock: {selectedItem.stock_qty} {selectedItem.unit} | Current Avg Cost: {formatINR(selectedItem.purchase_rate)}
                </p>
              )}
            </div>

            {/* Quantity and Unit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Inward Quantity <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="e.g. 50"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Unit
                </label>
                <select
                  value={selectedItem ? selectedItem.unit : unit}
                  onChange={(e) => setUnit(e.target.value)}
                  disabled={!!selectedItem}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:border-brand-500"
                >
                  <option value="PCS">PCS</option>
                  <option value="KG">KG</option>
                  <option value="PACK">PACK</option>
                  <option value="BAG">BAG</option>
                  <option value="LTR">LTR</option>
                  <option value="BOX">BOX</option>
                </select>
              </div>
            </div>

            {/* Purchase Rate and Selling Rate */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Purchase Rate (₹ / unit) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={purchaseRate}
                  onChange={(e) => setPurchaseRate(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Selling Rate (₹ / unit)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={sellingRate}
                  onChange={(e) => setSellingRate(e.target.value)}
                  placeholder="Optional update"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-brand-700 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            {/* Live Weighted Average Preview */}
            {selectedItem && previewNewAvgCost > 0 && (
              <div className="p-3.5 bg-brand-50/70 border border-brand-200 rounded-xl flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-brand-900">Weighted Average Cost Preview:</p>
                  <p className="text-brand-700 mt-0.5">
                    {formatINR(selectedItem.purchase_rate)} <ArrowRight className="inline w-3 h-3 mx-1" />{' '}
                    <b className="text-sm">{formatINR(previewNewAvgCost)}</b>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-brand-800">Total Stock after inward:</p>
                  <p className="font-bold text-brand-900 text-sm">
                    {previewNewTotalStock} {selectedItem.unit}
                  </p>
                </div>
              </div>
            )}

            {/* Supplier Name & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Supplier / Distributor Name
                </label>
                <div className="relative">
                  <Truck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Metro Cash & Carry, Pune"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Invoice / Batch Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Invoice #8841, Exp: Dec 2027"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold text-sm shadow-md shadow-brand-500/20 transition-all disabled:opacity-50"
              >
                {isSubmitting ? 'Recording Purchase...' : 'Confirm Inward Stock'}
              </button>
            </div>
          </form>
        </div>

        {/* Recent Purchases List (5 cols) */}
        <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3 mb-3">
            Recent Inward Deliveries
          </h3>

          <div className="flex-1 overflow-y-auto space-y-3 divide-y divide-slate-100">
            {recentPurchases.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-10">No recent inward purchases.</p>
            ) : (
              recentPurchases.map((p) => (
                <div key={p.id} className="pt-3 first:pt-0">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-xs text-slate-900">{p.itemName}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {p.qty} {p.unit} @ {formatINR(p.purchaseRate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-xs text-slate-900">{formatINR(p.totalCost)}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatDateTime(p.purchasedAt)}
                      </p>
                    </div>
                  </div>
                  {p.supplierName && (
                    <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                      <Truck className="w-3 h-3 text-slate-400" />
                      <span>{p.supplierName}</span>
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Camera Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onScanSuccess={handleLookupBarcode}
      />
    </div>
  );
};
