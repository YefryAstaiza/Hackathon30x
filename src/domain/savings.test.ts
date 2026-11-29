import { describe, expect, it } from 'vitest';
import {
  addAutoDeposit,
  createAlcancia,
  createInitialSavings,
  depositToAlcancia,
  deleteAlcancia,
  goalProgress,
  MAX_AUTO_DEPOSITS,
  removeAutoDeposit,
  SAVINGS_COPY,
  setAvailableCents,
  toggleYields,
  totalReservedCents,
  withdrawFromAlcancia,
} from './savings';

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r as Extract<T, { ok: true }>;
}

describe('initial savings state', () => {
  it('starts from the base balance with one example alcancia marked as example', () => {
    const s = createInitialSavings();
    expect(s.availableCents).toBe(172800);
    expect(s.alcancias).toHaveLength(1);
    expect(s.alcancias[0].name).toBe('Viaje');
    expect(s.alcancias[0].isExample).toBe(true);
    expect(s.alcancias[0].yieldsEnabled).toBe(false);
    expect(totalReservedCents(s)).toBe(s.alcancias[0].balanceCents);
  });
});

describe('create alcancia', () => {
  it('creates one with optional goal and initial deposit taken from available balance', () => {
    const s = createInitialSavings();
    const r = ok(createAlcancia(s, { name: ' Impuestos ', currency: 'USDC', goalCents: 100000, initialCents: 20000 }));
    const created = r.state.alcancias[r.state.alcancias.length - 1];
    expect(created.name).toBe('Impuestos');
    expect(created.currency).toBe('USDC');
    expect(created.goalCents).toBe(100000);
    expect(created.balanceCents).toBe(20000);
    expect(created.isExample).toBe(false);
    expect(r.state.availableCents).toBe(s.availableCents - 20000);
  });

  it('allows no goal and no initial deposit', () => {
    const r = ok(createAlcancia(createInitialSavings(), { name: 'Reserva', currency: 'USDT', goalCents: null, initialCents: null }));
    const created = r.state.alcancias[r.state.alcancias.length - 1];
    expect(created.goalCents).toBeNull();
    expect(created.balanceCents).toBe(0);
    expect(r.state.availableCents).toBe(172800);
  });

  it('rejects empty or too long names, bad goals and an initial deposit above the available balance', () => {
    const s = createInitialSavings();
    expect(createAlcancia(s, { name: '   ', currency: 'USDT', goalCents: null, initialCents: null }).ok).toBe(false);
    expect(createAlcancia(s, { name: 'x'.repeat(31), currency: 'USDT', goalCents: null, initialCents: null }).ok).toBe(false);
    expect(createAlcancia(s, { name: 'A', currency: 'USDT', goalCents: 0, initialCents: null }).ok).toBe(false);
    const tooMuch = createAlcancia(s, { name: 'A', currency: 'USDT', goalCents: null, initialCents: s.availableCents + 1 });
    expect(tooMuch.ok).toBe(false);
    if (!tooMuch.ok) expect(tooMuch.error).toContain('saldo disponible');
    expect(createAlcancia(s, { name: 'A', currency: 'USDT', goalCents: null, initialCents: -5 }).ok).toBe(false);
  });
});

describe('deposit and withdraw', () => {
  it('moves money between available balance and the alcancia', () => {
    const s = createInitialSavings();
    const id = s.alcancias[0].id;
    const before = s.alcancias[0].balanceCents;
    const d = ok(depositToAlcancia(s, id, 5000));
    expect(d.state.alcancias[0].balanceCents).toBe(before + 5000);
    expect(d.state.availableCents).toBe(s.availableCents - 5000);
    const w = ok(withdrawFromAlcancia(d.state, id, 2000));
    expect(w.state.alcancias[0].balanceCents).toBe(before + 3000);
    expect(w.state.availableCents).toBe(s.availableCents - 3000);
  });

  it('never allows negative balances or invalid amounts', () => {
    const s = createInitialSavings();
    const id = s.alcancias[0].id;
    expect(depositToAlcancia(s, id, s.availableCents + 1).ok).toBe(false);
    expect(depositToAlcancia(s, id, 0).ok).toBe(false);
    expect(depositToAlcancia(s, id, null).ok).toBe(false);
    expect(withdrawFromAlcancia(s, id, s.alcancias[0].balanceCents + 1).ok).toBe(false);
    expect(withdrawFromAlcancia(s, id, -1).ok).toBe(false);
    expect(depositToAlcancia(s, 'nope', 100).ok).toBe(false);
  });

  it('can withdraw the whole balance', () => {
    const s = createInitialSavings();
    const a = s.alcancias[0];
    const w = ok(withdrawFromAlcancia(s, a.id, a.balanceCents));
    expect(w.state.alcancias[0].balanceCents).toBe(0);
    expect(w.state.availableCents).toBe(s.availableCents + a.balanceCents);
  });
});

