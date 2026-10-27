import React, { useState, useRef, useEffect } from 'react';
import {
  Scan,
  Camera,
  Search,
  Trash2,
  Plus,
  Minus,
  CreditCard,
  IndianRupee,
  UserPlus,
  Receipt,
  AlertCircle,
  Sparkles,
  ShoppingCart,
  ShoppingBag,
  Package,
  MessageCircle,
} from 'lucide-react';
import { itemsApi, salesApi, customersApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useOffline } from '../context/OfflineContext';
import { useScannerFocus } from '../hooks/useScannerFocus';
import { useBeepSound } from '../hooks/useBeepSound';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { QuickAddItemModal } from '../components/QuickAddItemModal';
import { InvoiceReceiptModal } from '../components/InvoiceReceiptModal';
import { formatINR } from '../utils/formatters';
import { queueOfflineSale } from '../utils/offlineStorage';
import { buildCreditReminderWhatsAppMessage } from '../utils/whatsapp';

interface CartLine {
  item: any;
  qty: number;
  sellingRate: number;
  costRate: number;
}

export const BillingPage: React.FC = () => {
  const { shop } = useAuth();
  const { isOnline } = useOffline();
  const { playSuccess, playError } = useBeepSound();

  // Barcode input state
  const [barcodeInput, setBarcodeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Cart state
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentType, setPaymentType] = useState<'CASH' | 'UPI' | 'CREDIT' | 'PARTIAL'>('CASH');
  const [partialAmountPaid, setPartialAmountPaid] = useState<string>('');

  // Customer state
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [autoRedirectWhatsApp, setAutoRedirectWhatsApp] = useState(true);

  // Modals state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<any>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  // Billing submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Scanner always-focused ref
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const isAnyModalOpen = isCameraOpen || isQuickAddOpen || isReceiptOpen || showAddCustomer;
  useScannerFocus(barcodeInputRef, isAnyModalOpen);

  // Load customers for selection
  useEffect(() => {
    customersApi
      .list({ limit: 100 })
      .then((data) => setCustomers(data.customers))
      .catch(() => {});
  }, []);

  // Live item name search dropdown
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsSearching(true);
        const res = await itemsApi.list({ search: searchQuery.trim(), limit: 8 });
        setSearchResults(res.items);
      } catch {
        // search err
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Handle Barcode Scanned (from USB/Bluetooth scanner or camera)
  const handleBarcodeSubmit = async (barcodeVal: string) => {
    const code = barcodeVal.trim();
    if (!code) return;

    setBarcodeInput('');
    setErrorMessage(null);

    try {
      // 1. Check if barcode exists in database
      const item = await itemsApi.getByBarcode(code);

      if (item) {
        addItemToCart(item);
        playSuccess();
      } else {
        // Unknown barcode -> open quick add item modal with prefilled barcode
        playError();
        setUnknownBarcode(code);
        setIsQuickAddOpen(true);
      }
    } catch {
      playError();
      setErrorMessage(`Error scanning barcode "${code}".`);
    }
  };

  // Add Item to cart or increment quantity
  const addItemToCart = (item: any) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex((line) => line.item.id === item.id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex].qty += 1;
        return updated;
      } else {
        return [
          {
            item,
            qty: 1,
            sellingRate: item.selling_rate,
            costRate: item.purchase_rate,
          },
          ...prev,
        ];
      }
    });
  };

  // Update line quantity
  const updateQty = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeLine(index);
      return;
    }
    setCart((prev) => {
      const updated = [...prev];
      updated[index].qty = newQty;
      return updated;
    });
  };

  // Update line selling price override
  const updatePrice = (index: number, newPrice: number) => {
    if (newPrice < 0) return;
    setCart((prev) => {
      const updated = [...prev];
      updated[index].sellingRate = newPrice;
      return updated;
    });
  };

  // Remove line
  const removeLine = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  // Clear bill
  const handleClearBill = () => {
    setCart([]);
    setSelectedCustomerId('');
    setPaymentType('CASH');
    setPartialAmountPaid('');
    setErrorMessage(null);
  };

  // Calculations
  const grandTotal = cart.reduce((sum, line) => sum + line.qty * line.sellingRate, 0);
  const totalItemsCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const totalEstimatedProfit = cart.reduce(
    (sum, line) => sum + line.qty * (line.sellingRate - line.costRate),
    0
  );

  // Quick Add Customer Inline
  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName || !newCustomerPhone) return;
    try {
      const created = await customersApi.create({
        name: newCustomerName.trim(),
        whatsappNumber: newCustomerPhone.trim(),
      });
      setCustomers((prev) => [created, ...prev]);
      setSelectedCustomerId(created.id);
      setShowAddCustomer(false);
      setNewCustomerName('');
      setNewCustomerPhone('');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.error?.message || 'Failed to add customer');
    }
  };

  // Complete Sale
  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      setErrorMessage('Please add at least one item to bill.');
      return;
    }

    if ((paymentType === 'CREDIT' || paymentType === 'PARTIAL') && !selectedCustomerId) {
      setErrorMessage('Please select or add a Customer for Credit/Partial payments.');
      return;
    }

    if (paymentType === 'PARTIAL') {
      const pAmt = parseFloat(partialAmountPaid);
      if (isNaN(pAmt) || pAmt < 0 || pAmt >= grandTotal) {
        setErrorMessage(`Partial paid amount must be between ₹0 and ₹${(grandTotal - 1).toFixed(2)}`);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      // Generate UUID idempotency key for network resilience
      const idempotencyKey = `sale_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      const payload = {
        customerId: selectedCustomerId || null,
        paymentType,
        amountPaid:
          paymentType === 'CASH' || paymentType === 'UPI'
            ? grandTotal
            : paymentType === 'CREDIT'
            ? 0
            : parseFloat(partialAmountPaid),
        idempotencyKey,
        items: cart.map((line) => ({
          itemId: line.item.id,
          qty: line.qty,
          sellingRate: line.sellingRate,
        })),
      };

      if (!isOnline) {
        // Offline: save to IndexedDB queue and show local invoice
        await queueOfflineSale(idempotencyKey, payload);
        const offlineSaleMock = {
          id: idempotencyKey,
          invoiceNo: `OFFLINE-${Date.now().toString().slice(-5)}`,
          customer: customers.find((c) => c.id === selectedCustomerId) || null,
          totalAmount: grandTotal,
          amountPaid: payload.amountPaid,
          dueAmount: grandTotal - payload.amountPaid,
          paymentType,
          soldAt: new Date().toISOString(),
          items: cart.map((c) => ({
            name: c.item.name,
            unit: c.item.unit,
            qty: c.qty,
            sellingRate: c.sellingRate,
            lineTotal: c.qty * c.sellingRate,
          })),
        };
        setCompletedSale(offlineSaleMock);
        setIsReceiptOpen(true);
        handleClearBill();

        // Redirect to WhatsApp with custom credit reminder message
        if (autoRedirectWhatsApp && (paymentType === 'CREDIT' || paymentType === 'PARTIAL' || offlineSaleMock.dueAmount > 0)) {
          const { whatsappUrl } = buildCreditReminderWhatsAppMessage(offlineSaleMock, shop);
          triggerWhatsAppRedirect(whatsappUrl);
        }
        return;
      }

      // Online: submit to API
      const result = await salesApi.create(payload);
      playSuccess();
      setCompletedSale(result);
      setIsReceiptOpen(true);
      handleClearBill();

      // Redirect to WhatsApp with custom credit reminder message
      if (autoRedirectWhatsApp && (paymentType === 'CREDIT' || paymentType === 'PARTIAL' || (result.dueAmount && result.dueAmount > 0))) {
        const { whatsappUrl } = buildCreditReminderWhatsAppMessage(result, shop);
        triggerWhatsAppRedirect(whatsappUrl);
      }
    } catch (err: any) {
      playError();
      setErrorMessage(err.response?.data?.error?.message || 'Sale transaction failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerWhatsAppRedirect = (url: string) => {
    if (!url) return;
    try {
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isMobile) {
        window.location.href = url;
      } else {
        window.open(url, '_blank');
      }
    } catch (e) {
      console.error('Failed to redirect to WhatsApp:', e);
    }
  };

  return (
    <div className="min-h-full flex flex-col gap-4 max-w-7xl mx-auto pb-16 md:pb-2">
      {/* Top Banner: Fast Barcode Gun Input & Actions */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Hardware Scanner Barcode Input */}
        <div className="flex-1 relative flex items-center">
          <div className="absolute left-3.5 text-brand-600 flex items-center gap-1.5 pointer-events-none">
            <Scan className="w-5 h-5 animate-pulse" />
          </div>
          <input
            ref={barcodeInputRef}
            type="text"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleBarcodeSubmit(barcodeInput);
              }
            }}
            placeholder="Scan Barcode (Scanner Always Active) or type & press Enter..."
            className="w-full pl-11 pr-28 py-3 bg-brand-50/50 border-2 border-brand-500 rounded-xl text-slate-900 font-semibold text-sm sm:text-base focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/10 placeholder:text-slate-400 placeholder:font-normal transition-all"
          />
          <button
            onClick={() => handleBarcodeSubmit(barcodeInput)}
            className="absolute right-2 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors"
          >
            Add (Enter)
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCameraOpen(true)}
            className="flex items-center gap-2 px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors whitespace-nowrap"
          >
            <Camera className="w-4 h-4 text-brand-400" />
            <span>Camera Scan</span>
          </button>

          <button
            onClick={() => {
              setUnknownBarcode(null);
              setIsQuickAddOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Item</span>
          </button>
        </div>
      </div>

      {/* Main Split Layout: Left Cart & Items, Right Payment & Customer Details */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Left Column (8 cols): Item Search + Active Cart Table */}
        <div className="lg:col-span-8 flex flex-col bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Name search fallback for loose items */}
          <div className="p-3.5 border-b border-slate-100 bg-slate-50/60 relative">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search loose items by name or internal code (e.g. Rice, Atta, ITM-0001)..."
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:border-brand-500"
              />
            </div>

            {/* Live Search Results Dropdown */}
            {searchResults.length > 0 && (
              <div className="absolute left-3.5 right-3.5 top-14 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-60 overflow-y-auto divide-y divide-slate-100">
                {searchResults.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      addItemToCart(item);
                      setSearchQuery('');
                      setSearchResults([]);
                      playSuccess();
                    }}
                    className="p-3 hover:bg-brand-50/60 cursor-pointer flex items-center justify-between transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-sm text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-400">
                        Code: {item.internal_code} {item.barcode && `| Barcode: ${item.barcode}`} | Stock: {item.stock_qty} {item.unit}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm text-brand-700">{formatINR(item.selling_rate)}</p>
                      <span className="text-[10px] text-brand-600 font-semibold bg-brand-50 px-2 py-0.5 rounded-full">
                        + Add to Bill
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cart Items Table */}
          <div className="flex-1 overflow-y-auto p-2">
            {cart.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 p-6">
                <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                  <Scan className="w-7 h-7" />
                </div>
                <p className="font-semibold text-slate-700 text-base">Cart is empty</p>
                <p className="text-xs text-slate-400 max-w-xs mt-1">
                  Scan any product with a barcode gun or camera, or use the search box above to add items.
                </p>
              </div>
            ) : (
              <table className="w-full text-left">
                <thead className="text-[11px] uppercase font-bold text-slate-400 border-b border-slate-100 sticky top-0 bg-white">
                  <tr>
                    <th className="py-2 px-3">Item Details</th>
                    <th className="py-2 px-3 text-center">Qty</th>
                    <th className="py-2 px-3 text-right">Price (₹)</th>
                    <th className="py-2 px-3 text-right">Line Total</th>
                    <th className="py-2 px-2 text-center w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {cart.map((line, idx) => (
                    <tr key={line.item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900 leading-tight">{line.item.name}</p>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                          <span>{line.item.unit}</span>
                          <span>•</span>
                          <span>Avail: {line.item.stock_qty}</span>
                        </div>
                      </td>

                      {/* Quantity stepper */}
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => updateQty(idx, line.qty - 1)}
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors font-bold"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            step="any"
                            min="0.1"
                            value={line.qty}
                            onChange={(e) => updateQty(idx, parseFloat(e.target.value) || 0)}
                            className="w-14 text-center font-bold text-slate-900 py-1 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-brand-500"
                          />
                          <button
                            onClick={() => updateQty(idx, line.qty + 1)}
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors font-bold"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* Editable Selling Rate */}
                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={line.sellingRate}
                          onChange={(e) => updatePrice(idx, parseFloat(e.target.value) || 0)}
                          className="w-20 text-right font-medium text-slate-800 py-1 px-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-brand-500"
                        />
                      </td>

                      {/* Line Total */}
                      <td className="py-3 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatINR(line.qty * line.sellingRate)}
                      </td>

                      {/* Delete */}
                      <td className="py-3 px-2 text-center">
                        <button
                          onClick={() => removeLine(idx)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Cart Bottom Status Bar */}
          <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              Total Lines: <b>{cart.length}</b> ({totalItemsCount} items)
            </span>
            <div className="flex items-center gap-4">
              <span className="text-emerald-700 font-medium">
                Est. Profit: <b>{formatINR(totalEstimatedProfit)}</b>
              </span>
              {cart.length > 0 && (
                <button
                  onClick={handleClearBill}
                  className="text-red-600 hover:underline font-semibold"
                >
                  Clear All
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Customer Khata, Payment Method, Totals, Bill Action */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Receipt className="w-4 h-4 text-brand-600" />
                Payment & Ledger
              </h3>
              <span className="text-[11px] font-mono text-slate-400">POS</span>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <p>{errorMessage}</p>
              </div>
            )}

            {/* Item List with Quantity Add/Subtract inside Payment & Ledger */}
            <div className="border border-slate-200/90 rounded-xl p-3.5 bg-slate-50/70">
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-brand-600" />
                  Bill Items ({cart.length})
                </label>
                {cart.length > 0 && (
                  <span className="text-[11px] font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full border border-brand-100">
                    {totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'}
                  </span>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-1">
                  <Package className="w-5 h-5 text-slate-300" />
                  <span>No items added to bill yet</span>
                  <span className="text-[10px] text-slate-400">Scan barcode or search items to add</span>
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto divide-y divide-slate-100 pr-1">
                  {cart.map((line, idx) => (
                    <div key={line.item.id} className="pt-2 first:pt-0 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-xs text-slate-900 truncate" title={line.item.name}>
                          {line.item.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatINR(line.sellingRate)} × {line.qty} = <span className="font-bold text-slate-800">{formatINR(line.qty * line.sellingRate)}</span>
                        </p>
                      </div>

                      {/* Quantity Add / Subtract Controls */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQty(idx, line.qty - 1)}
                          className="w-6 h-6 rounded-md bg-white hover:bg-slate-200 border border-slate-200 text-slate-700 flex items-center justify-center transition-colors font-bold text-xs cursor-pointer active:scale-95 shadow-2xs"
                          title="Subtract quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center font-bold text-xs text-slate-900">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(idx, line.qty + 1)}
                          className="w-6 h-6 rounded-md bg-brand-600 hover:bg-brand-700 text-white flex items-center justify-center transition-colors font-bold text-xs cursor-pointer active:scale-95 shadow-2xs"
                          title="Add quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          className="p-1 text-slate-300 hover:text-red-500 transition-colors ml-0.5 cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Customer selector (for Khata Credit / Partial) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Customer
                </label>
                <button
                  type="button"
                  onClick={() => setShowAddCustomer(!showAddCustomer)}
                  className="text-xs font-bold text-brand-600 hover:underline flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {showAddCustomer ? 'Cancel' : '+ New Customer'}
                </button>
              </div>

              {showAddCustomer ? (
                <form
                  onSubmit={handleCreateCustomer}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 mb-2"
                >
                  <input
                    type="text"
                    required
                    placeholder="Customer Name (e.g. Ramesh Patel)"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="WhatsApp No. (10 digits)"
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500"
                  />
                  <button
                    type="submit"
                    className="w-full py-1.5 bg-brand-600 text-white rounded-lg text-xs font-semibold hover:bg-brand-700"
                  >
                    Save & Select
                  </button>
                </form>
              ) : (
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-brand-500"
                >
                  <option value="">Walk-in Customer (No Khata)</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.whatsappNumber})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Payment Type Grid */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Payment Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentType('CASH')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    paymentType === 'CASH'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <IndianRupee className="w-3.5 h-3.5" />
                  CASH
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentType('UPI')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    paymentType === 'UPI'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  UPI / QR
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentType('CREDIT')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    paymentType === 'CREDIT'
                      ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>100% Khata (Credit)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentType('PARTIAL')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    paymentType === 'PARTIAL'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>Partial Payment</span>
                </button>
              </div>
            </div>

            {/* If Partial Payment selected, show partial amount paid input */}
            {paymentType === 'PARTIAL' && (
              <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl space-y-2">
                <label className="block text-xs font-bold text-purple-900">
                  Amount Paid Today (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={partialAmountPaid}
                  onChange={(e) => setPartialAmountPaid(e.target.value)}
                  placeholder="e.g. 200.00"
                  className="w-full px-3 py-2 bg-white border border-purple-300 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
                <div className="flex justify-between text-xs text-purple-800">
                  <span>Balance to Credit Ledger:</span>
                  <span className="font-bold">
                    {formatINR(Math.max(0, grandTotal - (parseFloat(partialAmountPaid) || 0)))}
                  </span>
                </div>
              </div>
            )}

            {/* Auto WhatsApp Credit Reminder Toggle */}
            {(paymentType === 'CREDIT' || paymentType === 'PARTIAL') && (
              <div className="flex items-start gap-2.5 p-3 bg-emerald-50/90 border border-emerald-200/90 rounded-xl text-xs text-emerald-950">
                <input
                  type="checkbox"
                  id="autoRedirectWhatsApp"
                  checked={autoRedirectWhatsApp}
                  onChange={(e) => setAutoRedirectWhatsApp(e.target.checked)}
                  className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer accent-emerald-600"
                />
                <label htmlFor="autoRedirectWhatsApp" className="cursor-pointer select-none">
                  <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    Auto-redirect to WhatsApp on Checkout
                  </span>
                  <p className="text-[11px] text-emerald-700 mt-0.5 leading-snug">
                    Sends customer full itemized credit breakdown, purchase timestamp, and polite payment request.
                  </p>
                </label>
              </div>
            )}

            {/* Bill Summary */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex justify-between text-sm text-slate-600">
                <span>Subtotal:</span>
                <span>{formatINR(grandTotal)}</span>
              </div>
              <div className="flex justify-between items-baseline pt-1 border-t border-dashed border-slate-200">
                <span className="text-base font-bold text-slate-900">Grand Total:</span>
                <span className="text-2xl font-black text-brand-700">{formatINR(grandTotal)}</span>
              </div>
            </div>

            {/* Checkout & Complete Sale Button */}
            <button
              onClick={handleCompleteSale}
              disabled={isSubmitting || cart.length === 0}
              className="w-full py-4 rounded-xl text-base font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:shadow-none cursor-pointer active:scale-[0.99]"
            >
              <ShoppingCart className="w-5 h-5 text-white" />
              <span className="text-white font-extrabold text-base tracking-wide">
                {isSubmitting
                  ? 'Processing Checkout...'
                  : cart.length === 0
                  ? 'Checkout (Add Items)'
                  : `Checkout • ${formatINR(grandTotal)}`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Camera Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onScanSuccess={handleBarcodeSubmit}
      />

      {/* Quick Add New Item Modal (Triggered by unknown barcode or button) */}
      <QuickAddItemModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        prefilledBarcode={unknownBarcode}
        onItemCreated={(newItem) => {
          addItemToCart(newItem);
          playSuccess();
        }}
      />

      {/* Printable Invoice Receipt Modal */}
      <InvoiceReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        sale={completedSale}
        shop={shop}
      />
    </div>
  );
};
