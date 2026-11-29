import { describe, expect, it } from 'vitest';
import {
  appendEvent,
  createDefaultSettings,
  deriveProtectionState,
  evaluateSend,
  formatClock,
  formatCountdown,
  frictionGate,
  frictionRemainingSec,
  FRICTION_SECONDS,
  isCallAlertActive,
  isPauseExpired,
  MAX_EVENTS,
  PAUSE_DURATIONS,
  pauseRemainingMs,
  SCAM_SCRIPT,
  SHIELD_COPY,
  SHIELD_FLOWS,
  SHIELD_SIGNALS,
  startPause,
  toggleFlowAlert,
  toggleSignal,
  describeEvent,
  type ShieldEvent,
} from './shield';

const T0 = new Date(2026, 0, 5, 14, 5, 0).getTime();

describe('signals and flow toggles', () => {
  it('lists the four example signals, all on by default, and three flows', () => {
    expect(SHIELD_SIGNALS.map((s) => s.id)).toEqual([
      'llamada_activa',
      'destino_nuevo',
      'monto_inusual',
      'fuera_de_patron',
    ]);
    expect(SHIELD_FLOWS.map((f) => f.id)).toEqual(['giro_global', 'envios_cripto', 'retiros']);
    const s = createDefaultSettings();
    expect(Object.values(s.signals).every(Boolean)).toBe(true);
    expect(Object.values(s.flowAlerts).every(Boolean)).toBe(true);
  });

  it('toggles without mutating the previous settings', () => {
    const s = createDefaultSettings();
    const next = toggleSignal(s, 'monto_inusual');
    expect(next.signals.monto_inusual).toBe(false);
    expect(s.signals.monto_inusual).toBe(true);
    const f = toggleFlowAlert(s, 'retiros');
    expect(f.flowAlerts.retiros).toBe(false);
    expect(s.flowAlerts.retiros).toBe(true);
  });

  it('shows the call alert only when call, call signal and the flow alert are on', () => {
    const s = createDefaultSettings();
    expect(isCallAlertActive(s, 'giro_global', true)).toBe(true);
    expect(isCallAlertActive(s, 'giro_global', false)).toBe(false);
    expect(isCallAlertActive(toggleFlowAlert(s, 'giro_global'), 'giro_global', true)).toBe(false);
    expect(isCallAlertActive(toggleSignal(s, 'llamada_activa'), 'giro_global', true)).toBe(false);
  });
});

describe('protection state', () => {
  const s = createDefaultSettings();
  it('is protegida by default, llamada during a call, pausa wins over everything', () => {
    expect(deriveProtectionState({ callActive: false, paused: false, settings: s })).toBe('protegida');
    expect(deriveProtectionState({ callActive: true, paused: false, settings: s })).toBe('llamada');
    expect(deriveProtectionState({ callActive: true, paused: true, settings: s })).toBe('pausa');
    expect(deriveProtectionState({ callActive: false, paused: true, settings: s })).toBe('pausa');
  });
  it('ignores the call when the call signal is off', () => {
    expect(
      deriveProtectionState({ callActive: true, paused: false, settings: toggleSignal(s, 'llamada_activa') }),
    ).toBe('protegida');
  });
});

describe('pause durations with an injected clock', () => {
  it('offers 1 hour, 24 hours and until I resume it', () => {
    expect(PAUSE_DURATIONS.map((d) => d.label)).toEqual(['1 hora', '24 horas', 'Hasta que yo la reanude']);
  });
  it('computes remaining time and expiry', () => {
    const p = startPause('1h', T0);
    expect(p.until).toBe(T0 + 3_600_000);
    expect(pauseRemainingMs(p, T0)).toBe(3_600_000);
    expect(pauseRemainingMs(p, T0 + 1_000)).toBe(3_599_000);
    expect(isPauseExpired(p, T0 + 3_599_999)).toBe(false);
    expect(isPauseExpired(p, T0 + 3_600_000)).toBe(true);
    expect(pauseRemainingMs(p, T0 + 9_999_999)).toBe(0);
  });
  it('never expires when it lasts until the user resumes', () => {
    const p = startPause('manual', T0);
    expect(p.until).toBeNull();
    expect(pauseRemainingMs(p, T0 + 1e12)).toBeNull();
    expect(isPauseExpired(p, T0 + 1e12)).toBe(false);
  });
  it('formats countdowns', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(61_000)).toBe('01:01');
    expect(formatCountdown(3_600_000)).toBe('1:00:00');
    expect(formatCountdown(24 * 3_600_000)).toBe('24:00:00');
    expect(formatCountdown(999)).toBe('00:01');
  });
});

