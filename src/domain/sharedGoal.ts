/**
 * Mockup of the PROPOSED "Meta compartida". Local state only, example data.
 * Participants are identified by a placeholder $belotag; no real people are involved.
 * Money in cents (USD).
 */

import { formatMoney } from './money';

export const OWNER_ID = 'yo';
export const MAX_PARTICIPANTS = 5;

export interface Participant {
  id: string;
  label: string;
  contributedCents: number;
}

export interface GoalState {
  name: string;
  targetCents: number;
  participants: Participant[];
}

export type GoalResult = { ok: true; state: GoalState } | { ok: false; message: string };

export const GOAL_COPY = {
  mockNote: 'Mockup de la propuesta · datos de ejemplo',
  defaultName: 'Mi meta',
  exampleName: 'Viaje a Lisboa',
  tagPlaceholder: '$ejemplo',
  invalidTag: 'Escribe un $belotag de ejemplo, como $ejemplo (letras o números, sin espacios).',
  duplicate: 'Esa persona ya está en la meta.',
  full: 'La meta de ejemplo admite hasta 5 personas.',
  invalidAmount: 'Escribe un monto mayor a cero, como 50,00.',
  unknownParticipant: 'Elige a una persona de la meta.',
  note: 'No escribas datos reales: el $belotag es solo un ejemplo y nadie recibe invitaciones.',
} as const;

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;
const usd = (cents: number) => formatMoney({ cents, currency: 'USD' });

export function displayName(name: string): string {
  return name.trim() || GOAL_COPY.defaultName;
}

/** Returns a lowercase "$tag" or null when it is empty or not made of letters, digits, "_" or ".". */
export function normalizeTag(raw: string): string | null {
  const body = raw.trim().replace(/^\$/, '');
  if (!/^[\p{L}\p{N}_.]{2,20}$/u.test(body)) return null;
  return `$${body.toLowerCase()}`;
}

export function createGoal(input: { name: string; targetCents: number }): GoalState {
  return {
    name: input.name,
    targetCents: Math.max(0, Math.round(Number.isFinite(input.targetCents) ? input.targetCents : 0)),
    participants: [{ id: OWNER_ID, label: 'Tú', contributedCents: 0 }],
  };
}

export function goalProgress(state: GoalState) {
  const totalCents = state.participants.reduce((sum, p) => sum + p.contributedCents, 0);
  const percent = state.targetCents > 0 ? Math.min(100, Math.floor((totalCents * 100) / state.targetCents)) : 0;
  return { totalCents, percent, remainingCents: Math.max(0, state.targetCents - totalCents) };
}

export function addParticipant(state: GoalState, rawTag: string): GoalResult {
  const tag = normalizeTag(rawTag);
  if (!tag) return { ok: false, message: GOAL_COPY.invalidTag };
  if (state.participants.some((p) => p.id === tag)) return { ok: false, message: GOAL_COPY.duplicate };
  if (state.participants.length >= MAX_PARTICIPANTS) return { ok: false, message: GOAL_COPY.full };
  return {
    ok: true,
    state: { ...state, participants: [...state.participants, { id: tag, label: tag, contributedCents: 0 }] },
  };
}

export function contribute(state: GoalState, participantId: string, cents: number): GoalResult {
  if (!isPositiveInt(cents)) return { ok: false, message: GOAL_COPY.invalidAmount };
  if (!state.participants.some((p) => p.id === participantId)) {
    return { ok: false, message: GOAL_COPY.unknownParticipant };
  }
  const { remainingCents } = goalProgress(state);
  if (cents > remainingCents) {
    return { ok: false, message: `Faltan ${usd(remainingCents)} para llegar a la meta. Elige un monto menor.` };
  }
  return {
    ok: true,
    state: {
      ...state,
      participants: state.participants.map((p) =>
        p.id === participantId ? { ...p, contributedCents: p.contributedCents + cents } : p,
      ),
    },
  };
}
