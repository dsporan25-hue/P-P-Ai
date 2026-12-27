import React, { useEffect, useState } from 'react';
import { Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { CopyBundle } from '../i18n/copy';

interface FullscreenViewerProps {
  open: boolean;
  imageUrl: string;
  altText: string;
  copy: CopyBundle;
  onClose: () => void;
  onDownload: () => void;
}

export const FullscreenViewer: React.FC<FullscreenViewerProps> = ({
  open,
  imageUrl,
  altText,
  copy,
  onClose,
  onDownload,
}) => {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!open) {
      setZoomed(false);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.fullscreenBtn}
      className="fixed inset-0 z-50 flex flex-col bg-[#0B0D11]/95 backdrop-blur-sm"
    >
      <div className="flex h-14 items-center justify-between gap-4 border-b border-white/10 px-4 sm:px-6">
        <span className="truncate text-sm font-semibold text-white">{altText}</span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.downloadBtn}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeFullscreen}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div
        className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <img
          src={imageUrl}
          alt={altText}
          onClick={() => setZoomed((z) => !z)}
          referrerPolicy="no-referrer"
          className={`transition-transform duration-200 select-none ${
            zoomed
              ? 'max-w-none w-[150%] sm:w-[135%] cursor-zoom-out'
              : 'max-h-full max-w-full object-contain cursor-zoom-in'
          }`}
        />
      </div>
    </div>
  );
};
