import { describe, expect, it } from 'vitest';
import {
  AFTER_COLLECTION_COPY,
  COACH_BUBBLES,
  DEFAULT_KEEP_PERCENT,
  EXAMPLE,
  EXAMPLE_RATES,
  FAQ,
  HORIZONS,
  PROPOSED_PILL,
  RULE_COPY,
  WITHDRAWAL_RULES,
  earlyNeedAnswer,
  lockMonths,
  ruleExplanation,
  tradeoffSentence,
  growthSentence,
  projectGrowth,
  splitCollection,
  summarySentence,
} from './afterCollection';

describe('splitCollection', () => {
  it('splits cents between withdraw and keep and always adds up', () => {
    expect(splitCollection(180000, 50)).toEqual({ withdrawCents: 90000, keepCents: 90000 });
    expect(splitCollection(100001, 33)).toEqual({ withdrawCents: 67001, keepCents: 33000 });
    const s = splitCollection(12345, 37);
    expect(s.withdrawCents + s.keepCents).toBe(12345);
  });

  it('handles the extremes and clamps the slider value', () => {
    expect(splitCollection(1000, 0)).toEqual({ withdrawCents: 1000, keepCents: 0 });
    expect(splitCollection(1000, 100)).toEqual({ withdrawCents: 0, keepCents: 1000 });
    expect(splitCollection(1000, 250)).toEqual({ withdrawCents: 0, keepCents: 1000 });
    expect(splitCollection(1000, -10)).toEqual({ withdrawCents: 1000, keepCents: 0 });
    expect(splitCollection(1000, Number.NaN)).toEqual({ withdrawCents: 1000, keepCents: 0 });
  });

  it('returns zeros for invalid received amounts', () => {
    expect(splitCollection(0, 50)).toEqual({ withdrawCents: 0, keepCents: 0 });
    expect(splitCollection(-5, 50)).toEqual({ withdrawCents: 0, keepCents: 0 });
    expect(splitCollection(Number.NaN, 50)).toEqual({ withdrawCents: 0, keepCents: 0 });
  });

  it('has a sensible default', () => {
    expect(DEFAULT_KEEP_PERCENT).toBeGreaterThan(0);
    expect(DEFAULT_KEEP_PERCENT).toBeLessThan(100);
  });
});

describe('projectGrowth (monthly compounding, integer cents)', () => {
  it('does not grow at 0%', () => {
    expect(projectGrowth(100000, 0, 12)).toEqual({ startCents: 100000, endCents: 100000, gainCents: 0 });
  });

  it('compounds month by month for the example rates and horizons', () => {
    expect(projectGrowth(100000, 3, 3).endCents).toBe(100752);
    expect(projectGrowth(100000, 3, 6).endCents).toBe(101510);
    expect(projectGrowth(100000, 3, 12).endCents).toBe(103042);
    expect(projectGrowth(100000, 6, 3).endCents).toBe(101508);
    expect(projectGrowth(100000, 6, 6).endCents).toBe(103039);
    expect(projectGrowth(100000, 6, 12).endCents).toBe(106169);
    expect(projectGrowth(100000, 10, 3).endCents).toBe(102520);
    expect(projectGrowth(100000, 10, 6).endCents).toBe(105104);
    expect(projectGrowth(100000, 10, 12).endCents).toBe(110470);
  });

  it('reports the gain as end minus start', () => {
    const g = projectGrowth(180000, 6, 6);
    expect(g.endCents).toBe(185469);
    expect(g.gainCents).toBe(5469);
  });

  it('rounds half a cent up, deterministically', () => {
    expect(projectGrowth(100, 6, 1).endCents).toBe(101); // 0,5 -> 1
    expect(projectGrowth(99, 6, 1).endCents).toBe(99); // 0,495 -> 0
    expect(projectGrowth(1, 6, 12).endCents).toBe(1);
    expect(projectGrowth(100000, 6, 6)).toEqual(projectGrowth(100000, 6, 6));
  });

  it('never loses money and grows with a higher rate or a longer horizon', () => {
    expect(projectGrowth(100000, 10, 6).endCents).toBeGreaterThan(projectGrowth(100000, 3, 6).endCents);
    expect(projectGrowth(100000, 6, 12).endCents).toBeGreaterThan(projectGrowth(100000, 6, 3).endCents);
  });

  it('returns zeros for invalid input', () => {
    const zero = { startCents: 0, endCents: 0, gainCents: 0 };
    expect(projectGrowth(0, 6, 6)).toEqual(zero);
    expect(projectGrowth(-5, 6, 6)).toEqual(zero);
    expect(projectGrowth(Number.NaN, 6, 6)).toEqual(zero);
    expect(projectGrowth(1000.5, 6, 6)).toEqual(zero);
    expect(projectGrowth(1000, -1, 6)).toEqual(zero);
    expect(projectGrowth(1000, Number.NaN, 6)).toEqual(zero);
    expect(projectGrowth(1000, 6, -2)).toEqual(zero);
    expect(projectGrowth(1000, 6, 2.5)).toEqual(zero);
    expect(projectGrowth(1e15, 6, 6)).toEqual(zero);
  });
});

