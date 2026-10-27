import React, { useState, useEffect } from 'react';
import {
  Settings,
  Store,
  MessageSquare,
  ShieldCheck,
  Save,
  CheckCircle2,
  AlertCircle,
  Truck,
  Percent,
} from 'lucide-react';
import { shopApi } from '../api';
import { useAuth } from '../context/AuthContext';

export const SettingsPage: React.FC = () => {
  const { user, updateShopData } = useAuth();

  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [daysUntilNextRestock, setDaysUntilNextRestock] = useState(7);
  const [safetyBufferPct, setSafetyBufferPct] = useState(20);
  const [whatsappTemplate, setWhatsappTemplate] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setIsLoading(true);
      const data = await shopApi.getSettings();
      setShopName(data.name || '');
      setPhone(data.phone || '');
      setAddress(data.address || '');
      setAllowNegativeStock(data.allowNegativeStock || false);
      setDaysUntilNextRestock(data.daysUntilNextRestock || 7);
      setSafetyBufferPct(data.safetyBufferPct || 20);
      setWhatsappTemplate(
        data.whatsappTemplate ||
          'Hello {name}, this is a friendly reminder from {shop}. Your pending balance is ₹{amount}. Please pay at your convenience. Thank you!'
      );
    } catch {
      // err
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const updated = await shopApi.updateSettings({
        name: shopName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        allowNegativeStock,
        daysUntilNextRestock: Number(daysUntilNextRestock),
        safetyBufferPct: Number(safetyBufferPct),
        whatsappTemplate: whatsappTemplate.trim(),
      });

      updateShopData(updated);
      setSuccessMsg('Shop settings updated successfully!');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to update settings');
    } finally {
      setIsSaving(false);
    }
  };

  // Preview generated WhatsApp text
  const previewText = whatsappTemplate
    .replace(/{name}/g, 'Ramesh Patel')
    .replace(/{shop}/g, shopName || 'Shree Ganesh Kirana')
    .replace(/{amount}/g, '850.00');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        Loading settings...
      </div>
    );
  }

  const isOwner = user?.role === 'OWNER';

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Settings className="w-5 h-5 text-brand-600" />
          Shop Settings & Configuration
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure multi-tenant shop info, restock forecasting buffers, and WhatsApp Khata reminders.
        </p>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!isOwner && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
          <span>You are logged in as STAFF. Settings can only be modified by the shop OWNER.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Shop Info Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
            <Store className="w-4 h-4 text-brand-600" />
            Shop Identity
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Shop Name
              </label>
              <input
                type="text"
                required
                disabled={!isOwner}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-brand-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Helpline Phone
              </label>
              <input
                type="tel"
                required
                disabled={!isOwner}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-brand-500 disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Shop Address (Printed on receipts)
            </label>
            <textarea
              rows={2}
              disabled={!isOwner}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-brand-500 disabled:opacity-60"
            />
          </div>
        </div>

        {/* Inventory Rules & Forecasting Settings */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
            <Truck className="w-4 h-4 text-brand-600" />
            Inventory & Forecasting Parameters
          </h3>

          <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <p className="font-bold text-sm text-slate-900">Allow Negative Stock</p>
              <p className="text-xs text-slate-500 mt-0.5">
                If enabled, billing can continue even if registered stock is 0 (stock becomes negative).
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                disabled={!isOwner}
                checked={allowNegativeStock}
                onChange={(e) => setAllowNegativeStock(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-600"></div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Restock Lead Time (Days until next restock)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                disabled={!isOwner}
                value={daysUntilNextRestock}
                onChange={(e) => setDaysUntilNextRestock(parseInt(e.target.value, 10) || 7)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-brand-500 disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: 7 days</p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Safety Stock Buffer (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                disabled={!isOwner}
                value={safetyBufferPct}
                onChange={(e) => setSafetyBufferPct(parseInt(e.target.value, 10) || 20)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-brand-500 disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: 20% of lead-time demand</p>
            </div>
          </div>
        </div>

        {/* WhatsApp Reminder Template Editor */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            WhatsApp Khata Reminder Message Template
          </h3>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Template Text
            </label>
            <textarea
              rows={3}
              disabled={!isOwner}
              value={whatsappTemplate}
              onChange={(e) => setWhatsappTemplate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-brand-500 disabled:opacity-60"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Available tags: <code className="text-brand-600 font-bold">{'{name}'}</code> (Customer name),{' '}
              <code className="text-brand-600 font-bold">{'{shop}'}</code> (Shop name),{' '}
              <code className="text-brand-600 font-bold">{'{amount}'}</code> (Outstanding amount).
            </p>
          </div>

          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs space-y-1">
            <span className="font-bold text-emerald-900">Live Preview on Customer WhatsApp:</span>
            <p className="text-emerald-800 font-sans italic bg-white p-2 rounded border border-emerald-100">
              "{previewText}"
            </p>
          </div>
        </div>

        {isOwner && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold text-sm shadow-md shadow-brand-500/20 transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Saving Settings...' : 'Save Settings'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
