import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Sparkles, CheckCircle } from 'lucide-react';
import { GoogleAuthButton } from '../components/GoogleAuthButton';

export const LoginPage: React.FC = () => {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-white relative overflow-hidden">
      {/* Decorative gradient blur background */}
      <div className="absolute top-0 -left-40 w-96 h-96 bg-brand-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 -right-40 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="flex justify-center items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg shadow-brand-500/30">
            ₹
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">ShopTrack</h1>
            <p className="text-xs text-brand-400 font-medium">Smart Retail POS & Khata</p>
          </div>
        </div>
        <h2 className="mt-6 text-center text-xl font-bold tracking-tight text-slate-100">
          Sign in to your shop
        </h2>
        <p className="mt-1 text-center text-xs text-slate-400">
          Fast, secure, one-click access with Google
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        <div className="bg-slate-800/90 border border-slate-700/80 backdrop-blur-md py-8 px-6 shadow-2xl rounded-2xl sm:px-10">
          {error && (
            <div className="mb-5 p-3.5 bg-red-950/70 border border-red-800 text-red-200 text-xs rounded-xl flex items-start gap-2">
              <span className="font-medium">{error}</span>
            </div>
          )}

          <div className="space-y-6">
            <div className="bg-slate-900/60 border border-slate-700/70 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <ShieldCheck className="w-4 h-4 text-brand-400 shrink-0" />
                <span>Exclusively Secured with Google Single Sign-On</span>
              </div>
              <ul className="text-[11px] text-slate-400 space-y-1.5 pl-6 list-disc">
                <li>No password fatigue or credential leaks</li>
                <li>Instant sync with your verified shop profile</li>
                <li>First-time users will be guided to setup their shop</li>
              </ul>
            </div>

            <div className="py-2">
              <GoogleAuthButton mode="login" onError={(msg) => setError(msg)} />
            </div>

            <div className="pt-2 border-t border-slate-700/60 text-center">
              <p className="text-xs text-slate-400">
                New shopkeeper?{' '}
                <Link to="/register" className="text-brand-400 hover:text-brand-300 underline font-semibold transition-colors">
                  Register new shop
                </Link>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center text-[11px] text-slate-500 flex items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-brand-400" />
          <span>ShopTrack POS & Khata Management • Multi-tenant Cloud Platform</span>
        </div>
      </div>
    </div>
  );
};
