import React, { useRef, useState } from 'react';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { SAMPLE_IMAGES, type EditingModeConfig } from '../data/editingModes';
import type { CopyBundle, Language } from '../i18n/copy';
import type { CompressedImagePayload } from '../utils/imageCompression';
import { formatFileSize } from '../utils/imageMath';

interface ImageUploaderProps {
  copy: CopyBundle;
  language: Language;
  activeMode: EditingModeConfig;
  image: CompressedImagePayload | null;
  isCompressing: boolean;
  disabled?: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileSelected: (file: File) => void;
  onSelectSample: (url: string, label: string) => void;
  onClearImage: () => void;
}

const SAMPLE_LIST = [
  {
    id: 'portrait',
    url: SAMPLE_IMAGES.portrait,
    labelBn: 'পোর্ট্রেট',
    labelEn: 'Portrait',
  },
  {
    id: 'courtyard',
    url: SAMPLE_IMAGES.courtyard,
    labelBn: 'কফি কাপ দৃশ্য',
    labelEn: 'Courtyard cup',
  },
  {
    id: 'vintage',
    url: SAMPLE_IMAGES.vintage,
    labelBn: 'পুরোনো ছবি',
    labelEn: 'Vintage photo',
  },
] as const;

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  copy,
  language,
  image,
  isCompressing,
  disabled,
  fileInputRef,
  onFileSelected,
  onSelectSample,
  onClearImage,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    // Reset value so picking the same file again still triggers onChange
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    if (disabled || isCompressing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        className="sr-only"
        aria-label={copy.uploadButton}
      />

      {!image ? (
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            dragDepth.current += 1;
            setIsDragging(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            e.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (dragDepth.current === 0) setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
            isDragging
              ? 'border-[#1D4ED8] bg-[#EFF6FF]'
              : 'border-[#CBD2DC] bg-[#F9FAFB]'
          }`}
        >
          {isCompressing ? (
            <div className="flex flex-col items-center justify-center gap-2 py-4 text-sm text-[#4B5563]">
              <Loader2 className="h-5 w-5 animate-spin text-[#1D4ED8]" aria-hidden="true" />
              <span>{copy.compressing}</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFFFFF] border border-[#E2E6EC] text-[#111318]">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#111318]">{copy.uploadTitle}</p>
                <p className="mt-0.5 text-xs text-[#6B7280]">{copy.uploadHint}</p>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#FFFFFF] border border-[#D1D5DB] px-4 py-2 text-sm font-semibold text-[#111318] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-50"
              >
                {copy.uploadButton}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-3">
          <div className="flex items-center gap-3">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#ECEFF3]">
              <img
                src={image.dataUrl}
                alt={image.sourceName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#111318]">{image.sourceName}</p>
              <p className="mt-0.5 font-mono text-xs text-[#6B7280] tabular-nums">
                {image.wasCompressed
                  ? `${formatFileSize(image.originalBytes)} → ${formatFileSize(image.compressedBytes)}`
                  : formatFileSize(image.compressedBytes)}{' '}
                · {image.width}×{image.height}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  disabled={disabled || isCompressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {copy.changePhoto}
                </button>
                <span aria-hidden="true" className="text-[#CBD2DC]">·</span>
                <button
                  type="button"
                  disabled={disabled || isCompressing}
                  onClick={onClearImage}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#DC2626] cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>{copy.removePhoto}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sample shortcuts so users can test quickly without picking a personal photo */}
      <div className="pt-1">
        <p className="text-xs text-[#6B7280] mb-2">{copy.sampleLabel}</p>
        <div className="grid grid-cols-3 gap-2">
          {SAMPLE_LIST.map((sample) => {
            const label = language === 'bn' ? sample.labelBn : sample.labelEn;
            const isSelected = image?.sourceName === `${label}.jpg`;
            return (
              <button
                key={sample.id}
                type="button"
                disabled={disabled || isCompressing}
                onClick={() => onSelectSample(sample.url, `${label}.jpg`)}
                className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                  isSelected
                    ? 'border-[#1D4ED8]'
                    : 'border-[#E2E6EC] hover:border-[#9CA3AF]'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#ECEFF3]">
                  <img
                    src={sample.url}
                    alt={label}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <span className="px-2 py-1.5 text-[11px] font-medium text-[#374151] truncate">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
