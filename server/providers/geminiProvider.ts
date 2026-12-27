import { GoogleGenAI } from '@google/genai';
import {
  ALLOWED_MIME_TYPES,
  MAX_IMAGE_BASE64_BYTES,
  type AIImageResult,
  type EditImageRequest,
  type EditModeId,
  type GenerateImageRequest,
  type ProviderCapabilities,
  type QualityTier,
} from '../../src/shared/types';
import { AIProviderError, type ImageAIProvider } from './types';

const NORMAL_MODEL = 'gemini-3.1-flash-lite-image';
const HD_MODEL = 'gemini-nano-banana-3';
const REQUEST_TIMEOUT_MS = 90_000;

const MODE_DIRECTIVES: Record<Exclude<EditModeId, 'generate'>, string> = {
  background:
    'Task: Change or replace the background cleanly according to the user instruction. Preserve the main subject identity, hair edges, hands, natural lighting, shadows, and realistic perspective.',
  enhance:
    'Task: Enhance overall photo quality according to the user instruction. Improve sharpness, exposure balance, natural color clarity, and fine texture while keeping the subject authentic and avoiding artificial smoothing.',
  remove_object:
    'Task: Remove the unwanted object(s) or distraction(s) described by the user. Inpaint the cleared region seamlessly to match surrounding textures, perspective, and lighting. Keep everything else intact.',
  clothing:
    'Task: Change the subject clothing/outfit according to the user instruction. Match body posture, folds, fabric texture, shadows, and ambient lighting naturally. Keep face, expression, hair, and pose unchanged.',
  style:
    'Task: Transform the visual style of the photo according to the user instruction while keeping the recognizable subject and composition faithful.',
  restore:
    'Task: Restore this old or damaged photograph according to the user instruction. Repair scratches, creases, dust specks, fading, and blur while keeping original facial identity and period authenticity. Apply colorization only if requested.',
};

export function composeEditInstruction(mode: Exclude<EditModeId, 'generate'>, userPrompt: string): string {
  return [
    MODE_DIRECTIVES[mode],
    'User instruction (may be in Bengali or English — follow it accurately):',
    userPrompt.trim(),
    'Return only the final edited image with natural photographic fidelity.',
  ].join('\n\n');
}

function getModelForQuality(quality: QualityTier): string {
  return quality === 'hd' ? HD_MODEL : NORMAL_MODEL;
}

function extractImageFromInteraction(interaction: {
  output_image?: { data?: string; mime_type?: string };
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; data?: string; mime_type?: string; text?: string }>;
  }>;
}): { data: string; mimeType: string; textNote?: string } | null {
  if (interaction.output_image?.data) {
    return {
      data: interaction.output_image.data,
      mimeType: interaction.output_image.mime_type || 'image/png',
    };
  }

  let fallbackText = '';
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block.type === 'image' && block.data) {
          return {
            data: block.data,
            mimeType: block.mime_type || 'image/png',
            textNote: fallbackText || undefined,
          };
        }
        if (block.type === 'text' && block.text) {
          fallbackText += (fallbackText ? ' ' : '') + block.text.trim();
        }
      }
    }
  }

  return null;
}

export function isFreeTierZeroQuotaError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    (lower.includes('free tier') && /limit:\s*0\b/.test(lower)) ||
    lower.includes('not allowed in the free tier') ||
    lower.includes('not available on the free tier') ||
    (lower.includes('quota') && /limit:\s*0\b/.test(lower))
  );
}

function parseRetryAfterMs(err: unknown): number | null {
  if (typeof err !== 'object' || err === null) return null;
  const record = err as { headers?: { get?: (name: string) => string | null }; message?: string };
  const headerValue = record.headers?.get?.('retry-after');
  if (headerValue) {
    const seconds = Number(headerValue);
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 15) {
      return Math.round(seconds * 1000);
    }
  }
  const msg = typeof record.message === 'string' ? record.message : '';
  const match = msg.match(/retry(?:\s+in|\s+after)?\s+(\d+(?:\.\d+)?)\s*s/i);
  if (match) {
    const seconds = Number(match[1]);
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 15) {
      return Math.round(seconds * 1000);
    }
  }
  return null;
}

