import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OWNER_EMAIL, type ProviderStatusResponse } from '../src/shared/walletTypes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') return null;
    return parsed.projectId;
  } catch {
    return null;
  }
}

export interface VerifiedSessionUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isOwner: boolean;
}

/**
 * Verifies Firebase ID token cryptographically using ONLY projectId (requires no IAM role).
 * Owner status is ALWAYS determined server-side from verified email claims.
 */
export async function verifyBearerIdToken(
  authorizationHeader?: string
): Promise<VerifiedSessionUser | null> {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 40) return null;

  const projectId = readProjectId();
  if (!projectId) return null;

  try {
    const adminApp =
      getApps().length > 0 ? getApp() : initializeApp({ projectId });
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    const email = (decoded.email || '').trim().toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    const configuredOwnerEmail = (process.env.OWNER_EMAIL || OWNER_EMAIL)
      .trim()
      .toLowerCase();

    return {
      uid: decoded.uid,
      email,
      emailVerified,
      isOwner: emailVerified && email === configuredOwnerEmail,
    };
  } catch {
    return null;
  }
}

export function getPaymentProviderStatus(): ProviderStatusResponse {
  const bkashConfigured = Boolean(
    process.env.BKASH_APP_KEY?.trim() &&
      process.env.BKASH_APP_SECRET?.trim() &&
      process.env.BKASH_USERNAME?.trim() &&
      process.env.BKASH_PASSWORD?.trim()
  );
  const nagadConfigured = Boolean(
    process.env.NAGAD_MERCHANT_ID?.trim() &&
      process.env.NAGAD_PUBLIC_KEY?.trim() &&
      process.env.NAGAD_PRIVATE_KEY?.trim()
  );

  return {
    bkash: {
      configured: bkashConfigured,
      mode: bkashConfigured ? 'live_api' : 'awaiting_credentials',
      noteBn: bkashConfigured
        ? 'অফিশিয়াল bKash Merchant API যুক্ত আছে।'
        : 'bKash Merchant API credentials এখনো সার্ভারে যুক্ত করা হয়নি। পেমেন্টগুলো Pending অবস্থায় থাকবে এবং যাচাই না হওয়া পর্যন্ত ক্রেডিট যোগ হবে না।',
      noteEn: bkashConfigured
        ? 'Official bKash Merchant API is configured.'
        : 'bKash Merchant API credentials are not configured yet. Submissions stay Pending until verified.',
    },
    nagad: {
      configured: nagadConfigured,
      mode: nagadConfigured ? 'live_api' : 'awaiting_credentials',
      noteBn: nagadConfigured
        ? 'অফিশিয়াল Nagad Merchant API যুক্ত আছে।'
        : 'Nagad Merchant API credentials এখনো সার্ভারে যুক্ত করা হয়নি। পেমেন্টগুলো Pending অবস্থায় থাকবে এবং যাচাই না হওয়া পর্যন্ত ক্রেডিট যোগ হবে না।',
      noteEn: nagadConfigured
        ? 'Official Nagad Merchant API is configured.'
        : 'Nagad Merchant API credentials are not configured yet. Submissions stay Pending until verified.',
    },
    binance: {
      configured: false,
      complianceApproved: false,
      enabled: false,
      noteBn:
        'বাংলাদেশ ব্যাংকের নির্দেশনা অনুযায়ী ক্রিপ্টোকারেন্সি লেনদেন নিষিদ্ধ হওয়ায় Binance পেমেন্ট Disabled রাখা হয়েছে। কোনো বাস্তব ক্রিপ্টো ডিপোজিট গ্রহণ করা হচ্ছে না।',
      noteEn:
        'Binance crypto payments are disabled because cryptocurrency transactions are prohibited under Bangladesh Bank directives. No real deposits are accepted.',
    },
  };
}
