export type PaymentMethodId = 'bkash' | 'nagad' | 'binance';

export type CryptoTokenId = 'USDT' | 'USDC' | 'CELO';

export type CryptoNetworkId = 'bsc_bep20' | 'celo';

export type PaymentStatus =
  | 'pending'
  | 'verifying'
  | 'successful'
  | 'failed'
  | 'refunded';

export type PackageTier = 'starter' | 'standard' | 'premium' | 'custom';

export type TransactionType =
  | 'credit_purchase'
  | 'credit_used'
  | 'credit_refund'
  | 'owner_free'
  | 'adjustment';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface WalletDoc {
  userId: string;
  balance: number;
  purchasedCredits: number;
  usedCredits: number;
  currency: 'BDT';
  updatedAt: unknown;
}

export interface PackageDoc {
  id: string;
  tier: PackageTier;
  nameBn: string;
  nameEn: string;
  priceBdt: number;
  credits: number;
  descriptionBn: string;
  descriptionEn: string;
  features: string[];
  active: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface PaymentDoc {
  paymentId: string;
  userId: string;
  userEmail: string;
  method: PaymentMethodId;
  packageId: string;
  packageName: string;
  amountBdt: number;
  creditsToGrant: number;
  transactionRef: string;
  network?: string;
  token?: string;
  status: PaymentStatus;
  providerVerified: boolean;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionDoc {
  txId: string;
  userId: string;
  type: TransactionType;
  amountCredits: number;
  amountBdt: number;
  referenceId: string;
  description: string;
  createdAt?: unknown;
}

export interface AiUsageDoc {
  usageId: string;
  userId: string;
  mode: string;
  quality: 'normal' | 'hd';
  model: string;
  status: 'success' | 'failed' | 'blocked_billing';
  estimatedCostUsd: number;
  creditCharged: number;
  ownerFree: boolean;
  createdAt?: unknown;
}

export interface PaymentSettingsDoc {
  bkashEnabled: boolean;
  nagadEnabled: boolean;
  binanceEnabled: boolean;
  bkashLabel: string;
  nagadLabel: string;
  aiNormalCreditCost: number;
  aiHdCreditCost: number;
  cryptoComplianceNoteBn: string;
  cryptoComplianceNoteEn: string;
  updatedAt?: unknown;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  isOwner: boolean;
}

export interface ProviderStatusResponse {
  bkash: {
    configured: boolean;
    mode: 'live_api' | 'awaiting_credentials';
    noteBn: string;
    noteEn: string;
  };
  nagad: {
    configured: boolean;
    mode: 'live_api' | 'awaiting_credentials';
    noteBn: string;
    noteEn: string;
  };
  binance: {
    configured: boolean;
    complianceApproved: boolean;
    enabled: false;
    noteBn: string;
    noteEn: string;
  };
}

export interface CryptoCompatibilityEntry {
  token: CryptoTokenId;
  network: CryptoNetworkId;
  networkLabel: string;
  binanceDepositSupported: boolean | 'verify_live';
  contractAddress: null; // Intentionally never guessed/hardcoded
  noteBn: string;
  noteEn: string;
}

export const OWNER_EMAIL = 'ismartporan@gmail.com';

export const CRYPTO_TOKENS: CryptoTokenId[] = ['USDT', 'USDC', 'CELO'];

export const CRYPTO_NETWORKS: Array<{ id: CryptoNetworkId; label: string }> = [
  { id: 'bsc_bep20', label: 'BNB Smart Chain (BEP-20)' },
  { id: 'celo', label: 'Celo Network' },
];

export const CRYPTO_COMPATIBILITY_MATRIX: CryptoCompatibilityEntry[] = [
  {
    token: 'USDT',
    network: 'bsc_bep20',
    networkLabel: 'BNB Smart Chain (BEP-20)',
    binanceDepositSupported: true,
    contractAddress: null,
    noteBn: 'Binance-এ BEP-20 USDT ডিপোজিট সমর্থিত (আইনগত অনুমোদন না থাকায় বর্তমানে Disabled)।',
    noteEn: 'Binance supports BEP-20 USDT deposits (currently disabled pending legal compliance).',
  },
  {
    token: 'USDT',
    network: 'celo',
    networkLabel: 'Celo Network',
    binanceDepositSupported: 'verify_live',
    contractAddress: null,
    noteBn: 'USDT Celo-তে নেটিভ হলেও Binance লাইভ ডিপোজিট পেজে যাচাই না করে চালু করা যাবে না।',
    noteEn: 'USDT exists natively on Celo; verify live Binance deposit support before enabling.',
  },
  {
    token: 'USDC',
    network: 'bsc_bep20',
    networkLabel: 'BNB Smart Chain (BEP-20)',
    binanceDepositSupported: true,
    contractAddress: null,
    noteBn: 'Binance-এ BEP-20 USDC ডিপোজিট সমর্থিত (আইনগত অনুমোদন না থাকায় বর্তমানে Disabled)।',
    noteEn: 'Binance supports BEP-20 USDC deposits (currently disabled pending legal compliance).',
  },
  {
    token: 'USDC',
    network: 'celo',
    networkLabel: 'Celo Network',
    binanceDepositSupported: true,
    contractAddress: null,
    noteBn: 'Binance-এ Celo নেটওয়ার্কে USDC ডিপোজিট সমর্থিত (আইনগত অনুমোদন না থাকায় বর্তমানে Disabled)।',
    noteEn: 'Binance supports USDC deposits on Celo (currently disabled pending legal compliance).',
  },
  {
    token: 'CELO',
    network: 'bsc_bep20',
    networkLabel: 'BNB Smart Chain (BEP-20)',
    binanceDepositSupported: false,
    contractAddress: null,
    noteBn: 'অসমর্থিত! CELO নেটিভ টোকেন ভুল নেটওয়ার্কে পাঠালে ফান্ড হারাতে পারে।',
    noteEn: 'Unsupported. Sending CELO over BEP-20 can cause permanent loss of funds.',
  },
  {
    token: 'CELO',
    network: 'celo',
    networkLabel: 'Celo Network',
    binanceDepositSupported: true,
    contractAddress: null,
    noteBn: 'Binance-এ Celo নেটওয়ার্কে CELO ডিপোজিট সমর্থিত (আইনগত অনুমোদন না থাকায় বর্তমানে Disabled)।',
    noteEn: 'Binance supports CELO deposits on Celo (currently disabled pending legal compliance).',
  },
];

export const DEFAULT_PACKAGES: Omit<PackageDoc, 'updatedAt'>[] = [
  {
    id: 'starter',
    tier: 'starter',
    nameBn: 'Starter প্যাক',
    nameEn: 'Starter',
    priceBdt: 99,
    credits: 20,
    descriptionBn: 'ব্যক্তিগত সাধারণ এডিটিং ও পরীক্ষার জন্য উপযুক্ত।',
    descriptionEn: 'Ideal for light personal photo editing and quick tries.',
    features: ['20 AI Credits', 'Normal & HD Quality', 'Full-screen download'],
    active: true,
    sortOrder: 1,
  },
  {
    id: 'standard',
    tier: 'standard',
    nameBn: 'Standard প্যাক',
    nameEn: 'Standard',
    priceBdt: 249,
    credits: 60,
    descriptionBn: 'নিয়মিত ক্রিয়েটর ও সোশ্যাল মিডিয়া কাজের জন্য।',
    descriptionEn: 'Balanced package for regular creators and daily editing.',
    features: ['60 AI Credits', 'All 7 editing tools', 'Refund on failed AI job'],
    active: true,
    sortOrder: 2,
  },
  {
    id: 'premium',
    tier: 'premium',
    nameBn: 'Premium প্যাক',
    nameEn: 'Premium',
    priceBdt: 599,
    credits: 180,
    descriptionBn: 'স্টুডিও, ব্যবসা ও বেশি পরিমাণে প্রফেশনাল এডিটিংয়ের জন্য।',
    descriptionEn: 'High-volume studio credits for business and client work.',
    features: ['180 AI Credits', 'Priority HD queue', 'Detailed history'],
    active: true,
    sortOrder: 3,
  },
  {
    id: 'custom',
    tier: 'custom',
    nameBn: 'Custom প্যাক',
    nameEn: 'Custom',
    priceBdt: 999,
    credits: 350,
    descriptionBn: 'টিম বা বিশেষ চাহিদা অনুযায়ী Admin থেকে মূল্য ও ক্রেডিট নির্ধারণযোগ্য।',
    descriptionEn: 'Configurable tier whose price and credits Admin can customize.',
    features: ['350 AI Credits', 'Admin-adjustable quota', 'Dedicated support'],
    active: true,
    sortOrder: 4,
  },
];

export const DEFAULT_PAYMENT_SETTINGS: Omit<PaymentSettingsDoc, 'updatedAt'> = {
  bkashEnabled: true,
  nagadEnabled: true,
  binanceEnabled: false,
  bkashLabel: 'Official bKash Merchant API (Awaiting credentials)',
  nagadLabel: 'Official Nagad Merchant API (Awaiting credentials)',
  aiNormalCreditCost: 1,
  aiHdCreditCost: 2,
  cryptoComplianceNoteBn:
    'বাংলাদেশ ব্যাংকের নির্দেশনা (FE Circular No. 24, Foreign Exchange Regulation Act 1947 ও Money Laundering Prevention Act 2012) অনুযায়ী ক্রিপ্টোকারেন্সি লেনদেন নিষিদ্ধ। আইনগত ও প্রোভাইডার অনুমোদন নিশ্চিত না হওয়া পর্যন্ত Binance পেমেন্ট Disabled রাখা হয়েছে।',
  cryptoComplianceNoteEn:
    'Under Bangladesh Bank directives (FE Circular No. 24, Foreign Exchange Regulation Act 1947, and Money Laundering Prevention Act 2012), cryptocurrency transactions are prohibited. Binance payments remain disabled until legal and provider approval is confirmed.',
};
