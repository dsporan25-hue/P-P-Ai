import React from 'react';
import {
  AlertCircle,
  Bookmark,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Share2,
} from 'lucide-react';
import type { CopyBundle, Language } from '../i18n/copy';
import type { AIImageResult, EditModeId } from '../shared/types';
import type { CompressedImagePayload } from '../utils/imageCompression';
import { formatDuration, formatFileSize } from '../utils/imageMath';

interface PreviewCanvasProps {
  copy: CopyBundle;
  language: Language;
  modeId: EditModeId;
  requiresImage: boolean;
  sourceImage: CompressedImagePayload | null;
  result: AIImageResult | null;
  resultDimensions: { width: number; height: number } | null;
  isProcessing: boolean;
  processingPhase: 'uploading' | 'ai';
  elapsedMs: number;
  error: { messageBn: string; messageEn: string; retryable: boolean } | null;
  actionNotice: { ok: boolean; text: string } | null;
  onCancel: () => void;
  onRetry: () => void;
  onOpenFullscreen: () => void;
  onDownload: () => void;
  onSaveGallery: () => void;
  onShare: () => void;
  onEditAgain: () => void;
  onStartNew: () => void;
  onResultImageLoad: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  copy,
  language,
  requiresImage,
  sourceImage,
  result,
  resultDimensions,
  isProcessing,
  processingPhase,
  elapsedMs,
  error,
  actionNotice,
  onCancel,
  onRetry,
  onOpenFullscreen,
  onDownload,
  onSaveGallery,
  onShare,
  onEditAgain,
  onStartNew,
  onResultImageLoad,
}) => {
  const errorText = error ? (language === 'bn' ? error.messageBn : error.messageEn) : '';

  return (
    <div className="flex flex-col rounded-2xl border border-[#E2E6EC] bg-[#FFFFFF] overflow-hidden">
      {/* Main stage area */}
      <div className="relative flex min-h-[340px] sm:min-h-[440px] lg:min-h-[540px] lg:max-h-[calc(100dvh-10rem)] items-center justify-center bg-[#F1F3F6] p-4 sm:p-6">
        {isProcessing ? (
          <div className="flex max-w-sm flex-col items-center text-center gap-4 py-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFFFF] border border-[#E2E6EC] shadow-xs">
              <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#111318]">{copy.processingTitle}</h3>
              <p className="mt-1 text-sm text-[#4B5563]">
                {processingPhase === 'uploading' ? copy.processingUpload : copy.processingAi}
              </p>
              <p className="mt-2 font-mono text-xs text-[#6B7280] tabular-nums">
                {formatDuration(elapsedMs)}
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#D1D5DB] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
            >
              {copy.cancelProcessing}
            </button>
          </div>
        ) : result ? (
          /* Result state: shows ONLY the newly edited image (no Before/After comparison) */
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenFullscreen}
              aria-label={copy.fullscreenBtn}
              className="group relative max-h-[540px] w-full flex items-center justify-center overflow-hidden rounded-xl bg-[#E9ECF1] cursor-zoom-in"
            >
              <img
                src={result.imageDataUrl}
                alt={copy.resultHeading}
                onLoad={onResultImageLoad}
                referrerPolicy="no-referrer"
                className="max-h-[520px] w-auto max-w-full object-contain"
              />
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-[#111318]/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-opacity group-hover:bg-[#111318]">
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.fullscreenBtn}</span>
              </span>
            </button>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex max-w-md flex-col items-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-center"
          >
            <AlertCircle className="h-8 w-8 text-[#DC2626]" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold text-[#991B1B]">{copy.errorHeading}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#7F1D1D]">{errorText}</p>
            {error.retryable ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#111318] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>{copy.retryBtn}</span>
              </button>
            ) : null}
          </div>
        ) : requiresImage && sourceImage ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <div className="max-h-[520px] w-full flex items-center justify-center overflow-hidden rounded-xl bg-[#E9ECF1]">
              <img
                src={sourceImage.dataUrl}
                alt={sourceImage.sourceName}
                referrerPolicy="no-referrer"
                className="max-h-[500px] w-auto max-w-full object-contain"
              />
            </div>
            <p className="font-mono text-xs text-[#6B7280] tabular-nums">
              {sourceImage.width}×{sourceImage.height} · {formatFileSize(sourceImage.compressedBytes)}
            </p>
          </div>
        ) : (
          <div className="flex max-w-sm flex-col items-center text-center gap-3 py-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFFFF] border border-[#E2E6EC] text-[#6B7280]">
              <ImageIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#111318]">
              {requiresImage ? copy.emptyPreviewTitle : copy.emptyGenerateTitle}
            </h3>
            <p className="text-sm leading-relaxed text-[#6B7280]">
              {requiresImage ? copy.emptyPreviewDesc : copy.emptyGenerateDesc}
            </p>
          </div>
        )}
      </div>

      {/* Result metadata & 4 real action buttons */}
      {result && !isProcessing ? (
        <div className="border-t border-[#E2E6EC] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#111318]">{copy.resultHeading}</h3>
              <p className="mt-0.5 font-mono text-xs text-[#6B7280] tabular-nums">
                {result.requestedSizeLabel}
                {resultDimensions ? ` · ${resultDimensions.width}×${resultDimensions.height}` : ''}
                {` · ${formatDuration(result.durationMs)}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onStartNew}
              className="text-xs font-medium text-[#6B7280] hover:text-[#111318] hover:underline cursor-pointer whitespace-nowrap"
            >
              {copy.newProjectBtn}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{copy.downloadBtn}</span>
            </button>
            <button
              type="button"
              onClick={onSaveGallery}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D1D5DB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-semibold text-[#111318] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
            >
              <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{copy.saveGalleryBtn}</span>
            </button>
            <button
              type="button"
              onClick={onShare}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D1D5DB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-semibold text-[#111318] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{copy.shareBtn}</span>
            </button>
            <button
              type="button"
              onClick={onEditAgain}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#111318] bg-[#111318] px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-[#374151] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{copy.editAgainBtn}</span>
            </button>
          </div>

          {actionNotice ? (
            <p
              role="status"
              className={`text-xs font-medium ${
                actionNotice.ok ? 'text-[#15803D]' : 'text-[#B45309]'
              }`}
            >
              {actionNotice.text}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
