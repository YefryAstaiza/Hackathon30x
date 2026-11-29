import { describe, expect, it } from 'vitest';
import {
  CRYPTO_DEMO_STORAGE_KEY,
  SIMULATED_CONFIRMATION_DELAY_MS,
  createCryptoTransferState,
  getCryptoAccountBalanceDebitCents,
  getCryptoAvailableBalance,
  getCryptoMaxSendAmount,
  parseCryptoAmountToAtomic,
  quoteCryptoTransfer,
  readCryptoTransferState,
  resolveBelotagAlias,
  resolveCryptoTransfer,
  startCryptoTransfer,
  writeCryptoTransferState,
  type CryptoTransferDraft,
  type CryptoTransferStorage,
} from './cryptoTransferDemo';

class MemoryStorage implements CryptoTransferStorage {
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

const usdtDraft: CryptoTransferDraft = {
  idempotencyKey: 'send-demo-1',
  rail: 'usdt',
  recipientId: 'recipient-multi',
  amountAtomic: 10_000,
  network: 'polygon',
  networkConfirmed: true,
};

describe('crypto transfer demo domain', () => {
  it('quotes integer amounts, fees, approximate USD, and max-send balance', () => {
    const state = createCryptoTransferState();
    const result = quoteCryptoTransfer(usdtDraft, state, 10_000);

    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;

    expect(result.quote.amountAtomic).toBe(10_000);
    expect(result.quote.feeAtomic).toBe(15);
    expect(result.quote.totalAtomic).toBe(10_015);
    expect(result.quote.usdEquivalentCents).toBe(10_000);
    expect(getCryptoAvailableBalance(state, 'USDT')).toBe(50_000);
    expect(getCryptoMaxSendAmount(state, 'USDT', 15)).toBe(49_985);
    expect(parseCryptoAmountToAtomic('USDT', '10,05')).toBe(1_005);
    expect(parseCryptoAmountToAtomic('BTC', '0,00000001')).toBe(1);
    expect(parseCryptoAmountToAtomic('BTC', '0,000000001')).toBeNull();
  });

  it('rejects a network the selected recipient has not confirmed', () => {
    const result = quoteCryptoTransfer(
      { ...usdtDraft, idempotencyKey: 'send-wrong-network', network: 'tron' },
      createCryptoTransferState(),
      10_000,
    );

    expect(result.kind).toBe('network-not-accepted');
  });

  it('requires explicit recipient network confirmation before sending USDT', () => {
    const result = quoteCryptoTransfer(
      { ...usdtDraft, idempotencyKey: 'send-no-network-confirmation', networkConfirmed: false },
      createCryptoTransferState(),
      10_000,
    );

    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;

    const started = startCryptoTransfer(createCryptoTransferState(), result.quote, 10_001, true);
    expect(started.kind).toBe('network-not-confirmed');
    expect(started.state.transfers).toHaveLength(0);
  });

  it('rejects below-minimum and insufficient transfers without reserving funds', () => {
    const initial = createCryptoTransferState();
    const belowMinimum = quoteCryptoTransfer(
      { ...usdtDraft, idempotencyKey: 'send-small', amountAtomic: 24 },
      initial,
      10_000,
    );
    expect(belowMinimum.kind).toBe('below-minimum');

    const insufficient = quoteCryptoTransfer(
      { ...usdtDraft, idempotencyKey: 'send-too-large', amountAtomic: 49_990 },
      initial,
      10_000,
    );
    expect(insufficient.kind).toBe('insufficient');
    expect(initial.transfers).toHaveLength(0);
    expect(getCryptoAvailableBalance(initial, 'USDT')).toBe(50_000);
  });

  it('fails before sending when offline and leaves the balance unchanged', () => {
    const state = createCryptoTransferState();
    const quoted = quoteCryptoTransfer(usdtDraft, state, 10_000);
    expect(quoted.kind).toBe('ready');
    if (quoted.kind !== 'ready') return;

    const result = startCryptoTransfer(state, quoted.quote, 10_001, false);
    expect(result.kind).toBe('offline');
    expect(result.state.transfers).toHaveLength(0);
    expect(getCryptoAvailableBalance(result.state, 'USDT')).toBe(50_000);
  });

  it('reserves pending USDT, then settles one debit even on repeated status checks', () => {
    const initial = createCryptoTransferState();
    const quoted = quoteCryptoTransfer(usdtDraft, initial, 10_000);
    expect(quoted.kind).toBe('ready');
    if (quoted.kind !== 'ready') return;

    const started = startCryptoTransfer(initial, quoted.quote, 10_001, true);
    expect(started.kind).toBe('pending');
    if (started.kind !== 'pending') return;
    expect(started.transfer.completesAtMs).toBe(10_001 + SIMULATED_CONFIRMATION_DELAY_MS);
    expect(started.state.balances.usdtCents).toBe(50_000);
    expect(started.state.transfers[0]?.reservedAtomic).toBe(10_015);
    expect(getCryptoAvailableBalance(started.state, 'USDT')).toBe(39_985);

    const completed = resolveCryptoTransfer(started.state, quoted.quote.transferId, 20_000, true);
    expect(completed.kind).toBe('completed');
    expect(completed.state.balances.usdtCents).toBe(39_985);
    expect(getCryptoAvailableBalance(completed.state, 'USDT')).toBe(39_985);

    const repeated = resolveCryptoTransfer(completed.state, quoted.quote.transferId, 30_000, true);
    expect(repeated.kind).toBe('already-completed');
    expect(repeated.state.balances.usdtCents).toBe(39_985);
    expect(repeated.state.transfers).toHaveLength(1);
  });

  it('calculates BTC on-chain fees and USD equivalent in satoshis and integer cents', () => {
    const state = createCryptoTransferState();
    const result = quoteCryptoTransfer(
      {
        idempotencyKey: 'btc-onchain-1',
        rail: 'btc-onchain',
        recipientId: 'btc-recipient-1',
        amountAtomic: 10_000,
        network: 'bitcoin',
        speed: 'standard',
      },
      state,
      10_000,
    );

    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    expect(result.quote.feeAtomic).toBe(3_000);
    expect(result.quote.totalAtomic).toBe(13_000);
    expect(result.quote.usdEquivalentCents).toBe(800);
  });

  it('keeps an unknown result reserved and blocks retrying the same transfer', () => {
    const initial = createCryptoTransferState();
    const quoted = quoteCryptoTransfer(usdtDraft, initial, 10_000);
    expect(quoted.kind).toBe('ready');
    if (quoted.kind !== 'ready') return;

    const started = startCryptoTransfer(initial, quoted.quote, 10_001, true);
    expect(started.kind).toBe('pending');
    expect(getCryptoAccountBalanceDebitCents(started.state)).toBe(10_015);

    const unknown = resolveCryptoTransfer(started.state, quoted.quote.transferId, 20_000, false);
    expect(unknown.kind).toBe('unknown');
    expect(getCryptoAvailableBalance(unknown.state, 'USDT')).toBe(39_985);
    expect(getCryptoAccountBalanceDebitCents(unknown.state)).toBe(10_015);

    const duplicate = startCryptoTransfer(unknown.state, quoted.quote, 20_001, true);
    expect(duplicate.kind).toBe('already-pending');
    expect(duplicate.state.transfers).toHaveLength(1);

    const completed = resolveCryptoTransfer(duplicate.state, quoted.quote.transferId, 20_002, true);
    expect(completed.kind).toBe('completed');
    expect(completed.state.balances.usdtCents).toBe(39_985);
    expect(getCryptoAccountBalanceDebitCents(completed.state)).toBe(10_015);
  });

  it.each([
    ['invoice-expired', 'invoice-expired'],
    ['invoice-paid', 'invoice-paid'],
  ] as const)('does not send a Lightning invoice with state %s', (invoiceId, expectedKind) => {
    const result = quoteCryptoTransfer(
      {
        idempotencyKey: `send-${invoiceId}`,
        rail: 'btc-lightning',
        recipientId: 'recipient-lightning',
        invoiceId,
        amountAtomic: 0,
      },
      createCryptoTransferState(),
      10_000,
    );

    expect(result.kind).toBe(expectedKind);
  });

  it('records a Lightning no-route failure without deducting balance', () => {
    const initial = createCryptoTransferState();
    const quoted = quoteCryptoTransfer(
      {
        idempotencyKey: 'send-no-route',
        rail: 'btc-lightning',
        recipientId: 'recipient-lightning',
        invoiceId: 'invoice-no-route',
        amountAtomic: 0,
      },
      initial,
      10_000,
    );

    expect(quoted.kind).toBe('ready');
    if (quoted.kind !== 'ready') return;

    const result = startCryptoTransfer(initial, quoted.quote, 10_001, true);

    expect(result.kind).toBe('failed');
    expect(result.state.balances.btcSats).toBe(initial.balances.btcSats);
    expect(result.state.transfers[0].status).toBe('failed');
    expect(result.state.transfers[0].reservedAtomic).toBe(0);
    expect(getCryptoAccountBalanceDebitCents(result.state)).toBe(0);
  });

  it('resolves known belotag contacts, missing aliases, and self-sends safely', () => {
    expect(resolveBelotagAlias('$mateo.rivera', '$camila.disena').kind).toBe('recipient');
    expect(resolveBelotagAlias('$missing.demo', '$camila.disena').kind).toBe('not-found');
    expect(resolveBelotagAlias('$camila.disena', '$camila.disena').kind).toBe('self');
  });

  it('completes a belotag demo transfer exactly once', () => {
    const initial = createCryptoTransferState();
    const quoted = quoteCryptoTransfer(
      {
        idempotencyKey: 'belotag-send-1',
        rail: 'belotag',
        recipientId: 'mateo-rivera',
        amountAtomic: 1_000,
      },
      initial,
      10_000,
    );
    expect(quoted.kind).toBe('ready');
    if (quoted.kind !== 'ready') return;

    const sent = startCryptoTransfer(initial, quoted.quote, 10_001, true);
    expect(sent.kind).toBe('completed');
    expect(sent.state.balances.usdtCents).toBe(48_975);
    expect(sent.state.transfers).toHaveLength(1);
  });

  it('persists pending transfers and validates stored state on reload', () => {
    const storage = new MemoryStorage();
    const state = createCryptoTransferState();
    const quoted = quoteCryptoTransfer(usdtDraft, state, 10_000);
    expect(quoted.kind).toBe('ready');
    if (quoted.kind !== 'ready') return;

    const started = startCryptoTransfer(state, quoted.quote, 10_001, true);
    writeCryptoTransferState(storage, started.state);
    expect(storage.getItem(CRYPTO_DEMO_STORAGE_KEY)).not.toBeNull();
    expect(readCryptoTransferState(storage)).toEqual(started.state);
  });
});
