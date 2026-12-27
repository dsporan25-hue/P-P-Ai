import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Wallet as WalletIcon,
} from 'lucide-react';
import type { Language } from '../i18n/copy';
import {
  CRYPTO_NETWORKS,
  CRYPTO_TOKENS,
  type CryptoNetworkId,
  type CryptoTokenId,
  type PackageDoc,
  type PaymentDoc,
  type PaymentSettingsDoc,
  type PaymentStatus,
  type ProviderStatusResponse,
  type TransactionDoc,
  type WalletDoc,
} from '../shared/walletTypes';
import {
  fetchPackages,
  fetchPaymentSettings,
  fetchUserPayments,
  fetchUserTransactions,
  fetchWallet,
  submitLocalPayment,
} from '../services/walletService';
import { getCryptoCompatibility } from '../utils/paymentRules';

interface WalletViewProps {
  language: Language;
  user: User | null;
  authReady: boolean;
  isOwner: boolean;
  onSignIn: () => void;
  onWalletUpdated?: (wallet: WalletDoc | null) => void;
}

const STATUS_LABEL: Record<PaymentStatus, { bn: string; en: string; cls: string }> = {
  pending: { bn: 'Pending · অপেক্ষমাণ', en: 'Pending', cls: 'text-[#B45309]' },
  verifying: { bn: 'Verifying · যাচাই চলছে', en: 'Verifying', cls: 'text-[#1D4ED8]' },
  successful: { bn: 'Successful · সফল', en: 'Successful', cls: 'text-[#15803D]' },
  failed: { bn: 'Failed · ব্যর্থ', en: 'Failed', cls: 'text-[#DC2626]' },
  refunded: { bn: 'Refunded · ফেরত', en: 'Refunded', cls: 'text-[#6B7280]' },
};

