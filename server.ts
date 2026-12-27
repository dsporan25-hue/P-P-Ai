import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getImageAIProvider } from './server/providers/index';
import { AIProviderError } from './server/providers/types';
import { validateEditRequest, validateGenerateRequest } from './server/validation';
import type { APIErrorPayload } from './src/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function sendError(res: Response, status: number, payload: APIErrorPayload['error']) {
  res.status(status).json({ error: payload });
}

function handleCaughtError(res: Response, err: unknown) {
  if (err instanceof AIProviderError) {
    sendError(res, err.status, {
      code: err.code,
      message: err.message,
      messageBn: err.messageBn,
      retryable: err.retryable,
      status: err.status,
    });
    return;
  }

  console.error('[Service Assistant API Error]', err);
  sendError(res, 500, {
    code: 'PROVIDER_ERROR',
    message: 'An internal server error occurred while processing the image.',
    messageBn: 'ছবি প্রক্রিয়া করার সময় সার্ভারে একটি সমস্যা হয়েছে।',
    retryable: true,
    status: 500,
  });
}

async function createServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  // Malformed JSON or oversized body handler
  app.use(
    (
      err: { type?: string; status?: number },
      _req: Request,
      res: Response,
      next: express.NextFunction
    ) => {
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        sendError(res, 413, {
          code: 'VALIDATION_ERROR',
          message: 'The uploaded image payload is too large. Please try a smaller photo.',
          messageBn: 'আপলোড করা ছবিটি অনেক বড়। অনুগ্রহ করে ছোট আকারের ছবি নির্বাচন করুন।',
          retryable: false,
          status: 413,
        });
        return;
      }
      if (err instanceof SyntaxError) {
        sendError(res, 400, {
          code: 'VALIDATION_ERROR',
          message: 'Invalid JSON request body.',
          messageBn: 'অনুরোধের ডেটা ফরম্যাট সঠিক নয়।',
          retryable: false,
          status: 400,
        });
        return;
      }
      next(err);
    }
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/ai/capabilities', (_req: Request, res: Response) => {
    try {
      const provider = getImageAIProvider();
      res.json(provider.getCapabilities());
    } catch (err) {
      handleCaughtError(res, err);
    }
  });

  app.post('/api/ai/edit', async (req: Request, res: Response) => {
    const validation = validateEditRequest(req.body);
    if (!validation.ok) {
      sendError(res, validation.status, {
        code: validation.code,
        message: validation.message,
        messageBn: validation.messageBn,
        retryable: false,
        status: validation.status,
      });
      return;
    }

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      const provider = getImageAIProvider();
      const result = await provider.editImage(validation.data, abortController.signal);
      if (!res.headersSent) {
        res.json(result);
      }
    } catch (err) {
      if (!res.headersSent) {
        handleCaughtError(res, err);
      }
    }
  });

  app.post('/api/ai/generate', async (req: Request, res: Response) => {
    const validation = validateGenerateRequest(req.body);
    if (!validation.ok) {
      sendError(res, validation.status, {
        code: validation.code,
        message: validation.message,
        messageBn: validation.messageBn,
        retryable: false,
        status: validation.status,
      });
      return;
    }

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      const provider = getImageAIProvider();
      const result = await provider.generateImage(validation.data, abortController.signal);
      if (!res.headersSent) {
        res.json(result);
      }
    } catch (err) {
      if (!res.headersSent) {
        handleCaughtError(res, err);
      }
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: express.NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Service Assistant server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