export function mapGeminiError(err: unknown): AIProviderError {
  if (err instanceof AIProviderError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const statusCandidate =
    typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
      ? err.status
      : undefined;
  const lower = message.toLowerCase();

  if (
    lower.includes('aborted') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('deadline')
  ) {
    return new AIProviderError({
      code: 'TIMEOUT',
      status: 504,
      message: 'The AI image request timed out. Please try again with a simpler instruction or Normal Quality.',
      messageBn: 'AI ছবি প্রসেস করতে অতিরিক্ত সময় নিয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন অথবা Normal Quality ব্যবহার করুন।',
      retryable: true,
    });
  }

  if (
    isFreeTierZeroQuotaError(message) ||
    ((statusCandidate === 429 || lower.includes('resource_exhausted')) &&
      (lower.includes('billing') || lower.includes('upgrade your tier')))
  ) {
    return new AIProviderError({
      code: 'BILLING_REQUIRED',
      status: 429,
      message:
        'Gemini image models have 0 quota on the Free Tier. A billing-enabled Gemini API key is required to edit or generate images.',
      messageBn:
        'Gemini-এর ছবি এডিটিং ও তৈরির মডেলগুলোতে Free Tier-এর কোটা ০ (limit: 0)। বাস্তব AI এডিটিং চালু করতে Billing-enabled Gemini API Key প্রয়োজন।',
      retryable: false,
    });
  }

  if (
    statusCandidate === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return new AIProviderError({
      code: 'RATE_LIMITED',
      status: 429,
      message: 'Temporary API rate limit reached. Please wait a moment and try again.',
      messageBn: 'সাময়িকভাবে API অনুরোধের সীমা অতিক্রম করেছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।',
      retryable: true,
    });
  }

  if (statusCandidate === 403 || lower.includes('permission_denied') || lower.includes('forbidden')) {
    return new AIProviderError({
      code: 'PERMISSION_DENIED',
      status: 403,
      message: 'Permission denied by the AI provider. Verify that the Gemini API key has access to image generation models.',
      messageBn: 'AI সার্ভারে অনুমতি পাওয়া যায়নি। অনুগ্রহ করে আপনার Gemini API Key এবং বিলিং অনুমতি যাচাই করুন।',
      retryable: false,
    });
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    statusCandidate === 401
  ) {
    return new AIProviderError({
      code: 'API_KEY_INVALID',
      status: 401,
      message: 'The configured Gemini API key is invalid. Check your key in Settings > Secrets.',
      messageBn: 'কনফিগার করা Gemini API Key সঠিক নয়। Settings > Secrets প্যানেল থেকে কী যাচাই করুন।',
      retryable: false,
    });
  }

  if (
    lower.includes('safety') ||
    lower.includes('prohibited') ||
    lower.includes('blocked') ||
    lower.includes('policy')
  ) {
    return new AIProviderError({
      code: 'CONTENT_BLOCKED',
      status: 422,
      message: 'The AI model declined this image or instruction due to safety policies. Please revise the prompt or try a different photo.',
      messageBn: 'নিরাপত্তা নীতির কারণে AI এই ছবি বা নির্দেশনা প্রক্রিয়া করতে পারেনি। অন্য নির্দেশনা বা ছবি দিয়ে চেষ্টা করুন।',
      retryable: false,
    });
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnreset') ||
    lower.includes('network')
  ) {
    return new AIProviderError({
      code: 'NETWORK_ERROR',
      status: 503,
      message: 'Unable to reach the AI image server. Please check connectivity and retry.',
      messageBn: 'AI সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      retryable: true,
    });
  }

  return new AIProviderError({
    code: 'PROVIDER_ERROR',
    status: statusCandidate && statusCandidate >= 400 && statusCandidate < 600 ? statusCandidate : 502,
    message: message || 'The AI image provider returned an unexpected error.',
    messageBn: 'AI ছবি প্রক্রিয়া করার সময় একটি অপ্রত্যাশিত ত্রুটি হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
    retryable: statusCandidate === 500 || statusCandidate === 503,
  });
}

export async function withTransientRetry<T>(
  operation: () => Promise<T>,
  options: { maxRetries?: number; baseDelayMs?: number; sleepFn?: (ms: number) => Promise<void> } = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 1200;
  const sleepFn = options.sleepFn ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (err) {
      const mapped = mapGeminiError(err);
      const isTransient =
        mapped.retryable &&
        (mapped.code === 'RATE_LIMITED' ||
          mapped.code === 'NETWORK_ERROR' ||
          mapped.status === 500 ||
          mapped.status === 503);

      if (attempt >= maxRetries || !isTransient) {
        throw mapped;
      }

      attempt += 1;
      const hintedDelay = parseRetryAfterMs(err);
      const jitter = Math.floor(Math.random() * 250);
      const delayMs = hintedDelay ?? baseDelayMs * Math.pow(2, attempt - 1) + jitter;
      await sleepFn(delayMs);
    }
  }
}

