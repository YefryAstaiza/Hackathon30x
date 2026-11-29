import { describe, expect, it } from 'vitest';
import { planCollection, type PlanOption } from './plan';
import { publishedFee } from './rails';

const usd = (units: number) => ({ cents: units * 100, currency: 'USD' as const });
const texts = (facts: Array<{ text: string }>) => facts.map((f) => f.text).join(' ');
const find = (plan: PlanOption[], rail: string) => plan.find((o) => o.rail === rail)!;
const base = { amount: usd(1800), payerKind: 'empresa' as const };
const platform = { ...base, channel: 'platform' as const };

describe('planCollection channels', () => {
  it('transfer is the default channel and only returns ACH, FedNow and Wire', () => {
    expect(planCollection(base).map((o) => o.rail).sort()).toEqual(['ach', 'fednow', 'wire']);
    expect(planCollection({ ...base, channel: 'transfer' }).map((o) => o.rail).sort()).toEqual(['ach', 'fednow', 'wire']);
  });

  it('platform only returns Payoneer and Airtm, never ranked against transfers', () => {
    expect(planCollection(platform).map((o) => o.rail).sort()).toEqual(['airtm', 'payoneer']);
  });
});

describe('planCollection ranking', () => {
  it('transfer "speed": all equally slow, ties by lower fee', () => {
    const plan = planCollection({ ...base, priority: 'speed' });
    expect(plan.map((o) => o.rail)).toEqual(['ach', 'fednow', 'wire']);
  });

  it('transfer "cost": lowest fee first', () => {
    const plan = planCollection({ ...base, priority: 'cost' });
    expect(plan.map((o) => [o.rail, o.fee.cents, o.net.cents])).toEqual([
      ['ach', 300, 179700],
      ['fednow', 300, 179700],
      ['wire', 2000, 178000],
    ]);
  });

  it('platform ranks inside its own group: tie on speed, then lower fee', () => {
    for (const priority of ['speed', 'cost'] as const) {
      const plan = planCollection({ ...platform, priority });
      expect(plan.map((o) => [o.rail, o.fee.cents, o.net.cents])).toEqual([
        ['airtm', 0, 180000],
        ['payoneer', 7200, 172800],
      ]);
    }
  });

  it('puts options that would not be credited last under any priority', () => {
    for (const priority of ['speed', 'cost'] as const) {
      const plan = planCollection({ amount: usd(15), payerKind: 'empresa', priority });
      expect(plan.map((o) => o.rail)).toEqual(['ach', 'fednow', 'wire']);
      expect(plan.map((o) => o.returned)).toEqual([false, false, true]);
    }
  });

  it('tags only inside the visible group: transfers tie on speed, ACH/FedNow tie on fee', () => {
    const plan = planCollection({ ...base, priority: 'cost' });
    expect(find(plan, 'ach').tags).toEqual(['cheapest']);
    expect(find(plan, 'fednow').tags).toEqual(['cheapest']);
    expect(find(plan, 'wire').tags).toEqual([]);
    expect(plan.every((o) => !o.tags.includes('fastest'))).toBe(true);
  });

  it('tags inside platform: speed ties so nobody is fastest; Airtm has the lowest belo fee', () => {
    const plan = planCollection(platform);
    expect(find(plan, 'airtm').tags).toEqual(['cheapest']);
    expect(find(plan, 'payoneer').tags).toEqual([]);
    expect(plan.every((o) => !o.tags.includes('fastest'))).toBe(true);
  });
});

