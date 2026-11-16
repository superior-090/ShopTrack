import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useOffline } from '../context/OfflineContext';
import { Store, Wifi, WifiOff, RefreshCw, LogOut, User } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, shop, logout } = useAuth();
  const { isOnline, pendingSyncCount, syncPendingSales, isSyncing } = useOffline();

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40 shadow-xs print:hidden">
      {/* Left: Shop identity */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-white shadow-sm shadow-brand-500/30">
          <Store className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-slate-900 text-sm sm:text-base leading-tight tracking-tight">
              {shop?.name || 'ShopTrack'}
            </h1>
            <span className="hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {user?.role}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 hidden sm:block">
            {shop?.phone ? `Helpline: ${shop.phone}` : 'Indian Retail Inventory & POS'}
          </p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Network / Offline Sync Badge */}
        {isOnline ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <Wifi className="w-3.5 h-3.5 hidden sm:inline" />
            <span>Online</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-300 text-xs font-semibold">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Offline Mode</span>
          </div>
        )}

        {/* Pending Offline Sales Sync Button */}
        {pendingSyncCount > 0 && (
          <button
            onClick={syncPendingSales}
            disabled={!isOnline || isSyncing}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-sm animate-bounce"
            title="Click to sync offline transactions"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{pendingSyncCount} Pending Sync</span>
          </button>
        )}

        {/* User profile & logout */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <Link
            to="/settings"
            className="flex items-center gap-2 p-1 rounded-xl hover:bg-slate-50 transition-colors group"
            title="Edit profile & settings"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-8 h-8 rounded-full border border-slate-200 group-hover:border-brand-500 object-cover transition-colors"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 border border-slate-200 group-hover:border-brand-500 font-semibold text-xs transition-colors">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
            )}
            <div className="text-right hidden md:block">
              <p className="text-xs font-semibold text-slate-800 group-hover:text-brand-600 leading-tight transition-colors">
                {user?.name}
              </p>
              <p className="text-[10px] text-slate-500 leading-tight">{user?.email}</p>
            </div>
          </Link>
          <button
            onClick={() => logout()}
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
