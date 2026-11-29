import { describe, expect, it } from 'vitest';
import { HUB_DEFINITIONS } from '../ui/shortcuts/shortcutsData';
import {
  DAILY_LIMIT_NO_ACCOUNT_CENTS,
  EXAMPLE_DENOMINATIONS_CENTS,
  GIFT_BRANDS,
  GIFT_COPY,
  brandsForOption,
  contributeToGiftGroup,
  createGiftGroup,
  fakeCode,
  isGiftGroupComplete,
  purchaseGiftCard,
  recordGroupPurchase,
  spentTodayCents,
  validatePurchase,
} from './giftCards';
import { OWNER_ID } from './sharedGoal';

const wallet = { usdt: 100000 };

function flatten(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (value && typeof value === 'object') return Object.values(value).flatMap(flatten);
  return [];
}

describe('gift card catalog', () => {
  it('maps hub options to brands and marks every brand as example (export names none)', () => {
    expect(brandsForOption('gc_uber').map((b) => b.id)).toEqual(['transporte']);
    expect(brandsForOption('gc_steam').map((b) => b.id)).toEqual(['entretenimiento']);
    expect(brandsForOption('gc_otras').length).toBeGreaterThanOrEqual(5);
    expect(brandsForOption('beneficios_belo')).toEqual([]);
    expect(GIFT_BRANDS.every((b) => b.example)).toBe(true);
  });

  it('only offers example denominations that are positive whole cents', () => {
    expect(EXAMPLE_DENOMINATIONS_CENTS.length).toBeGreaterThan(0);
    expect(EXAMPLE_DENOMINATIONS_CENTS.every((c) => Number.isInteger(c) && c > 0)).toBe(true);
  });

  it('builds clearly fake codes', () => {
    expect(fakeCode(1)).toMatch(/^EJEMPLO-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(fakeCode(1)).not.toBe(fakeCode(2));
    expect(fakeCode(3)).toBe(fakeCode(3));
  });
});

describe('purchase validation and debit', () => {
  it('rejects unknown brands and invalid amounts', () => {
    expect(validatePurchase({ balances: wallet, history: [], brandId: 'nope', amountCents: 1000 })).toMatchObject({ ok: false, reason: 'brand' });
    expect(validatePurchase({ balances: wallet, history: [], brandId: 'transporte', amountCents: 0 })).toMatchObject({ ok: false, reason: 'amount' });
    expect(validatePurchase({ balances: wallet, history: [], brandId: 'transporte', amountCents: 12.5 })).toMatchObject({ ok: false, reason: 'amount' });
  });

  it('rejects when the USD₮ balance is not enough, with a clear message', () => {
    const r = validatePurchase({ balances: { usdt: 500 }, history: [], brandId: 'transporte', amountCents: 1000 });
    expect(r).toMatchObject({ ok: false, reason: 'insufficient' });
    if (!r.ok) expect(r.message).toMatch(/saldo/i);
  });

  it('applies the published daily limit of 500 USD₮ without a Bitrefill account', () => {
    expect(DAILY_LIMIT_NO_ACCOUNT_CENTS).toBe(50000);
    const big = { usdt: 10_000_000 };
    expect(validatePurchase({ balances: big, history: [], brandId: 'transporte', amountCents: 50000 })).toEqual({ ok: true });
    expect(validatePurchase({ balances: big, history: [], brandId: 'transporte', amountCents: 50001 })).toMatchObject({ ok: false, reason: 'limit' });
  });

  it('debits the wallet, records a purchase with a fake code and does not mutate inputs', () => {
    const history: never[] = [];
    const r = purchaseGiftCard({ balances: wallet, history, brandId: 'entretenimiento', amountCents: 2500 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.balances.usdt).toBe(97500);
    expect(wallet.usdt).toBe(100000);
    expect(history).toHaveLength(0);
    expect(r.history).toHaveLength(1);
    expect(r.purchase).toMatchObject({ brandId: 'entretenimiento', amountCents: 2500, kind: 'own' });
    expect(r.purchase.code).toMatch(/^EJEMPLO-/);
  });

  it('counts earlier purchases toward the daily limit and keeps history newest first', () => {
    const first = purchaseGiftCard({ balances: { usdt: 10_000_000 }, history: [], brandId: 'transporte', amountCents: 40000 });
    if (!first.ok) throw new Error('setup');
    expect(spentTodayCents(first.history)).toBe(40000);
    const second = purchaseGiftCard({ balances: first.balances, history: first.history, brandId: 'transporte', amountCents: 20000 });
    expect(second).toMatchObject({ ok: false, reason: 'limit' });
    const third = purchaseGiftCard({ balances: first.balances, history: first.history, brandId: 'entretenimiento', amountCents: 1000 });
    if (!third.ok) throw new Error('setup');
    expect(third.history.map((p) => p.brandId)).toEqual(['entretenimiento', 'transporte']);
    expect(third.history[0].code).not.toBe(third.history[1].code);
  });
});

describe('group gift (proposed)', () => {
  it('creates a goal for the brand and amount reusing the shared goal logic', () => {
    const r = createGiftGroup({ history: [], brandId: 'entretenimiento', amountCents: 5000 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.group.goal.targetCents).toBe(5000);
    expect(r.group.brandId).toBe('entretenimiento');
    expect(isGiftGroupComplete(r.group)).toBe(false);
  });

  it('rejects an unknown brand or an amount above the daily limit', () => {
    expect(createGiftGroup({ history: [], brandId: 'x', amountCents: 5000 })).toMatchObject({ ok: false, reason: 'brand' });
    expect(createGiftGroup({ history: [], brandId: 'transporte', amountCents: 60000 })).toMatchObject({ ok: false, reason: 'limit' });
  });

  it('debits only the owner share; example participants never touch the wallet', () => {
    const created = createGiftGroup({ history: [], brandId: 'entretenimiento', amountCents: 5000 });
    if (!created.ok) throw new Error('setup');
    const withTag = { ...created.group, goal: { ...created.group.goal, participants: [...created.group.goal.participants, { id: '$ejemplo', label: '$ejemplo', contributedCents: 0 }] } };
    const mine = contributeToGiftGroup({ balances: wallet, group: withTag, participantId: OWNER_ID, cents: 1500 });
    if (!mine.ok) throw new Error('mine');
    expect(mine.balances.usdt).toBe(98500);
    const theirs = contributeToGiftGroup({ balances: mine.balances, group: mine.group, participantId: '$ejemplo', cents: 3500 });
    if (!theirs.ok) throw new Error('theirs');
    expect(theirs.balances.usdt).toBe(98500);
    expect(isGiftGroupComplete(theirs.group)).toBe(true);
  });

  it('refuses the owner share when the balance is insufficient', () => {
    const created = createGiftGroup({ history: [], brandId: 'entretenimiento', amountCents: 5000 });
    if (!created.ok) throw new Error('setup');
    const r = contributeToGiftGroup({ balances: { usdt: 100 }, group: created.group, participantId: OWNER_ID, cents: 1500 });
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.message).toMatch(/saldo/i);
  });

  it('records the finished gift only when the goal is reached', () => {
    const created = createGiftGroup({ history: [], brandId: 'entretenimiento', amountCents: 1000 });
    if (!created.ok) throw new Error('setup');
    expect(recordGroupPurchase([], created.group)).toMatchObject({ ok: false });
    const paid = contributeToGiftGroup({ balances: wallet, group: created.group, participantId: OWNER_ID, cents: 1000 });
    if (!paid.ok) throw new Error('paid');
    const done = recordGroupPurchase([], paid.group);
    expect(done.ok).toBe(true);
    if (done.ok) expect(done.purchase).toMatchObject({ kind: 'group', brandId: 'entretenimiento', amountCents: 1000 });
  });
});

describe('honest copy', () => {
  it('never uses approval words or probabilities in exported copy', () => {
    const text = flatten([GIFT_COPY, GIFT_BRANDS]).join(' ');
    expect(text).not.toMatch(/\b(aprobad[oa]s?|válid[oa]s?)\b/i);
    expect(text).not.toMatch(/probabilidad/i);
  });

  it('keeps the Gift Cards hub copy to what belo publishes', () => {
    const text = flatten(HUB_DEFINITIONS.gift_cards.options.map((o) => [o.title, o.subtitle, o.meta])).join(' ').toLowerCase();
    expect(text).not.toContain('+100 marcas');
    expect(text).not.toContain('entrega inmediata');
    expect(text).not.toContain('club de beneficios');
    expect(text).not.toContain('al instante');
    expect(text).not.toMatch(/uber|steam/);
    expect(text).not.toContain('exclusivos');
    expect(HUB_DEFINITIONS.gift_cards.options.map((o) => o.id)).toEqual(['gc_uber', 'gc_steam', 'gc_otras', 'beneficios_belo']);
  });

  it('names the Modo Viajero gift card by category, like the Gift Cards hub', () => {
    const option = HUB_DEFINITIONS.modo_viajero.options.find((o) => o.id === 'uber_travel');
    expect(option?.title).toBe('Gift Card Transporte');
    const text = flatten([option?.title, option?.subtitle, option?.meta]).join(' ').toLowerCase();
    expect(text).not.toMatch(/uber|steam/);
    expect(text).not.toContain('al instante');
    expect(text).not.toContain('código inmediato');
    expect(text).not.toContain('sin depender');
  });
});
