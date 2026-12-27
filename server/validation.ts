import {
  ALLOWED_ASPECT_RATIOS,
  ALLOWED_MIME_TYPES,
  MAX_IMAGE_BASE64_BYTES,
  MAX_PROMPT_LENGTH,
  type AppErrorCode,
  type AspectRatioOption,
  type EditImageRequest,
  type EditModeId,
  type GenerateImageRequest,
  type QualityTier,
} from '../src/shared/types';

export interface ValidationFailure {
  ok: false;
  code: AppErrorCode;
  status: number;
  message: string;
  messageBn: string;
}

export interface ValidationSuccess<T> {
  ok: true;
  data: T;
}

const EDIT_ONLY_MODES: Array<Exclude<EditModeId, 'generate'>> = [
  'background',
  'enhance',
  'remove_object',
  'clothing',
  'style',
  'restore',
];

function isQualityTier(value: unknown): value is QualityTier {
  return value === 'normal' || value === 'hd';
}

function isAspectRatio(value: unknown): value is AspectRatioOption {
  return typeof value === 'string' && ALLOWED_ASPECT_RATIOS.includes(value as AspectRatioOption);
}

function isAllowedMimeType(value: unknown): value is (typeof ALLOWED_MIME_TYPES)[number] {
  return (
    typeof value === 'string' &&
    (ALLOWED_MIME_TYPES as readonly string[]).includes(value.toLowerCase())
  );
}

function cleanBase64(raw: string): string {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).replace(/\s+/g, '');
  }
  return trimmed.replace(/\s+/g, '');
}

function isPlausibleBase64(str: string): boolean {
  if (str.length < 32) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(str);
}

export function validateEditRequest(body: unknown): ValidationSuccess<EditImageRequest> | ValidationFailure {
  if (!body || typeof body !== 'object') {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Invalid request payload.',
      messageBn: 'অনুরোধের তথ্য সঠিক নয়।',
    };
  }

  const record = body as Record<string, unknown>;
  const mode = record.mode;
  const prompt = typeof record.prompt === 'string' ? record.prompt.trim() : '';
  const quality = record.quality;
  const mimeType = typeof record.mimeType === 'string' ? record.mimeType.trim().toLowerCase() : '';
  const rawImage = typeof record.imageDataBase64 === 'string' ? record.imageDataBase64 : '';

  if (typeof mode !== 'string' || !EDIT_ONLY_MODES.includes(mode as Exclude<EditModeId, 'generate'>)) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Please select a valid photo editing mode.',
      messageBn: 'অনুগ্রহ করে একটি সঠিক এডিটিং মোড নির্বাচন করুন।',
    };
  }

  if (!isQualityTier(quality)) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Please select Normal Quality or HD Quality.',
      messageBn: 'অনুগ্রহ করে Normal Quality অথবা HD Quality নির্বাচন করুন।',
    };
  }

  if (!prompt || prompt.length < 2) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Please write clear instructions describing how to edit the image.',
      messageBn: 'ছবিতে কী পরিবর্তন চান তা স্পষ্টভাবে লিখুন।',
    };
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: `Instructions must be under ${MAX_PROMPT_LENGTH} characters.`,
      messageBn: `নির্দেশনা ${MAX_PROMPT_LENGTH} অক্ষরের মধ্যে হতে হবে।`,
    };
  }

  if (!isAllowedMimeType(mimeType)) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Supported formats: JPG, PNG, and WebP.',
      messageBn: 'শুধুমাত্র JPG, PNG এবং WebP ছবি সমর্থিত।',
    };
  }

  const imageDataBase64 = cleanBase64(rawImage);
  if (!isPlausibleBase64(imageDataBase64)) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'The uploaded image data appears empty or corrupted.',
      messageBn: 'আপলোড করা ছবির তথ্য অসম্পূর্ণ বা নষ্ট মনে হচ্ছে।',
    };
  }

  if (Buffer.byteLength(imageDataBase64, 'utf8') > MAX_IMAGE_BASE64_BYTES) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 413,
      message: 'The image is too large even after compression. Please select a smaller photo.',
      messageBn: 'কম্প্রেস করার পরেও ছবিটি অনেক বড়। অনুগ্রহ করে ছোট ছবি নির্বাচন করুন।',
    };
  }

  return {
    ok: true,
    data: {
      mode: mode as Exclude<EditModeId, 'generate'>,
      prompt,
      quality,
      imageDataBase64,
      mimeType,
    },
  };
}

export function validateGenerateRequest(
  body: unknown
): ValidationSuccess<GenerateImageRequest> | ValidationFailure {
  if (!body || typeof body !== 'object') {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Invalid request payload.',
      messageBn: 'অনুরোধের তথ্য সঠিক নয়।',
    };
  }

  const record = body as Record<string, unknown>;
  const prompt = typeof record.prompt === 'string' ? record.prompt.trim() : '';
  const quality = record.quality;
  const aspectRatio = record.aspectRatio ?? '1:1';

  if (!isQualityTier(quality)) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Please select Normal Quality or HD Quality.',
      messageBn: 'অনুগ্রহ করে Normal Quality অথবা HD Quality নির্বাচন করুন।',
    };
  }

  if (!isAspectRatio(aspectRatio)) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Please choose a supported aspect ratio.',
      messageBn: 'সঠিক ছবির অনুপাত (Aspect Ratio) নির্বাচন করুন।',
    };
  }

  if (!prompt || prompt.length < 3) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Please describe the image you want to create.',
      messageBn: 'আপনি কেমন ছবি তৈরি করতে চান তা লিখুন।',
    };
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      status: 400,
      message: `Description must be under ${MAX_PROMPT_LENGTH} characters.`,
      messageBn: `বর্ণনা ${MAX_PROMPT_LENGTH} অক্ষরের মধ্যে হতে হবে।`,
    };
  }

  return {
    ok: true,
    data: {
      prompt,
      quality,
      aspectRatio,
    },
  };
}
