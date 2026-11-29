import { describe, expect, it } from 'vitest';
import {
  createInitialLatamDemoState,
  createLatamQuote,
  INITIAL_LATAM_BALANCE_USDT_CENTS,
  LATAM_DEMO_STORAGE_KEY,
  parseLatamAmountToMinor,
  QUOTE_VALIDITY_MS,
  readLatamDemoState,
  resetLatamDemoState,
  resolveLatamPendingPayment,
  startLatamDemoPayment,
  writeLatamDemoState,
  type LatamDemoStorage,
  type LatamPaymentDraft,
} from './latamPaymentDemo';

class MemoryStorage implements LatamDemoStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const copDraft: LatamPaymentDraft = {
  rail: 'interoperable-qr',
  merchantName: 'Café Bogotá',
  country: 'Colombia',
  currency: 'COP',
  localAmountMinor: 4_200_000,
  localMinorPerUsdt: 420_000,
  feeBasisPoints: 100,
};

describe('LATAM payment demo domain', () => {
  it('parses local amounts using integer minor units', () => {
    expect(parseLatamAmountToMinor('42.000')).toBe(4_200_000);
    expect(parseLatamAmountToMinor('42.000,50')).toBe(4_200_050);
    expect(parseLatamAmountToMinor('0')).toBeNull();
    expect(parseLatamAmountToMinor('')).toBeNull();
    expect(parseLatamAmountToMinor('12.3.4')).toBeNull();
  });

  it('calculates the exchange, commission, and total without fractional currency arithmetic', () => {
    const quote = createLatamQuote(copDraft, 1, 10_000);
    expect(quote.baseUsdtCents).toBe(1_000);
    expect(quote.feeUsdtCents).toBe(10);
    expect(quote.totalUsdtCents).toBe(1_010);
    expect(quote.expiresAtMs).toBe(10_000 + QUOTE_VALIDITY_MS);
  });

  it('debits a successful payment once even when the same confirmation is repeated', () => {
    const initial = createInitialLatamDemoState();
    const quote = createLatamQuote(copDraft, initial.nextPaymentNumber, 10_000);
    const first = startLatamDemoPayment(initial, quote, 'success', 10_001);
    expect(first.kind).toBe('success');
    if (first.kind !== 'success') return;

    const repeated = startLatamDemoPayment(first.state, quote, 'success', 10_002);
    expect(repeated.kind).toBe('already-completed');
    expect(repeated.state.balanceUsdtCents).toBe(INITIAL_LATAM_BALANCE_USDT_CENTS - 1_010);
    expect(repeated.state.receipts).toHaveLength(1);
  });

  it('does not debit an insufficient payment', () => {
    const initial = createInitialLatamDemoState();
    const quote = createLatamQuote(copDraft, initial.nextPaymentNumber, 10_000);
    const result = startLatamDemoPayment(initial, quote, 'insufficient', 10_001);
    expect(result.kind).toBe('insufficient');
    expect(result.state.balanceUsdtCents).toBe(INITIAL_LATAM_BALANCE_USDT_CENTS);
    expect(result.state.receipts).toHaveLength(0);
  });

  it('refreshes an expired quote and requires confirmation against the refreshed quote', () => {
    const initial = createInitialLatamDemoState();
    const quote = createLatamQuote(copDraft, initial.nextPaymentNumber, 10_000);
    const expired = startLatamDemoPayment(initial, quote, 'expired', 10_001);
    expect(expired.kind).toBe('expired');
    if (expired.kind !== 'expired') return;
    expect(expired.refreshedQuote.revision).toBe(2);
    expect(expired.refreshedQuote.paymentId).toBe(quote.paymentId);

    const confirmed = startLatamDemoPayment(initial, expired.refreshedQuote, 'success', 10_002);
    expect(confirmed.kind).toBe('success');
    expect(confirmed.state.balanceUsdtCents).toBe(INITIAL_LATAM_BALANCE_USDT_CENTS - 1_010);
  });

  it('persists pending payments and resolves them with one debit only', () => {
    const storage = new MemoryStorage();
    const initial = createInitialLatamDemoState();
    const quote = createLatamQuote(copDraft, initial.nextPaymentNumber, 10_000);
    const pending = startLatamDemoPayment(initial, quote, 'pending', 10_001);
    expect(pending.kind).toBe('pending');
    if (pending.kind !== 'pending') return;

    writeLatamDemoState(storage, pending.state);
    expect(storage.getItem(LATAM_DEMO_STORAGE_KEY)).not.toBeNull();
    const reopened = readLatamDemoState(storage);
    expect(reopened.pendingPayment?.id).toBe(quote.paymentId);
    expect(reopened.balanceUsdtCents).toBe(INITIAL_LATAM_BALANCE_USDT_CENTS);

    const resolved = resolveLatamPendingPayment(reopened, 10_002);
    expect(resolved.kind).toBe('success');
    expect(resolved.state.pendingPayment).toBeNull();
    expect(resolved.state.balanceUsdtCents).toBe(INITIAL_LATAM_BALANCE_USDT_CENTS - 1_010);

    const repeated = resolveLatamPendingPayment(resolved.state, 10_003);
    expect(repeated.kind).toBe('no-pending');
    expect(repeated.state.balanceUsdtCents).toBe(resolved.state.balanceUsdtCents);
    expect(repeated.state.receipts).toHaveLength(1);
  });

  it('resets the demo balance and clears pending state and receipts', () => {
    const storage = new MemoryStorage();
    writeLatamDemoState(storage, {
      ...createInitialLatamDemoState(),
      balanceUsdtCents: 0,
    });

    const reset = resetLatamDemoState(storage);
    expect(reset.balanceUsdtCents).toBe(INITIAL_LATAM_BALANCE_USDT_CENTS);
    expect(reset.pendingPayment).toBeNull();
    expect(reset.receipts).toHaveLength(0);
    expect(readLatamDemoState(storage)).toEqual(reset);
  });
});
