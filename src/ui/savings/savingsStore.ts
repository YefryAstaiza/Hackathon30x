import { useSyncExternalStore } from 'react';
import {
  type AutoBuy,
  type AutoBuyInput,
  type AutoBuyResult,
  createAutoBuy,
  deleteAutoBuy,
  editAutoBuy,
  pauseAutoBuy,
  resumeAutoBuy,
  syncAutoBuys,
} from '../../domain/autoBuy';
import {
  type AutoDeposit,
  type Alcancia,
  createInitialSavings,
  setAvailableCents,
  type SavingsResult,
  type SavingsState,
} from '../../domain/savings';
import { creditWallet, debitWallet, getBalances, subscribe as subscribeWallet } from '../wallet/walletStore';

// In-memory session store only: no localStorage, resets on reload.
// The available balance is NOT stored here: it is the shared wallet's 'usdt' balance.
let savings: SavingsState = createInitialSavings();
let autoBuys: AutoBuy[] = [];
const listeners = new Set<() => void>();

export interface SavingsSnapshot {
  savings: SavingsState;
  autoBuys: AutoBuy[];
}

let cached: { s: SavingsState; a: AutoBuy[]; usdt: number; snap: SavingsSnapshot } | null = null;

function usdt(): number {
  return getBalances().usdt ?? 0;
}

function emit() {
  cached = null;
  listeners.forEach((l) => l());
}

export function getSnapshot(): SavingsSnapshot {
  const u = usdt();
  if (!cached || cached.s !== savings || cached.a !== autoBuys || cached.usdt !== u) {
    cached = {
      s: savings,
      a: autoBuys,
      usdt: u,
      snap: { savings: setAvailableCents(savings, u), autoBuys },
    };
  }
  return cached.snap;
}

// A wallet change made anywhere pauses purchases the balance no longer covers.
subscribeWallet(() => {
  const next = syncAutoBuys(autoBuys, usdt());
  if (next.some((p, i) => p !== autoBuys[i])) autoBuys = next;
  emit();
});

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useSavings(): SavingsSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Runs a pure savings rule against the shared wallet. Returns an error message or null. */
export function runSavings(fn: (s: SavingsState) => SavingsResult): string | null {
  const base = setAvailableCents(savings, usdt());
  const r = fn(base);
  if (!r.ok) return r.error;
  const delta = r.state.availableCents - base.availableCents;
  if (delta > 0) creditWallet('usdt', delta);
  else if (delta < 0) debitWallet('usdt', -delta);
  savings = r.state;
  autoBuys = syncAutoBuys(autoBuys, usdt());
  emit();
  return null;
}

/** Runs a pure auto-buy rule. Returns an error message or null. */
export function runAutoBuy(fn: (list: AutoBuy[], availableCents: number) => AutoBuyResult): string | null {
  const r = fn(autoBuys, usdt());
  if (!r.ok) return r.error;
  autoBuys = r.list;
  emit();
  return null;
}

export const autoBuyActions = {
  create: (input: AutoBuyInput) => runAutoBuy((l, a) => createAutoBuy(l, a, input)),
  edit: (id: string, input: AutoBuyInput) => runAutoBuy((l, a) => editAutoBuy(l, id, a, input)),
  pause: (id: string) => runAutoBuy((l) => pauseAutoBuy(l, id)),
  resume: (id: string) => runAutoBuy((l, a) => resumeAutoBuy(l, id, a)),
  remove: (id: string) => runAutoBuy((l) => deleteAutoBuy(l, id)),
};

/** Demo controls (clearly labeled in the UI). */
export function simulateTopUp(cents: number) {
  creditWallet('usdt', cents);
}

export function simulateEmptyBalance() {
  const u = usdt();
  if (u > 0) debitWallet('usdt', u);
}

export type { Alcancia, AutoDeposit };
