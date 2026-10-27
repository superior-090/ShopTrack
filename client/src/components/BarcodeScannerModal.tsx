import React, { useEffect, useRef, useState } from 'react';
import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
  Html5QrcodeCameraScanConfig,
} from 'html5-qrcode';
import { Camera, X, AlertCircle, RefreshCw, Zap } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (barcode: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
}) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const hasScannedRef = useRef(false);
  const isStoppingRef = useRef(false);

  // Keep latest callback references
  const onScanSuccessRef = useRef(onScanSuccess);
  onScanSuccessRef.current = onScanSuccess;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const stopScannerSafely = async (scanner: Html5Qrcode | null) => {
    if (!scanner || isStoppingRef.current) return;
    isStoppingRef.current = true;
    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
    } catch (err) {
      console.warn('Safe stop catch:', err);
    }
    try {
      scanner.clear();
    } catch {
      // Ignore clear error if DOM node was already altered
    }
    isStoppingRef.current = false;
  };

  const handleClose = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    await stopScannerSafely(scanner);
    onCloseRef.current();
  };

  const handleSuccessfulScan = async (decodedText: string) => {
    if (hasScannedRef.current) return;
    hasScannedRef.current = true;
    setLastScannedCode(decodedText);

    // Stop camera first before unmounting or calling parent
    const scanner = scannerRef.current;
    scannerRef.current = null;
    await stopScannerSafely(scanner);

    // Call success callback and close modal
    onScanSuccessRef.current(decodedText);
    onCloseRef.current();
  };

  useEffect(() => {
    if (!isOpen) return;

    hasScannedRef.current = false;
    isStoppingRef.current = false;
    setErrorMessage(null);
    setIsInitializing(true);
    setLastScannedCode(null);

    let isSubscribed = true;

    const startScanner = async () => {
      try {
        // Fast initial check for camera permission
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: 'environment' } },
            });
            stream.getTracks().forEach((track) => track.stop());
          } catch (permErr: any) {
            console.warn('getUserMedia check:', permErr);
          }
        }

        if (!isSubscribed) return;

        // Optimized formats focused on retail 1D barcodes and QR codes
        const html5QrCode = new Html5Qrcode('camera-scanner-reader', {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          useBarCodeDetectorIfSupported: true,
          verbose: false,
        });

        scannerRef.current = html5QrCode;

        // High performance scan config:
        // - 25 FPS for rapid frame analysis
        // - Wide rectangular scan box suitable for 1D retail barcodes
        const scanConfig: Html5QrcodeCameraScanConfig = {
          fps: 25,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const width = Math.min(Math.floor(viewfinderWidth * 0.9), 420);
            const height = Math.min(Math.floor(viewfinderHeight * 0.55), 220);
            return { width, height };
          },
          aspectRatio: 1.777778,
        };

        const devices = await Html5Qrcode.getCameras().catch(() => []);
        if (!isSubscribed) return;

        if (devices && devices.length > 0) {
          setCameras(devices);
          const backCam = devices.find(
            (d) =>
              d.label.toLowerCase().includes('back') ||
              d.label.toLowerCase().includes('rear') ||
              d.label.toLowerCase().includes('environment')
          );
          const targetCamId = backCam ? backCam.id : devices[0].id;
          setSelectedCameraId(targetCamId);

          await html5QrCode.start(
            targetCamId,
            scanConfig,
            (decodedText) => handleSuccessfulScan(decodedText),
            () => {} // Ignore per-frame decode failures for speed
          );
        } else {
          // Fallback to facingMode constraint if camera listing is restricted
          await html5QrCode.start(
            { facingMode: 'environment' },
            scanConfig,
            (decodedText) => handleSuccessfulScan(decodedText),
            () => {}
          );
        }

        if (isSubscribed) {
          setIsInitializing(false);
        }
      } catch (err: any) {
        if (!isSubscribed) return;
        setIsInitializing(false);
        setErrorMessage(
          'Camera access error: ' + (err.message || 'Permission denied or camera unavailable')
        );
      }
    };

    // Small delay to ensure the modal DOM element #camera-scanner-reader is mounted
    const timer = setTimeout(() => {
      startScanner();
    }, 50);

    return () => {
      isSubscribed = false;
      clearTimeout(timer);
      const scanner = scannerRef.current;
      scannerRef.current = null;
      stopScannerSafely(scanner);
    };
  }, [isOpen]);

  const handleCameraChange = async (newCamId: string) => {
    setSelectedCameraId(newCamId);
    if (!scannerRef.current) return;
    try {
      setIsInitializing(true);
      await stopScannerSafely(scannerRef.current);

      const html5QrCode = new Html5Qrcode('camera-scanner-reader', {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.QR_CODE,
        ],
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      scannerRef.current = html5QrCode;

      const scanConfig: Html5QrcodeCameraScanConfig = {
        fps: 25,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const width = Math.min(Math.floor(viewfinderWidth * 0.9), 420);
          const height = Math.min(Math.floor(viewfinderHeight * 0.55), 220);
          return { width, height };
        },
        aspectRatio: 1.777778,
      };

      await html5QrCode.start(
        newCamId,
        scanConfig,
        (decodedText) => handleSuccessfulScan(decodedText),
        () => {}
      );
      setIsInitializing(false);
    } catch (e: any) {
      setIsInitializing(false);
      setErrorMessage('Failed to switch camera: ' + (e.message || 'Error'));
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl text-white flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900/95">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-500/20 text-brand-400 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight text-white flex items-center gap-1.5">
                <span>Fast Barcode Scanner</span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/20 text-emerald-400">
                  <Zap className="w-2.5 h-2.5 mr-0.5" /> Ready
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">Align any 1D barcode or QR code</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewfinder area */}
        <div className="p-4 flex-1 flex flex-col justify-center">
          {errorMessage ? (
            <div className="p-4 bg-red-950/60 border border-red-800/80 rounded-xl text-red-200 text-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">Camera Notice</p>
                <p className="mt-1 leading-relaxed opacity-90">{errorMessage}</p>
                <button
                  onClick={() => {
                    setErrorMessage(null);
                    setIsInitializing(true);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-800 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative">
              {/* Camera DOM container */}
              <div
                id="camera-scanner-reader"
                className="w-full rounded-2xl overflow-hidden bg-black min-h-[260px] border border-slate-800 shadow-inner"
              ></div>

              {/* Scanned Flash Feedback */}
              {lastScannedCode && (
                <div className="absolute inset-0 bg-emerald-500/30 backdrop-blur-xs rounded-2xl flex items-center justify-center text-center p-4">
                  <div className="bg-slate-900/90 border border-emerald-500 text-white px-4 py-2.5 rounded-xl shadow-lg">
                    <p className="text-xs text-emerald-400 font-bold uppercase tracking-wider">Scanned!</p>
                    <p className="font-mono text-sm mt-0.5">{lastScannedCode}</p>
                  </div>
                </div>
              )}

              {/* Loading overlay while camera initializes */}
              {isInitializing && !lastScannedCode && (
                <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center text-slate-300">
                  <RefreshCw className="w-7 h-7 text-brand-400 animate-spin mb-2" />
                  <p className="text-xs font-semibold">Starting camera...</p>
                </div>
              )}

              {cameras.length > 1 && (
                <div className="mt-3">
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">
                    Camera Source:
                  </label>
                  <select
                    value={selectedCameraId}
                    onChange={(e) => handleCameraChange(e.target.value)}
                    className="w-full bg-slate-800 text-xs text-white rounded-xl px-3 py-2 border border-slate-700 focus:outline-none focus:border-brand-500"
                  >
                    {cameras.map((cam) => (
                      <option key={cam.id} value={cam.id}>
                        {cam.label || `Camera ${cam.id}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <p className="text-[11px] text-center text-slate-400 mt-3 font-medium">
                Hold product 10–20 cm away. Detection is instant & automatic.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">ShopTrack POS Hardware Engine</span>
          <button
            onClick={handleClose}
            className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
