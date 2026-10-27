import React from 'react';
import { X, Printer, QrCode } from 'lucide-react';
import { formatINR } from '../utils/formatters';

interface BarcodePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: any;
  shopName: string;
}

export const BarcodePrintModal: React.FC<BarcodePrintModalProps> = ({
  isOpen,
  onClose,
  item,
  shopName,
}) => {
  if (!isOpen || !item) return null;

  const codeToPrint = item.barcode || item.internal_code;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm print:p-0 print:bg-white"
    >
      <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl border border-slate-200 print:shadow-none print:border-none print:w-full">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-brand-600" />
            <h3 className="font-semibold text-slate-800 text-base">Print Price Tag / Label</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* The Printable Tag Sheet */}
        <div className="p-6 flex flex-col items-center text-center space-y-3">
          <div className="border-2 border-dashed border-slate-400 p-4 rounded-xl w-64 bg-slate-50/50 print:border-black print:bg-white">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 print:text-black">
              {shopName || 'ShopTrack'}
            </p>
            <p className="font-bold text-sm text-slate-900 mt-1 line-clamp-2 print:text-black">
              {item.name}
            </p>
            <p className="text-xl font-extrabold text-brand-700 mt-1.5 print:text-black">
              {formatINR(item.selling_rate)}
            </p>
            <p className="text-[10px] text-slate-500 font-medium">
              MRP incl. of all taxes / per {item.unit}
            </p>

            {/* Visual Barcode Graphic */}
            <div className="mt-3 bg-white p-2 border border-slate-300 rounded inline-block">
              <div className="flex items-center justify-center gap-0.5 h-10 w-44 px-2">
                {/* Generate simulated authentic barcode stripes based on code string */}
                {codeToPrint.split('').map((char: string, i: number) => {
                  const width = (char.charCodeAt(0) % 3) + 1;
                  return (
                    <div
                      key={i}
                      className="bg-black h-full"
                      style={{ width: `${width * 2}px`, marginRight: `${(i % 2) + 1}px` }}
                    />
                  );
                })}
              </div>
              <p className="text-xs font-mono font-bold tracking-widest text-slate-900 mt-1">
                {codeToPrint}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500 print:hidden">
            Standard 50mm x 35mm adhesive sticker preview.
          </p>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 print:hidden">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
          >
            Close
          </button>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Label
          </button>
        </div>
      </div>
    </div>
  );
};