describe('planCollection facts', () => {
  it('every datum carries its source', () => {
    for (const channel of ['transfer', 'platform'] as const) {
      for (const o of planCollection({ amount: usd(15000), payerKind: 'persona', channel })) {
        expect(o.source).toBeTruthy();
        expect(o.speed.source).toBeTruthy();
        for (const f of [...o.pros, ...o.cons, ...o.notes]) {
          expect(f.text).toBeTruthy();
          expect(f.source).toBeTruthy();
        }
      }
    }
  });

  it('describes ACH/FedNow/Wire speed and support ids from the published facts', () => {
    const plan = planCollection(base);
    expect(find(plan, 'ach').speed.instant).toBe(false);
    expect(texts(find(plan, 'ach').cons)).toContain('2 y 4 días hábiles');
    expect(texts(find(plan, 'ach').cons)).toContain('3 semanas');
    expect(texts(find(plan, 'ach').pros)).toContain('4:00 p. m. EST');
    expect(texts(find(plan, 'ach').cons)).toContain('Trace ID');
    expect(texts(find(plan, 'fednow').cons)).toContain('End-to-End ID');
    expect(texts(find(plan, 'wire').pros)).toContain('Sin monto mínimo');
    expect(texts(find(plan, 'wire').cons)).toContain('IMAD');
  });

  it('describes Payoneer limits and instant arrival, with the 4% as belo fee', () => {
    const p = find(planCollection(platform), 'payoneer');
    expect(p.speed.instant).toBe(true);
    expect(texts(p.cons)).toContain('4%');
    expect(texts(p.cons)).toMatch(/comisión de belo/i);
    expect(texts(p.cons)).toContain('5.000 USD por día');
    expect(texts(p.cons)).toContain('20.000 USD por mes');
    expect(texts(p.cons)).toContain('5 retiros por día');
  });

  it('adds Airtm as an instant option with 0% belo fee and states honestly what is pending', () => {
    const a = find(planCollection(platform), 'airtm');
    expect(a.speed.instant).toBe(true);
    expect(a.fee).toEqual({ cents: 0, currency: 'USD' });
    expect(a.net.cents).toBe(180000);
    expect(a.returned).toBe(false);
    expect(texts(a.pros)).toContain('0%');
    expect(texts(a.cons)).toMatch(/pendiente/i);
  });

  it('Airtm always carries, with source, that its own sending costs are not published', () => {
    for (const amount of [usd(1800), usd(4500), usd(15000)]) {
      const a = find(planCollection({ ...platform, amount }), 'airtm');
      const caveat = a.cons.find((c) => /costos de envío/i.test(c.text));
      expect(caveat).toBeDefined();
      expect(caveat!.text).toMatch(/no (los )?publica|no publicad/i);
      expect(caveat!.source).toContain('Airtm');
    }
  });

  it('exposes a 0 USD published fee for Airtm', () => {
    expect(publishedFee(usd(1800), 'airtm')).toEqual({ cents: 0, currency: 'USD' });
  });

  it('warns when a Payoneer withdrawal is outside the published min/max', () => {
    expect(texts(find(planCollection({ ...platform, amount: usd(6000) }), 'payoneer').notes)).toContain('5.000 USD');
    expect(texts(find(planCollection({ ...platform, amount: usd(3) }), 'payoneer').notes)).toContain('5 USD');
  });
});

describe('planCollection rules', () => {
  it('marks every transfer as returned when an individual third party pays more than 4.000 USD', () => {
    const plan = planCollection({ amount: usd(4500), payerKind: 'persona' });
    expect(plan.length).toBe(3);
    expect(plan.every((o) => o.returned)).toBe(true);
    expect(texts(find(plan, 'ach').notes)).toContain('4.000 USD');
  });

  it('platform options are not subject to the third-party cap', () => {
    const plan = planCollection({ amount: usd(4500), payerKind: 'persona', channel: 'platform' });
    expect(plan.every((o) => !o.returned)).toBe(true);
  });

  it('does not apply the third-party cap to companies or own accounts', () => {
    expect(planCollection({ amount: usd(4500), payerKind: 'empresa' }).some((o) => o.returned)).toBe(false);
    expect(planCollection({ amount: usd(4500), payerKind: 'propia' }).some((o) => o.returned)).toBe(false);
  });

  it('warns about the monthly limit of the dollar account only on transfers', () => {
    const plan = planCollection({ amount: usd(15000), payerKind: 'empresa' });
    expect(texts(find(plan, 'ach').notes)).toContain('14.000 USDC');
    const viaPlatform = planCollection({ amount: usd(15000), payerKind: 'empresa', channel: 'platform' });
    expect(texts(find(viaPlatform, 'airtm').notes)).not.toContain('14.000 USDC');
    expect(texts(find(viaPlatform, 'payoneer').notes)).not.toContain('14.000 USDC');
  });

  it('flags amounts that do not cover the fee', () => {
    const wire = find(planCollection({ amount: usd(15), payerKind: 'empresa' }), 'wire');
    expect(wire.returned).toBe(true);
    expect(wire.net.cents).toBe(0);
  });

  it('never splits, approves or shows probabilities', () => {
    const plan = (['transfer', 'platform'] as const).flatMap((channel) => [
      ...planCollection({ amount: usd(15000), payerKind: 'persona', channel }),
      ...planCollection({ amount: usd(1800), payerKind: 'empresa', channel }),
    ]);
    const text = plan.flatMap((o) => [...o.pros, ...o.cons, ...o.notes]).map((f) => f.text).join(' ').toLowerCase();
    expect(text).not.toMatch(/divid|fraccion|partes|varios pagos/);
    expect(text).not.toMatch(/aprobad|válid|valid|probabilidad/);
  });

  it('returns nothing for currencies without published fees in the sources', () => {
    expect(planCollection({ amount: { cents: 100000, currency: 'EUR' }, payerKind: 'empresa' })).toEqual([]);
    expect(planCollection({ amount: { cents: 100000, currency: 'EUR' }, payerKind: 'empresa', channel: 'platform' })).toEqual([]);
  });
});
