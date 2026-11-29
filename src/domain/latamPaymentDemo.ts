export type LatamCurrency = 'ARS' | 'BOB' | 'BRL' | 'COP' | 'PEN';
export type LatamRail = 'pix-qr' | 'pix-key' | 'interoperable-qr' | 'nfc';
export type LatamDemoScenario = 'success' | 'insufficient' | 'expired' | 'pending';

export interface LatamPaymentDraft {
  rail: LatamRail;
  merchantName: string;
  country: string;
  currency: LatamCurrency;
  localAmountMinor: number;
  localMinorPerUsdt: number;
  feeBasisPoints: number;
}

export interface LatamQuote {
  paymentId: string;
  paymentNumber: number;
  draft: LatamPaymentDraft;
  baseUsdtCents: number;
  feeUsdtCents: number;
  totalUsdtCents: number;
  createdAtMs: number;
  expiresAtMs: number;
  revision: number;
}

export interface LatamReceipt {
  id: string;
  createdAtMs: number;
  quote: LatamQuote;
  status: 'SIMULADO';
}

export interface LatamPendingPayment {
  id: string;
  quote: LatamQuote;
  startedAtMs: number;
}

export interface LatamDemoState {
  balanceUsdtCents: number;
  nextPaymentNumber: number;
  pendingPayment: LatamPendingPayment | null;
  receipts: LatamReceipt[];
}

export interface LatamDemoStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type StartPaymentResult =
  | { kind: 'success'; state: LatamDemoState; receipt: LatamReceipt }
  | { kind: 'already-completed'; state: LatamDemoState; receipt: LatamReceipt }
  | { kind: 'pending'; state: LatamDemoState; payment: LatamPendingPayment }
  | { kind: 'insufficient'; state: LatamDemoState }
  | { kind: 'expired'; state: LatamDemoState; refreshedQuote: LatamQuote }
  | { kind: 'already-pending'; state: LatamDemoState };

export type ResolvePendingResult =
  | { kind: 'success'; state: LatamDemoState; receipt: LatamReceipt }
  | { kind: 'insufficient'; state: LatamDemoState }
  | { kind: 'no-pending'; state: LatamDemoState };

export const LATAM_DEMO_STORAGE_KEY = 'belo-latam-payment-demo-v1';
export const INITIAL_LATAM_BALANCE_USDT_CENTS = 50_000;
export const QUOTE_VALIDITY_MS = 60_000;

const isSafeNonNegativeInteger = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;

function divideRoundUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || numerator < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }
  if (!Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError('La tasa debe ser un entero positivo.');
  }
  return Number((BigInt(numerator) + BigInt(denominator) - 1n) / BigInt(denominator));
}

export function createInitialLatamDemoState(): LatamDemoState {
  return {
    balanceUsdtCents: INITIAL_LATAM_BALANCE_USDT_CENTS,
    nextPaymentNumber: 1,
    pendingPayment: null,
    receipts: [],
  };
}

export function parseLatamAmountToMinor(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;

  const [wholePart, fractionPart = ''] = normalized.split('.');
  const whole = Number(wholePart);
  const fraction = Number(fractionPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(fraction)) return null;
  const amountMinor = whole * 100 + fraction;
  return Number.isSafeInteger(amountMinor) && amountMinor > 0 ? amountMinor : null;
}

export function formatLatamMoney(amountMinor: number, currency: LatamCurrency): string {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }

  const symbols: Record<LatamCurrency, string> = {
    ARS: 'AR$',
    BOB: 'Bs',
    BRL: 'R$',
    COP: '$',
    PEN: 'S/',
  };
  const whole = Math.floor(amountMinor / 100);
  const fraction = amountMinor % 100;
  const groupedWhole = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(whole);
  const decimals = fraction === 0 ? '' : `,${String(fraction).padStart(2, '0')}`;
  return `${symbols[currency]} ${groupedWhole}${decimals} ${currency}`;
}

export function formatLatamUsdt(amountCents: number): string {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }
  const whole = Math.floor(amountCents / 100);
  const fraction = amountCents % 100;
  const groupedWhole = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(whole);
  return `${groupedWhole},${String(fraction).padStart(2, '0')} USDT`;
}

export function createLatamQuote(
  draft: LatamPaymentDraft,
  paymentNumber: number,
  nowMs: number,
): LatamQuote {
  if (!Number.isSafeInteger(draft.localAmountMinor) || draft.localAmountMinor <= 0) {
    throw new RangeError('Ingresa un monto válido para crear la cotización.');
  }
  if (!Number.isSafeInteger(paymentNumber) || paymentNumber < 1) {
    throw new RangeError('El identificador del pago debe ser un entero positivo.');
  }
  if (!Number.isSafeInteger(draft.feeBasisPoints) || draft.feeBasisPoints < 0) {
    throw new RangeError('La comisión debe ser un entero no negativo.');
  }

  const baseUsdtCents = divideRoundUp(draft.localAmountMinor * 100, draft.localMinorPerUsdt);
  const feeUsdtCents = divideRoundUp(baseUsdtCents * draft.feeBasisPoints, 10_000);
  return {
    paymentId: paymentId(paymentNumber),
    paymentNumber,
    draft,
    baseUsdtCents,
    feeUsdtCents,
    totalUsdtCents: baseUsdtCents + feeUsdtCents,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + QUOTE_VALIDITY_MS,
    revision: 1,
  };
}

function paymentId(paymentNumber: number): string {
  return `SIM-${String(paymentNumber).padStart(6, '0')}`;
}

