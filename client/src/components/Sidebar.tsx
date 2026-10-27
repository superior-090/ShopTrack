import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  ScanLine,
  LayoutDashboard,
  PackagePlus,
  Boxes,
  Users,
  TrendingUp,
  FileBarChart2,
  Settings,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Billing / POS', icon: ScanLine, shortcut: 'F2' },
  { to: '/dashboard', label: 'Daily Sales', icon: LayoutDashboard },
  { to: '/add-stock', label: 'Inward Stock', icon: PackagePlus, shortcut: 'F4' },
  { to: '/inventory', label: 'Inventory Items', icon: Boxes },
  { to: '/customers', label: 'Khata Ledger', icon: Users },
  { to: '/what-to-buy', label: 'What to Buy', icon: TrendingUp },
  { to: '/reports', label: 'Reports & CSV', icon: FileBarChart2 },
  { to: '/settings', label: 'Shop Settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  return (
    <aside className="w-64 bg-slate-900 text-slate-300 hidden md:flex flex-col border-r border-slate-800 shrink-0 select-none print:hidden">
      {/* Brand Logo Banner */}
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800/80 bg-slate-950/40">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-slate-950 font-black text-lg shadow-sm">
          ₹
        </div>
        <div>
          <span className="font-extrabold text-white text-lg tracking-tight">ShopTrack</span>
          <span className="text-[10px] text-brand-400 font-bold ml-1.5 px-1.5 py-0.5 rounded bg-brand-950/80 border border-brand-800/50">
            PRO
          </span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/30 font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`
              }
            >
              <div className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </div>
              {item.shortcut && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                  {item.shortcut}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Keyboard Shortcuts Helper */}
      <div className="p-4 m-3 rounded-xl bg-slate-950/50 border border-slate-800/80 text-[11px] text-slate-400 space-y-1.5">
        <p className="font-semibold text-slate-300">Scanner Ready</p>
        <p className="text-slate-400">Barcode input is automatically focused on POS for hardware scanners.</p>
      </div>
    </aside>
  );
};
