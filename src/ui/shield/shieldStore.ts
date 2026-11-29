import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  appendEvent,
  createDefaultSettings,
  type EventKind,
  type FlowId,
  isPauseExpired,
  type PauseDurationId,
  type PauseState,
  type ShieldEvent,
  type ShieldSettings,
  startPause,
  type SignalId,
  SHIELD_FLOWS,
  SHIELD_SIGNALS,
  toggleFlowAlert,
  toggleSignal,
  PAUSE_DURATIONS,
} from '../../domain/shield';

// In-memory session store only: no localStorage, resets on reload.
export interface ShieldState {
  settings: ShieldSettings;
  pause: PauseState | null;
  events: ShieldEvent[];
}

let state: ShieldState = { settings: createDefaultSettings(), pause: null, events: [] };
const listeners = new Set<() => void>();

function set(next: ShieldState) {
  state = next;
  listeners.forEach((l) => l());
}

export function getShield(): ShieldState {
  return state;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useShield(): ShieldState {
  return useSyncExternalStore(subscribe, getShield, getShield);
}

export function logShieldEvent(kind: EventKind, detail?: string, at: number = Date.now()) {
  set({ ...state, events: appendEvent(state.events, { kind, at, detail }) });
}

export function changeSignal(id: SignalId) {
  const next = toggleSignal(state.settings, id);
  const label = SHIELD_SIGNALS.find((s) => s.id === id)?.label ?? id;
  set({
    ...state,
    settings: next,
    events: appendEvent(state.events, { kind: 'signal_changed', at: Date.now(), detail: `${label}: ${next.signals[id] ? 'sí' : 'no'}` }),
  });
}

export function changeFlowAlert(id: FlowId) {
  const next = toggleFlowAlert(state.settings, id);
  const label = SHIELD_FLOWS.find((f) => f.id === id)?.label ?? id;
  set({
    ...state,
    settings: next,
    events: appendEvent(state.events, { kind: 'signal_changed', at: Date.now(), detail: `Alertas en ${label}: ${next.flowAlerts[id] ? 'sí' : 'no'}` }),
  });
}

/** Records the pause meta. The real on/off flag stays owned by App (emergencyPaused). */
export function beginShieldPause(durationId: PauseDurationId, now: number = Date.now()) {
  const pause = startPause(durationId, now);
  const label = PAUSE_DURATIONS.find((d) => d.id === durationId)?.label;
  set({ ...state, pause, events: appendEvent(state.events, { kind: 'pause_on', at: now, detail: label }) });
}

export function endShieldPause(reason: 'manual' | 'expired', now: number = Date.now()) {
  if (!state.pause) return;
  set({
    ...state,
    pause: null,
    events: appendEvent(state.events, { kind: reason === 'expired' ? 'pause_expired' : 'pause_off', at: now }),
  });
}

export function useNow(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  return active ? now : Date.now();
}

/**
 * Keeps the shield store in line with App-owned state (call + emergencyPaused),
 * whichever control changed it, and auto-resumes when a timed pause ends.
 */
export function useShieldSync(opts: {
  callActive: boolean;
  emergencyPaused: boolean;
  onExpire: () => void;
}) {
  const { callActive, emergencyPaused, onExpire } = opts;
  const pause = useShield().pause;
  const onExpireRef = useRef(onExpire);
  const prevCall = useRef(callActive);
  const prevPaused = useRef(emergencyPaused);
  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  useEffect(() => {
    if (prevCall.current === callActive) return;
    prevCall.current = callActive;
    logShieldEvent(callActive ? 'call_on' : 'call_off');
  }, [callActive]);

  useEffect(() => {
    if (prevPaused.current === emergencyPaused) return;
    prevPaused.current = emergencyPaused;
    const current = getShield().pause;
    if (emergencyPaused && !current) beginShieldPause('manual');
    if (!emergencyPaused && current) endShieldPause('manual');
  }, [emergencyPaused]);

  useEffect(() => {
    if (!pause || pause.until === null) return;
    const check = () => {
      if (isPauseExpired(pause, Date.now())) {
        endShieldPause('expired');
        onExpireRef.current();
      }
    };
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [pause]);
}
