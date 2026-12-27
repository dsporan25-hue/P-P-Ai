import React, { useEffect, useMemo, useState } from 'react';
import { Database, RefreshCw, ShieldAlert } from 'lucide-react';
import type { Language } from '../i18n/copy';
import {
  adminSavePackage,
  adminSavePaymentSettings,
  adminUpdatePaymentStatus,
  fetchAdminOverview,
  seedDefaultPackagesAndSettings,
} from '../services/walletService';
import type {
  AiUsageDoc,
  PackageDoc,
  PaymentDoc,
  PaymentSettingsDoc,
  TransactionDoc,
  UserProfileDoc,
} from '../shared/walletTypes';
import { computeAdminPaymentMetrics } from '../utils/paymentRules';

interface AdminDashboardViewProps {
  language: Language;
  isOwner: boolean;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ language, isOwner }) => {
  const bn = language === 'bn';
  const [users, setUsers] = useState<UserProfileDoc[]>([]);
  const [payments, setPayments] = useState<PaymentDoc[]>([]);
  const [transactions, setTransactions] = useState<TransactionDoc[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsageDoc[]>([]);
  const [packages, setPackages] = useState<PackageDoc[]>([]);
  const [settings, setSettings] = useState<PaymentSettingsDoc | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [tab, setTab] = useState<'payments' | 'packages' | 'settings' | 'usage'>('payments');

  const loadAll = async () => {
    if (!isOwner) return;
    setLoading(true);
    try {
      const data = await fetchAdminOverview();
      setUsers(data.users);
      setPayments(data.payments);
      setTransactions(data.transactions);
      setAiUsage(data.aiUsage);
      setPackages(data.packages);
      setSettings(data.settings);
    } catch {
      setNotice({
        ok: false,
        text: bn
          ? 'Admin ডেটা লোড করা যায়নি। Firestore অনুমতি যাচাই করুন।'
          : 'Could not load Admin overview. Verify Firestore permissions.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOwner) {
      loadAll();
    }
  }, [isOwner]);

  const metrics = useMemo(() => computeAdminPaymentMetrics(payments), [payments]);
  const totalAiCost = useMemo(
    () => aiUsage.reduce((sum, u) => sum + (u.estimatedCostUsd || 0), 0),
    [aiUsage]
  );
  const totalCreditsUsed = useMemo(
    () => aiUsage.reduce((sum, u) => sum + (u.creditCharged || 0), 0),
    [aiUsage]
  );

  if (!isOwner) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626]" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-bold text-[#991B1B]">
          {bn ? 'অনুমতি নেই (Admin Only)' : 'Access Denied (Admin Only)'}
        </h2>
        <p className="mt-2 text-sm text-[#7F1D1D]">
          {bn
            ? 'শুধুমাত্র সার্ভার-যাচাইকৃত PP AI Owner অ্যাকাউন্ট Admin Dashboard ব্যবহার করতে পারবে।'
            : 'Only the server-verified PP AI Owner account can access the Admin Dashboard.'}
        </p>
      </div>
    );
  }

  const handleSeed = async () => {
    setNotice(null);
    setLoading(true);
    try {
      await seedDefaultPackagesAndSettings();
      setNotice({
        ok: true,
        text: bn
          ? 'ডিফল্ট ৪টি প্যাকেজ ও পেমেন্ট সেটিংস Firestore-এ সংরক্ষিত হয়েছে।'
          : 'Default 4 packages and payment settings saved to Firestore.',
      });
      await loadAll();
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentAction = async (
    payment: PaymentDoc,
    nextStatus: 'verifying' | 'successful' | 'failed' | 'refunded'
  ) => {
    setNotice(null);
    try {
      await adminUpdatePaymentStatus({
        payment,
        nextStatus,
        providerVerified: nextStatus === 'successful',
        adminNote:
          nextStatus === 'successful'
            ? 'Verified by Owner/Admin'
            : nextStatus === 'refunded'
            ? 'Refunded by Owner/Admin'
            : `Updated to ${nextStatus}`,
      });
      setNotice({
        ok: true,
        text: `${payment.paymentId} → ${nextStatus}`,
      });
      await loadAll();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Status update failed.',
      });
    }
  };

  const handlePackageSave = async (pkg: PackageDoc) => {
    setNotice(null);
    await adminSavePackage({
      id: pkg.id,
      tier: pkg.tier,
      nameBn: pkg.nameBn,
      nameEn: pkg.nameEn,
      priceBdt: Number(pkg.priceBdt),
      credits: Number(pkg.credits),
      descriptionBn: pkg.descriptionBn,
      descriptionEn: pkg.descriptionEn,
      features: pkg.features,
      active: pkg.active,
      sortOrder: pkg.sortOrder,
    });
    setNotice({ ok: true, text: `${pkg.nameEn} saved.` });
    await loadAll();
  };

  const handleSettingsSave = async () => {
    if (!settings) return;
    setNotice(null);
    await adminSavePaymentSettings({
      bkashEnabled: settings.bkashEnabled,
      nagadEnabled: settings.nagadEnabled,
      // Keep Binance strictly disabled until legal compliance signoff
      binanceEnabled: false,
      bkashLabel: settings.bkashLabel,
      nagadLabel: settings.nagadLabel,
      aiNormalCreditCost: Number(settings.aiNormalCreditCost),
      aiHdCreditCost: Number(settings.aiHdCreditCost),
      cryptoComplianceNoteBn: settings.cryptoComplianceNoteBn,
      cryptoComplianceNoteEn: settings.cryptoComplianceNoteEn,
    });
    setNotice({
      ok: true,
      text: bn ? 'পেমেন্ট সেটিংস সংরক্ষিত হয়েছে।' : 'Payment settings saved.',
    });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <p className="text-xs font-medium text-[#6B7280]">Owner Console · Server-Verified</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#111318]">
            {bn ? 'Admin Dashboard' : 'Admin Dashboard'}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleSeed}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#1D4ED8] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE] cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'প্যাকেজ ও সেটিংস সিড করুন' : 'Initialize Packages & Settings'}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D1D5DB] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F9FAFB] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {notice ? (
        <p
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.ok
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]'
          }`}
        >
          {notice.text}
        </p>
      ) : null}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-4">
          <p className="text-xs text-[#6B7280]">Total Users</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">{users.length}</p>
        </div>
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-4">
          <p className="text-xs text-[#6B7280]">Total Sales</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">৳{metrics.totalSalesBdt}</p>
        </div>
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-4">
          <p className="text-xs text-[#6B7280]">Payments (OK / Pending / Failed)</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums">
            {metrics.successfulPayments} / {metrics.pendingPayments} / {metrics.failedPayments}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280] tabular-nums">
            bKash {metrics.bkashCount} · Nagad {metrics.nagadCount} · Binance {metrics.binanceCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-4">
          <p className="text-xs text-[#6B7280]">AI Usage / Est. Cost</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums">
            {aiUsage.length} · ${totalAiCost.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280] tabular-nums">
            Credits used: {totalCreditsUsed} · Wallet Tx: {transactions.length}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-4 border-b border-[#E2E6EC]">
        {(
          [
            ['payments', `Payments (${payments.length})`],
            ['packages', `Packages (${packages.length})`],
            ['settings', 'Payment Settings'],
            ['usage', `AI Usage & Tx (${aiUsage.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`pb-2.5 text-sm font-semibold border-b-2 cursor-pointer ${
              tab === key
                ? 'border-[#1D4ED8] text-[#111318]'
                : 'border-transparent text-[#6B7280] hover:text-[#111318]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'payments' ? (
        payments.length === 0 ? (
          <p className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-6 text-sm text-[#6B7280]">
            No payment submissions yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E6EC] bg-[#FFFFFF]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#E2E6EC] bg-[#F9FAFB] text-xs font-semibold text-[#4B5563]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Method / TxID</th>
                  <th className="px-4 py-3">Package</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFF3]">
                {payments.map((p) => (
                  <tr key={p.paymentId}>
                    <td className="px-4 py-3 text-[#374151]">{p.userEmail}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className="font-semibold uppercase text-[#111318]">{p.method}</span> · {p.transactionRef}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {p.packageName} · ৳{p.amountBdt} ({p.creditsToGrant} cr)
                    </td>
                    <td className="px-4 py-3 font-semibold text-xs uppercase">{p.status}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {p.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => handlePaymentAction(p, 'verifying')}
                            className="rounded border border-[#D1D5DB] px-2.5 py-1 text-xs font-medium hover:bg-[#F3F4F6] cursor-pointer"
                          >
                            Verifying
                          </button>
                        ) : null}
                        {p.status === 'pending' || p.status === 'verifying' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handlePaymentAction(p, 'successful')}
                              className="rounded bg-[#15803D] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
                            >
                              Approve & Credit
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePaymentAction(p, 'failed')}
                              className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#DC2626] cursor-pointer"
                            >
                              Fail
                            </button>
                          </>
                        ) : null}
                        {p.status === 'successful' ? (
                          <button
                            type="button"
                            onClick={() => handlePaymentAction(p, 'refunded')}
                            className="rounded border border-[#D1D5DB] px-2.5 py-1 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                          >
                            Refund
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {tab === 'packages' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {packages.map((pkg, idx) => (
            <div key={pkg.id} className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111318] uppercase">{pkg.tier}</h3>
                <label className="inline-flex items-center gap-2 text-xs text-[#374151]">
                  <input
                    type="checkbox"
                    checked={pkg.active}
                    onChange={(e) => {
                      const next = [...packages];
                      next[idx] = { ...pkg, active: e.target.checked };
                      setPackages(next);
                    }}
                  />
                  <span>Active</span>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-[#4B5563]">
                  Price (BDT)
                  <input
                    type="number"
                    min={0}
                    value={pkg.priceBdt}
                    onChange={(e) => {
                      const next = [...packages];
                      next[idx] = { ...pkg, priceBdt: Number(e.target.value) };
                      setPackages(next);
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D1D5DB] px-3 text-sm tabular-nums"
                  />
                </label>
                <label className="block text-xs text-[#4B5563]">
                  Credits
                  <input
                    type="number"
                    min={0}
                    value={pkg.credits}
                    onChange={(e) => {
                      const next = [...packages];
                      next[idx] = { ...pkg, credits: Number(e.target.value) };
                      setPackages(next);
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D1D5DB] px-3 text-sm tabular-nums"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => handlePackageSave(pkg)}
                className="inline-flex min-h-[38px] items-center rounded-lg bg-[#111318] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Save {pkg.nameEn}
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'settings' && settings ? (
        <div className="max-w-2xl rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <label className="block text-xs font-semibold text-[#374151]">
              Normal Quality Credit Cost
              <input
                type="number"
                min={0}
                value={settings.aiNormalCreditCost}
                onChange={(e) =>
                  setSettings({ ...settings, aiNormalCreditCost: Number(e.target.value) })
                }
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D1D5DB] px-3 text-sm tabular-nums"
              />
            </label>
            <label className="block text-xs font-semibold text-[#374151]">
              HD Quality Credit Cost
              <input
                type="number"
                min={0}
                value={settings.aiHdCreditCost}
                onChange={(e) =>
                  setSettings({ ...settings, aiHdCreditCost: Number(e.target.value) })
                }
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D1D5DB] px-3 text-sm tabular-nums"
              />
            </label>
          </div>
          <div className="flex items-center gap-6 text-sm text-[#374151]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.bkashEnabled}
                onChange={(e) => setSettings({ ...settings, bkashEnabled: e.target.checked })}
              />
              <span>bKash Enabled</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.nagadEnabled}
                onChange={(e) => setSettings({ ...settings, nagadEnabled: e.target.checked })}
              />
              <span>Nagad Enabled</span>
            </label>
            <label className="inline-flex items-center gap-2 text-[#9CA3AF]">
              <input type="checkbox" checked={false} disabled />
              <span>Binance Locked (Compliance)</span>
            </label>
          </div>
          <button
            type="button"
            onClick={handleSettingsSave}
            className="inline-flex min-h-[42px] items-center rounded-lg bg-[#1D4ED8] px-5 text-sm font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      ) : null}

      {tab === 'usage' ? (
        <div className="space-y-4">
          {Object.keys(metrics.packageSales).length > 0 ? (
            <div className="rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-4">
              <h3 className="text-sm font-bold text-[#111318] mb-2">Package Sales</h3>
              <div className="flex flex-wrap gap-4 text-xs text-[#374151]">
                {Object.entries(metrics.packageSales).map(([name, info]) => (
                  <span key={name} className="font-mono tabular-nums">
                    {name}: {info.count} sold (৳{info.revenueBdt})
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-xl border border-[#E2E6EC] bg-[#FFFFFF]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#E2E6EC] bg-[#F9FAFB] text-xs font-semibold text-[#4B5563]">
                <tr>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Est. Cost</th>
                  <th className="px-4 py-3">Owner Free</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFF3]">
                {aiUsage.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-[#6B7280]">
                      No AI API usage logged yet.
                    </td>
                  </tr>
                ) : (
                  aiUsage.map((u) => (
                    <tr key={u.usageId}>
                      <td className="px-4 py-3">{u.mode} · {u.quality}</td>
                      <td className="px-4 py-3 font-mono text-xs">{u.model}</td>
                      <td className="px-4 py-3 font-semibold">{u.status}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">${u.estimatedCostUsd.toFixed(3)}</td>
                      <td className="px-4 py-3">{u.ownerFree ? 'Yes' : 'No'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
};
