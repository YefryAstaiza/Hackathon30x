import { describe, expect, it } from 'vitest';
import { createInitialBalances, credit, debit } from './wallet';

describe('wallet rules', () => {
  it('starts with the base USD₮ balance', () => {
    expect(createInitialBalances()).toEqual({ usdt: 172800 });
  });

  it('credits without mutating', () => {
    const b = createInitialBalances();
    const r = credit(b, 'btc', 500);
    expect(r).toEqual({ ok: true, balances: { usdt: 172800, btc: 500 } });
    expect(b).toEqual({ usdt: 172800 });
  });

  it('debits and never goes negative', () => {
    const b = createInitialBalances();
    expect(debit(b, 'usdt', 800)).toEqual({ ok: true, balances: { usdt: 172000 } });
    expect(debit(b, 'usdt', 172801)).toEqual({ ok: false, reason: 'insufficient' });
    expect(debit(b, 'colt', 1)).toEqual({ ok: false, reason: 'insufficient' });
  });

  it('rejects invalid amounts', () => {
    const b = createInitialBalances();
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      expect(credit(b, 'usdt', bad)).toEqual({ ok: false, reason: 'invalid' });
      expect(debit(b, 'usdt', bad)).toEqual({ ok: false, reason: 'invalid' });
    }
  });
});
