import { BASE_BALANCE_USDT_CENTS } from '../ui/shortcuts/shortcutsData';

/**
 * Mockup rules for "Mis alcancías". Every amount is integer cents in USD₮ equivalent:
 * the prototype does NOT convert between currencies and never invents rates or yields.
 */

export type SavingsCurrency = 'USDT' | 'USDC' | 'COLT' | 'BRAT' | 'BTC';
export type Frequency = 'daily' | 'weekly' | 'monthly';

export const SAVINGS_CURRENCIES: Array<{ id: SavingsCurrency; label: string }> = [
  { id: 'USDT', label: 'USD₮' },
  { id: 'USDC', label: 'USDC' },
  { id: 'COLT', label: 'COLt' },
  { id: 'BRAT', label: 'BRAt' },
  { id: 'BTC', label: 'BTC' },
];

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  daily: 'Diario',
  weekly: 'Semanal',
  monthly: 'Mensual',
};

export const FREQUENCIES: Frequency[] = ['daily', 'weekly', 'monthly'];

export const NAME_EXAMPLES = ['Viaje', 'Reserva', 'Impuestos'];
export const MAX_AUTO_DEPOSITS = 2;
export const MAX_NAME_LENGTH = 30;

export interface AutoDeposit {
  id: string;
  amountCents: number;
  frequency: Frequency;
}

export interface Alcancia {
  id: string;
  name: string;
  currency: SavingsCurrency;
  balanceCents: number;
  goalCents: number | null;
  yieldsEnabled: boolean;
  autoDeposits: AutoDeposit[];
  isExample: boolean;
}

export interface SavingsState {
  availableCents: number;
  alcancias: Alcancia[];
  nextId: number;
}

export type SavingsResult = { ok: true; state: SavingsState } | { ok: false; error: string };

export const SAVINGS_COPY = {
  simulation: 'Simulación · datos de ejemplo',
  unitNote: 'Los montos se muestran en USD₮ equivalente. Esta simulación no convierte entre monedas.',
  exampleTag: 'ejemplo',
  intro: 'Una alcancía es un espacio de ahorro separado de tu saldo disponible.',
  anyTime: 'Puedes depositar y retirar en cualquier momento.',
  emptyYields: 'Aquí verás el rendimiento acumulado.',
  yieldsToggle: 'Rendimientos',
  yieldsCaveat:
    'Solo si tienes rendimientos activados para esa moneda. Provienen de protocolos DeFi, pueden variar y no equivalen a un porcentaje histórico.',
  yieldsDeleteNote: 'Al eliminar una alcancía se descuenta su rendimiento.',
  autoDepositIntro: 'Se descuenta de tu saldo disponible en cada periodo. Máximo 2 por alcancía.',
  noBalance: 'Necesitas saldo disponible mayor a cero para configurar un depósito automático.',
  deleteNote: 'Su saldo vuelve a tu saldo disponible.',
} as const;

const ok = (state: SavingsState): SavingsResult => ({ ok: true, state });
const fail = (error: string): SavingsResult => ({ ok: false, error });

export function createInitialSavings(): SavingsState {
  return {
    availableCents: BASE_BALANCE_USDT_CENTS,
    nextId: 2,
    alcancias: [
      {
        id: 'alc-1',
        name: 'Viaje',
        currency: 'USDT',
        balanceCents: 25000,
        goalCents: 100000,
        yieldsEnabled: false,
        autoDeposits: [],
        isExample: true,
      },
    ],
  };
}

export function totalReservedCents(state: SavingsState): number {
  return state.alcancias.reduce((sum, a) => sum + a.balanceCents, 0);
}

/** 0-100 integer progress toward the optional goal; null when there is no goal. */
export function goalProgress(a: Pick<Alcancia, 'balanceCents' | 'goalCents'>): number | null {
  if (a.goalCents === null || a.goalCents <= 0) return null;
  return Math.min(100, Math.floor((a.balanceCents * 100) / a.goalCents));
}

export function setAvailableCents(state: SavingsState, cents: number): SavingsState {
  return { ...state, availableCents: Math.max(0, Math.round(cents)) };
}

