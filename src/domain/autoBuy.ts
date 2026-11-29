import type { Frequency } from './savings';

export type AutoBuyAsset = 'USDT' | 'USDC' | 'BTC' | 'ETH';
export type AutoBuyStatus = 'active' | 'paused_manual' | 'paused_balance';

export const AUTO_BUY_ASSETS: Array<{ id: AutoBuyAsset; label: string; volatile: boolean }> = [
  { id: 'USDT', label: 'USD₮', volatile: false },
  { id: 'USDC', label: 'USDC', volatile: false },
  { id: 'BTC', label: 'BTC', volatile: true },
  { id: 'ETH', label: 'ETH', volatile: true },
];

export const AUTO_BUY_STATUS_LABELS: Record<AutoBuyStatus, string> = {
  active: 'Activa',
  paused_manual: 'Pausada',
  paused_balance: 'Pausada: saldo insuficiente',
};

export const AUTO_BUY_COPY = {
  simulation: 'Simulación · datos de ejemplo',
  intro: 'Programa compras recurrentes: eliges el monto y cada cuánto se repite.',
  empty: 'Aún no tienes compras automáticas. Crea una para comprar de forma recurrente.',
  volatility: 'BTC y ETH pueden variar de precio. Elige una de estas opciones si la volatilidad no te resulta un problema.',
  balanceRule: 'Si no hay saldo suficiente, la compra se pausa sola. Puedes reanudarla después de recargar la moneda elegida.',
  editable: 'Puedes editarla cuando quieras.',
  demoBalance: 'Demo: simula tu saldo para ver cómo se pausa la compra.',
  disclaimer:
    'belo no proporciona información ni recomendación financiera. Operar con criptoactivos conlleva ciertos riesgos. Fuente: Compra automática, Centro de ayuda de belo.',
} as const;

export interface AutoBuy {
  id: string;
  asset: AutoBuyAsset;
  amountCents: number;
  frequency: Frequency;
  status: AutoBuyStatus;
}

export interface AutoBuyInput {
  asset: AutoBuyAsset;
  amountCents: number | null;
  frequency: Frequency;
}

export type AutoBuyResult = { ok: true; list: AutoBuy[] } | { ok: false; error: string };

const fail = (error: string): AutoBuyResult => ({ ok: false, error });
const AMOUNT_ERROR = 'Ingresa un monto mayor a 0.';
const NOT_FOUND = 'No encontramos esa compra automática.';
const NO_BALANCE = 'Tu saldo disponible no cubre este monto. Recarga y vuelve a intentar.';

function validAmount(v: number | null): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

export function createAutoBuy(list: AutoBuy[], availableCents: number, input: AutoBuyInput): AutoBuyResult {
  if (!validAmount(input.amountCents)) return fail(AMOUNT_ERROR);
  const amountCents = input.amountCents;
  const id = `ab-${list.reduce((max, p) => Math.max(max, Number(p.id.slice(3))), 0) + 1}`;
  const purchase: AutoBuy = {
    id,
    asset: input.asset,
    amountCents,
    frequency: input.frequency,
    status: amountCents > availableCents ? 'paused_balance' : 'active',
  };
  return { ok: true, list: [...list, purchase] };
}

export function editAutoBuy(list: AutoBuy[], id: string, availableCents: number, input: AutoBuyInput): AutoBuyResult {
  if (!list.some((p) => p.id === id)) return fail(NOT_FOUND);
  if (!validAmount(input.amountCents)) return fail(AMOUNT_ERROR);
  const amountCents = input.amountCents;
  return {
    ok: true,
    list: list.map((p) => {
      if (p.id !== id) return p;
      const status: AutoBuyStatus =
        p.status === 'paused_manual' ? 'paused_manual' : amountCents > availableCents ? 'paused_balance' : 'active';
      return { ...p, asset: input.asset, amountCents, frequency: input.frequency, status };
    }),
  };
}

export function pauseAutoBuy(list: AutoBuy[], id: string): AutoBuyResult {
  if (!list.some((p) => p.id === id)) return fail(NOT_FOUND);
  return { ok: true, list: list.map((p) => (p.id === id ? { ...p, status: 'paused_manual' } : p)) };
}

export function resumeAutoBuy(list: AutoBuy[], id: string, availableCents: number): AutoBuyResult {
  const p = list.find((x) => x.id === id);
  if (!p) return fail(NOT_FOUND);
  if (p.amountCents > availableCents) return fail(NO_BALANCE);
  return { ok: true, list: list.map((x) => (x.id === id ? { ...x, status: 'active' } : x)) };
}

export function deleteAutoBuy(list: AutoBuy[], id: string): AutoBuyResult {
  if (!list.some((p) => p.id === id)) return fail(NOT_FOUND);
  return { ok: true, list: list.filter((p) => p.id !== id) };
}

/** Pauses active purchases the balance no longer covers. Never resumes on its own. */
export function syncAutoBuys(list: AutoBuy[], availableCents: number): AutoBuy[] {
  return list.map((p) =>
    p.status === 'active' && p.amountCents > availableCents ? { ...p, status: 'paused_balance' } : p,
  );
}