describe('horizons and example rates', () => {
  it('offers 3, 6 and 12 months', () => {
    expect([...HORIZONS]).toEqual([3, 6, 12]);
  });

  it('labels every rate as an example', () => {
    expect(EXAMPLE_RATES.map((r) => r.percent)).toEqual([3, 6, 10]);
    expect(EXAMPLE_RATES.map((r) => r.label)).toEqual(['Ejemplo bajo 3%', 'Ejemplo medio 6%', 'Ejemplo alto 10%']);
  });
});


describe('growthSentence', () => {
  it('uses conditional wording with an example rate', () => {
    expect(growthSentence(100000, 6, 6)).toBe(
      'Si el rendimiento fuera 6% anual, tu dinero pasaría de USD 1.000,00 a unos USD 1.030,39 en 6 meses.',
    );
  });

  it('asks to leave some money when nothing is kept', () => {
    expect(growthSentence(0, 6, 6)).toBe('Deja una parte en belo para ver cómo podría crecer.');
  });
});

describe('summarySentence', () => {
  it('states both amounts', () => {
    expect(summarySentence(180000, 80000, 100000)).toBe(
      'De los USD 1.800,00 que recibiste, retiras USD 800,00 y dejas USD 1.000,00 en belo.',
    );
  });

  it('handles the extremes in plain words', () => {
    expect(summarySentence(100000, 100000, 0)).toBe('De los USD 1.000,00 que recibiste, retiras USD 1.000,00 y no dejas nada en belo.');
    expect(summarySentence(100000, 0, 100000)).toBe('De los USD 1.000,00 que recibiste, no retiras nada y dejas USD 1.000,00 en belo.');
  });
});

describe('FAQ (published facts only)', () => {
  it('has the three scripted questions, each with a source', () => {
    expect(FAQ.map((f) => f.question)).toEqual([
      '¿De dónde viene el rendimiento?',
      '¿Está garantizado?',
      '¿Cuánto necesito para empezar?',
    ]);
    for (const f of FAQ) {
      expect(f.answer.length).toBeGreaterThan(20);
      expect(f.source).toContain('Qué es belo');
    }
  });

  it('says the protocol generates the yield, not belo', () => {
    expect(FAQ[0].answer).toContain('protocolos');
    expect(FAQ[0].answer).toContain('no belo');
  });

  it('says it is not guaranteed and can differ from the historical percentage', () => {
    const a = FAQ[1].answer;
    expect(a.startsWith('No.')).toBe(true);
    expect(a).toContain('puede variar');
    expect(a).toContain('porcentaje histórico');
    expect(a).toContain('belo no lo promete');
  });

  it('states the published minimums', () => {
    const a = FAQ[2].answer;
    expect(a).toContain('5 USD');
    for (const t of ['ARGt', 'BRAt', 'MEXt', 'CHLt', 'COLt', 'BOLt', 'PERt', 'BTC', 'ETH', 'USD₮', 'USDC', 'SOL']) {
      expect(a).toContain(t);
    }
    expect(a).toContain('sin monto mínimo');
  });

  it('never states a numeric rate', () => {
    for (const f of FAQ) {
      expect(f.answer).not.toMatch(/\d+(?:[.,]\d+)?\s*%/);
      expect(f.answer).not.toMatch(/anual|APY|APR/i);
    }
  });
});

