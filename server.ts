import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getImageAIProvider } from './server/providers/index';
import { AIProviderError } from './server/providers/types';
import { getPaymentProviderStatus, verifyBearerIdToken } from './server/auth';
import { validateEditRequest, validateGenerateRequest } from './server/validation';
import type { APIErrorPayload } from './src/shared/types';
import { isValidTransactionRef, normalizeTransactionRef } from './src/utils/paymentRules';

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

  console.error('[PP AI API Error]', err);
  sendError(res, 500, {
    code: 'PROVIDER_ERROR',
    message: 'An internal server error occurred while processing the request.',
    messageBn: 'অনুরোধ প্রক্রিয়া করার সময় সার্ভারে একটি সমস্যা হয়েছে।',
    retryable: true,
    status: 500,
  });
}

async function createServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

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

  app.get('/api/auth/session', async (req: Request, res: Response) => {
    const verified = await verifyBearerIdToken(req.headers.authorization);
    if (!verified) {
      res.json({
        authenticated: false,
        uid: null,
        email: null,
        emailVerified: false,
        isOwner: false,
      });
      return;
    }
    res.json({
      authenticated: true,
      uid: verified.uid,
      email: verified.email,
      emailVerified: verified.emailVerified,
      isOwner: verified.isOwner,
    });
  });

  app.get('/api/payments/provider-status', (_req: Request, res: Response) => {
    res.json(getPaymentProviderStatus());
  });

  app.post('/api/payments/verify-tx', async (req: Request, res: Response) => {
    const session = await verifyBearerIdToken(req.headers.authorization);
    if (!session || !session.emailVerified) {
      sendError(res, 401, {
        code: 'PERMISSION_DENIED',
        message: 'Please sign in with a verified account to request payment verification.',
        messageBn: 'পেমেন্ট যাচাইয়ের অনুরোধের জন্য অনুগ্রহ করে যাচাইকৃত অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।',
        retryable: false,
        status: 401,
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const method = typeof body?.method === 'string' ? body.method : '';
    const rawRef = typeof body?.transactionRef === 'string' ? body.transactionRef : '';

    if (method === 'binance') {
      sendError(res, 403, {
        code: 'PERMISSION_DENIED',
        message:
          'Cryptocurrency payments are disabled due to legal and compliance restrictions.',
        messageBn:
          'আইনগত ও প্রোভাইডার অনুমোদন না থাকায় Binance ক্রিপ্টো পেমেন্ট বর্তমানে Disabled আছে।',
        retryable: false,
        status: 403,
      });
      return;
    }

    if (method !== 'bkash' && method !== 'nagad') {
      sendError(res, 400, {
        code: 'VALIDATION_ERROR',
        message: 'Unsupported payment method.',
        messageBn: 'অসমর্থিত পেমেন্ট পদ্ধতি।',
        retryable: false,
        status: 400,
      });
      return;
    }

    const normalized = normalizeTransactionRef(rawRef);
    if (!isValidTransactionRef(normalized)) {
      sendError(res, 400, {
        code: 'VALIDATION_ERROR',
        message: 'Invalid Transaction ID format.',
        messageBn: 'সঠিক Transaction ID ফরম্যাট দিন।',
        retryable: false,
        status: 400,
      });
      return;
    }

    const statuses = getPaymentProviderStatus();
    const providerInfo = method === 'bkash' ? statuses.bkash : statuses.nagad;

    if (!providerInfo.configured) {
      res.status(200).json({
        verified: false,
        status: 'pending',
        providerConfigured: false,
        transactionRef: normalized,
        message: providerInfo.noteEn,
        messageBn: providerInfo.noteBn,
      });
      return;
    }

    // When official merchant API credentials are provided in Settings > Secrets,
    // implement the provider's signed server-to-server query API here.
    res.status(501).json({
      verified: false,
      status: 'pending',
      providerConfigured: true,
      transactionRef: normalized,
      message: 'Live merchant verification callback is awaiting merchant endpoint configuration.',
      messageBn: 'অফিশিয়াল মার্চেন্ট ভেরিফিকেশন কলব্যাক এখনো কনফিগার করা হয়নি।',
    });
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

    const session = await verifyBearerIdToken(req.headers.authorization);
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
        res.json({
          ...result,
          ownerFreeApplied: Boolean(session?.isOwner),
        });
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

    const session = await verifyBearerIdToken(req.headers.authorization);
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
        res.json({
          ...result,
          ownerFreeApplied: Boolean(session?.isOwner),
        });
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
