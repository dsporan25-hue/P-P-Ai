import type { QualityTier } from '../shared/types';
import {
  computeResizeDimensions,
  estimateBase64Bytes,
  getCompressionQuality,
  getTargetMaxDimension,
  validateImageFileMeta,
} from './imageMath';

export interface CompressedImagePayload {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  originalBytes: number;
  compressedBytes: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  wasCompressed: boolean;
  sourceName: string;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image.'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp',
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Canvas compression produced an empty result.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Compresses an uploaded image purely in browser memory without modifying or deleting the user's original file.
 */
export async function compressImageBlob(
  blob: Blob,
  sourceName: string,
  qualityTier: QualityTier
): Promise<CompressedImagePayload> {
  const metaCheck = validateImageFileMeta({ type: blob.type || 'image/jpeg', size: blob.size });
  if (!metaCheck.ok) {
    throw new Error(`${metaCheck.messageBn}|${metaCheck.messageEn}`);
  }

  const originalDataUrl = await readBlobAsDataUrl(blob);
  const img = await loadImageElement(originalDataUrl);
  const originalWidth = img.naturalWidth || img.width;
  const originalHeight = img.naturalHeight || img.height;

  const maxDim = getTargetMaxDimension(qualityTier);
  const target = computeResizeDimensions(originalWidth, originalHeight, maxDim);

  // Use JPEG for large opaque/photo inputs unless PNG/WebP is small to keep payload fast and crisp.
  const inputMime = (blob.type || 'image/jpeg').toLowerCase();
  const outputMime: 'image/jpeg' | 'image/png' | 'image/webp' =
    inputMime === 'image/png' && blob.size < 1.2 * 1024 * 1024
      ? 'image/png'
      : inputMime === 'image/webp'
      ? 'image/webp'
      : 'image/jpeg';

  const needsResize = target.width < originalWidth || target.height < originalHeight;
  const needsReencode = blob.size > 1.5 * 1024 * 1024;

  if (!needsResize && !needsReencode) {
    const base64 = originalDataUrl.slice(originalDataUrl.indexOf(',') + 1);
    const normalizedMime =
      inputMime === 'image/png' || inputMime === 'image/webp' ? inputMime : 'image/jpeg';
    return {
      dataUrl: originalDataUrl,
      base64,
      mimeType: normalizedMime,
      originalBytes: blob.size,
      compressedBytes: blob.size,
      originalWidth,
      originalHeight,
      width: originalWidth,
      height: originalHeight,
      wasCompressed: false,
      sourceName,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image compressor.');
  }

  if (outputMime === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, target.width, target.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, target.width, target.height);

  let encodedBlob = await canvasToBlob(canvas, outputMime, getCompressionQuality(qualityTier));
  // If still larger than 4.5MB after first pass, step down JPEG quality gracefully.
  if (encodedBlob.size > 4.5 * 1024 * 1024 && outputMime !== 'image/png') {
    encodedBlob = await canvasToBlob(canvas, 'image/jpeg', 0.74);
  }

  const compressedDataUrl = await readBlobAsDataUrl(encodedBlob);
  const base64 = compressedDataUrl.slice(compressedDataUrl.indexOf(',') + 1);

  return {
    dataUrl: compressedDataUrl,
    base64,
    mimeType: outputMime === 'image/png' || outputMime === 'image/webp' ? outputMime : 'image/jpeg',
    originalBytes: blob.size,
    compressedBytes: encodedBlob.size || estimateBase64Bytes(base64),
    originalWidth,
    originalHeight,
    width: target.width,
    height: target.height,
    wasCompressed: encodedBlob.size < blob.size || needsResize,
    sourceName,
  };
}

/**
 * Converts a data URL (e.g., from an AI edited result) back into a compressed payload
 * so "Edit Again" works seamlessly across multiple iterative edits.
 */
export async function dataUrlToCompressedPayload(
  dataUrl: string,
  sourceName: string,
  qualityTier: QualityTier
): Promise<CompressedImagePayload> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return compressImageBlob(blob, sourceName, qualityTier);
}

/**
 * Loads a bundled sample image URL into a CompressedImagePayload for one-tap trying.
 */
export async function sampleUrlToCompressedPayload(
  url: string,
  sourceName: string,
  qualityTier: QualityTier
): Promise<CompressedImagePayload> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Could not load sample image.');
  }
  const blob = await response.blob();
  return compressImageBlob(blob, sourceName, qualityTier);
}
