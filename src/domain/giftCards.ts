/**
 * Mockup of gift card purchases. Pure rules, no I/O. Money in integer cents of USD₮.
 *
 * Published facts used (source: "Qué es belo.md", article "¿Cómo comprar gift cards con las
 * monedas de tu balance?"): catalog by Bitrefill, categories, daily limit without a Bitrefill
 * account (500 USD₮), delivery by email, redeem steps. NOT published: brand list, denominations,
 * fees. Brands and amounts below are examples and are labeled as such in the UI.
 */

import { type Balances, debit } from './wallet';
import {
  type GoalState,
  OWNER_ID,
  contribute,
  createGoal,
  goalProgress,
} from './sharedGoal';
import { formatMoney } from './money';

export const WALLET_CURRENCY = 'usdt';
/** Published: 500 USD₮ per day when the person has no Bitrefill account. */
export const DAILY_LIMIT_NO_ACCOUNT_CENTS = 50000;
/** Example amounts: the export does not publish denominations. */
export const EXAMPLE_DENOMINATIONS_CENTS = [1000, 2500, 5000] as const;

export type GiftOptionId = 'gc_uber' | 'gc_steam' | 'gc_otras' | 'beneficios_belo';

export interface GiftBrand {
  id: string;
  name: string;
  optionId: GiftOptionId;
  /** Published category of the Bitrefill catalog, when it applies. */
  category: string;
  /** True when the export does not name this brand: it is only a demo label. */
  example: boolean;
}

export const GIFT_BRANDS: GiftBrand[] = [
  { id: 'transporte', name: 'Transporte', optionId: 'gc_uber', category: 'Categoría de ejemplo', example: true },
  { id: 'entretenimiento', name: 'Entretenimiento', optionId: 'gc_steam', category: 'Categoría de ejemplo', example: true },
  { id: 'super', name: 'Supermercado', optionId: 'gc_otras', category: 'Supermercado', example: true },
  { id: 'hogar', name: 'Artículos para el hogar', optionId: 'gc_otras', category: 'Hogar', example: true },
  { id: 'moda', name: 'Vestimenta', optionId: 'gc_otras', category: 'Vestimenta', example: true },
  { id: 'comida', name: 'Gastronomía', optionId: 'gc_otras', category: 'Gastronomía', example: true },
  { id: 'viajes', name: 'Viajes', optionId: 'gc_otras', category: 'Viajes', example: true },
  { id: 'gaming', name: 'Gaming', optionId: 'gc_otras', category: 'Gaming', example: true },
];

export const GIFT_SOURCE = 'Fuente: «¿Cómo comprar gift cards con las monedas de tu balance?», Qué es belo.md (5 oct. 2026).';

