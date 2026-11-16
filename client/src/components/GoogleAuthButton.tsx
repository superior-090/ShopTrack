import React, { useState } from 'react';
import { GoogleLogin, CredentialResponse } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { GoogleAuthResponse } from '../api';

interface GoogleAuthButtonProps {
  mode: 'login' | 'register';
  shopName?: string;
  phone?: string;
  address?: string;
  ownerName?: string;
  onSuccess?: (res: GoogleAuthResponse) => void;
  onError?: (msg: string) => void;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  mode,
  shopName,
  phone,
  address,
  ownerName,
  onSuccess,
  onError,
}) => {
  const { googleAuth } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [clientMissingWarning, setClientMissingWarning] = useState(false);

  const googleClientId =
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    '426231657780-j5c576c6u9aisg04cckk737a1vj3mi11.apps.googleusercontent.com';

  const handleSuccess = async (credentialResponse: CredentialResponse) => {
    if (!credentialResponse.credential) {
      onError?.('No credential returned by Google');
      return;
    }

    try {
      setIsLoading(true);
      const res = await googleAuth({
        credential: credentialResponse.credential,
        shopName,
        phone,
        address,
        ownerName,
      });

      if (onSuccess) {
        onSuccess(res);
        return;
      }

      if (res.isNewUser && res.googleUser) {
        // New user has no shop registered yet. Redirect to onboarding form with prefilled Google info!
        navigate('/register', { state: { googleUser: res.googleUser } });
      } else {
        // User logged in directly
        navigate('/');
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.error?.message ||
        err.message ||
        'Google Authentication failed. Please try again.';
      onError?.(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCustomClickWhenNotConfigured = () => {
    setClientMissingWarning(true);
    onError?.(
      'Google Client ID is not configured yet. Please set VITE_GOOGLE_CLIENT_ID in your environment variables.'
    );
  };

  return (
    <div className="w-full flex flex-col items-center">
      {googleClientId ? (
        <div className="w-full flex justify-center">
          <GoogleLogin
            onSuccess={handleSuccess}
            onError={() => onError?.('Google login was cancelled or failed.')}
            theme="filled_black"
            shape="pill"
            size="large"
            text={mode === 'register' ? 'signup_with' : 'signin_with'}
            width="100%"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={handleCustomClickWhenNotConfigured}
          className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-sm font-semibold transition-colors shadow-sm"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          {isLoading
            ? 'Connecting to Google...'
            : mode === 'register'
            ? 'Sign up with Google'
            : 'Sign in with Google'}
        </button>
      )}

      {clientMissingWarning && (
        <p className="mt-2 text-xs text-amber-400 text-center">
          Google OAuth is not configured yet. Add{' '}
          <code className="bg-slate-900 px-1 py-0.5 rounded text-amber-300">VITE_GOOGLE_CLIENT_ID</code> to your environment.
        </p>
      )}
    </div>
  );
};
