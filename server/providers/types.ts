import type {
  AIImageResult,
  AppErrorCode,
  EditImageRequest,
  GenerateImageRequest,
  ProviderCapabilities,
} from '../../src/shared/types';

export class AIProviderError extends Error {
  public readonly code: AppErrorCode;
  public readonly status: number;
  public readonly messageBn: string;
  public readonly retryable: boolean;

  constructor(params: {
    code: AppErrorCode;
    status: number;
    message: string;
    messageBn: string;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = 'AIProviderError';
    this.code = params.code;
    this.status = params.status;
    this.messageBn = params.messageBn;
    this.retryable = Boolean(params.retryable);
  }
}

export interface ImageAIProvider {
  readonly id: string;
  readonly label: string;
  getCapabilities(): ProviderCapabilities;
  editImage(request: EditImageRequest, signal?: AbortSignal): Promise<AIImageResult>;
  generateImage(request: GenerateImageRequest, signal?: AbortSignal): Promise<AIImageResult>;
}
