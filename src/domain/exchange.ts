import { credit, debit, type Balances } from './wallet';

/**
 * Pure rules for "Cambiar y orden" (prototype).
 * Amounts are integers in each currency's minor unit (2 decimals; BTC uses 8 = satoshis).
 * Rates are team MOCK values ("Cotización de ejemplo"); the help-center export publishes none.
 */

export interface RateInfo {
  decimals: number;
  /** Units of this currency per 1 USD₮ (mock). */
  perUsdt: number;
}
export type RateTable = Record<string, RateInfo>;

/** Published: exchange limit 5.000 USD₮ per day (Límites de cuenta, help center). */
export const EXCHANGE_DAILY_LIMIT_USDT_CENTS = 500000;

/** Published example order "1° USD₮ · 2° Pesos · 3° BTC". */
export const DEFAULT_PAYMENT_ORDER: string[] = ['usdt', 'colt', 'btc'];

const EPS = 1e-6;

export const EXCHANGE_COPY = {
  exampleLabel: 'Cotización de ejemplo',
  simulationLabel: 'Simulación · datos de ejemplo',
  proposalPill: 'Propuesta',
  rateDisclaimer: 'Es una cotización de ejemplo del prototipo. El Centro de ayuda de belo no publica cotizaciones.',
  feeNote: 'Comisión: 0. El Centro de ayuda indica que comprar y vender criptomonedas no tiene comisión. Falta confirmar cada par.',
  feeSource: 'Fuente: Centro de ayuda de belo, "¿Se pueden hacer intercambios entre monedas?".',
  limitNote: 'Límite de intercambio publicado: 5.000 USD₮ por día.',
  limitSource: 'Fuente: Centro de ayuda de belo, "Límites de cuenta".',
  orderRuleNote: 'Se usa la primera moneda y, si no alcanza, se sigue con la próxima.',
  orderRuleSource: 'Fuente: Centro de ayuda de belo, "Monedas de pago".',
  independentNote: 'Este orden es independiente de la moneda de referencia, que solo cambia cómo ves tu saldo.',
  independentSource: 'Fuente: Centro de ayuda de belo, "Moneda de referencia".',
  instantNote: 'El Centro de ayuda indica que se puede intercambiar "al instante" con el botón Intercambiar.',
  alertProposal: 'Propuesta nueva. No existe hoy en belo. Avisa solo dentro de esta simulación.',
  alertNoAdvice: 'No es una recomendación ni anticipa cómo se moverá la cotización.',
} as const;

export type QuoteResult =
  | { ok: true; from: string; to: string; sendMinor: number; receiveMinor: number; feeBps: number }
  | { ok: false; reason: 'invalid' | 'same_currency' | 'unknown_currency' | 'too_small' };

export interface QuoteInput {
  from: string;
  to: string;
  sendMinor: number;
  rates: RateTable;
  feeBps?: number;
}

export function quoteExchange({ from, to, sendMinor, rates, feeBps = 0 }: QuoteInput): QuoteResult {
  if (!Number.isInteger(sendMinor) || sendMinor <= 0) return { ok: false, reason: 'invalid' };
  if (from === to) return { ok: false, reason: 'same_currency' };
  const f = rates[from];
  const t = rates[to];
  if (!f || !t) return { ok: false, reason: 'unknown_currency' };
  const raw = (sendMinor * 10 ** t.decimals * t.perUsdt) / (f.perUsdt * 10 ** f.decimals);
  const gross = Math.floor(raw + EPS);
  const receiveMinor = Math.floor((gross * (10000 - feeBps)) / 10000 + EPS);
  if (receiveMinor <= 0) return { ok: false, reason: 'too_small' };
  return { ok: true, from, to, sendMinor, receiveMinor, feeBps };
}

/** Value of an amount in USD₮ cents (floored). */
export function toUsdtCents(minor: number, info: RateInfo): number {
  return Math.floor((minor / 10 ** info.decimals / info.perUsdt) * 100 + EPS);
}

