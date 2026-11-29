import { describe, expect, it } from 'vitest';
import { planCollection, type PlanOption } from './plan';
import { parseMoney } from './money';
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

  it('returns nothing for currencies without published rules (COP)', () => {
    expect(planCollection({ amount: { cents: 100000, currency: 'COP' }, payerKind: 'empresa' })).toEqual([]);
  });
});

const eur = (units: number) => ({ cents: units * 100, currency: 'EUR' as const });
const brl = (units: number) => ({ cents: units * 100, currency: 'BRL' as const });
const eurBase = { amount: eur(1000), payerKind: 'empresa' as const };
const eurPlatform = { ...eurBase, channel: 'platform' as const };
const allText = (plan: PlanOption[]) =>
  plan.flatMap((o) => [...o.pros, ...o.cons, ...o.notes, { text: o.speed.text }]).map((x) => x.text).join(' ');

describe('planCollection EUR', () => {
  it('transfer is SEPA only, fee 3 USD, 2 to 4 business days, no net in EUR', () => {
    const plan = planCollection(eurBase);
    expect(plan.map((o) => o.rail)).toEqual(['sepa']);
    const sepa = plan[0];
    expect(sepa.fee).toEqual({ cents: 300, currency: 'USD' });
    expect(sepa.netComputed).toBe(false);
    expect(sepa.speed.instant).toBe(false);
    expect(sepa.speed.text).toContain('2 a 4 días hábiles');
    expect(texts(sepa.cons)).toMatch(/tipo de cambio/i);
    expect(texts(sepa.cons)).toMatch(/feriados/i);
    expect(sepa.returned).toBe(false);
  });

  it('SEPA from an individual is not credited at any amount; companies and own accounts are', () => {
    for (const units of [50, 1000, 9000]) {
      const sepa = planCollection({ amount: eur(units), payerKind: 'persona' })[0];
      expect(sepa.returned).toBe(true);
      expect(texts(sepa.notes)).toMatch(/devuelve automáticamente las transferencias SEPA desde cuentas de terceros/);
      expect(sepa.notes[0].source).toContain('Cuenta en euros');
    }
    expect(planCollection({ ...eurBase, payerKind: 'propia' })[0].returned).toBe(false);
    expect(planCollection(eurBase)[0].returned).toBe(false);
  });

  it('does not apply the USD third-party cap nor the USDC monthly warning to EUR', () => {
    const sepa = planCollection({ amount: eur(20000), payerKind: 'empresa' })[0];
    expect(sepa.notes).toEqual([]);
  });

  it('platform is Payoneer only (never Airtm), 4% computed in EUR, instant', () => {
    const plan = planCollection(eurPlatform);
    expect(plan.map((o) => o.rail)).toEqual(['payoneer']);
    const p = plan[0];
    expect(p.fee).toEqual({ cents: 4000, currency: 'EUR' });
    expect(p.speed.instant).toBe(true);
    expect(p.netComputed).toBe(false);
    expect(texts(p.cons)).toMatch(/comisión de belo/i);
    expect(texts(p.cons)).toContain('EUR');
  });

  it('does not apply the published USD limits numerically to EUR amounts', () => {
    const p = planCollection({ ...eurPlatform, amount: eur(9000) })[0];
    expect(p.notes).toEqual([]);
    expect(p.returned).toBe(false);
  });

  it('single-option groups carry no tags', () => {
    expect(planCollection(eurBase)[0].tags).toEqual([]);
    expect(planCollection(eurPlatform)[0].tags).toEqual([]);
  });
});

describe('planCollection BRL', () => {
  it('offers only Pix collection, 2.5% in BRL, no net, regardless of channel', () => {
    for (const channel of ['transfer', 'platform'] as const) {
      const plan = planCollection({ amount: brl(1000), payerKind: 'empresa', channel });
      expect(plan.map((o) => o.rail)).toEqual(['pix']);
      expect(plan[0].fee).toEqual({ cents: 2500, currency: 'BRL' });
      expect(plan[0].netComputed).toBe(false);
      expect(plan[0].returned).toBe(false);
    }
  });

  it('states the published conditions with sources', () => {
    const o = planCollection({ amount: brl(2000), payerKind: 'empresa' })[0];
    const t = `${texts(o.pros)} ${texts(o.cons)} ${texts(o.notes)}`;
    expect(t).toContain('USD₮');
    expect(t).toContain('5 reales');
    expect(t).toMatch(/mayor de 18|18 años/);
    expect(t).toContain('1.000 reales');
    expect(t).toContain('5 minutos');
    expect(t).toMatch(/bancos/i);
    expect(o.source).toBeTruthy();
    expect(o.speed.source).toBeTruthy();
  });

  it('flags the amount below the 5 reales payment-link minimum', () => {
    const o = planCollection({ amount: { cents: 300, currency: 'BRL' }, payerKind: 'empresa' })[0];
    expect(texts(o.notes)).toContain('5 reales');
    expect(texts(planCollection({ amount: brl(2000), payerKind: 'empresa' })[0].notes)).toContain('1.000 reales');
    expect(texts(planCollection({ amount: brl(500), payerKind: 'empresa' })[0].notes)).not.toContain('1.000 reales');
  });
});

describe('planCollection across currencies', () => {
  it('never mixes groups: EUR never yields USD rails and USD never yields SEPA/Pix', () => {
    const rails = (p: PlanOption[]) => p.map((o) => o.rail);
    expect(rails(planCollection(eurBase))).not.toContain('ach');
    expect(rails(planCollection(base))).not.toContain('sepa');
    expect(rails(planCollection(platform))).not.toContain('pix');
  });

  it('USD options always compute the net; others never claim a net in another currency', () => {
    expect(planCollection(base).every((o) => o.netComputed)).toBe(true);
    const others = [...planCollection(eurBase), ...planCollection(eurPlatform), ...planCollection({ amount: brl(100), payerKind: 'empresa' })];
    expect(others.every((o) => !o.netComputed)).toBe(true);
  });

  it('no forbidden words in EUR/BRL copy', () => {
    const plan = [
      ...planCollection({ amount: eur(1000), payerKind: 'persona' }),
      ...planCollection(eurPlatform),
      ...planCollection({ amount: brl(2000), payerKind: 'empresa' }),
    ];
    expect(allText(plan).toLowerCase()).not.toMatch(/aprobad|válid|valid|probabilidad|divid|fraccion/);
  });
});

describe('parseMoney for the plan currencies', () => {
  it('reads EUR and BRL amounts and keeps USD intact', () => {
    expect(parseMoney('EUR 1.000,00')).toEqual({ cents: 100000, currency: 'EUR' });
    expect(parseMoney('BRL 1.000,00')).toEqual({ cents: 100000, currency: 'BRL' });
    expect(parseMoney('R$ 25,50')).toEqual({ cents: 2550, currency: 'BRL' });
    expect(parseMoney('US$ 1,765.00')).toEqual({ cents: 176500, currency: 'USD' });
  });
});
