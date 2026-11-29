/**
 * "Después del cobro": a small scripted finance coach (rule-based, no LLM, no network).
 * It splits a received amount between withdrawing and keeping it in belo, and illustrates
 * compound growth with EXAMPLE rates chosen by the team. These rates are not published by
 * belo and are never a promise. Money is in cents (USD only for now).
 */

import { formatMoney } from './money';

const usd = (cents: number) => formatMoney({ cents, currency: 'USD' });
const positive = (n: number) => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

/** Share of the cobro kept in belo when the slider first appears. */
export const DEFAULT_KEEP_PERCENT = 50;

/** Largest start amount accepted by the growth math (keeps integer arithmetic exact). */
const MAX_START_CENTS = 1e12;

export const EXAMPLE = {
  receivedCents: 180000,
  label: 'Ejemplo con USD 1.800,00',
} as const;

export const PROPOSED_PILL = 'Propuesta';

export const HORIZONS = [3, 6, 12] as const;
export type Horizon = (typeof HORIZONS)[number];
export const DEFAULT_HORIZON: Horizon = 6;

/** EXAMPLE annual rates (whole percent). Not published by belo or by any protocol. */
export const EXAMPLE_RATES = [
  { id: 'low', percent: 3, label: 'Ejemplo bajo 3%' },
  { id: 'mid', percent: 6, label: 'Ejemplo medio 6%' },
  { id: 'high', percent: 10, label: 'Ejemplo alto 10%' },
] as const;
export const DEFAULT_RATE_ID = 'mid';

/**
 * EXAMPLE withdrawal rules, like a CDT / term deposit: a higher example rate asks for a rule.
 * This is a PROPOSAL, not how belo works today (belo publishes no terms or fixed rates).
 */
export const WITHDRAWAL_RULES = [
  { id: 'low', kind: 'free', tag: 'Retiro libre' },
  { id: 'mid', kind: 'half', tag: 'Retiro tras la mitad del plazo' },
  { id: 'high', kind: 'fixed', tag: 'Dinero fijo todo el plazo' },
] as const;

export const RULE_COPY = {
  proposalPill: 'Propuesta de ejemplo',
  proposalNote: 'Plazos de ejemplo, como un CDT. Hoy belo no publica plazos ni tasas fijas.',
  earlyQuestion: '¿Y si necesito la plata antes?',
} as const;

/** Months the money stays fixed in the example rule of `rateId` for a horizon of `months`. */
export function lockMonths(rateId: string, months: number): number {
  const kind = WITHDRAWAL_RULES.find((r) => r.id === rateId)?.kind;
  if (!Number.isInteger(months) || months < 0) return 0;
  if (kind === 'half') return Math.ceil(months / 2);
  if (kind === 'fixed') return months;
  return 0;
}

export function withdrawalTag(rateId: string): string {
  return (WITHDRAWAL_RULES.find((r) => r.id === rateId) ?? WITHDRAWAL_RULES[0]).tag;
}

export function ruleExplanation(rateId: string, months: number): string {
  const lock = lockMonths(rateId, months);
  if (lock === 0) return 'Con este ejemplo ganas menos, pero puedes sacar tu dinero cuando lo necesites.';
  if (rateId === 'mid') return `Con este ejemplo ganas más que con el bajo, pero tu dinero queda fijo hasta el mes ${lock}.`;
  return `Con este ejemplo ganas más, pero tu dinero queda fijo hasta el mes ${lock}.`;
}

export function earlyNeedAnswer(rateId: string, months: number): string {
  const lock = lockMonths(rateId, months);
  if (lock === 0) return 'Con este ejemplo puedes retirar cuando lo necesites.';
  if (lock >= months) return `Con este ejemplo no podrías retirar hasta completar el mes ${lock}.`;
  return `Con este ejemplo podrías retirar después del mes ${lock}. Antes, el dinero queda fijo.`;
}

/** One comparative sentence with a single number (cents). Empty when there is no difference to show. */
export function tradeoffSentence(startCents: number, rateId: string, months: number): string {
  const [low, , high] = EXAMPLE_RATES;
  const gainOf = (percent: number) => projectGrowth(startCents, percent, months).gainCents;
  if (rateId === low.id) {
    const diff = gainOf(high.percent) - gainOf(low.percent);
    return diff > 0 ? `Ganas ${usd(diff)} menos que con el alto, pero conservas libertad para retirar.` : '';
  }
  const rate = EXAMPLE_RATES.find((r) => r.id === rateId);
  if (!rate) return '';
  const diff = gainOf(rate.percent) - gainOf(low.percent);
  if (diff <= 0) return '';
  return `Frente al ejemplo bajo, ganas ${usd(diff)} más, a cambio de no poder retirar hasta el mes ${lockMonths(rateId, months)}.`;
}

export interface CollectionSplit {
  withdrawCents: number;
  keepCents: number;
}