export const WalletView: React.FC<WalletViewProps> = ({
  language,
  user,
  authReady,
  isOwner,
  onSignIn,
  onWalletUpdated,
}) => {
  const bn = language === 'bn';
  const [wallet, setWallet] = useState<WalletDoc | null>(null);
  const [packages, setPackages] = useState<PackageDoc[]>([]);
  const [settings, setSettings] = useState<PaymentSettingsDoc | null>(null);
  const [payments, setPayments] = useState<PaymentDoc[]>([]);
  const [transactions, setTransactions] = useState<TransactionDoc[]>([]);
  const [providerStatus, setProviderStatus] = useState<ProviderStatusResponse | null>(null);

  const [selectedPkgId, setSelectedPkgId] = useState<string>('starter');
  const [activeTab, setActiveTab] = useState<'bkash' | 'nagad' | 'binance'>('bkash');
  const [txRef, setTxRef] = useState('');
  const [amountInput, setAmountInput] = useState('');

  // Binance inspection state (disabled for actual payments until legal compliance)
  const [cryptoToken, setCryptoToken] = useState<CryptoTokenId>('USDT');
  const [cryptoNetwork, setCryptoNetwork] = useState<CryptoNetworkId>('bsc_bep20');

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [historyTab, setHistoryTab] = useState<'payments' | 'transactions'>('payments');

  const loadData = async () => {
    if (!user || !user.emailVerified) return;
    setLoading(true);
    try {
      const [w, pkgs, cfg, pays, trxs, pStatus] = await Promise.all([
        fetchWallet(user.uid),
        fetchPackages(),
        fetchPaymentSettings(),
        fetchUserPayments(user.uid),
        fetchUserTransactions(user.uid),
        fetch('/api/payments/provider-status')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      setWallet(w);
      onWalletUpdated?.(w);
      setPackages(pkgs.filter((p) => p.active));
      setSettings(cfg);
      setPayments(pays);
      setTransactions(trxs);
      setProviderStatus(pStatus);

      const activePkg = pkgs.find((p) => p.id === selectedPkgId && p.active) ?? pkgs.find((p) => p.active);
      if (activePkg) {
        setSelectedPkgId(activePkg.id);
        setAmountInput(String(activePkg.priceBdt));
      }
    } catch {
      setNotice({
        ok: false,
        text: bn
          ? 'ওয়ালেট তথ্য লোড করা যায়নি। পুনরায় চেষ্টা করুন।'
          : 'Could not load wallet data. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && user) {
      loadData();
    }
  }, [authReady, user?.uid]);

  const selectedPackage = packages.find((p) => p.id === selectedPkgId) ?? packages[0] ?? null;

  const handleSelectPackage = (pkg: PackageDoc) => {
    setSelectedPkgId(pkg.id);
    setAmountInput(String(pkg.priceBdt));
    setNotice(null);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedPackage || activeTab === 'binance') return;
    setNotice(null);
    setSubmitting(true);

    try {
      const outcome = await submitLocalPayment({
        user,
        method: activeTab,
        pkg: selectedPackage,
        transactionRef: txRef,
        amountBdt: Number(amountInput),
        binanceEnabled: false,
      });

      if (!outcome.ok) {
        setNotice({ ok: false, text: bn ? outcome.messageBn : outcome.messageEn });
        return;
      }

      // Ask server honestly for automated verification capability (never trusts client TxID alone)
      const idToken = await user.getIdToken();
      const verifyResp = await fetch('/api/payments/verify-tx', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          method: activeTab,
          transactionRef: txRef.trim().toUpperCase(),
        }),
      }).catch(() => null);
      const verifyBody = verifyResp ? await verifyResp.json().catch(() => null) : null;

      setTxRef('');
      setNotice({
        ok: true,
        text: bn
          ? `পেমেন্ট অনুরোধ (${outcome.paymentId}) Pending হিসেবে সংরক্ষিত হয়েছে। ${
              verifyBody?.messageBn || 'যাচাই সম্পন্ন না হওয়া পর্যন্ত ক্রেডিট যোগ হবে না।'
            }`
          : `Payment request (${outcome.paymentId}) recorded as Pending. ${
              verifyBody?.message || 'Credits are added only after verification.'
            }`,
      });
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const compat = getCryptoCompatibility(cryptoToken, cryptoNetwork);

  if (!authReady) {
    return (
      <div className="rounded-2xl border border-[#E2E6EC] bg-[#FFFFFF] p-8 text-center text-sm text-[#6B7280]">
        {bn ? 'অ্যাকাউন্ট যাচাই হচ্ছে…' : 'Checking account…'}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#E2E6EC] bg-[#FFFFFF] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#E2E6EC] bg-[#F5F6F8] text-[#111318]">
          <WalletIcon className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-[#111318] [text-wrap:balance]">
          {bn ? (
            <>
              PP AI Wallet ব্যবহার করতে <span className="whitespace-nowrap">সাইন-ইন</span> করুন
            </>
          ) : (
            'Sign in to access your PP AI Wallet'
          )}
        </h2>
        <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">
          {bn
            ? 'আপনার ক্রেডিট ব্যালেন্স, প্যাকেজ, bKash/Nagad পেমেন্ট হিস্ট্রি ও নিরাপদ লেনদেন দেখতে Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।'
            : 'Sign in with Google to view your credit balance, packages, payment history, and transactions.'}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{bn ? 'Google দিয়ে সাইন-ইন' : 'Sign in with Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header + Owner Badge */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <p className="text-xs font-medium text-[#6B7280]">PP AI · Poran Photo AI</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#111318]">
            {bn ? 'Unified Wallet ও পেমেন্ট' : 'Unified Wallet & Payments'}
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            {user.email}
            {isOwner ? (bn ? ' · Owner · ফ্রি অ্যাক্সেস সক্রিয়' : ' · Owner · Free Access Active') : ''}
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={loadData}
          className="inline-flex min-h-[40px] w-fit items-center gap-2 rounded-lg border border-[#D1D5DB] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F9FAFB] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {isOwner ? (
        <div className="flex items-start gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 text-sm text-[#1E3A8A]">
          <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            {bn
              ? 'সার্ভার থেকে আপনার Owner অ্যাকাউন্ট যাচাই হয়েছে। আপনার জন্য AI Photo Editing সম্পূর্ণ ফ্রি, কোনো প্যাকেজ কেনা বা ক্রেডিট কাটা হবে না।'
              : 'Your Owner account is verified on the server. AI Photo Editing is free with no package purchase or credit deduction.'}
          </p>
        </div>
      ) : null}

      {/* Wallet Balance KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-5">
          <p className="text-xs font-medium text-[#6B7280]">
            {bn ? 'Available Balance (ক্রেডিট)' : 'Available Balance'}
          </p>
          <p className="mt-1 font-display text-3xl font-bold text-[#111318] tabular-nums">
            {isOwner ? '∞' : wallet?.balance ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {isOwner ? (bn ? 'Owner ফ্রি অ্যাক্সেস' : 'Owner free access') : 'AI Credits'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-5">
          <p className="text-xs font-medium text-[#6B7280]">
            {bn ? 'Purchased Credits' : 'Purchased Credits'}
          </p>
          <p className="mt-1 font-display text-3xl font-bold text-[#111318] tabular-nums">
            {wallet?.purchasedCredits ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {bn ? 'যাচাইকৃত পেমেন্ট থেকে' : 'From verified payments'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-5">
          <p className="text-xs font-medium text-[#6B7280]">
            {bn ? 'Used Credits' : 'Used Credits'}
          </p>
          <p className="mt-1 font-display text-3xl font-bold text-[#111318] tabular-nums">
            {wallet?.usedCredits ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {bn ? 'সফল এডিটিংয়ে ব্যবহৃত' : 'Consumed on successful edits'}
          </p>
        </div>
      </div>

      {/* Package Selector */}
      <section aria-labelledby="packages-heading" className="space-y-4">
        <div>
          <h3 id="packages-heading" className="text-lg font-bold text-[#111318]">
            {bn ? '১. প্যাকেজ নির্বাচন করুন' : '1. Choose a package'}
          </h3>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {bn
              ? 'ক্রেডিট শুধু সফল AI এডিটিংয়ে খরচ হবে; এডিটিং ব্যর্থ হলে ফেরত দেওয়া হবে।'
              : 'Credits are charged only on successful AI edits; failed edits are refunded.'}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {packages.map((pkg) => {
            const active = selectedPackage?.id === pkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => handleSelectPackage(pkg)}
                aria-pressed={active}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E2E6EC] bg-[#FFFFFF] hover:border-[#9CA3AF]'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-[#111318]">
                    {bn ? pkg.nameBn : pkg.nameEn}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#111318] tabular-nums">
                    ৳{pkg.priceBdt}
                  </p>
                  <p className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                    {pkg.credits} Credits
                  </p>
                  <p className="mt-2 text-xs text-[#4B5563] leading-relaxed">
                    {bn ? pkg.descriptionBn : pkg.descriptionEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Payment Cards */}
      <section aria-labelledby="payment-methods-heading" className="space-y-4">
        <h3 id="payment-methods-heading" className="text-lg font-bold text-[#111318]">
          {bn ? '২. পেমেন্ট পদ্ধতি' : '2. Payment methods'}
        </h3>

        {/* Method Selector Grid (Strictly bKash, Nagad, Binance — NO Bitget/Good Wallet) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('bkash');
              setNotice(null);
            }}
            aria-pressed={activeTab === 'bkash'}
            className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
              activeTab === 'bkash'
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-[#E2E6EC] bg-[#FFFFFF] hover:border-[#9CA3AF]'
            }`}
          >
            <p className="text-xs text-[#6B7280]">{bn ? 'Local Payment' : 'Local Payment'}</p>
            <p className="mt-0.5 text-base font-bold text-[#111318]">bKash</p>
            <p className="mt-1 text-xs text-[#4B5563]">
              {providerStatus?.bkash.configured
                ? bn ? 'মার্চেন্ট API সংযুক্ত' : 'Merchant API connected'
                : bn ? 'Credentials অপেক্ষমাণ' : 'Awaiting credentials'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('nagad');
              setNotice(null);
            }}
            aria-pressed={activeTab === 'nagad'}
            className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
              activeTab === 'nagad'
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-[#E2E6EC] bg-[#FFFFFF] hover:border-[#9CA3AF]'
            }`}
          >
            <p className="text-xs text-[#6B7280]">{bn ? 'Local Payment' : 'Local Payment'}</p>
            <p className="mt-0.5 text-base font-bold text-[#111318]">Nagad</p>
            <p className="mt-1 text-xs text-[#4B5563]">
              {providerStatus?.nagad.configured
                ? bn ? 'মার্চেন্ট API সংযুক্ত' : 'Merchant API connected'
                : bn ? 'Credentials অপেক্ষমাণ' : 'Awaiting credentials'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('binance');
              setNotice(null);
            }}
            aria-pressed={activeTab === 'binance'}
            className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
              activeTab === 'binance'
                ? 'border-[#D97706] bg-[#FFFBEB]'
                : 'border-[#E2E6EC] bg-[#FFFFFF] hover:border-[#9CA3AF]'
            }`}
          >
            <p className="text-xs text-[#6B7280]">Cryptocurrency Payment</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-base font-bold text-[#111318]">
              <Lock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              <span>Binance</span>
            </p>
            <p className="mt-1 text-xs text-[#B45309]">
              {bn ? 'Disabled · আইনগত অনুমোদন অপেক্ষমাণ' : 'Disabled · Pending legal approval'}
            </p>
          </button>
        </div>

        {/* Active Payment Panel */}
        <div className="rounded-2xl border border-[#E2E6EC] bg-[#FFFFFF] p-5 sm:p-6">
          {activeTab === 'binance' ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    {bn
                      ? 'Cryptocurrency পেমেন্ট বর্তমানে সম্পূর্ণ বন্ধ (Disabled)'
                      : 'Cryptocurrency payments are currently disabled'}
                  </p>
                  <p className="leading-relaxed">
                    {bn
                      ? settings?.cryptoComplianceNoteBn ||
                        providerStatus?.binance.noteBn ||
                        'বাংলাদেশ ব্যাংকের নির্দেশনা অনুযায়ী ক্রিপ্টোকারেন্সি লেনদেন নিষিদ্ধ হওয়ায় কোনো বাস্তব Binance ডিপোজিট গ্রহণ করা হচ্ছে না।'
                      : settings?.cryptoComplianceNoteEn ||
                        providerStatus?.binance.noteEn ||
                        'Cryptocurrency transactions are prohibited under Bangladesh Bank directives; no real Binance deposits are accepted.'}
                  </p>
                </div>
              </div>

              {/* Token & Network compatibility inspector (NO BTC/BNB, NO fake deposit address/QR) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#111318]">
                    {bn ? 'Token নির্বাচন (শুধু USDT, USDC, CELO)' : 'Select Token (USDT, USDC, CELO only)'}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {CRYPTO_TOKENS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setCryptoToken(t)}
                        aria-pressed={cryptoToken === t}
                        className={`min-h-[42px] rounded-lg border font-mono text-xs font-semibold cursor-pointer ${
                          cryptoToken === t
                            ? 'border-[#111318] bg-[#111318] text-white'
                            : 'border-[#E2E6EC] bg-[#F9FAFB] text-[#374151]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#111318]">
                    {bn ? 'Blockchain Network নির্বাচন' : 'Select Blockchain Network'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CRYPTO_NETWORKS.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setCryptoNetwork(n.id)}
                        aria-pressed={cryptoNetwork === n.id}
                        className={`min-h-[42px] rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                          cryptoNetwork === n.id
                            ? 'border-[#111318] bg-[#111318] text-white'
                            : 'border-[#E2E6EC] bg-[#F9FAFB] text-[#374151]'
                        }`}
                      >
                        {n.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {compat ? (
                <div className="rounded-xl border border-[#E2E6EC] bg-[#F9FAFB] p-4 space-y-2 text-sm">
                  <p className="font-semibold text-[#111318]">
                    {compat.token} · {compat.networkLabel}
                  </p>
                  <p className="text-xs text-[#4B5563]">
                    {bn ? compat.noteBn : compat.noteEn}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-[#6B7280]">
                    <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-[#FFFFFF] p-3">
                      <p className="font-semibold text-[#374151]">Deposit Address</p>
                      <p className="mt-1">
                        {bn
                          ? 'আইনগত ও প্রোভাইডার অনুমোদন না থাকায় কোনো Deposit Address দেখানো হচ্ছে না।'
                          : 'Hidden — no deposit address is issued while crypto payments are disabled.'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-[#FFFFFF] p-3">
                      <p className="font-semibold text-[#374151]">QR Code / Transaction Hash</p>
                      <p className="mt-1">
                        {bn
                          ? 'কোনো অনুমানকৃত Contract Address বা ভুয়া QR কোড দেখানো হয় না।'
                          : 'No guessed contract addresses or placeholder QR codes are displayed.'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              <p className="text-xs text-[#6B7280]">
                {bn
                  ? 'নিরাপত্তা নীতি: PP AI কখনো আপনার Binance Seed Phrase, Private Key বা Wallet Password চাইবে না।'
                  : 'Security notice: PP AI will never ask for your Binance seed phrase, private key, or wallet password.'}
              </p>

              <button
                type="button"
                disabled
                className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center rounded-lg bg-[#E5E7EB] px-5 py-2.5 text-sm font-semibold text-[#6B7280] cursor-not-allowed"
              >
                {bn ? 'Binance পেমেন্ট বর্তমানে বন্ধ আছে' : 'Binance Payment Disabled'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-[#111318]">
                    {activeTab === 'bkash' ? 'bKash Payment' : 'Nagad Payment'}
                  </h4>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {activeTab === 'bkash'
                      ? bn ? providerStatus?.bkash.noteBn : providerStatus?.bkash.noteEn
                      : bn ? providerStatus?.nagad.noteBn : providerStatus?.nagad.noteEn}
                  </p>
                </div>
                {selectedPackage ? (
                  <p className="font-mono text-sm font-semibold text-[#111318] tabular-nums">
                    ৳{selectedPackage.priceBdt} · {selectedPackage.credits} Credits
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="payment-amount" className="text-xs font-semibold text-[#374151]">
                    {bn ? 'Payment Amount (BDT)' : 'Payment Amount (BDT)'}
                  </label>
                  <input
                    id="payment-amount"
                    type="number"
                    readOnly
                    value={amountInput}
                    className="min-h-[44px] w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-sm font-mono tabular-nums text-[#111318]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="payment-txref" className="text-xs font-semibold text-[#374151]">
                    {bn ? 'Transaction ID' : 'Transaction ID'}
                  </label>
                  <input
                    id="payment-txref"
                    type="text"
                    required
                    minLength={6}
                    maxLength={80}
                    value={txRef}
                    onChange={(e) => {
                      setTxRef(e.target.value);
                      if (notice) setNotice(null);
                    }}
                    placeholder={activeTab === 'bkash' ? 'e.g. BKASH9A8B7C' : 'e.g. NGD1234567'}
                    className="min-h-[44px] w-full rounded-lg border border-[#D1D5DB] bg-[#FFFFFF] px-3 text-sm font-mono uppercase text-[#111318] placeholder:normal-case placeholder:text-[#9CA3AF]"
                  />
                </div>
              </div>

              <p className="text-xs text-[#6B7280]">
                {bn
                  ? 'নিরাপত্তা নীতি: শুধু আপনার দেওয়া Transaction ID বা Screenshot দেখে ক্রেডিট যোগ করা হয় না। নির্ভরযোগ্য প্রোভাইডার API অথবা Admin যাচাইয়ের পরই Status Successful হবে।'
                  : 'Security policy: Credits are never granted on user-supplied TxIDs or screenshots alone. Verification must succeed via official provider API or Admin audit.'}
              </p>

              {notice ? (
                <p
                  role="status"
                  className={`text-sm font-medium ${notice.ok ? 'text-[#15803D]' : 'text-[#DC2626]'}`}
                >
                  {notice.text}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting || !selectedPackage}
                className="inline-flex min-h-[46px] items-center justify-center rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? bn ? 'জমা দেওয়া হচ্ছে…' : 'Submitting…'
                  : bn ? 'যাচাইয়ের জন্য জমা দিন (Pending)' : 'Submit for Verification (Pending)'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* History Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E6EC] pb-2">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setHistoryTab('payments')}
              className={`pb-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                historyTab === 'payments'
                  ? 'border-[#1D4ED8] text-[#111318]'
                  : 'border-transparent text-[#6B7280] hover:text-[#111318]'
              }`}
            >
              {bn ? `Payment History (${payments.length})` : `Payment History (${payments.length})`}
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('transactions')}
              className={`pb-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                historyTab === 'transactions'
                  ? 'border-[#1D4ED8] text-[#111318]'
                  : 'border-transparent text-[#6B7280] hover:text-[#111318]'
              }`}
            >
              {bn ? `Transaction History (${transactions.length})` : `Transaction History (${transactions.length})`}
            </button>
          </div>
        </div>

        {historyTab === 'payments' ? (
          payments.length === 0 ? (
            <p className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-6 text-sm text-[#6B7280]">
              {bn ? 'এখনো কোনো পেমেন্ট রেকর্ড নেই।' : 'No payment records yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E6EC] bg-[#FFFFFF]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E6EC] bg-[#F9FAFB] text-xs font-semibold text-[#4B5563]">
                  <tr>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">TxID</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF3]">
                  {payments.map((p) => {
                    const st = STATUS_LABEL[p.status];
                    return (
                      <tr key={p.paymentId}>
                        <td className="px-4 py-3 font-semibold uppercase text-[#111318]">{p.method}</td>
                        <td className="px-4 py-3 text-[#374151]">{p.packageName}</td>
                        <td className="px-4 py-3 font-mono text-xs text-[#4B5563]">{p.transactionRef}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-[#111318]">৳{p.amountBdt}</td>
                        <td className={`px-4 py-3 text-xs font-semibold ${st.cls}`}>
                          {bn ? st.bn : st.en}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : transactions.length === 0 ? (
          <p className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-6 text-sm text-[#6B7280]">
            {bn ? 'এখনো কোনো ওয়ালেট লেনদেন নেই।' : 'No wallet transactions yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E6EC] bg-[#FFFFFF]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E6EC] bg-[#F9FAFB] text-xs font-semibold text-[#4B5563]">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Credits</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFF3]">
                {transactions.map((t) => (
                  <tr key={t.txId}>
                    <td className="px-4 py-3 text-xs font-semibold text-[#111318]">{t.type}</td>
                    <td
                      className={`px-4 py-3 font-mono tabular-nums font-semibold ${
                        t.amountCredits >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                      }`}
                    >
                      {t.amountCredits > 0 ? `+${t.amountCredits}` : t.amountCredits}
                    </td>
                    <td className="px-4 py-3 text-[#374151]">{t.description}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#6B7280]">{t.referenceId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