export const GIFT_COPY = {
  proposedPill: 'Propuesta',
  simulation: 'Simulación · datos de ejemplo',
  demoCode: 'Código de demostración, no sirve para canjear.',
  brandsNote: 'El material de belo no nombra marcas. Transporte y Entretenimiento son categorías de ejemplo; los demás rubros son los publicados.',
  amountsNote: 'El material de belo no publica montos fijos. Estos montos son de ejemplo.',
  feeNote: 'No hay comisión publicada para esta compra.',
  payNote: 'Se paga desde tu saldo USD₮. Al pagar, belo lo convierte a bitcoin, la moneda que usa Bitrefill.',
  limitNote: 'Límite publicado: 500 USD₮ por día sin cuenta en Bitrefill. Con cuenta, 10.000 USD₮.',
  catalogNote: 'El catálogo de Bitrefill supera las 10.000 tarjetas. Cada país tiene su propio catálogo.',
  noBalance: 'Tu saldo en USD₮ no alcanza para esta gift card. Elige un monto menor.',
  redeemTitle: 'Cómo canjearla',
  redeemSteps: [
    'En el mail recibirás un botón para reclamar tu cupón.',
    'Después de reclamarlo, asegúrate de que nadie más tenga el código.',
    'Revisa «Cómo canjearlo» en la tarjeta: cada tienda tiene sucursales, plazos y máximos propios.',
    'Confirma que puede canjearse en el país donde la vas a usar.',
  ],
  claimNote: 'Ante un problema, necesitas el Bitrefill Invoice ID. Está en «Últimos movimientos», en el comprobante.',
  thirdParty: 'Una vez comprada, cualquier problema de uso se reporta a la empresa de la tarjeta. Bitrefill es un tercero.',
  emptyHistory: 'Todavía no compraste gift cards en esta sesión.',
  benefits: {
    pending:
      'El material de belo no publica descuentos ni beneficios propios para gift cards. Pendiente de validar con belo.',
    published: [
      'Las compras en Bitrefill con cripto no están sujetas a los límites de tu cuenta.',
      'No aplican las restricciones a compras en moneda extranjera, porque se paga en cripto.',
      'Hay tope diario de 500 USD₮ sin cuenta en Bitrefill, o 10.000 USD₮ con cuenta.',
    ],
    otherPrograms:
      'Otros programas del material (cashback con la Tarjeta Belo, referidos) tienen fechas y condiciones propias y no son de gift cards, así que no se muestran como beneficios activos.',
  },
  group: {
    title: 'Regalo en grupo',
    lead: 'Varias personas aportan a una misma gift card. Cuando se llega a la meta, la simulación completa la compra.',
    note: 'Propuesta: no existe en belo. Los $belotag son ejemplos y nadie recibe invitaciones.',
    paidNote: 'Tu aporte se descuenta de tu saldo USD₮. Los aportes de las demás personas son de ejemplo y no mueven dinero.',
    notReached: 'Todavía no se llegó a la meta.',
  },
} as const;

export function brandsForOption(optionId: string): GiftBrand[] {
  return GIFT_BRANDS.filter((b) => b.optionId === optionId);
}

export function getBrand(brandId: string): GiftBrand | undefined {
  return GIFT_BRANDS.find((b) => b.id === brandId);
}

export interface GiftPurchase {
  id: string;
  brandId: string;
  brandName: string;
  amountCents: number;
  code: string;
  kind: 'own' | 'group';
}

export type GiftFailureReason = 'brand' | 'amount' | 'insufficient' | 'limit' | 'incomplete';
export interface GiftFailure {
  ok: false;
  reason: GiftFailureReason;
  message: string;
}

const usd = (cents: number) => formatMoney({ cents, currency: 'USD' });
const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

/** Clearly fake, deterministic code like EJEMPLO-0A1B-2C3D. */
export function fakeCode(seq: number): string {
  const mix = (n: number) => (Math.imul(n + 7919, 2654435761) >>> 0).toString(36).toUpperCase().padStart(8, '0').slice(-4);
  return `EJEMPLO-${mix(seq)}-${mix(seq * 31 + 5)}`;
}

export function spentTodayCents(history: GiftPurchase[]): number {
  return history.reduce((sum, p) => sum + p.amountCents, 0);
}

function checkBrandAmountLimit(history: GiftPurchase[], brandId: string, amountCents: number): GiftFailure | null {
  if (!getBrand(brandId)) return { ok: false, reason: 'brand', message: 'Elige una categoría de la lista.' };
  if (!isPositiveInt(amountCents)) return { ok: false, reason: 'amount', message: 'Elige un monto mayor a cero.' };
  const remaining = DAILY_LIMIT_NO_ACCOUNT_CENTS - spentTodayCents(history);
  if (amountCents > remaining) {
    return {
      ok: false,
      reason: 'limit',
      message: `Superas el límite diario publicado de ${usd(DAILY_LIMIT_NO_ACCOUNT_CENTS).replace('USD', 'USD₮')} sin cuenta en Bitrefill. Hoy te quedan ${usd(Math.max(0, remaining)).replace('USD', 'USD₮')}.`,
    };
  }
  return null;
}

