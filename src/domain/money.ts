import type { Currency, Money } from './types';

// belo credits USD deposits (ACH, Wire, FedNow) in USDC, so USDC amounts are read as dollars.
// The original text stays visible next to every reading.
const CURRENCY_PATTERNS: Array<[RegExp, Currency]> = [
  [/\bUSDC\b|\bUSD\b|US\$|U\$S/i, 'USD'],
  [/\bEUR\b|€/i, 'EUR'],
  [/\bCOP\b/i, 'COP'],
  [/\bBRL\b|\bR\$/i, 'BRL'],
];

function detectCurrency(raw: string): Currency | null {
  for (const [pattern, currency] of CURRENCY_PATTERNS) {
    if (pattern.test(raw)) return currency;
  }
  return null;
}

/**
 * Parses amounts like "USD 1.800,00", "US$ 1,765.00" or "1800 USD" into exact cents.
 * A separator followed by exactly two trailing digits is the decimal separator.
 */
export function parseMoney(raw: string): Money | null {
  const currency = detectCurrency(raw);
  const numeric = raw.match(/\d[\d.,]*/)?.[0];
  if (!currency || !numeric) return null;

  const decimalMatch = numeric.match(/[.,](\d{2})$/);
  const integerPart = decimalMatch ? numeric.slice(0, -3) : numeric;
  const digits = integerPart.replace(/[.,]/g, '');
  if (!/^\d+$/.test(digits)) return null;

  const cents = Number(digits) * 100 + (decimalMatch ? Number(decimalMatch[1]) : 0);
  return { cents, currency };
}

export function formatMoney({ cents, currency }: Money): string {
  const units = Math.floor(Math.abs(cents) / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decimals = String(Math.abs(cents) % 100).padStart(2, '0');
  return `${currency} ${units},${decimals}`;
}

export function sameMoney(a: Money, b: Money): boolean {
  return a.cents === b.cents && a.currency === b.currency;
}
