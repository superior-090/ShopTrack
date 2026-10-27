import React, { useEffect, useState } from 'react';
import { Camera, ShieldAlert, RefreshCw, Settings, ChevronRight } from 'lucide-react';

type PermState = 'checking' | 'prompt' | 'granted' | 'denied';

export const PermissionBanner: React.FC = () => {
  const [permState, setPermState] = useState<PermState>('checking');
  const [showGuide, setShowGuide] = useState(false);

  const requestCamera = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermState('denied');
        setShowGuide(true);
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      // Permission granted! Stop the stream immediately.
      stream.getTracks().forEach((track) => track.stop());
      setPermState('granted');
      setShowGuide(false);
    } catch (err: any) {
      console.warn('Camera permission request failed:', err.name, err.message);
      setPermState('denied');
      setShowGuide(true);
    }
  };

  // Immediately request camera on mount to trigger the native popup
  useEffect(() => {
    requestCamera();
  }, []);

  // If granted, render nothing
  if (permState === 'granted' || permState === 'checking') return null;

  // Full-screen overlay guide when denied
  if (showGuide) {
    return (
      <div className="fixed inset-0 z-[9999] bg-slate-900/95 backdrop-blur-md flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-fadeIn">
          {/* Header */}
          <div className="bg-gradient-to-r from-red-500 to-orange-500 px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-8 h-8 shrink-0" />
              <div>
                <h2 className="text-lg font-bold">Camera is Blocked</h2>
                <p className="text-sm text-white/80 mt-0.5">
                  Your phone is blocking camera access for Chrome. Follow these steps to fix it:
                </p>
              </div>
            </div>
          </div>

          {/* Steps */}
          <div className="px-6 py-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">1</div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Open Android Settings</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Long-press the <strong>Chrome</strong> app icon → tap <strong>"App info"</strong> (ⓘ)
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">2</div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Tap "Permissions"</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Find <strong>Camera</strong> in the list
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">3</div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Change to "Allow"</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select <strong>"Allow only while using the app"</strong>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">4</div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Come back here & tap the button below</p>
              </div>
            </div>
          </div>

          {/* Also: Site-level fix */}
          <div className="px-6 pb-3">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
              <p className="font-semibold flex items-center gap-1">
                <Settings className="w-3.5 h-3.5" /> Also check Chrome site settings:
              </p>
              <p className="mt-1">
                Tap the <strong>lock icon 🔒</strong> in the address bar → <strong>Permissions</strong> → set Camera to <strong>"Allow"</strong>
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="px-6 pb-6 pt-2 flex flex-col gap-2">
            <button
              onClick={requestCamera}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-brand-600 hover:bg-brand-700 active:scale-[0.98] text-white font-semibold rounded-xl shadow-lg transition-all"
            >
              <RefreshCw className="w-4 h-4" />
              I've Enabled It — Try Again
            </button>
            <button
              onClick={() => setShowGuide(false)}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-600 py-2 transition-colors"
            >
              Skip for now
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
