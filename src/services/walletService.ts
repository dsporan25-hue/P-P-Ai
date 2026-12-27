import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PACKAGES,
  DEFAULT_PAYMENT_SETTINGS,
  type AiUsageDoc,
  type PackageDoc,
  type PaymentDoc,
  type PaymentMethodId,
  type PaymentSettingsDoc,
  type PaymentStatus,
  type TransactionDoc,
  type UserProfileDoc,
  type WalletDoc,
} from '../shared/walletTypes';
import {
  calculateCreditDeltaForStatus,
  isValidStatusTransition,
  validateLocalPaymentSubmission,
} from '../utils/paymentRules';

export async function ensureUserAndWallet(user: User): Promise<void> {
  if (!user.email || !user.emailVerified) return;

  const userRef = doc(db, 'users', user.uid);
  const walletRef = doc(db, 'wallets', user.uid);

  try {
    const [userSnap, walletSnap] = await Promise.all([getDoc(userRef), getDoc(walletRef)]);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email.toLowerCase(),
        displayName: (user.displayName || user.email.split('@')[0] || 'PP AI User').slice(0, 120),
        role: 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (!walletSnap.exists()) {
      await setDoc(walletRef, {
        userId: user.uid,
        balance: 0,
        purchasedCredits: 0,
        usedCredits: 0,
        currency: 'BDT',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function fetchWallet(uid: string): Promise<WalletDoc | null> {
  try {
    const snap = await getDoc(doc(db, 'wallets', uid));
    return snap.exists() ? (snap.data() as WalletDoc) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `wallets/${uid}`);
  }
}

export async function fetchPackages(): Promise<PackageDoc[]> {
  try {
    const q = query(collection(db, 'packages'), orderBy('sortOrder', 'asc'), limit(20));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_PACKAGES.map((p) => ({ ...p }));
    }
    return snap.docs.map((d) => d.data() as PackageDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'packages');
  }
}

export async function fetchPaymentSettings(): Promise<PaymentSettingsDoc> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'payment'));
    if (snap.exists()) {
      return snap.data() as PaymentSettingsDoc;
    }
    return { ...DEFAULT_PAYMENT_SETTINGS };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/payment');
  }
}

