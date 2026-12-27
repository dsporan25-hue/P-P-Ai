import {
  CRYPTO_COMPATIBILITY_MATRIX,
  type CryptoCompatibilityEntry,
  type CryptoNetworkId,
  type CryptoTokenId,
  type PaymentDoc,
  type PaymentMethodId,
  type PaymentStatus,
} from '../shared/walletTypes';

export function normalizeTransactionRef(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidTransactionRef(raw: string): boolean {
  const normalized = normalizeTransactionRef(raw);
  return /^[A-Z0-9\-_]{6,80}$/.test(normalized);
}

export function buildDeterministicPaymentId(
  method: PaymentMethodId,
  rawTxRef: string
): string {
  const normalized = normalizeTransactionRef(rawTxRef);
  return `${method}_${normalized}`;
}

export function getCryptoCompatibility(
  token: CryptoTokenId,
  network: CryptoNetworkId
): CryptoCompatibilityEntry | null {
  return (
    CRYPTO_COMPATIBILITY_MATRIX.find(
      (item) => item.token === token && item.network === network
    ) ?? null
  );
}

export function isTokenNetworkSelectable(
  token: CryptoTokenId,
  network: CryptoNetworkId
): boolean {
  const entry = getCryptoCompatibility(token, network);
  return entry?.binanceDepositSupported === true;
}

export function isValidStatusTransition(
  current: PaymentStatus,
  next: PaymentStatus
): boolean {
  if (current === next) return false;
  switch (current) {
    case 'pending':
      return next === 'verifying' || next === 'successful' || next === 'failed';
    case 'verifying':
      return next === 'successful' || next === 'failed';
    case 'successful':
      return next === 'refunded';
    case 'failed':
    case 'refunded':
      return false;
    default:
      return false;
  }
}

export function validateLocalPaymentSubmission(params: {
  method: PaymentMethodId;
  transactionRef: string;
  amountBdt: number;
  expectedPriceBdt: number;
  binanceEnabled: boolean;
}): { ok: true; normalizedRef: string; paymentId: string } | { ok: false; messageBn: string; messageEn: string } {
  if (params.method === 'binance' || !['bkash', 'nagad'].includes(params.method)) {
    return {
      ok: false,
      messageBn: 'আইনগত ও প্রোভাইডার অনুমোদন না থাকায় Binance/Cryptocurrency পেমেন্ট বর্তমানে বন্ধ আছে।',
      messageEn: 'Binance cryptocurrency payments are currently disabled pending legal and provider approval.',
    };
  }

  const normalizedRef = normalizeTransactionRef(params.transactionRef);
  if (!isValidTransactionRef(normalizedRef)) {
    return {
      ok: false,
      messageBn: 'সঠিক Transaction ID দিন (কমপক্ষে ৬ অক্ষর, শুধু ইংরেজি অক্ষর, সংখ্যা, - বা _)।',
      messageEn: 'Enter a valid Transaction ID (6–80 characters, letters, numbers, - or _).',
    };
  }

  if (
    !Number.isFinite(params.amountBdt) ||
    params.amountBdt <= 0 ||
    params.amountBdt !== params.expectedPriceBdt
  ) {
    return {
      ok: false,
      messageBn: 'পেমেন্টের পরিমাণ নির্বাচিত প্যাকেজের নির্ধারিত মূল্যের সমান হতে হবে।',
      messageEn: 'Payment amount must match the selected package price.',
    };
  }

  return {
    ok: true,
    normalizedRef,
    paymentId: buildDeterministicPaymentId(params.method, normalizedRef),
  };
}

export interface AdminMetrics {
  totalPayments: number;
  successfulPayments: number;
  pendingPayments: number;
  failedPayments: number;
  refundedPayments: number;
  totalSalesBdt: number;
  bkashCount: number;
  nagadCount: number;
  binanceCount: number;
  packageSales: Record<string, { count: number; revenueBdt: number }>;
}

export function computeAdminPaymentMetrics(payments: PaymentDoc[]): AdminMetrics {
  const metrics: AdminMetrics = {
    totalPayments: payments.length,
    successfulPayments: 0,
    pendingPayments: 0,
    failedPayments: 0,
    refundedPayments: 0,
    totalSalesBdt: 0,
    bkashCount: 0,
    nagadCount: 0,
    binanceCount: 0,
    packageSales: {},
  };

  for (const p of payments) {
    if (p.method === 'bkash') metrics.bkashCount += 1;
    else if (p.method === 'nagad') metrics.nagadCount += 1;
    else if (p.method === 'binance') metrics.binanceCount += 1;

    if (p.status === 'successful') {
      metrics.successfulPayments += 1;
      metrics.totalSalesBdt += p.amountBdt;
      const existing = metrics.packageSales[p.packageName] ?? { count: 0, revenueBdt: 0 };
      metrics.packageSales[p.packageName] = {
        count: existing.count + 1,
        revenueBdt: existing.revenueBdt + p.amountBdt,
      };
    } else if (p.status === 'pending' || p.status === 'verifying') {
      metrics.pendingPayments += 1;
    } else if (p.status === 'failed') {
      metrics.failedPayments += 1;
    } else if (p.status === 'refunded') {
      metrics.refundedPayments += 1;
    }
  }

  return metrics;
}

export function calculateCreditDeltaForStatus(
  previousStatus: PaymentStatus,
  nextStatus: PaymentStatus,
  creditsToGrant: number
): number {
  if (previousStatus !== 'successful' && nextStatus === 'successful') {
    return creditsToGrant;
  }
  if (previousStatus === 'successful' && nextStatus === 'refunded') {
    return -creditsToGrant;
  }
  return 0;
}

export function canAffordAiEdit(params: {
  isOwner: boolean;
  availableBalance: number;
  creditCost: number;
}): boolean {
  if (params.isOwner) return true;
  return params.availableBalance >= params.creditCost;
}
