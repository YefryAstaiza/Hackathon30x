import { describe, expect, it } from 'vitest';
import {
  allocatePayment,
  checkTargetRate,
  DEFAULT_PAYMENT_ORDER,
  EXCHANGE_COPY,
  EXCHANGE_DAILY_LIMIT_USDT_CENTS,
  executeExchange,
  formatMinor,
  moveInOrder,
  parseAmountToMinor,
  quoteExchange,
  simulatedRate,
  type RateTable,
} from './exchange';

const RATES: RateTable = {
  usdt: { decimals: 2, perUsdt: 1 },
  colt: { decimals: 2, perUsdt: 4200 },
  btc: { decimals: 8, perUsdt: 1 / 65000 },
};

describe('quoteExchange', () => {
  it('converts USDT to COLt in integer minor units', () => {
    const q = quoteExchange({ from: 'usdt', to: 'colt', sendMinor: 10000, rates: RATES });
    expect(q).toMatchObject({ ok: true, sendMinor: 10000, receiveMinor: 42000000, feeBps: 0 });
  });

  it('converts to BTC in satoshis and rounds down deterministically', () => {
    const q = quoteExchange({ from: 'usdt', to: 'btc', sendMinor: 6500, rates: RATES });
    expect(q).toMatchObject({ ok: true, receiveMinor: 100000 });
    const q3 = quoteExchange({ from: 'usdt', to: 'btc', sendMinor: 100, rates: RATES });
    expect(q3).toMatchObject({ ok: true, receiveMinor: 1538 });
  });

  it('rejects an amount that would receive nothing', () => {
    const q = quoteExchange({ from: 'colt', to: 'btc', sendMinor: 1, rates: RATES });
    expect(q).toMatchObject({ ok: false, reason: 'too_small' });
  });

  it('applies an optional fee in bps off the received amount', () => {
    const q = quoteExchange({ from: 'usdt', to: 'colt', sendMinor: 10000, rates: RATES, feeBps: 100 });
    expect(q).toMatchObject({ ok: true, receiveMinor: 41580000, feeBps: 100 });
  });

  it('rejects invalid input', () => {
    expect(quoteExchange({ from: 'usdt', to: 'usdt', sendMinor: 100, rates: RATES })).toMatchObject({ ok: false, reason: 'same_currency' });
    expect(quoteExchange({ from: 'usdt', to: 'zzz', sendMinor: 100, rates: RATES })).toMatchObject({ ok: false, reason: 'unknown_currency' });
    expect(quoteExchange({ from: 'usdt', to: 'colt', sendMinor: 0, rates: RATES })).toMatchObject({ ok: false, reason: 'invalid' });
    expect(quoteExchange({ from: 'usdt', to: 'colt', sendMinor: 1.5, rates: RATES })).toMatchObject({ ok: false, reason: 'invalid' });
  });
});

describe('executeExchange', () => {
  it('debits from and credits to, without mutating', () => {
    const b = { usdt: 20000 };
    const r = executeExchange(b, { from: 'usdt', to: 'colt', sendMinor: 10000 }, RATES);
    expect(r).toMatchObject({ ok: true, balances: { usdt: 10000, colt: 42000000 } });
    expect(b).toEqual({ usdt: 20000 });
  });

  it('rejects more than the balance', () => {
    expect(executeExchange({ usdt: 100 }, { from: 'usdt', to: 'colt', sendMinor: 101 }, RATES)).toMatchObject({ ok: false, reason: 'insufficient' });
    expect(executeExchange({}, { from: 'usdt', to: 'colt', sendMinor: 1 }, RATES)).toMatchObject({ ok: false, reason: 'insufficient' });
  });

  it('rejects above the published daily limit (5.000 USD₮)', () => {
    expect(EXCHANGE_DAILY_LIMIT_USDT_CENTS).toBe(500000);
    const r = executeExchange({ usdt: 600000 }, { from: 'usdt', to: 'colt', sendMinor: 500001 }, RATES);
    expect(r).toMatchObject({ ok: false, reason: 'limit' });
    const okR = executeExchange({ usdt: 600000 }, { from: 'usdt', to: 'colt', sendMinor: 500000 }, RATES);
    expect(okR.ok).toBe(true);
  });
});

