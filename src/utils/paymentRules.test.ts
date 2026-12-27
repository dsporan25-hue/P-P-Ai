import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicPaymentId,
  calculateCreditDeltaForStatus,
  canAffordAiEdit,
  computeAdminPaymentMetrics,
  getCryptoCompatibility,
  isTokenNetworkSelectable,
  isValidStatusTransition,
  normalizeTransactionRef,
  validateLocalPaymentSubmission,
} from './paymentRules';
import type { PaymentDoc } from '../shared/walletTypes';

test('deterministic payment IDs normalize case to block duplicate transaction claims', () => {
  assert.equal(normalizeTransactionRef(' ab12cd34 '), 'AB12CD34');
  assert.equal(
    buildDeterministicPaymentId('bkash', 'ab12cd34'),
    buildDeterministicPaymentId('bkash', 'AB12CD34')
  );
  assert.equal(buildDeterministicPaymentId('nagad', 'txn998877'), 'nagad_TXN998877');
});

test('validateLocalPaymentSubmission blocks binance crypto and invalid TxIDs', () => {
  const cryptoAttempt = validateLocalPaymentSubmission({
    method: 'binance',
    transactionRef: '0xABCDEF123456',
    amountBdt: 99,
    expectedPriceBdt: 99,
    binanceEnabled: false,
  });
  assert.equal(cryptoAttempt.ok, false);

  const shortTxn = validateLocalPaymentSubmission({
    method: 'bkash',
    transactionRef: '123',
    amountBdt: 99,
    expectedPriceBdt: 99,
    binanceEnabled: false,
  });
  assert.equal(shortTxn.ok, false);

  const mismatchedAmount = validateLocalPaymentSubmission({
    method: 'nagad',
    transactionRef: 'NGD123456',
    amountBdt: 10,
    expectedPriceBdt: 99,
    binanceEnabled: false,
  });
  assert.equal(mismatchedAmount.ok, false);

  const valid = validateLocalPaymentSubmission({
    method: 'bkash',
    transactionRef: 'bkash998877',
    amountBdt: 249,
    expectedPriceBdt: 249,
    binanceEnabled: false,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.paymentId, 'bkash_BKASH998877');
  }
});

test('crypto compatibility matrix rejects CELO on BEP-20 and flags USDT on Celo for live verification', () => {
  assert.equal(isTokenNetworkSelectable('USDT', 'bsc_bep20'), true);
  assert.equal(isTokenNetworkSelectable('USDC', 'bsc_bep20'), true);
  assert.equal(isTokenNetworkSelectable('USDC', 'celo'), true);
  assert.equal(isTokenNetworkSelectable('CELO', 'celo'), true);
  assert.equal(isTokenNetworkSelectable('CELO', 'bsc_bep20'), false);
  assert.equal(isTokenNetworkSelectable('USDT', 'celo'), false);
  assert.equal(getCryptoCompatibility('USDT', 'celo')?.binanceDepositSupported, 'verify_live');
  assert.equal(getCryptoCompatibility('USDC', 'bsc_bep20')?.contractAddress, null);
});

test('payment status transitions and credit delta protect against double crediting', () => {
  assert.equal(isValidStatusTransition('pending', 'successful'), true);
  assert.equal(isValidStatusTransition('pending', 'verifying'), true);
  assert.equal(isValidStatusTransition('successful', 'refunded'), true);
  assert.equal(isValidStatusTransition('successful', 'pending'), false);
  assert.equal(isValidStatusTransition('failed', 'successful'), false);
  assert.equal(isValidStatusTransition('refunded', 'successful'), false);

  assert.equal(calculateCreditDeltaForStatus('pending', 'successful', 60), 60);
  assert.equal(calculateCreditDeltaForStatus('successful', 'successful', 60), 0);
  assert.equal(calculateCreditDeltaForStatus('successful', 'refunded', 60), -60);
});

test('owner free access bypasses credit balance checks while regular users require credits', () => {
  assert.equal(canAffordAiEdit({ isOwner: true, availableBalance: 0, creditCost: 2 }), true);
  assert.equal(canAffordAiEdit({ isOwner: false, availableBalance: 1, creditCost: 2 }), false);
  assert.equal(canAffordAiEdit({ isOwner: false, availableBalance: 2, creditCost: 2 }), true);
});

test('computeAdminPaymentMetrics aggregates sales and counts accurately', () => {
  const samplePayments: PaymentDoc[] = [
    {
      paymentId: 'bkash_AAA111',
      userId: 'u1',
      userEmail: 'a@example.com',
      method: 'bkash',
      packageId: 'starter',
      packageName: 'Starter',
      amountBdt: 99,
      creditsToGrant: 20,
      transactionRef: 'AAA111',
      status: 'successful',
      providerVerified: true,
    },
    {
      paymentId: 'nagad_BBB222',
      userId: 'u2',
      userEmail: 'b@example.com',
      method: 'nagad',
      packageId: 'standard',
      packageName: 'Standard',
      amountBdt: 249,
      creditsToGrant: 60,
      transactionRef: 'BBB222',
      status: 'pending',
      providerVerified: false,
    },
  ];

  const metrics = computeAdminPaymentMetrics(samplePayments);
  assert.equal(metrics.totalPayments, 2);
  assert.equal(metrics.successfulPayments, 1);
  assert.equal(metrics.pendingPayments, 1);
  assert.equal(metrics.totalSalesBdt, 99);
  assert.equal(metrics.bkashCount, 1);
  assert.equal(metrics.nagadCount, 1);
  assert.equal(metrics.packageSales['Starter']?.count, 1);
});
