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
  UserCheck,
} from 'lucide-react';
import { shopApi } from '../api';
import { useAuth } from '../context/AuthContext';

export const SettingsPage: React.FC = () => {
  const { user, updateShopData, updateProfile } = useAuth();

  const [userName, setUserName] = useState(user?.name || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);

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
    if (user?.name) {
      setUserName(user.name);
    }
  }, [user?.name]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) return;
    try {
      setIsSavingProfile(true);
      setProfileErrorMsg(null);
      setProfileSuccessMsg(null);
      await updateProfile({ name: userName.trim() });
      setProfileSuccessMsg('Profile updated successfully!');
    } catch (err: any) {
      setProfileErrorMsg(err.response?.data?.error?.message || 'Failed to update profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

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

      {/* Account Profile Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-brand-600" />
            User & Account Profile
          </h3>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200/60">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
            {user?.role || 'OWNER'}
          </span>
        </div>

        {profileSuccessMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{profileSuccessMsg}</span>
          </div>
        )}

        {profileErrorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{profileErrorMsg}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 py-1">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="w-14 h-14 rounded-full border-2 border-brand-500/30 object-cover shadow-sm"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-brand-500 to-brand-600 text-slate-950 flex items-center justify-center font-bold text-xl shadow-sm">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
          )}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900">{user?.name}</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Google Verified
              </span>
            </div>
            <p className="text-xs text-slate-500">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Display / Owner Name
              </label>
              <input
                type="text"
                required
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Your Name"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Google Account Email (SSO Identity)
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSavingProfile || userName.trim() === user?.name || !userName.trim()}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold text-xs shadow-xs transition-colors disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingProfile ? 'Saving Profile...' : 'Save Profile Name'}</span>
            </button>
          </div>
        </form>
      </div>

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