describe('parse and format', () => {
  it('parses es style amounts to minor units', () => {
    expect(parseAmountToMinor('1.234,56', 2)).toBe(123456);
    expect(parseAmountToMinor('10', 2)).toBe(1000);
    expect(parseAmountToMinor('0,001', 8)).toBe(100000);
    expect(parseAmountToMinor('10,555', 2)).toBeNull();
    expect(parseAmountToMinor('abc', 2)).toBeNull();
    expect(parseAmountToMinor('', 2)).toBeNull();
    expect(parseAmountToMinor('-5', 2)).toBeNull();
  });
  it('formats minor units', () => {
    expect(formatMinor(123456, 2)).toBe('1.234,56');
    expect(formatMinor(100000, 8)).toBe('0,00100000');
    expect(formatMinor(0, 2)).toBe('0,00');
  });
});

describe('payment order', () => {
  it('starts with the published example order', () => {
    expect(DEFAULT_PAYMENT_ORDER).toEqual(['usdt', 'colt', 'btc']);
  });

  it('moves items up/down within bounds without mutating', () => {
    const o = ['usdt', 'colt', 'btc'];
    expect(moveInOrder(o, 1, 'up')).toEqual(['colt', 'usdt', 'btc']);
    expect(moveInOrder(o, 1, 'down')).toEqual(['usdt', 'btc', 'colt']);
    expect(moveInOrder(o, 0, 'up')).toEqual(o);
    expect(moveInOrder(o, 2, 'down')).toEqual(o);
    expect(o).toEqual(['usdt', 'colt', 'btc']);
  });

  it('takes from the first currency and, if not enough, continues with the next', () => {
    const balances = { usdt: 3000, colt: 8400000 };
    const a = allocatePayment(['usdt', 'colt', 'btc'], balances, 4000, RATES);
    expect(a.lines).toEqual([
      { id: 'usdt', takeMinor: 3000, coversUsdtCents: 3000 },
      { id: 'colt', takeMinor: 4200000, coversUsdtCents: 1000 },
    ]);
    expect(a.coveredUsdtCents).toBe(4000);
    expect(a.remainingUsdtCents).toBe(0);
  });

  it('uses only the first when it covers everything', () => {
    const a = allocatePayment(['usdt', 'colt'], { usdt: 5000, colt: 100 }, 1000, RATES);
    expect(a.lines).toEqual([{ id: 'usdt', takeMinor: 1000, coversUsdtCents: 1000 }]);
  });

  it('reports what remains uncovered when balances are insufficient', () => {
    const a = allocatePayment(['usdt', 'colt'], { usdt: 500, colt: 4200000 }, 5000, RATES);
    expect(a.coveredUsdtCents).toBe(1500);
    expect(a.remainingUsdtCents).toBe(3500);
    expect(a.lines.map((l) => l.id)).toEqual(['usdt', 'colt']);
  });

  it('respects the order chosen', () => {
    const a = allocatePayment(['colt', 'usdt'], { usdt: 5000, colt: 8400000 }, 1000, RATES);
    expect(a.lines).toEqual([{ id: 'colt', takeMinor: 4200000, coversUsdtCents: 1000 }]);
  });

  it('skips empty balances and ignores zero purchase', () => {
    expect(allocatePayment(['btc', 'usdt'], { usdt: 500 }, 300, RATES).lines).toEqual([
      { id: 'usdt', takeMinor: 300, coversUsdtCents: 300 },
    ]);
    const z = allocatePayment(['usdt'], { usdt: 500 }, 0, RATES);
    expect(z.lines).toEqual([]);
    expect(z.remainingUsdtCents).toBe(0);
  });
});

describe('target rate alert (Propuesta, simulated)', () => {
  it('detects when the simulated rate reaches the target', () => {
    expect(checkTargetRate({ target: 4300, current: 4250 })).toEqual({ reached: false, gap: 50 });
    expect(checkTargetRate({ target: 4300, current: 4300 })).toEqual({ reached: true, gap: 0 });
    expect(checkTargetRate({ target: 4300, current: 4310 })).toEqual({ reached: true, gap: 0 });
  });

  it('simulated rate is deterministic and stays near the base', () => {
    expect(simulatedRate(4200, 3)).toBe(simulatedRate(4200, 3));
    for (let i = 0; i < 40; i++) {
      const r = simulatedRate(4200, i);
      expect(r).toBeGreaterThan(4200 * 0.95);
      expect(r).toBeLessThan(4200 * 1.05);
    }
    expect(simulatedRate(4200, 0)).toBe(4200);
  });
});

describe('copy honesty', () => {
  it('has no forbidden words', () => {
    const text = JSON.stringify(EXCHANGE_COPY).toLowerCase();
    for (const w of ['aprobado', 'válido', 'valido', 'garantizada', 'garantizado', 'probabilidad', 'te conviene', 'recomendamos', 'predic']) {
      expect(text).not.toContain(w);
    }
    expect(EXCHANGE_COPY.exampleLabel).toBe('Cotización de ejemplo');
  });
});
