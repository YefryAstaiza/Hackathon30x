import { useSyncExternalStore } from 'react';
import { type Balances, createInitialBalances, credit, debit, type WalletResult } from '../../domain/wallet';

// In-memory session store only: no localStorage, resets on reload.
let balances: Balances = createInitialBalances();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function getBalances(): Balances {
  return balances;
}

function apply(result: WalletResult): WalletResult {
  if (result.ok) {
    balances = result.balances;
    emit();
  }
  return result;
}

export function creditWallet(id: string, cents: number): WalletResult {
  return apply(credit(balances, id, cents));
}

export function debitWallet(id: string, cents: number): WalletResult {
  return apply(debit(balances, id, cents));
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWallet(): Balances {
  return useSyncExternalStore(subscribe, getBalances, getBalances);
}