describe('copy and example', () => {
  it('labels the example amount', () => {
    expect(EXAMPLE.receivedCents).toBe(180000);
    expect(EXAMPLE.label).toBe('Ejemplo con USD 1.800,00');
    expect(PROPOSED_PILL).toBe('Propuesta');
  });

  it('greets as the coach', () => {
    expect(COACH_BUBBLES.greeting).toBe('Recibiste tu cobro. Te muestro qué puede pasar con tu dinero según lo que decidas.');
  });

  it('labels the rate as an example, not a promise nor a belo rate', () => {
    expect(AFTER_COLLECTION_COPY.rateDisclaimer).toBe('Tasa de ejemplo, no es una promesa ni una tasa de belo.');
  });

  it('keeps the footer notes', () => {
    expect(AFTER_COLLECTION_COPY.note).toBe(
      'Es una ilustración con tasas de ejemplo, no una recomendación financiera ni una promesa de rendimiento.',
    );
    expect(AFTER_COLLECTION_COPY.hypothesis).toContain('Hipótesis');
  });

  it('keeps all copy free of forbidden claims', () => {
    const texts = [
      ...Object.values(AFTER_COLLECTION_COPY),
      ...Object.values(COACH_BUBBLES),
      EXAMPLE.label,
      ...EXAMPLE_RATES.map((r) => r.label),
      ...FAQ.flatMap((f) => [f.question, f.answer, f.source]),
      growthSentence(100000, 6, 6),
      growthSentence(0, 6, 6),
      summarySentence(180000, 80000, 100000),
      ...Object.values(RULE_COPY),
      ...WITHDRAWAL_RULES.map((r) => r.tag),
      ...EXAMPLE_RATES.flatMap((r) => HORIZONS.flatMap((h) => [ruleExplanation(r.id, h), earlyNeedAnswer(r.id, h), tradeoffSentence(100000, r.id, h)])),
    ].join(' ').toLowerCase();
    for (const word of ['aprobado', 'válido', 'probabilidad', 'crédito', 'inversión', 'cobros', 'alcancía', 'te garantiza', 'belo garantiza']) {
      expect(texts).not.toContain(word);
    }
  });
});

describe('withdrawal rules (example proposal, like a CDT)', () => {
  it('locks money per rate: free, half the term (rounded up), whole term', () => {
    expect(HORIZONS.map((h) => lockMonths('low', h))).toEqual([0, 0, 0]);
    expect(HORIZONS.map((h) => lockMonths('mid', h))).toEqual([2, 3, 6]);
    expect(HORIZONS.map((h) => lockMonths('high', h))).toEqual([3, 6, 12]);
    expect(lockMonths('nope', 6)).toBe(0);
  });

  it('tags each example rate with a short withdrawal condition', () => {
    expect(WITHDRAWAL_RULES.map((r) => r.tag)).toEqual([
      'Retiro libre',
      'Retiro tras la mitad del plazo',
      'Dinero fijo todo el plazo',
    ]);
  });

  it('explains the trade-off in plain words', () => {
    expect(ruleExplanation('high', 6)).toBe('Con este ejemplo ganas más, pero tu dinero queda fijo hasta el mes 6.');
    expect(ruleExplanation('mid', 6)).toBe('Con este ejemplo ganas más que con el bajo, pero tu dinero queda fijo hasta el mes 3.');
    expect(ruleExplanation('low', 6)).toBe('Con este ejemplo ganas menos, pero puedes sacar tu dinero cuando lo necesites.');
  });

  it('answers "what if I need the money earlier" per rate', () => {
    expect(RULE_COPY.earlyQuestion).toBe('¿Y si necesito la plata antes?');
    expect(earlyNeedAnswer('low', 6)).toContain('puedes retirar');
    expect(earlyNeedAnswer('mid', 12)).toContain('mes 6');
    expect(earlyNeedAnswer('high', 12)).toContain('mes 12');
  });

  it('compares with one number computed in cents', () => {
    // 100000 cents, 12 months: low gain 3042, mid 6169, high 10470
    expect(tradeoffSentence(100000, 'mid', 12)).toBe(
      'Frente al ejemplo bajo, ganas USD 31,27 más, a cambio de no poder retirar hasta el mes 6.',
    );
    expect(tradeoffSentence(100000, 'high', 12)).toBe(
      'Frente al ejemplo bajo, ganas USD 74,28 más, a cambio de no poder retirar hasta el mes 12.',
    );
    expect(tradeoffSentence(100000, 'low', 12)).toBe(
      'Ganas USD 74,28 menos que con el alto, pero conservas libertad para retirar.',
    );
  });

  it('returns no comparison when there is no difference to show', () => {
    expect(tradeoffSentence(0, 'high', 6)).toBe('');
  });

  it('flags the rules as an example proposal, not how belo works today', () => {
    expect(RULE_COPY.proposalPill).toBe('Propuesta de ejemplo');
    expect(RULE_COPY.proposalNote).toBe('Plazos de ejemplo, como un CDT. Hoy belo no publica plazos ni tasas fijas.');
  });

  it('never mentions penalties or guarantees', () => {
    const all = [
      ...Object.values(RULE_COPY),
      ...WITHDRAWAL_RULES.map((r) => r.tag),
      ...EXAMPLE_RATES.flatMap((r) => HORIZONS.flatMap((h) => [ruleExplanation(r.id, h), earlyNeedAnswer(r.id, h), tradeoffSentence(100000, r.id, h)])),
    ].join(' ').toLowerCase();
    for (const w of ['penaliz', 'multa', 'garantiz', 'seguro', 'sin riesgo']) expect(all).not.toContain(w);
  });
});