export class GeminiImageProvider implements ImageAIProvider {
  public readonly id = 'gemini';
  public readonly label = 'Gemini Image Engine';

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      throw new AIProviderError({
        code: 'API_KEY_MISSING',
        status: 503,
        message: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable real AI photo editing.',
        messageBn: 'সার্ভারে GEMINI_API_KEY সেট করা নেই। বাস্তব AI ফটো এডিটিং চালু করতে Settings > Secrets প্যানেলে একটি Paid Gemini API Key যোগ করুন।',
        retryable: false,
      });
    }

    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: REQUEST_TIMEOUT_MS,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }

  public getCapabilities(): ProviderCapabilities {
    const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
    return {
      providerId: this.id,
      providerLabel: this.label,
      configured,
      normal: {
        modelId: NORMAL_MODEL,
        label: 'Normal Quality',
        maxOutputDescription: 'Standard resolution (fast processing)',
        supportsAspectRatio: true,
      },
      hd: {
        modelId: HD_MODEL,
        label: 'HD Quality',
        maxOutputDescription: '2K high resolution (2048px target when supported)',
        supportsAspectRatio: true,
        supportsCustomSize: false,
        imageSize: '2K',
      },
      honestNoteBn:
        'Normal Quality দ্রুত স্ট্যান্ডার্ড রেজোলিউশন তৈরি করে। HD Quality সর্বোচ্চ 2K রেজোলিউশনের জন্য চেষ্টা করে; প্রকৃত আউটপুট মূল ছবি ও API সক্ষমতার ওপর নির্ভর করে।',
      honestNoteEn:
        'Normal Quality returns fast standard resolution. HD Quality requests 2K output; actual resolution depends on the source image and model capability.',
      supportedMimeTypes: [...ALLOWED_MIME_TYPES],
      maxUploadBytes: MAX_IMAGE_BASE64_BYTES,
    };
  }

  public async editImage(request: EditImageRequest, signal?: AbortSignal): Promise<AIImageResult> {
    const ai = this.getClient();
    const model = getModelForQuality(request.quality);
    const fullPrompt = composeEditInstruction(request.mode, request.prompt);
    const startedAt = Date.now();

    const responseFormat =
      request.quality === 'hd'
        ? { type: 'image' as const, image_size: '2K' as const }
        : { type: 'image' as const };

    const interaction = await withTransientRetry(() =>
      ai.interactions.create(
        {
          model,
          input: [
            {
              type: 'image',
              data: request.imageDataBase64,
              mime_type: request.mimeType,
            },
            {
              type: 'text',
              text: fullPrompt,
            },
          ],
          response_format: responseFormat,
          store: false,
        },
        signal ? { signal, timeout: REQUEST_TIMEOUT_MS } : { timeout: REQUEST_TIMEOUT_MS }
      )
    );

    const extracted = extractImageFromInteraction(interaction);
    if (!extracted) {
      throw new AIProviderError({
        code: 'PROVIDER_ERROR',
        status: 502,
        message: 'The AI model responded without an edited image. Please adjust your instructions and try again.',
        messageBn: 'AI মডেল কোনো এডিটেড ছবি ফেরত দেয়নি। অনুগ্রহ করে নির্দেশনা কিছুটা পরিবর্তন করে আবার চেষ্টা করুন।',
        retryable: true,
      });
    }

    return {
      imageDataUrl: `data:${extracted.mimeType};base64,${extracted.data}`,
      mimeType: extracted.mimeType,
      qualityApplied: request.quality,
      modelUsed: model,
      providerId: this.id,
      requestedSizeLabel: request.quality === 'hd' ? '2K HD' : 'Standard',
      durationMs: Date.now() - startedAt,
      note: extracted.textNote,
    };
  }

  public async generateImage(
    request: GenerateImageRequest,
    signal?: AbortSignal
  ): Promise<AIImageResult> {
    const ai = this.getClient();
    const model = getModelForQuality(request.quality);
    const startedAt = Date.now();

    const responseFormat =
      request.quality === 'hd'
        ? {
            type: 'image' as const,
            aspect_ratio: request.aspectRatio,
            image_size: '2K' as const,
          }
        : {
            type: 'image' as const,
            aspect_ratio: request.aspectRatio,
          };

    const interaction = await withTransientRetry(() =>
      ai.interactions.create(
        {
          model,
          input: request.prompt.trim(),
          response_format: responseFormat,
          store: false,
        },
        signal ? { signal, timeout: REQUEST_TIMEOUT_MS } : { timeout: REQUEST_TIMEOUT_MS }
      )
    );

    const extracted = extractImageFromInteraction(interaction);
    if (!extracted) {
      throw new AIProviderError({
        code: 'PROVIDER_ERROR',
        status: 502,
        message: 'The AI model did not return a generated image. Please refine your prompt and try again.',
        messageBn: 'AI মডেল কোনো নতুন ছবি তৈরি করতে পারেনি। অনুগ্রহ করে বর্ণনা স্পষ্ট করে আবার চেষ্টা করুন।',
        retryable: true,
      });
    }

    return {
      imageDataUrl: `data:${extracted.mimeType};base64,${extracted.data}`,
      mimeType: extracted.mimeType,
      qualityApplied: request.quality,
      modelUsed: model,
      providerId: this.id,
      requestedSizeLabel: request.quality === 'hd' ? `2K HD · ${request.aspectRatio}` : `Standard · ${request.aspectRatio}`,
      durationMs: Date.now() - startedAt,
      note: extracted.textNote,
    };
  }
}
