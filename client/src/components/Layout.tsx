import React, { useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { ScanLine, LayoutDashboard, Boxes, Users, PackagePlus } from 'lucide-react';

import { PermissionBanner } from './PermissionBanner';

export const Layout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Global Function Key Shortcuts: F2 -> Billing, F4 -> Add Stock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        navigate('/');
      } else if (e.key === 'F4') {
        e.preventDefault();
        navigate('/add-stock');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900 font-sans antialiased">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Navbar />
        <PermissionBanner />
        <main className="flex-1 overflow-y-auto p-3 sm:p-6 pb-28 md:pb-6">
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation Bar (Thumb Friendly) */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 flex items-center justify-around z-40 px-2 print:hidden shadow-lg">
          <button
            onClick={() => navigate('/')}
            className={`flex flex-col items-center justify-center w-16 py-1 ${
              location.pathname === '/' ? 'text-brand-600 font-bold' : 'text-slate-500'
            }`}
          >
            <ScanLine className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Billing</span>
          </button>
          <button
            onClick={() => navigate('/dashboard')}
            className={`flex flex-col items-center justify-center w-16 py-1 ${
              location.pathname === '/dashboard' ? 'text-brand-600 font-bold' : 'text-slate-500'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Sales</span>
          </button>
          <button
            onClick={() => navigate('/add-stock')}
            className={`flex flex-col items-center justify-center w-16 py-1 ${
              location.pathname === '/add-stock' ? 'text-brand-600 font-bold' : 'text-slate-500'
            }`}
          >
            <PackagePlus className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Stock+</span>
          </button>
          <button
            onClick={() => navigate('/inventory')}
            className={`flex flex-col items-center justify-center w-16 py-1 ${
              location.pathname === '/inventory' ? 'text-brand-600 font-bold' : 'text-slate-500'
            }`}
          >
            <Boxes className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Items</span>
          </button>
          <button
            onClick={() => navigate('/customers')}
            className={`flex flex-col items-center justify-center w-16 py-1 ${
              location.pathname === '/customers' ? 'text-brand-600 font-bold' : 'text-slate-500'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Khata</span>
          </button>
        </div>
      </div>
    </div>
  );
};