function createReceipt(id: string, quote: LatamQuote, nowMs: number): LatamReceipt {
  return { id, createdAtMs: nowMs, quote, status: 'SIMULADO' };
}

export function startLatamDemoPayment(
  state: LatamDemoState,
  quote: LatamQuote,
  scenario: LatamDemoScenario,
  nowMs: number,
): StartPaymentResult {
  const completedReceipt = state.receipts.find((receipt) => receipt.id === quote.paymentId);
  if (completedReceipt) {
    return { kind: 'already-completed', state, receipt: completedReceipt };
  }
  if (state.pendingPayment) {
    if (state.pendingPayment.id === quote.paymentId) {
      return { kind: 'pending', state, payment: state.pendingPayment };
    }
    return { kind: 'already-pending', state };
  }

  if (scenario === 'expired' || nowMs >= quote.expiresAtMs) {
    return {
      kind: 'expired',
      state,
      refreshedQuote: {
        ...createLatamQuote(quote.draft, quote.paymentNumber, nowMs),
        revision: quote.revision + 1,
      },
    };
  }

  if (scenario === 'insufficient' || quote.totalUsdtCents > state.balanceUsdtCents) {
    return { kind: 'insufficient', state };
  }

  const id = quote.paymentId;
  if (scenario === 'pending') {
    const payment: LatamPendingPayment = { id, quote, startedAtMs: nowMs };
    const nextState = {
      ...state,
      nextPaymentNumber: Math.max(state.nextPaymentNumber, quote.paymentNumber + 1),
      pendingPayment: payment,
    };
    return { kind: 'pending', state: nextState, payment };
  }

  const receipt = createReceipt(id, quote, nowMs);
  const nextState = {
    ...state,
    balanceUsdtCents: state.balanceUsdtCents - quote.totalUsdtCents,
    nextPaymentNumber: Math.max(state.nextPaymentNumber, quote.paymentNumber + 1),
    receipts: [...state.receipts, receipt],
  };
  return { kind: 'success', state: nextState, receipt };
}

export function resolveLatamPendingPayment(
  state: LatamDemoState,
  nowMs: number,
): ResolvePendingResult {
  const payment = state.pendingPayment;
  if (!payment) return { kind: 'no-pending', state };

  if (state.receipts.some((receipt) => receipt.id === payment.id)) {
    const receipt = state.receipts.find((item) => item.id === payment.id);
    if (!receipt) return { kind: 'no-pending', state };
    return {
      kind: 'success',
      state: { ...state, pendingPayment: null },
      receipt,
    };
  }
  if (payment.quote.totalUsdtCents > state.balanceUsdtCents) {
    return { kind: 'insufficient', state: { ...state, pendingPayment: null } };
  }

  const receipt = createReceipt(payment.id, payment.quote, nowMs);
  const nextState = {
    ...state,
    balanceUsdtCents: state.balanceUsdtCents - payment.quote.totalUsdtCents,
    pendingPayment: null,
    receipts: [...state.receipts, receipt],
  };
  return { kind: 'success', state: nextState, receipt };
}

function isLatamQuote(value: unknown): value is LatamQuote {
  if (!value || typeof value !== 'object') return false;
  const quote = value as Partial<LatamQuote>;
  return (
    typeof quote.paymentId === 'string' &&
    Number.isSafeInteger(quote.paymentNumber) &&
    Number.isSafeInteger(quote.baseUsdtCents) &&
    Number.isSafeInteger(quote.feeUsdtCents) &&
    Number.isSafeInteger(quote.totalUsdtCents) &&
    Number.isSafeInteger(quote.createdAtMs) &&
    Number.isSafeInteger(quote.expiresAtMs) &&
    Number.isSafeInteger(quote.revision) &&
    Boolean(quote.draft)
  );
}

function isLatamReceipt(value: unknown): value is LatamReceipt {
  if (!value || typeof value !== 'object') return false;
  const receipt = value as Partial<LatamReceipt>;
  return (
    typeof receipt.id === 'string' &&
    Number.isSafeInteger(receipt.createdAtMs) &&
    receipt.status === 'SIMULADO' &&
    isLatamQuote(receipt.quote)
  );
}

export function readLatamDemoState(storage: LatamDemoStorage): LatamDemoState {
  const raw = storage.getItem(LATAM_DEMO_STORAGE_KEY);
  if (raw === null) return createInitialLatamDemoState();

  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Los datos guardados de la demo no tienen un formato válido.');
  }
  const state = parsed as Partial<LatamDemoState>;
  const pending = state.pendingPayment;
  const validPending =
    pending === null ||
    (Boolean(pending) &&
      typeof pending?.id === 'string' &&
      Number.isSafeInteger(pending.startedAtMs) &&
      isLatamQuote(pending.quote));

  if (
    !isSafeNonNegativeInteger(state.balanceUsdtCents) ||
    !Number.isSafeInteger(state.nextPaymentNumber) ||
    Number(state.nextPaymentNumber) < 1 ||
    !validPending ||
    !Array.isArray(state.receipts) ||
    !state.receipts.every(isLatamReceipt)
  ) {
    throw new Error('Los datos guardados de la demo están incompletos. Reinicia la demo para continuar.');
  }
  return state as LatamDemoState;
}

export function writeLatamDemoState(storage: LatamDemoStorage, state: LatamDemoState): void {
  storage.setItem(LATAM_DEMO_STORAGE_KEY, JSON.stringify(state));
}

export function resetLatamDemoState(storage: LatamDemoStorage): LatamDemoState {
  storage.removeItem(LATAM_DEMO_STORAGE_KEY);
  const state = createInitialLatamDemoState();
  writeLatamDemoState(storage, state);
  return state;
}