/** Splits `receivedCents` by the slider value (0-100 = share kept in belo). The two parts always add up. */
export function splitCollection(receivedCents: number, keepPercent: number): CollectionSplit {
  const total = positive(receivedCents);
  const pct = Number.isFinite(keepPercent) ? Math.min(100, Math.max(0, keepPercent)) : 0;
  const keepCents = Math.round((total * pct) / 100);
  return { withdrawCents: total - keepCents, keepCents };
}

export interface Growth {
  startCents: number;
  endCents: number;
  gainCents: number;
}

/**
 * Illustrative compound growth: each month adds annualPercent/12 of the balance,
 * rounded half up to whole cents. Invalid input returns zeros.
 */
export function projectGrowth(startCents: number, annualPercent: number, months: number): Growth {
  const zero = { startCents: 0, endCents: 0, gainCents: 0 };
  if (!Number.isInteger(startCents) || startCents <= 0 || startCents > MAX_START_CENTS) return zero;
  if (!Number.isFinite(annualPercent) || annualPercent < 0) return zero;
  if (!Number.isInteger(months) || months < 0) return zero;
  const bp = Math.round(annualPercent * 100); // basis points per year
  let balance = startCents;
  for (let i = 0; i < months; i++) {
    // round(balance * bp / 120000) half up, in integers
    balance += Math.floor((balance * bp * 2 + 120000) / 240000);
  }
  return { startCents, endCents: balance, gainCents: balance - startCents };
}

export function growthSentence(startCents: number, annualPercent: number, months: number): string {
  const g = projectGrowth(startCents, annualPercent, months);
  if (g.startCents === 0) return 'Deja una parte en belo para ver cómo podría crecer.';
  return `Si el rendimiento fuera ${annualPercent}% anual, tu dinero pasaría de ${usd(g.startCents)} a unos ${usd(g.endCents)} en ${months} meses.`;
}

export function summarySentence(receivedCents: number, withdrawCents: number, keepCents: number): string {
  const withdraw = withdrawCents > 0 ? `retiras ${usd(withdrawCents)}` : 'no retiras nada';
  const keep = keepCents > 0 ? `dejas ${usd(keepCents)} en belo` : 'no dejas nada en belo';
  return `De los ${usd(receivedCents)} que recibiste, ${withdraw} y ${keep}.`;
}

export const COACH_BUBBLES = {
  greeting: 'Recibiste tu cobro. Te muestro qué puede pasar con tu dinero según lo que decidas.',
  lessonRate: 'Con el tiempo, una diferencia pequeña en la tasa se nota.',
  lessonWithdraw: 'El dinero que retiras de inmediato ya no puede crecer en belo.',
} as const;

const FAQ_SOURCE = 'Fuente: Qué es belo, «¿Cómo calculamos el rendimiento de tu plata?».';

export const FAQ = [
  {
    id: 'origin',
    question: '¿De dónde viene el rendimiento?',
    answer:
      'Viene de protocolos de finanzas descentralizadas (DeFi). El rendimiento lo genera el protocolo, no belo. En la app ves el porcentaje histórico de cada moneda como referencia.',
    source: FAQ_SOURCE,
  },
  {
    id: 'guarantee',
    question: '¿Está garantizado?',
    answer:
      'No. El rendimiento puede variar según la actividad del protocolo, y los retornos pueden ser distintos al porcentaje histórico. belo no lo promete.',
    source: FAQ_SOURCE,
  },
  {
    id: 'minimum',
    question: '¿Cuánto necesito para empezar?',
    answer:
      'Para ARGt, BRAt, MEXt, CHLt, COLt, BOLt y PERt necesitas al menos 5 USD. Para BTC, ETH, USD₮, USDC y SOL, sin monto mínimo.',
    source: FAQ_SOURCE,
  },
] as const;

export const AFTER_COLLECTION_COPY = {
  receivedLabel: '¿Cuánto recibiste? (USD)',
  receivedPlaceholder: 'Ej. 1.800,00',
  invalidAmount: 'Escribe un monto como 1.800,00.',
  keepHeading: '¿Cuánto dejas en belo?',
  keepHint: 'Mueve el control. Lo que retiras lo usas ahora; lo que dejas se queda en belo.',
  withdrawLabel: 'Retirar ahora',
  keepLabel: 'Dejar en belo',
  growHeading: 'Mira cómo podría crecer',
  horizonLabel: 'Plazo',
  rateLabel: 'Tasa de ejemplo (anual)',
  rateDisclaimer: 'Tasa de ejemplo, no es una promesa ni una tasa de belo.',
  askHeading: 'Pregúntale al agente',
  shareTitle: 'Hazla con alguien más',
  shareText: 'Meta o presupuesto compartido: cada persona aporta y todos ven el avance.',
  note: 'Es una ilustración con tasas de ejemplo, no una recomendación financiera ni una promesa de rendimiento.',
  hypothesis:
    'Hipótesis por medir: ver cómo podría crecer el dinero podría reducir los retiros totales e inmediatos. No es un resultado prometido.',
} as const;