export async function fetchUserPayments(uid: string): Promise<PaymentDoc[]> {
  try {
    const q = query(
      collection(db, 'payments'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PaymentDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function fetchUserTransactions(uid: string): Promise<TransactionDoc[]> {
  try {
    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TransactionDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'transactions');
  }
}

export async function submitLocalPayment(params: {
  user: User;
  method: PaymentMethodId;
  pkg: PackageDoc;
  transactionRef: string;
  amountBdt: number;
  binanceEnabled: boolean;
}): Promise<{ ok: true; paymentId: string } | { ok: false; messageBn: string; messageEn: string }> {
  const check = validateLocalPaymentSubmission({
    method: params.method,
    transactionRef: params.transactionRef,
    amountBdt: params.amountBdt,
    expectedPriceBdt: params.pkg.priceBdt,
    binanceEnabled: params.binanceEnabled,
  });
  if (!check.ok) return check;

  const paymentRef = doc(db, 'payments', check.paymentId);
  try {
    const existing = await getDoc(paymentRef);
    if (existing.exists()) {
      return {
        ok: false,
        messageBn: 'এই Transaction ID ইতিমধ্যেই ব্যবহার করা হয়েছে। একই পেমেন্ট দ্বিতীয়বার ব্যবহার করা যাবে না।',
        messageEn: 'This Transaction ID has already been submitted. Duplicate claims are blocked.',
      };
    }

    await setDoc(paymentRef, {
      paymentId: check.paymentId,
      userId: params.user.uid,
      userEmail: (params.user.email || '').toLowerCase(),
      method: params.method,
      packageId: params.pkg.id,
      packageName: params.pkg.nameEn,
      amountBdt: params.pkg.priceBdt,
      creditsToGrant: params.pkg.credits,
      transactionRef: check.normalizedRef,
      status: 'pending',
      providerVerified: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { ok: true, paymentId: check.paymentId };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('permission') || msg.includes('already exists')) {
      return {
        ok: false,
        messageBn:
          'পেমেন্টটি জমা দেওয়া যায়নি। সম্ভবত এই Transaction ID আগেই জমা আছে অথবা Admin এখনো প্যাকেজটি Firestore-এ সক্রিয় করেননি।',
        messageEn:
          'Could not submit payment. This Transaction ID may already exist, or the package is not yet initialized in Firestore by Admin.',
      };
    }
    handleFirestoreError(error, OperationType.CREATE, `payments/${check.paymentId}`);
  }
}

export async function recordAiUsageLog(params: {
  uid: string;
  mode: string;
  quality: 'normal' | 'hd';
  model: string;
  status: 'success' | 'failed' | 'blocked_billing';
  estimatedCostUsd: number;
  creditCharged: number;
  ownerFree: boolean;
}): Promise<void> {
  const usageId = `use_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'ai_usage', usageId), {
      usageId,
      userId: params.uid,
      mode: params.mode.slice(0, 40),
      quality: params.quality,
      model: params.model.slice(0, 80),
      status: params.status,
      estimatedCostUsd: Math.max(0, Math.min(100, params.estimatedCostUsd)),
      creditCharged: Math.max(0, Math.min(1000, params.creditCharged)),
      ownerFree: params.ownerFree,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal telemetry failure must never break the editing workflow
  }
}

// --- Admin Operations (enforced by firestore.rules isAdmin()) ---

export async function seedDefaultPackagesAndSettings(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const pkg of DEFAULT_PACKAGES) {
      batch.set(doc(db, 'packages', pkg.id), {
        ...pkg,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'settings', 'payment'), {
      ...DEFAULT_PAYMENT_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'packages/settings');
  }
}

export async function fetchAdminOverview(): Promise<{
  users: UserProfileDoc[];
  payments: PaymentDoc[];
  transactions: TransactionDoc[];
  aiUsage: AiUsageDoc[];
  packages: PackageDoc[];
  settings: PaymentSettingsDoc;
}> {
  try {
    const [usersSnap, paymentsSnap, txSnap, usageSnap, packages, settings] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'ai_usage'), orderBy('createdAt', 'desc'), limit(100))),
      fetchPackages(),
      fetchPaymentSettings(),
    ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserProfileDoc),
      payments: paymentsSnap.docs.map((d) => d.data() as PaymentDoc),
      transactions: txSnap.docs.map((d) => d.data() as TransactionDoc),
      aiUsage: usageSnap.docs.map((d) => d.data() as AiUsageDoc),
      packages,
      settings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin/overview');
  }
}

/**
 * Atomically transitions a payment status, adjusts the user's wallet balance,
 * and writes an immutable transaction ledger record.
 */
export async function adminUpdatePaymentStatus(params: {
  payment: PaymentDoc;
  nextStatus: PaymentStatus;
  providerVerified: boolean;
  adminNote: string;
}): Promise<void> {
  if (!isValidStatusTransition(params.payment.status, params.nextStatus)) {
    throw new Error(`Invalid status transition: ${params.payment.status} -> ${params.nextStatus}`);
  }

  const paymentRef = doc(db, 'payments', params.payment.paymentId);
  const walletRef = doc(db, 'wallets', params.payment.userId);
  const txId = `tx_${params.nextStatus}_${params.payment.paymentId}`.slice(0, 128);
  const txRef = doc(db, 'transactions', txId);

  try {
    await runTransaction(db, async (trx) => {
      const pSnap = await trx.get(paymentRef);
      if (!pSnap.exists()) {
        throw new Error('Payment record no longer exists.');
      }
      const current = pSnap.data() as PaymentDoc;
      if (!isValidStatusTransition(current.status, params.nextStatus)) {
        throw new Error(`Status already changed to "${current.status}".`);
      }

      const delta = calculateCreditDeltaForStatus(
        current.status,
        params.nextStatus,
        current.creditsToGrant
      );

      trx.update(paymentRef, {
        status: params.nextStatus,
        providerVerified: params.providerVerified,
        adminNote: params.adminNote.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });

      if (delta !== 0) {
        const wSnap = await trx.get(walletRef);
        const wData = wSnap.exists()
          ? (wSnap.data() as WalletDoc)
          : {
              userId: current.userId,
              balance: 0,
              purchasedCredits: 0,
              usedCredits: 0,
              currency: 'BDT' as const,
            };

        const nextBalance = Math.max(0, wData.balance + delta);
        const nextPurchased =
          delta > 0 ? wData.purchasedCredits + delta : Math.max(0, wData.purchasedCredits + delta);

        trx.set(
          walletRef,
          {
            userId: current.userId,
            balance: nextBalance,
            purchasedCredits: nextPurchased,
            usedCredits: wData.usedCredits,
            currency: 'BDT',
            updatedAt: serverTimestamp(),
          },
          { merge: false }
        );

        trx.set(txRef, {
          txId,
          userId: current.userId,
          type: delta > 0 ? 'credit_purchase' : 'credit_refund',
          amountCredits: delta,
          amountBdt: current.amountBdt,
          referenceId: current.paymentId,
          description:
            delta > 0
              ? `${current.packageName} (${current.method.toUpperCase()}) verified`
              : `${current.packageName} (${current.method.toUpperCase()}) refunded`,
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${params.payment.paymentId}`);
  }
}

export async function adminSavePackage(pkg: Omit<PackageDoc, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'packages', pkg.id), {
      ...pkg,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `packages/${pkg.id}`);
  }
}

export async function adminSavePaymentSettings(
  settings: Omit<PaymentSettingsDoc, 'updatedAt'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'settings', 'payment'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch {
    try {
      await setDoc(doc(db, 'settings', 'payment'), {
        ...settings,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/payment');
    }
  }
}
