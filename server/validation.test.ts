import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEditRequest, validateGenerateRequest } from './validation';
import { composeEditInstruction } from './providers/geminiProvider';

const VALID_B64 = Buffer.alloc(64, 1).toString('base64');

test('validateEditRequest accepts valid edit payload and strips data URL prefix', () => {
  const result = validateEditRequest({
    mode: 'background',
    prompt: 'Make the background a bright white studio',
    quality: 'hd',
    mimeType: 'image/jpeg',
    imageDataBase64: `data:image/jpeg;base64,${VALID_B64}`,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.imageDataBase64, VALID_B64);
    assert.equal(result.data.quality, 'hd');
  }
});

test('validateEditRequest rejects invalid mode, empty prompt, and unsupported mime type', () => {
  assert.equal(
    validateEditRequest({
      mode: 'generate',
      prompt: 'test',
      quality: 'normal',
      mimeType: 'image/png',
      imageDataBase64: VALID_B64,
    }).ok,
    false
  );

  assert.equal(
    validateEditRequest({
      mode: 'enhance',
      prompt: '   ',
      quality: 'normal',
      mimeType: 'image/png',
      imageDataBase64: VALID_B64,
    }).ok,
    false
  );

  assert.equal(
    validateEditRequest({
      mode: 'restore',
      prompt: 'Repair creases',
      quality: 'normal',
      mimeType: 'image/gif',
      imageDataBase64: VALID_B64,
    }).ok,
    false
  );
});

test('validateGenerateRequest accepts valid text-to-image payload and defaults aspect ratio', () => {
  const result = validateGenerateRequest({
    prompt: 'A quiet sunlit courtyard in Dhaka with terracotta pots',
    quality: 'normal',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.aspectRatio, '1:1');
  }
});

test('validateGenerateRequest rejects invalid aspect ratio and short prompt', () => {
  assert.equal(
    validateGenerateRequest({ prompt: 'hi', quality: 'normal', aspectRatio: '1:1' }).ok,
    false
  );
  assert.equal(
    validateGenerateRequest({
      prompt: 'A serene mountain sunrise',
      quality: 'hd',
      aspectRatio: '21:7',
    }).ok,
    false
  );
});

test('composeEditInstruction preserves mode context and user instruction', () => {
  const out = composeEditInstruction('remove_object', 'লাল কাপটি সরান');
  assert.match(out, /Remove the unwanted object/i);
  assert.match(out, /লাল কাপটি সরান/);
});

test('mapGeminiError classifies Free Tier limit:0 as non-retryable BILLING_REQUIRED', async () => {
  const { mapGeminiError, withTransientRetry } = await import('./providers/geminiProvider');
  const err = Object.assign(
    new Error(
      '429 Rate limit exceeded for model gemini-3.1-flash-lite-image (limit: 0 input tokens per minute on Free Tier).'
    ),
    { status: 429 }
  );

  const mapped = mapGeminiError(err);
  assert.equal(mapped.code, 'BILLING_REQUIRED');
  assert.equal(mapped.retryable, false);

  let attempts = 0;
  await assert.rejects(
    () =>
      withTransientRetry(
        async () => {
          attempts += 1;
          throw err;
        },
        { maxRetries: 2, sleepFn: async () => {} }
      ),
    (caught: unknown) =>
      typeof caught === 'object' &&
      caught !== null &&
      'code' in caught &&
      caught.code === 'BILLING_REQUIRED'
  );
  assert.equal(attempts, 1, 'BILLING_REQUIRED must fail fast without retrying');
});

test('withTransientRetry retries temporary 429 rate limits and 503 errors with backoff', async () => {
  const { withTransientRetry } = await import('./providers/geminiProvider');
  const delays: number[] = [];
  let attempts = 0;

  const value = await withTransientRetry(
    async () => {
      attempts += 1;
      if (attempts === 1) {
        throw Object.assign(new Error('429 Too Many Requests: retry in 2s'), { status: 429 });
      }
      if (attempts === 2) {
        throw Object.assign(new Error('503 Service Unavailable'), { status: 503 });
      }
      return 'ok';
    },
    {
      maxRetries: 2,
      baseDelayMs: 500,
      sleepFn: async (ms) => {
        delays.push(ms);
      },
    }
  );

  assert.equal(value, 'ok');
  assert.equal(attempts, 3);
  assert.equal(delays[0], 2000);
  assert.ok(delays[1] >= 1000);
});
