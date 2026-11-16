import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Store, Phone, User, Mail, MapPin, ShieldCheck, CheckCircle2, ArrowRight, RefreshCw } from 'lucide-react';
import { GoogleAuthButton } from '../components/GoogleAuthButton';

interface PendingGoogleUser {
  email: string;
  name: string;
  googleId: string;
  avatarUrl?: string | null;
  credential: string;
}

export const RegisterPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { googleAuth } = useAuth();

  // 1. Retrieve Google profile from navigation state or sessionStorage
  const [googleUser, setGoogleUser] = useState<PendingGoogleUser | null>(() => {
    const fromState = (location.state as any)?.googleUser as PendingGoogleUser | undefined;
    if (fromState?.credential) {
      sessionStorage.setItem('shoptrack_pending_google_user', JSON.stringify(fromState));
      return fromState;
    }
    const cached = sessionStorage.getItem('shoptrack_pending_google_user');
    return cached ? JSON.parse(cached) : null;
  });

  // 2. Form state (prefilled from Google where applicable)
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [ownerName, setOwnerName] = useState(() => googleUser?.name || '');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Keep ownerName updated if googleUser arrives
  useEffect(() => {
    if (googleUser?.name && !ownerName) {
      setOwnerName(googleUser.name);
    }
  }, [googleUser]);

  const handleSwitchAccount = () => {
    sessionStorage.removeItem('shoptrack_pending_google_user');
    setGoogleUser(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleUser?.credential) {
      setError('Please authenticate with Google first before creating your shop.');
      return;
    }

    if (!shopName.trim()) {
      setError('Shop name is required.');
      return;
    }

    if (!phone.trim()) {
      setError('Shop contact phone is required.');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const res = await googleAuth({
        credential: googleUser.credential,
        shopName: shopName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ownerName: ownerName.trim() || googleUser.name,
      });

      if (!res.isNewUser) {
        sessionStorage.removeItem('shoptrack_pending_google_user');
        navigate('/');
      } else {
        setError('Failed to initialize shop profile. Please try again.');
      }
    } catch (err: any) {
      const serverMsg = err.response?.data?.error?.message || err.response?.data?.message;
      if (serverMsg) {
        setError(serverMsg);
      } else if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
        setError('Network Error: Cannot connect to the backend server. Please verify your backend is running.');
      } else {
        setError(err.message || 'Shop registration failed.');
      }
    } finally {
      setIsLoading(false);
    }
  };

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
            <p className="text-xs text-brand-400 font-medium">New Shop Onboarding</p>
          </div>
        </div>
        <h2 className="mt-6 text-center text-xl font-bold tracking-tight text-slate-100">
          {googleUser ? 'Configure Your Shop Details' : 'Register Your Shop with Google'}
        </h2>
        <p className="mt-1 text-center text-xs text-slate-400">
          {googleUser
            ? 'Complete your shop identity to start billing and inventory tracking'
            : 'Secure single sign-on with Google is required to get started'}
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-lg relative z-10 px-4">
        <div className="bg-slate-800/90 border border-slate-700/80 backdrop-blur-md py-8 px-6 shadow-2xl rounded-2xl sm:px-10">
          {error && (
            <div className="mb-5 p-3.5 bg-red-950/70 border border-red-800 text-red-200 text-xs rounded-xl flex items-start gap-2">
              <span className="font-medium">{error}</span>
            </div>
          )}

          {!googleUser ? (
            /* Step 1: User needs to connect Google account first */
            <div className="space-y-6">
              <div className="bg-slate-900/60 border border-slate-700/70 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-brand-400 shrink-0" />
                  <span>Step 1: Sign Up with Google</span>
                </div>
                <p className="text-xs text-slate-400">
                  ShopTrack requires Google OAuth for shop owner accounts. Connect your Google account below to prefill your owner details and set up your shop.
                </p>
              </div>

              <div className="py-2">
                <GoogleAuthButton
                  mode="register"
                  onSuccess={(res) => {
                    if (res.isNewUser && res.googleUser) {
                      sessionStorage.setItem(
                        'shoptrack_pending_google_user',
                        JSON.stringify(res.googleUser)
                      );
                      setGoogleUser(res.googleUser);
                      setOwnerName(res.googleUser.name);
                    } else {
                      navigate('/');
                    }
                  }}
                  onError={(msg) => setError(msg)}
                />
              </div>

              <div className="pt-2 border-t border-slate-700/60 text-center">
                <p className="text-xs text-slate-400">
                  Already have a registered shop?{' '}
                  <Link to="/login" className="text-brand-400 hover:text-brand-300 underline font-semibold transition-colors">
                    Sign in here
                  </Link>
                </p>
              </div>
            </div>
          ) : (
            /* Step 2: Google profile verified -> Fill out Shop Details */
            <form className="space-y-4" onSubmit={handleSubmit}>
              {/* Verified Google Account Banner */}
              <div className="bg-slate-900/80 border border-brand-500/30 rounded-xl p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {googleUser.avatarUrl ? (
                    <img
                      src={googleUser.avatarUrl}
                      alt={googleUser.name}
                      className="w-10 h-10 rounded-full border border-brand-400/50 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-brand-500/20 text-brand-300 border border-brand-500/30 flex items-center justify-center font-bold text-sm">
                      {googleUser.name?.charAt(0) || 'U'}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">{googleUser.name}</span>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Verified
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 block">{googleUser.email}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="text-[11px] text-slate-400 hover:text-slate-200 underline flex items-center gap-1"
                  title="Switch Google account"
                >
                  <RefreshCw className="w-3 h-3" />
                  Switch
                </button>
              </div>

              {/* Shop Details Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Shop Name <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g. Balaji Provision Store"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Shop Phone <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98220 12345"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Shop Address (Optional, for receipts)
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Shop No. 4, Market Yard, City"
                    className="w-full pl-9 pr-3 py-2 bg-slate-900/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Owner Name <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Ramesh Gupta"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Google Email (Verified)
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="email"
                      disabled
                      value={googleUser.email}
                      className="w-full pl-9 pr-3 py-2 bg-slate-900/40 border border-slate-700/60 rounded-xl text-slate-400 text-sm cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex justify-center items-center gap-2 py-2.5 px-4 rounded-xl shadow-lg text-sm font-bold text-slate-950 bg-gradient-to-r from-brand-400 to-brand-500 hover:from-brand-300 hover:to-brand-400 transition-all disabled:opacity-50"
                >
                  <span>{isLoading ? 'Creating Your Shop...' : 'Create Shop & Launch'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="pt-2 text-center">
                <p className="text-xs text-slate-400">
                  Already have an account?{' '}
                  <Link to="/login" className="text-brand-400 hover:text-brand-300 underline font-semibold transition-colors">
                    Sign in here
                  </Link>
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
