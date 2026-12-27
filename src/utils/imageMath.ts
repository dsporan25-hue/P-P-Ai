import {
  ALLOWED_MIME_TYPES,
  type EditModeId,
  type QualityTier,
} from '../shared/types';

export interface Dimensions {
  width: number;
  height: number;
}

export const MAX_SOURCE_FILE_BYTES = 25 * 1024 * 1024; // 25MB hard guard before client compression

export function getTargetMaxDimension(quality: QualityTier): number {
  return quality === 'hd' ? 2048 : 1440;
}

export function getCompressionQuality(quality: QualityTier): number {
  return quality === 'hd' ? 0.92 : 0.84;
}

export function computeResizeDimensions(
  originalWidth: number,
  originalHeight: number,
  maxDimension: number
): Dimensions {
  if (originalWidth <= 0 || originalHeight <= 0 || maxDimension <= 0) {
    return { width: 1, height: 1 };
  }

  const longest = Math.max(originalWidth, originalHeight);
  if (longest <= maxDimension) {
    return {
      width: Math.round(originalWidth),
      height: Math.round(originalHeight),
    };
  }

  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(originalWidth * scale)),
    height: Math.max(1, Math.round(originalHeight * scale)),
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 2 : 1)} MB`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0.0s';
  return `${(ms / 1000).toFixed(1)}s`;
}

export function validateImageFileMeta(file: { type: string; size: number }):
  | { ok: true }
  | { ok: false; messageBn: string; messageEn: string } {
  const mime = (file.type || '').toLowerCase();
  const isAllowed = (ALLOWED_MIME_TYPES as readonly string[]).includes(mime);
  if (!isAllowed) {
    return {
      ok: false,
      messageBn: 'অনুগ্রহ করে শুধুমাত্র JPG, PNG অথবা WebP ছবি নির্বাচন করুন।',
      messageEn: 'Please choose a JPG, PNG, or WebP image file.',
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      messageBn: 'নির্বাচিত ছবিটি খালি বা পড়া যাচ্ছে না।',
      messageEn: 'The selected image file is empty or unreadable.',
    };
  }

  if (file.size > MAX_SOURCE_FILE_BYTES) {
    return {
      ok: false,
      messageBn: 'ছবিটি ২৫ MB-এর বেশি বড়। অনুগ্রহ করে ছোট আকারের ছবি আপলোড করুন।',
      messageEn: 'This file exceeds 25 MB. Please upload a smaller image.',
    };
  }

  return { ok: true };
}

export function extensionForMimeType(mimeType: string): string {
  const normalized = (mimeType || '').toLowerCase();
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'jpg';
  if (normalized === 'image/webp') return 'webp';
  return 'png';
}

export function buildOutputFilename(
  mode: EditModeId,
  quality: QualityTier,
  mimeType: string,
  timestamp = Date.now()
): string {
  const ext = extensionForMimeType(mimeType);
  const safeMode = mode.replace(/[^a-z0-9_-]/gi, '-').toLowerCase();
  const d = new Date(timestamp);
  const stamp = [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
    '-',
    String(d.getHours()).padStart(2, '0'),
    String(d.getMinutes()).padStart(2, '0'),
    String(d.getSeconds()).padStart(2, '0'),
  ].join('');
  return `service-assistant-${safeMode}-${quality}-${stamp}.${ext}`;
}

export function estimateBase64Bytes(base64: string): number {
  const clean = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}
