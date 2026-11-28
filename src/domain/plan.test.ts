import { describe, expect, it } from 'vitest';
import { planCollection } from './plan';

const usd = (units: number) => ({ cents: units * 100, currency: 'USD' as const });

describe('planCollection', () => {
  it('compares published fees and what arrives, cheapest first', () => {
    const plan = planCollection({ amount: usd(1800), payerKind: 'empresa' });
    expect(plan.map((o) => [o.rail, o.fee.cents, o.net.cents])).toEqual([
      ['ach', 300, 179700],
      ['fednow', 300, 179700],
      ['wire', 2000, 178000],
      ['payoneer', 7200, 172800],
    ]);
    expect(plan.every((o) => !o.returned)).toBe(true);
  });

  it('marks USD rails as returned when an individual third party pays more than 4.000 USD', () => {
    const plan = planCollection({ amount: usd(4500), payerKind: 'persona' });
    const ach = plan.find((o) => o.rail === 'ach')!;
    expect(ach.returned).toBe(true);
    expect(ach.notes.join(' ')).toContain('4.000 USD');
    expect(plan.find((o) => o.rail === 'payoneer')!.returned).toBe(false);
    expect(plan[0].rail).toBe('payoneer');
  });

  it('does not apply the third-party cap to companies or own accounts', () => {
    expect(planCollection({ amount: usd(4500), payerKind: 'empresa' }).some((o) => o.returned)).toBe(false);
    expect(planCollection({ amount: usd(4500), payerKind: 'propia' }).some((o) => o.returned)).toBe(false);
  });

  it('warns about the monthly limit of the dollar account', () => {
    const ach = planCollection({ amount: usd(15000), payerKind: 'empresa' }).find((o) => o.rail === 'ach')!;
    expect(ach.notes.join(' ')).toContain('14.000 USDC');
  });

  it('flags amounts that do not cover the fee', () => {
    const wire = planCollection({ amount: usd(15), payerKind: 'empresa' }).find((o) => o.rail === 'wire')!;
    expect(wire.returned).toBe(true);
    expect(wire.net.cents).toBe(0);
  });

  it('never recommends splitting a payment', () => {
    const text = planCollection({ amount: usd(15000), payerKind: 'persona' })
      .flatMap((o) => o.notes).join(' ').toLowerCase();
    expect(text).not.toMatch(/divid|fraccion|partes|varios pagos/);
  });

  it('returns nothing for currencies without published fees in the sources', () => {
    expect(planCollection({ amount: { cents: 100000, currency: 'EUR' }, payerKind: 'empresa' })).toEqual([]);
  });
});
