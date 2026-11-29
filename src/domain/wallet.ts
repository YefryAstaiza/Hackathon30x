import { BASE_BALANCE_USDT_CENTS } from '../ui/shortcuts/shortcutsData';

/** Currency id (as in DISPLAY_CURRENCIES, plus 'btc') -> integer cents. */
export type Balances = Record<string, number>;

export type WalletResult =
  | { ok: true; balances: Balances }
  | { ok: false; reason: 'invalid' | 'insufficient' };

export function createInitialBalances(): Balances {
  return { usdt: BASE_BALANCE_USDT_CENTS };
}

function validCents(c: number): boolean {
  return Number.isInteger(c) && c > 0;
}

export function credit(balances: Balances, id: string, cents: number): WalletResult {
  if (!validCents(cents)) return { ok: false, reason: 'invalid' };
  return { ok: true, balances: { ...balances, [id]: (balances[id] ?? 0) + cents } };
}

export function debit(balances: Balances, id: string, cents: number): WalletResult {
  if (!validCents(cents)) return { ok: false, reason: 'invalid' };
  const current = balances[id] ?? 0;
  if (cents > current) return { ok: false, reason: 'insufficient' };
  return { ok: true, balances: { ...balances, [id]: current - cents } };
}
