/**
 * Escudo en vivo: pure rules for a PROPOSED feature (mockup).
 * Nothing here exists in belo today: it simulates a proposal with example data.
 * No I/O, no real clock: time is always injected.
 */

export type SignalId = 'llamada_activa' | 'destino_nuevo' | 'monto_inusual' | 'fuera_de_patron';
export type FlowId = 'giro_global' | 'envios_cripto' | 'retiros';

export const SHIELD_SIGNALS: ReadonlyArray<{ id: SignalId; label: string; description: string }> = [
  { id: 'llamada_activa', label: 'Llamada activa', description: 'Mientras hablas por teléfono.' },
  { id: 'destino_nuevo', label: 'Envío a un destino nuevo', description: 'Alguien a quien nunca enviaste.' },
  { id: 'monto_inusual', label: 'Monto inusual', description: 'Más alto de lo que sueles mover.' },
  { id: 'fuera_de_patron', label: 'Intento fuera de tu patrón', description: 'Hora o forma distinta a la habitual.' },
];

export const SHIELD_FLOWS: ReadonlyArray<{ id: FlowId; label: string }> = [
  { id: 'giro_global', label: 'Giro global' },
  { id: 'envios_cripto', label: 'Envíos de cripto' },
  { id: 'retiros', label: 'Retiros' },
];

export interface ShieldSettings {
  signals: Record<SignalId, boolean>;
  flowAlerts: Record<FlowId, boolean>;
}

export function createDefaultSettings(): ShieldSettings {
  return {
    signals: { llamada_activa: true, destino_nuevo: true, monto_inusual: true, fuera_de_patron: true },
    flowAlerts: { giro_global: true, envios_cripto: true, retiros: true },
  };
}

export function toggleSignal(s: ShieldSettings, id: SignalId): ShieldSettings {
  return { ...s, signals: { ...s.signals, [id]: !s.signals[id] } };
}

export function toggleFlowAlert(s: ShieldSettings, id: FlowId): ShieldSettings {
  return { ...s, flowAlerts: { ...s.flowAlerts, [id]: !s.flowAlerts[id] } };
}

/** The call alert of a flow shows only with a call, the call signal and that flow alert on. */
export function isCallAlertActive(s: ShieldSettings, flow: FlowId, callActive: boolean): boolean {
  return callActive && s.signals.llamada_activa && s.flowAlerts[flow];
}

export type ProtectionState = 'protegida' | 'llamada' | 'pausa';

export function deriveProtectionState(input: {
  callActive: boolean;
  paused: boolean;
  settings: ShieldSettings;
}): ProtectionState {
  if (input.paused) return 'pausa';
  if (input.callActive && input.settings.signals.llamada_activa) return 'llamada';
  return 'protegida';
}

// ---------- Pause with an injected clock ----------

export type PauseDurationId = '1h' | '24h' | 'manual';

export const PAUSE_DURATIONS: ReadonlyArray<{ id: PauseDurationId; label: string; ms: number | null }> = [
  { id: '1h', label: '1 hora', ms: 3_600_000 },
  { id: '24h', label: '24 horas', ms: 86_400_000 },
  { id: 'manual', label: 'Hasta que yo la reanude', ms: null },
];

export interface PauseState {
  durationId: PauseDurationId;
  startedAt: number;
  /** Epoch ms when it ends, or null when it lasts until the user resumes. */
  until: number | null;
}

export function startPause(durationId: PauseDurationId, now: number): PauseState {
  const d = PAUSE_DURATIONS.find((x) => x.id === durationId) ?? PAUSE_DURATIONS[2];
  return { durationId: d.id, startedAt: now, until: d.ms === null ? null : now + d.ms };
}

export function pauseRemainingMs(p: PauseState, now: number): number | null {
  if (p.until === null) return null;
  return Math.max(0, p.until - now);
}

