import { GeminiImageProvider } from './geminiProvider';
import type { ImageAIProvider } from './types';

const registry: Record<string, () => ImageAIProvider> = {
  gemini: () => new GeminiImageProvider(),
};

export function getImageAIProvider(): ImageAIProvider {
  const configured = (process.env.AI_IMAGE_PROVIDER || 'gemini').trim().toLowerCase();
  const factory = registry[configured];
  if (!factory) {
    throw new Error(`Unsupported AI_IMAGE_PROVIDER: "${configured}". Available: ${Object.keys(registry).join(', ')}`);
  }
  return factory();
}