export function validatePurchase(input: {
  balances: Balances;
  history: GiftPurchase[];
  brandId: string;
  amountCents: number;
}): { ok: true } | GiftFailure {
  const failure = checkBrandAmountLimit(input.history, input.brandId, input.amountCents);
  if (failure) return failure;
  if ((input.balances[WALLET_CURRENCY] ?? 0) < input.amountCents) {
    return { ok: false, reason: 'insufficient', message: GIFT_COPY.noBalance };
  }
  return { ok: true };
}

function newPurchase(history: GiftPurchase[], brand: GiftBrand, amountCents: number, kind: GiftPurchase['kind']): GiftPurchase {
  const seq = history.length + 1;
  return { id: `gc-${seq}`, brandId: brand.id, brandName: brand.name, amountCents, code: fakeCode(seq), kind };
}

export function purchaseGiftCard(input: {
  balances: Balances;
  history: GiftPurchase[];
  brandId: string;
  amountCents: number;
}): { ok: true; balances: Balances; history: GiftPurchase[]; purchase: GiftPurchase } | GiftFailure {
  const valid = validatePurchase(input);
  if (!valid.ok) return valid;
  const paid = debit(input.balances, WALLET_CURRENCY, input.amountCents);
  if (!paid.ok) return { ok: false, reason: 'insufficient', message: GIFT_COPY.noBalance };
  const brand = getBrand(input.brandId)!;
  const purchase = newPurchase(input.history, brand, input.amountCents, 'own');
  return { ok: true, balances: paid.balances, history: [purchase, ...input.history], purchase };
}

/* ---- Propuesta: regalo en grupo (reuses sharedGoal rules) ---- */

export interface GiftGroup {
  brandId: string;
  goal: GoalState;
}

export function createGiftGroup(input: {
  history: GiftPurchase[];
  brandId: string;
  amountCents: number;
}): { ok: true; group: GiftGroup } | GiftFailure {
  const failure = checkBrandAmountLimit(input.history, input.brandId, input.amountCents);
  if (failure) return failure;
  const brand = getBrand(input.brandId)!;
  return {
    ok: true,
    group: { brandId: brand.id, goal: createGoal({ name: `Regalo: ${brand.name}`, targetCents: input.amountCents }) },
  };
}

export function isGiftGroupComplete(group: GiftGroup): boolean {
  return group.goal.targetCents > 0 && goalProgress(group.goal).remainingCents === 0;
}

export function contributeToGiftGroup(input: {
  balances: Balances;
  group: GiftGroup;
  participantId: string;
  cents: number;
}): { ok: true; balances: Balances; group: GiftGroup } | { ok: false; message: string } {
  const next = contribute(input.group.goal, input.participantId, input.cents);
  if (!next.ok) return { ok: false, message: next.message };
  let balances = input.balances;
  if (input.participantId === OWNER_ID) {
    const paid = debit(input.balances, WALLET_CURRENCY, input.cents);
    if (!paid.ok) return { ok: false, message: GIFT_COPY.noBalance };
    balances = paid.balances;
  }
  return { ok: true, balances, group: { ...input.group, goal: next.state } };
}

/** Completes the group gift once the goal is reached. The wallet was already debited by the owner share. */
export function recordGroupPurchase(
  history: GiftPurchase[],
  group: GiftGroup,
): { ok: true; history: GiftPurchase[]; purchase: GiftPurchase } | GiftFailure {
  if (!isGiftGroupComplete(group)) return { ok: false, reason: 'incomplete', message: GIFT_COPY.group.notReached };
  const brand = getBrand(group.brandId);
  if (!brand) return { ok: false, reason: 'brand', message: 'Elige una categoría de la lista.' };
  const purchase = newPurchase(history, brand, group.goal.targetCents, 'group');
  return { ok: true, history: [purchase, ...history], purchase };
}
