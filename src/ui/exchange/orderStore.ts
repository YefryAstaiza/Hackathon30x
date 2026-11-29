import { useSyncExternalStore } from 'react';
import { DEFAULT_PAYMENT_ORDER } from '../../domain/exchange';

// In-memory session store only (prototype): no localStorage, resets on reload.
let order: string[] = [...DEFAULT_PAYMENT_ORDER];
const listeners = new Set<() => void>();

export function getPaymentOrder(): string[] {
  return order;
}

export function setPaymentOrder(next: string[]): void {
  order = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePaymentOrder(): string[] {
  return useSyncExternalStore(subscribe, getPaymentOrder, getPaymentOrder);
}
