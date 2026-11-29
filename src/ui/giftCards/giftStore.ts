import { useSyncExternalStore } from 'react';
import type { GiftGroup, GiftPurchase } from '../../domain/giftCards';

// In-memory session store only: no localStorage, resets on reload.
interface GiftState {
  history: GiftPurchase[];
  group: GiftGroup | null;
}

let state: GiftState = { history: [], group: null };
const listeners = new Set<() => void>();

export function getGiftState(): GiftState {
  return state;
}

export function setGiftState(patch: Partial<GiftState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useGiftState(): GiftState {
  return useSyncExternalStore(subscribe, getGiftState, getGiftState);
}