describe('preventive friction gating', () => {
  it('counts down seconds and clamps at zero', () => {
    expect(FRICTION_SECONDS).toBe(10);
    expect(frictionRemainingSec(T0, T0)).toBe(10);
    expect(frictionRemainingSec(T0, T0 + 2_500)).toBe(8);
    expect(frictionRemainingSec(T0, T0 + 10_000)).toBe(0);
    expect(frictionRemainingSec(T0, T0 + 99_000)).toBe(0);
    expect(frictionRemainingSec(T0, T0 + 1_000, 3)).toBe(2);
  });
  it('needs the wait and both answers before continuing', () => {
    const none = { totalSec: 3 };
    expect(frictionGate({ startedAt: T0, now: T0 + 5_000, answers: {}, ...none }).canContinue).toBe(false);
    expect(
      frictionGate({ startedAt: T0, now: T0 + 1_000, answers: { telefono: 'no', pin: 'no' }, ...none }).canContinue,
    ).toBe(false);
    expect(
      frictionGate({ startedAt: T0, now: T0 + 3_000, answers: { telefono: 'no', pin: 'no' }, ...none }).canContinue,
    ).toBe(true);
  });
  it('flags caution when any answer is yes, without a score', () => {
    const g = frictionGate({ startedAt: T0, now: T0 + 20_000, answers: { telefono: 'si', pin: 'no' } });
    expect(g.caution).toBe(true);
    expect(g.canContinue).toBe(true);
    expect(Object.keys(g).sort()).toEqual(['canContinue', 'caution', 'remainingSec']);
  });
});

describe('send evaluation', () => {
  const s = createDefaultSettings();
  const scenario = { newDestination: true, unusualAmount: true, outsidePattern: false };
  it('lists the triggered example signals', () => {
    const r = evaluateSend({ flow: 'envios_cripto', callActive: true, scenario, settings: s });
    expect(r.reasons).toEqual(['llamada_activa', 'destino_nuevo', 'monto_inusual']);
    expect(r.needsFriction).toBe(true);
  });
  it('respects signal toggles', () => {
    const r = evaluateSend({
      flow: 'envios_cripto',
      callActive: true,
      scenario,
      settings: toggleSignal(toggleSignal(s, 'destino_nuevo'), 'monto_inusual'),
    });
    expect(r.reasons).toEqual(['llamada_activa']);
  });
  it('shows no friction when the flow alert is off or nothing triggers', () => {
    expect(
      evaluateSend({ flow: 'retiros', callActive: true, scenario, settings: toggleFlowAlert(s, 'retiros') }).needsFriction,
    ).toBe(false);
    expect(
      evaluateSend({
        flow: 'retiros',
        callActive: false,
        scenario: { newDestination: false, unusualAmount: false, outsidePattern: false },
        settings: s,
      }).needsFriction,
    ).toBe(false);
  });
});

describe('event log', () => {
  it('keeps newest first, labels events and caps its size', () => {
    let log: ShieldEvent[] = [];
    log = appendEvent(log, { kind: 'call_on', at: T0 });
    log = appendEvent(log, { kind: 'pause_on', at: T0 + 60_000, detail: '1 hora' });
    expect(log.map((e) => e.kind)).toEqual(['pause_on', 'call_on']);
    expect(new Set(log.map((e) => e.id)).size).toBe(2);
    expect(describeEvent(log[0])).toBe('Pausa activada (1 hora)');
    expect(describeEvent(log[1])).toBe('Llamada simulada: iniciada');
    for (let i = 0; i < MAX_EVENTS + 5; i += 1) log = appendEvent(log, { kind: 'alert_shown', at: T0 + i });
    expect(log).toHaveLength(MAX_EVENTS);
  });
  it('formats the clock as HH:MM', () => {
    expect(formatClock(T0)).toBe('14:05');
  });
});

describe('scam drill', () => {
  it('teaches exactly three red flags taken from the published guidance', () => {
    const flags = SCAM_SCRIPT.filter((l) => l.flag);
    expect(flags).toHaveLength(3);
    const text = flags.map((l) => l.flag!.rule).join(' ').toLowerCase();
    expect(text).toContain('llam');
    expect(text).toContain('whatsapp');
    expect(text).toContain('pin');
  });
});

describe('copy guards', () => {
  const all = JSON.stringify([SHIELD_COPY, SHIELD_SIGNALS, SHIELD_FLOWS, PAUSE_DURATIONS, SCAM_SCRIPT]).toLowerCase();
  it('avoids forbidden words and security guarantees', () => {
    for (const bad of ['aprobad', 'válid', 'valid', 'garantiz', 'te protege', '100% local', 'sin riesgo', 'probabilidad']) {
      expect(all).not.toContain(bad);
    }
    expect(all).not.toMatch(/\d+\s?%/);
  });
  it('labels every feature as a proposal and a simulation, and cites sources', () => {
    expect(SHIELD_COPY.proposalPill).toBe('Propuesta');
    expect(SHIELD_COPY.simulation).toBe('Simulación · datos de ejemplo');
    expect(SHIELD_COPY.todayPause).toContain('soporte');
    expect(SHIELD_COPY.sourcePause).toContain('¿Cómo pausar mi cuenta?');
    expect(SHIELD_COPY.sourceSecurity).toContain('Canales oficiales');
  });
  it('quotes the published list of what is still possible while paused', () => {
    expect(SHIELD_COPY.pausedStill).toEqual([
      'Acceder a la app y visualizar tus saldos',
      'Ver tu CVU y realizar depósitos de pesos argentinos',
      'Descargar el detalle de transacciones y movimientos que hayas realizado anteriormente',
    ]);
    expect(SHIELD_COPY.pausedNot).toContain('Recibir depósitos');
  });
});