export type ExecuteResult =
  | { ok: true; balances: Balances; quote: Extract<QuoteResult, { ok: true }> }
  | { ok: false; reason: 'invalid' | 'same_currency' | 'unknown_currency' | 'too_small' | 'insufficient' | 'limit' };

export function executeExchange(
  balances: Balances,
  req: { from: string; to: string; sendMinor: number; feeBps?: number },
  rates: RateTable,
): ExecuteResult {
  const q = quoteExchange({ ...req, rates });
  if (!q.ok) return q;
  if (req.sendMinor > (balances[req.from] ?? 0)) return { ok: false, reason: 'insufficient' };
  if (toUsdtCents(req.sendMinor, rates[req.from]) > EXCHANGE_DAILY_LIMIT_USDT_CENTS) {
    return { ok: false, reason: 'limit' };
  }
  const d = debit(balances, req.from, q.sendMinor);
  if (!d.ok) return d;
  const c = credit(d.balances, req.to, q.receiveMinor);
  if (!c.ok) return c;
  return { ok: true, balances: c.balances, quote: q };
}

/** Parses "1.234,56" or "10" into minor units; null when not a clean amount. */
export function parseAmountToMinor(text: string, decimals: number): number | null {
  const s = text.trim();
  if (!s) return null;
  let normalized: string;
  if (s.includes(',')) {
    normalized = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    normalized = s.replace(/\./g, '');
  } else {
    normalized = s;
  }
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const [whole, frac = ''] = normalized.split('.');
  if (frac.length > decimals) return null;
  const minor = Number(whole) * 10 ** decimals + Number(frac.padEnd(decimals, '0') || 0);
  return Number.isSafeInteger(minor) ? minor : null;
}

export function formatMinor(minor: number, decimals: number): string {
  const unit = 10 ** decimals;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / unit);
  const frac = String(abs % unit).padStart(decimals, '0');
  const w = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${minor < 0 ? '-' : ''}${w},${frac}`;
}

export function moveInOrder<T>(order: readonly T[], index: number, dir: 'up' | 'down'): T[] {
  const target = dir === 'up' ? index - 1 : index + 1;
  const next = [...order];
  if (index < 0 || index >= order.length || target < 0 || target >= order.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export interface PaymentLine {
  id: string;
  takeMinor: number;
  coversUsdtCents: number;
}
export interface PaymentAllocation {
  lines: PaymentLine[];
  coveredUsdtCents: number;
  remainingUsdtCents: number;
}

export function allocatePayment(
  order: readonly string[],
  balances: Balances,
  purchaseUsdtCents: number,
  rates: RateTable,
): PaymentAllocation {
  const lines: PaymentLine[] = [];
  let remaining = Number.isInteger(purchaseUsdtCents) && purchaseUsdtCents > 0 ? purchaseUsdtCents : 0;
  for (const id of order) {
    if (remaining <= 0) break;
    const info = rates[id];
    const balance = balances[id] ?? 0;
    if (!info || balance <= 0) continue;
    const needMinor = Math.ceil(((remaining / 100) * info.perUsdt * 10 ** info.decimals) - EPS);
    if (needMinor <= balance) {
      lines.push({ id, takeMinor: needMinor, coversUsdtCents: remaining });
      remaining = 0;
    } else {
      const covers = Math.min(remaining, toUsdtCents(balance, info));
      lines.push({ id, takeMinor: balance, coversUsdtCents: covers });
      remaining -= covers;
    }
  }
  const covered = Math.max(0, (Number.isInteger(purchaseUsdtCents) && purchaseUsdtCents > 0 ? purchaseUsdtCents : 0) - remaining);
  return { lines, coveredUsdtCents: covered, remainingUsdtCents: remaining };
}

/** Deterministic mock rate series around a base rate (no real market data). */
export function simulatedRate(base: number, step: number): number {
  return Math.round(base * (1 + 0.03 * Math.sin(step * 1.3)) * 1e8) / 1e8;
}

export function checkTargetRate({ target, current }: { target: number; current: number }): { reached: boolean; gap: number } {
  if (current >= target) return { reached: true, gap: 0 };
  return { reached: false, gap: Math.round((target - current) * 1e8) / 1e8 };
}