export function isPauseExpired(p: PauseState, now: number): boolean {
  return p.until !== null && now >= p.until;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// ---------- Preventive friction ----------

export const FRICTION_SECONDS = 10;

export function frictionRemainingSec(startedAt: number, now: number, totalSec: number = FRICTION_SECONDS): number {
  return Math.max(0, Math.ceil(totalSec - (now - startedAt) / 1000));
}

export type YesNo = 'si' | 'no';
export interface FrictionAnswers {
  telefono?: YesNo;
  pin?: YesNo;
}

export function frictionGate(input: {
  startedAt: number;
  now: number;
  answers: FrictionAnswers;
  totalSec?: number;
}): { remainingSec: number; canContinue: boolean; caution: boolean } {
  const remainingSec = frictionRemainingSec(input.startedAt, input.now, input.totalSec);
  const answered = input.answers.telefono !== undefined && input.answers.pin !== undefined;
  return {
    remainingSec,
    canContinue: remainingSec === 0 && answered,
    caution: input.answers.telefono === 'si' || input.answers.pin === 'si',
  };
}

export interface SendScenario {
  newDestination: boolean;
  unusualAmount: boolean;
  outsidePattern: boolean;
}

export function evaluateSend(input: {
  flow: FlowId;
  callActive: boolean;
  scenario: SendScenario;
  settings: ShieldSettings;
}): { reasons: SignalId[]; needsFriction: boolean } {
  const { settings, scenario } = input;
  const reasons: SignalId[] = [];
  if (input.callActive && settings.signals.llamada_activa) reasons.push('llamada_activa');
  if (scenario.newDestination && settings.signals.destino_nuevo) reasons.push('destino_nuevo');
  if (scenario.unusualAmount && settings.signals.monto_inusual) reasons.push('monto_inusual');
  if (scenario.outsidePattern && settings.signals.fuera_de_patron) reasons.push('fuera_de_patron');
  const flowOn = settings.flowAlerts[input.flow];
  return { reasons: flowOn ? reasons : [], needsFriction: flowOn && reasons.length > 0 };
}

// ---------- Event log (session only) ----------

export type EventKind =
  | 'call_on'
  | 'call_off'
  | 'alert_shown'
  | 'friction_started'
  | 'friction_cancelled'
  | 'friction_continued'
  | 'pause_on'
  | 'pause_off'
  | 'pause_expired'
  | 'signal_changed'
  | 'drill_done';

export interface ShieldEvent {
  id: string;
  kind: EventKind;
  at: number;
  detail?: string;
}

export const MAX_EVENTS = 30;
let eventSeq = 0;

export function appendEvent(log: ShieldEvent[], e: { kind: EventKind; at: number; detail?: string }): ShieldEvent[] {
  eventSeq += 1;
  const next: ShieldEvent = { id: `ev-${eventSeq}`, ...e };
  return [next, ...log].slice(0, MAX_EVENTS);
}

const EVENT_LABELS: Record<EventKind, string> = {
  call_on: 'Llamada simulada: iniciada',
  call_off: 'Llamada simulada: terminada',
  alert_shown: 'Aviso mostrado',
  friction_started: 'Pausa de reflexión iniciada',
  friction_cancelled: 'Envío de prueba cancelado',
  friction_continued: 'Envío de prueba continuado',
  pause_on: 'Pausa activada',
  pause_off: 'Pausa reanudada',
  pause_expired: 'Pausa terminada por tiempo',
  signal_changed: 'Ajuste cambiado',
  drill_done: 'Simulacro completado',
};

export function describeEvent(e: ShieldEvent): string {
  return e.detail ? `${EVENT_LABELS[e.kind]} (${e.detail})` : EVENT_LABELS[e.kind];
}

export function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ---------- Scam drill (published guidance only) ----------

export interface ScamLine {
  id: string;
  from: 'caller' | 'you';
  text: string;
  flag?: { title: string; rule: string };
}

export const SCAM_SCRIPT: ReadonlyArray<ScamLine> = [
  {
    id: 'l1',
    from: 'caller',
    text: 'Hola, te llamo de belo. Detectamos un problema en tu cuenta.',
    flag: { title: 'Te llaman por teléfono', rule: 'belo no te llama. Si alguien te llama en nombre de belo, corta.' },
  },
  {
    id: 'l2',
    from: 'caller',
    text: 'Te escribo ahora por WhatsApp para ayudarte con los pasos.',
    flag: { title: 'Te escriben por WhatsApp', rule: 'belo no te escribe por WhatsApp. Sus canales oficiales son los publicados.' },
  },
  {
    id: 'l3',
    from: 'caller',
    text: 'Para verificar, dime tu PIN y tus datos personales.',
    flag: { title: 'Te piden PIN o datos', rule: 'Nadie en belo te pedirá tu PIN y belo no pide datos personales.' },
  },
];

// ---------- Copy ----------

export const SHIELD_COPY = {
  proposalPill: 'Propuesta',
  simulation: 'Simulación · datos de ejemplo',
  disclaimer: 'Esto es una simulación de una propuesta. No existe hoy en belo y no accede a tu audio ni a tu teléfono.',
  todayPause: 'Hoy, para pausar o despausar tu cuenta se contacta a soporte (chat de la app o hola@belo.app).',
  todayUnpause: 'Hoy, para despausar tu cuenta se contacta a soporte.',
  sourcePause: 'Fuente: belo, "¿Cómo pausar mi cuenta?" (14 oct 2025).',
  sourcePaused: 'Fuente: belo, "Tu cuenta está pausada" (2 nov 2025).',
  sourceSecurity: 'Fuente: belo, "Canales oficiales y tips de seguridad" (8 ago 2026).',
  sourcePin: 'Fuente: belo, guía de creación de cuenta (Paso 3: PIN de seguridad).',
  neverCalls: 'belo nunca te llama ni te escribe por WhatsApp.',
  neverPersonalData: 'belo jamás te pide datos personales.',
  neverPin: 'Nadie en belo te pedirá tu PIN.',
  warningLine: 'belo nunca te llama ni te escribe por WhatsApp.',
  pausedStill: [
    'Acceder a la app y visualizar tus saldos',
    'Ver tu CVU y realizar depósitos de pesos argentinos',
    'Descargar el detalle de transacciones y movimientos que hayas realizado anteriormente',
  ],
  pausedNot: [
    'Realizar transacciones ni operaciones de ningún otro tipo',
    'Recibir depósitos',
  ],
  proposalFrozen: ['Retiros', 'Envíos salientes'],
  proposalStays: ['Ver tus saldos', 'Descargar el detalle de movimientos'],
  questions: {
    telefono: '¿Alguien te pidió este envío por teléfono?',
    pin: '¿Te pidieron tu PIN o códigos?',
  },
  cautionNote: 'Respondiste que sí. Estas dos situaciones son señales de alerta. Considera cancelar.',
} as const;
