export type EditModeId =
  | 'background'
  | 'enhance'
  | 'remove_object'
  | 'clothing'
  | 'style'
  | 'restore'
  | 'generate';

export type QualityTier = 'normal' | 'hd';

export type AspectRatioOption = '1:1' | '4:3' | '3:4' | '16:9' | '9:16';

export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'API_KEY_MISSING'
  | 'API_KEY_INVALID'
  | 'PERMISSION_DENIED'
  | 'BILLING_REQUIRED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'CONTENT_BLOCKED'
  | 'NETWORK_ERROR'
  | 'PROVIDER_ERROR';

export interface ProviderCapabilities {
  providerId: string;
  providerLabel: string;
  configured: boolean;
  normal: {
    modelId: string;
    label: string;
    maxOutputDescription: string;
    supportsAspectRatio: boolean;
  };
  hd: {
    modelId: string;
    label: string;
    maxOutputDescription: string;
    supportsAspectRatio: boolean;
    supportsCustomSize: boolean;
    imageSize: '2K';
  };
  honestNoteBn: string;
  honestNoteEn: string;
  supportedMimeTypes: string[];
  maxUploadBytes: number;
}

export interface EditImageRequest {
  mode: Exclude<EditModeId, 'generate'>;
  prompt: string;
  quality: QualityTier;
  imageDataBase64: string;
  mimeType: string;
}

export interface GenerateImageRequest {
  prompt: string;
  quality: QualityTier;
  aspectRatio: AspectRatioOption;
}

export interface AIImageResult {
  imageDataUrl: string;
  mimeType: string;
  qualityApplied: QualityTier;
  modelUsed: string;
  providerId: string;
  requestedSizeLabel: string;
  durationMs: number;
  width?: number;
  height?: number;
  note?: string;
}

export interface APIErrorPayload {
  error: {
    code: AppErrorCode;
    message: string;
    messageBn: string;
    retryable: boolean;
    status: number;
  };
}

export const EDIT_MODES: EditModeId[] = [
  'background',
  'enhance',
  'remove_object',
  'clothing',
  'style',
  'restore',
  'generate',
];

export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const ALLOWED_ASPECT_RATIOS: AspectRatioOption[] = [
  '1:1',
  '4:3',
  '3:4',
  '16:9',
  '9:16',
];

export const MAX_IMAGE_BASE64_BYTES = 10 * 1024 * 1024; // ~7.5MB binary after compression
export const MAX_PROMPT_LENGTH = 1500;