function isPositiveCents(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

function mapAlcancia(
  state: SavingsState,
  id: string,
  fn: (a: Alcancia) => Alcancia,
  availableCents = state.availableCents,
): SavingsState {
  return { ...state, availableCents, alcancias: state.alcancias.map((a) => (a.id === id ? fn(a) : a)) };
}

const find = (state: SavingsState, id: string) => state.alcancias.find((a) => a.id === id);
const NOT_FOUND = 'No encontramos esa alcancía.';

export interface CreateAlcanciaInput {
  name: string;
  currency: SavingsCurrency;
  goalCents: number | null;
  initialCents: number | null;
}

export function createAlcancia(state: SavingsState, input: CreateAlcanciaInput): SavingsResult {
  const name = input.name.trim();
  if (!name) return fail('Ponle un nombre a tu alcancía.');
  if (name.length > MAX_NAME_LENGTH) return fail(`El nombre puede tener hasta ${MAX_NAME_LENGTH} caracteres.`);
  if (input.goalCents !== null && !isPositiveCents(input.goalCents)) {
    return fail('La meta debe ser mayor a 0, o déjala vacía.');
  }
  const initial = input.initialCents ?? 0;
  if (input.initialCents !== null && !isPositiveCents(input.initialCents)) {
    return fail('El depósito inicial debe ser mayor a 0, o déjalo vacío.');
  }
  if (initial > state.availableCents) return fail('El depósito inicial no puede superar tu saldo disponible.');

  const alcancia: Alcancia = {
    id: `alc-${state.nextId}`,
    name,
    currency: input.currency,
    balanceCents: initial,
    goalCents: input.goalCents,
    yieldsEnabled: false,
    autoDeposits: [],
    isExample: false,
  };
  return ok({
    availableCents: state.availableCents - initial,
    nextId: state.nextId + 1,
    alcancias: [...state.alcancias, alcancia],
  });
}

export function depositToAlcancia(state: SavingsState, id: string, cents: number | null): SavingsResult {
  const a = find(state, id);
  if (!a) return fail(NOT_FOUND);
  if (!isPositiveCents(cents)) return fail('Ingresa un monto mayor a 0.');
  if (cents > state.availableCents) return fail('El monto no puede superar tu saldo disponible.');
  return ok(mapAlcancia(state, id, (x) => ({ ...x, balanceCents: x.balanceCents + cents }), state.availableCents - cents));
}

export function withdrawFromAlcancia(state: SavingsState, id: string, cents: number | null): SavingsResult {
  const a = find(state, id);
  if (!a) return fail(NOT_FOUND);
  if (!isPositiveCents(cents)) return fail('Ingresa un monto mayor a 0.');
  if (cents > a.balanceCents) return fail('El monto no puede superar el saldo de esta alcancía.');
  return ok(mapAlcancia(state, id, (x) => ({ ...x, balanceCents: x.balanceCents - cents }), state.availableCents + cents));
}

export function addAutoDeposit(
  state: SavingsState,
  id: string,
  input: { amountCents: number | null; frequency: Frequency },
): SavingsResult {
  const a = find(state, id);
  if (!a) return fail(NOT_FOUND);
  if (state.availableCents <= 0) return fail(SAVINGS_COPY.noBalance);
  if (a.autoDeposits.length >= MAX_AUTO_DEPOSITS) {
    return fail(`Ya tienes ${MAX_AUTO_DEPOSITS} depósitos automáticos activos en esta alcancía.`);
  }
  if (!isPositiveCents(input.amountCents)) return fail('Ingresa un monto mayor a 0.');
  const amountCents = input.amountCents;
  const deposit: AutoDeposit = { id: `ad-${state.nextId}`, amountCents, frequency: input.frequency };
  return ok({
    ...mapAlcancia(state, id, (x) => ({ ...x, autoDeposits: [...x.autoDeposits, deposit] })),
    nextId: state.nextId + 1,
  });
}

export function removeAutoDeposit(state: SavingsState, id: string, autoDepositId: string): SavingsResult {
  const a = find(state, id);
  if (!a) return fail(NOT_FOUND);
  if (!a.autoDeposits.some((d) => d.id === autoDepositId)) return fail('No encontramos ese depósito automático.');
  return ok(mapAlcancia(state, id, (x) => ({ ...x, autoDeposits: x.autoDeposits.filter((d) => d.id !== autoDepositId) })));
}

export function toggleYields(state: SavingsState, id: string): SavingsResult {
  if (!find(state, id)) return fail(NOT_FOUND);
  return ok(mapAlcancia(state, id, (x) => ({ ...x, yieldsEnabled: !x.yieldsEnabled })));
}

export function deleteAlcancia(state: SavingsState, id: string): SavingsResult {
  const a = find(state, id);
  if (!a) return fail(NOT_FOUND);
  return ok({
    ...state,
    availableCents: state.availableCents + a.balanceCents,
    alcancias: state.alcancias.filter((x) => x.id !== id),
  });
}

/** Formats cents as "1.728,00" (es-AR/CO style used across the app). */
export function formatCents(cents: number): string {
  const abs = Math.abs(cents);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cents < 0 ? '-' : ''}${whole},${String(abs % 100).padStart(2, '0')}`;
}
