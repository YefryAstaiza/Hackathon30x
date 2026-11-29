import { describe, expect, it } from 'vitest';
import {
  AUTO_BUY_ASSETS,
  AUTO_BUY_COPY,
  createAutoBuy,
  deleteAutoBuy,
  editAutoBuy,
  pauseAutoBuy,
  resumeAutoBuy,
  syncAutoBuys,
  type AutoBuy,
} from './autoBuy';

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r as Extract<T, { ok: true }>;
}

describe('auto buy', () => {
  it('offers stablecoins and crypto, with a volatility note only for crypto', () => {
    expect(AUTO_BUY_ASSETS.map((a) => a.id)).toEqual(['USDT', 'USDC', 'BTC', 'ETH']);
    expect(AUTO_BUY_ASSETS.filter((a) => a.volatile).map((a) => a.id)).toEqual(['BTC', 'ETH']);
  });

  it('creates an active purchase when the balance covers it', () => {
    const r = ok(createAutoBuy([], 172800, { asset: 'USDT', amountCents: 5000, frequency: 'weekly' }));
    expect(r.list).toHaveLength(1);
    expect(r.list[0]).toMatchObject({ asset: 'USDT', amountCents: 5000, frequency: 'weekly', status: 'active' });
  });

  it('creates it paused when the amount exceeds the available balance', () => {
    const r = ok(createAutoBuy([], 1000, { asset: 'BTC', amountCents: 5000, frequency: 'monthly' }));
    expect(r.list[0].status).toBe('paused_balance');
  });

  it('validates the amount', () => {
    expect(createAutoBuy([], 1000, { asset: 'BTC', amountCents: null, frequency: 'daily' }).ok).toBe(false);
    expect(createAutoBuy([], 1000, { asset: 'BTC', amountCents: 0, frequency: 'daily' }).ok).toBe(false);
  });

  it('pauses on insufficient balance and resumes only after a top-up', () => {
    let list: AutoBuy[] = ok(createAutoBuy([], 10000, { asset: 'USDC', amountCents: 5000, frequency: 'daily' })).list;
    list = syncAutoBuys(list, 0);
    expect(list[0].status).toBe('paused_balance');
    expect(resumeAutoBuy(list, list[0].id, 0).ok).toBe(false);
    // a top-up alone does not silently resume
    expect(syncAutoBuys(list, 20000)[0].status).toBe('paused_balance');
    list = ok(resumeAutoBuy(list, list[0].id, 20000)).list;
    expect(list[0].status).toBe('active');
  });

  it('pauses manually and keeps manual pauses through balance syncs', () => {
    let list = ok(createAutoBuy([], 10000, { asset: 'USDT', amountCents: 1000, frequency: 'daily' })).list;
    list = ok(pauseAutoBuy(list, list[0].id)).list;
    expect(list[0].status).toBe('paused_manual');
    expect(syncAutoBuys(list, 0)[0].status).toBe('paused_manual');
    expect(ok(resumeAutoBuy(list, list[0].id, 10000)).list[0].status).toBe('active');
  });

  it('edits amount, frequency and asset, re-checking the balance', () => {
    let list = ok(createAutoBuy([], 10000, { asset: 'USDT', amountCents: 1000, frequency: 'daily' })).list;
    list = ok(editAutoBuy(list, list[0].id, 10000, { asset: 'ETH', amountCents: 2000, frequency: 'monthly' })).list;
    expect(list[0]).toMatchObject({ asset: 'ETH', amountCents: 2000, frequency: 'monthly', status: 'active' });
    list = ok(editAutoBuy(list, list[0].id, 10000, { asset: 'ETH', amountCents: 50000, frequency: 'monthly' })).list;
    expect(list[0].status).toBe('paused_balance');
    expect(editAutoBuy(list, list[0].id, 10000, { asset: 'ETH', amountCents: 0, frequency: 'monthly' }).ok).toBe(false);
    expect(editAutoBuy(list, 'nope', 10000, { asset: 'ETH', amountCents: 10, frequency: 'monthly' }).ok).toBe(false);
  });

  it('deletes by id', () => {
    const list = ok(createAutoBuy([], 10000, { asset: 'USDT', amountCents: 1000, frequency: 'daily' })).list;
    expect(ok(deleteAutoBuy(list, list[0].id)).list).toHaveLength(0);
    expect(deleteAutoBuy(list, 'nope').ok).toBe(false);
  });

  it('keeps the copy free of forbidden claims and keeps the risk disclaimer', () => {
    const text = Object.values(AUTO_BUY_COPY).join(' ').toLowerCase();
    for (const word of ['aprobado', 'válido', 'probabilidad', 'garantiza', 'garantizado']) {
      expect(text).not.toContain(word);
    }
    expect(text).not.toMatch(/\d\s?%/);
    expect(AUTO_BUY_COPY.disclaimer).toContain('no proporciona información ni recomendación financiera');
    expect(AUTO_BUY_COPY.disclaimer).toContain('riesgos');
  });
});