describe('goal progress', () => {
  it('is a 0-100 integer, null without goal and capped at 100', () => {
    expect(goalProgress({ balanceCents: 2500, goalCents: 10000 })).toBe(25);
    expect(goalProgress({ balanceCents: 20000, goalCents: 10000 })).toBe(100);
    expect(goalProgress({ balanceCents: 0, goalCents: 10000 })).toBe(0);
    expect(goalProgress({ balanceCents: 500, goalCents: null })).toBeNull();
  });
});

describe('automatic deposits', () => {
  it('adds up to two per alcancia and rejects the third', () => {
    let s = createInitialSavings();
    const id = s.alcancias[0].id;
    expect(MAX_AUTO_DEPOSITS).toBe(2);
    s = ok(addAutoDeposit(s, id, { amountCents: 1000, frequency: 'weekly' })).state;
    s = ok(addAutoDeposit(s, id, { amountCents: 2000, frequency: 'monthly' })).state;
    const third = addAutoDeposit(s, id, { amountCents: 500, frequency: 'daily' });
    expect(third.ok).toBe(false);
    if (!third.ok) expect(third.error).toContain('2');
    expect(s.alcancias[0].autoDeposits).toHaveLength(2);
  });

  it('needs available balance above zero and a valid amount', () => {
    const empty = setAvailableCents(createInitialSavings(), 0);
    const id = empty.alcancias[0].id;
    const r = addAutoDeposit(empty, id, { amountCents: 1000, frequency: 'daily' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('saldo disponible');
    const s = createInitialSavings();
    expect(addAutoDeposit(s, id, { amountCents: 0, frequency: 'daily' }).ok).toBe(false);
    expect(addAutoDeposit(s, id, { amountCents: null, frequency: 'daily' }).ok).toBe(false);
  });

  it('removes one by id', () => {
    let s = createInitialSavings();
    const id = s.alcancias[0].id;
    s = ok(addAutoDeposit(s, id, { amountCents: 1000, frequency: 'weekly' })).state;
    const adId = s.alcancias[0].autoDeposits[0].id;
    s = ok(removeAutoDeposit(s, id, adId)).state;
    expect(s.alcancias[0].autoDeposits).toHaveLength(0);
    expect(removeAutoDeposit(s, id, adId).ok).toBe(false);
  });
});

describe('yields toggle and delete', () => {
  it('toggles the yields flag without producing any number', () => {
    const s = createInitialSavings();
    const id = s.alcancias[0].id;
    const on = ok(toggleYields(s, id)).state;
    expect(on.alcancias[0].yieldsEnabled).toBe(true);
    expect(ok(toggleYields(on, id)).state.alcancias[0].yieldsEnabled).toBe(false);
  });

  it('returns the balance to available when deleting', () => {
    const s = createInitialSavings();
    const a = s.alcancias[0];
    const r = ok(deleteAlcancia(s, a.id));
    expect(r.state.alcancias).toHaveLength(0);
    expect(r.state.availableCents).toBe(s.availableCents + a.balanceCents);
    expect(deleteAlcancia(r.state, a.id).ok).toBe(false);
  });
});

describe('savings copy', () => {
  it('has no forbidden claims and no numeric yield', () => {
    const text = Object.values(SAVINGS_COPY).join(' ').toLowerCase();
    for (const word of ['aprobado', 'válido', 'probabilidad', 'garantiza', 'garantizado']) {
      expect(text).not.toContain(word);
    }
    expect(text).not.toMatch(/\d\s?%/);
    expect(SAVINGS_COPY.yieldsCaveat).toContain('pueden variar');
    expect(SAVINGS_COPY.simulation).toContain('Simulación');
  });
});
