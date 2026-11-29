import {
  LOCAL_COUNTRIES,
  LOCAL_COUNTRY_ORDER,
  type LocalCountryId,
} from './topUpFunds';

export type GlobalTransferFlowId = 'sepa' | 'bolivares' | 'latam';
export type GlobalTransferStatus = 'completed' | 'failed';

export interface GlobalTransferCountry {
  id: string;
  name: string;
  currencyCode: string;
  currencySymbol: string;
  rateNumerator: number;
  rateDenominator: number;
  commissionUsdtCents: number;
  estimatedTime: string;
}

export interface GlobalTransferRecipient {
  id: string;
  name: string;
  method: string;
  accountLabel: string;
  accountValue: string;
}

export interface GlobalTransferDraft {
  idempotencyKey: string;
  flow: GlobalTransferFlowId;
  countryId: string;
  countryName: string;
  currencyCode: string;
  recipientId: string;
  recipientName: string;
  recipientMethod: string;
  recipientAccount: string;
  amountLocalCents: number;
  amountUsdtCents: number;
  commissionUsdtCents: number;
  totalUsdtCents: number;
  rateNumerator: number;
  rateDenominator: number;
  createdAtMs: number;
}

export interface GlobalTransferRecord extends GlobalTransferDraft {
  id: string;
  status: GlobalTransferStatus;
  simulation: true;
}

export interface GlobalTransferState {
  nextTransferNumber: number;
  transfers: GlobalTransferRecord[];
}

export const GLOBAL_TRANSFER_STORAGE_KEY = 'belo-global-transfer-demo-v1';

const LOCAL_RATES: Record<LocalCountryId, { numerator: number; denominator: number }> = {
  CO: { numerator: 4_200, denominator: 1 },
  BR: { numerator: 57, denominator: 10 },
  MX: { numerator: 202, denominator: 10 },
  CL: { numerator: 970, denominator: 1 },
  BO: { numerator: 696, denominator: 100 },
  AR: { numerator: 1_150, denominator: 1 },
  PE: { numerator: 375, denominator: 100 },
};

const LATAM_COUNTRIES: GlobalTransferCountry[] = LOCAL_COUNTRY_ORDER.map((id) => {
  const config = LOCAL_COUNTRIES[id];
  const rate = LOCAL_RATES[id];
  return {
    id,
    name: config.countryLabel.split(' — ')[0],
    currencyCode: config.currencyCode,
    currencySymbol: config.symbol,
    rateNumerator: rate.numerator,
    rateDenominator: rate.denominator,
    commissionUsdtCents: 90,
    estimatedTime: 'Estimado de demo: 1 día hábil',
  };
});

export const SEPA_COUNTRY: GlobalTransferCountry = {
  id: 'SEPA',
  name: 'Zona SEPA',
  currencyCode: 'EUR',
  currencySymbol: '€',
  rateNumerator: 92,
  rateDenominator: 100,
  commissionUsdtCents: 150,
  estimatedTime: 'Estimado de demo: 1–2 días hábiles',
};

export const VENEZUELA_COUNTRY: GlobalTransferCountry = {
  id: 'VE',
  name: 'Venezuela',
  currencyCode: 'VES',
  currencySymbol: 'Bs.',
  rateNumerator: 36,
  rateDenominator: 1,
  commissionUsdtCents: 50,
  estimatedTime: 'Estimado de demo: hasta 1 día hábil',
};

export function getGlobalTransferCountries(flow: GlobalTransferFlowId): GlobalTransferCountry[] {
  if (flow === 'sepa') return [SEPA_COUNTRY];
  if (flow === 'bolivares') return [VENEZUELA_COUNTRY];
  return LATAM_COUNTRIES;
}

export function getGlobalTransferRecipients(countryId: string): GlobalTransferRecipient[] {
  if (countryId === 'SEPA') {
    return [
      {
        id: 'sepa-recipient-1',
        name: 'Camila Ejemplo',
        method: 'Transferencia bancaria SEPA',
        accountLabel: 'IBAN',
        accountValue: 'NO ES UN IBAN VÁLIDO · SEPA-DEMO-001',
      },
      {
        id: 'sepa-recipient-2',
        name: 'Comercio Europeo de Ejemplo',
        method: 'Transferencia bancaria SEPA',
        accountLabel: 'IBAN',
        accountValue: 'NO ES UN IBAN VÁLIDO · SEPA-DEMO-002',
      },
    ];
  }
  if (countryId === 'VE') {
    return [
      {
        id: 've-bank-recipient',
        name: 'María Ejemplo',
        method: 'Transferencia bancaria · Banco de ejemplo',
        accountLabel: 'Cuenta',
        accountValue: 'NO VÁLIDA · VE-BANCO-DEMO-001',
      },
      {
        id: 've-mobile-recipient',
        name: 'Luis Ejemplo',
        method: 'Pago móvil',
        accountLabel: 'Referencia',
        accountValue: 'NO VÁLIDA · VE-MÓVIL-DEMO-001',
      },
    ];
  }
  const country = LATAM_COUNTRIES.find((item) => item.id === countryId);
  if (!country) return [];
  return [
    {
      id: `${country.id}-recipient-1`,
      name: `Andrea ${country.name}`,
      method: 'Cuenta bancaria de ejemplo',
      accountLabel: 'Cuenta',
      accountValue: `NO VÁLIDA · ${country.id}-DESTINO-DEMO-001`,
    },
    {
      id: `${country.id}-recipient-2`,
      name: `Comercio ${country.name}`,
      method: 'Billetera de ejemplo',
      accountLabel: 'Referencia',
      accountValue: `NO VÁLIDA · ${country.id}-DESTINO-DEMO-002`,
    },
  ];
}

export function convertLocalCentsToUsdtCents(
  amountLocalCents: number,
  country: GlobalTransferCountry,
): number {
  if (!Number.isSafeInteger(amountLocalCents) || amountLocalCents <= 0) {
    throw new RangeError('El monto local debe ser un entero positivo.');
  }
  const numerator = BigInt(country.rateNumerator);
  const denominator = BigInt(country.rateDenominator);
  const converted = (BigInt(amountLocalCents) * denominator + numerator / 2n) / numerator;
  if (converted <= 0n || converted > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('El monto convertido está fuera del rango permitido.');
  }
  return Number(converted);
}

export function convertUsdtCentsToLocalCents(
  amountUsdtCents: number,
  country: GlobalTransferCountry,
): number {
  if (!Number.isSafeInteger(amountUsdtCents) || amountUsdtCents < 0) {
    throw new RangeError('El monto USDT debe ser un entero no negativo.');
  }
  const converted =
    (BigInt(amountUsdtCents) * BigInt(country.rateNumerator) +
      BigInt(country.rateDenominator) / 2n) /
    BigInt(country.rateDenominator);
  if (converted > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('El monto convertido está fuera del rango permitido.');
  }
  return Number(converted);
}

export function formatGlobalAmount(cents: number, symbol: string, currencyCode: string): string {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }
  const whole = Math.floor(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');
  const groupedWhole = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const prefix = symbol ? `${symbol} ` : '';
  const suffix = currencyCode ? ` ${currencyCode}` : '';
  return `${prefix}${groupedWhole},${fraction}${suffix}`;
}

export function formatGlobalUsdt(cents: number): string {
  return formatGlobalAmount(cents, '', 'USDT').trim();
}

export function createGlobalTransferState(): GlobalTransferState {
  return { nextTransferNumber: 1, transfers: [] };
}

function isGlobalTransferRecord(value: unknown): value is GlobalTransferRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<GlobalTransferRecord>;
  return (
    typeof record.id === 'string' &&
    typeof record.idempotencyKey === 'string' &&
    (record.flow === 'sepa' || record.flow === 'bolivares' || record.flow === 'latam') &&
    typeof record.countryId === 'string' &&
    typeof record.countryName === 'string' &&
    typeof record.currencyCode === 'string' &&
    typeof record.recipientId === 'string' &&
    typeof record.recipientName === 'string' &&
    typeof record.recipientMethod === 'string' &&
    typeof record.recipientAccount === 'string' &&
    Number.isSafeInteger(record.amountLocalCents) &&
    (record.amountLocalCents ?? 0) > 0 &&
    Number.isSafeInteger(record.amountUsdtCents) &&
    (record.amountUsdtCents ?? 0) > 0 &&
    Number.isSafeInteger(record.commissionUsdtCents) &&
    (record.commissionUsdtCents ?? -1) >= 0 &&
    Number.isSafeInteger(record.totalUsdtCents) &&
    record.totalUsdtCents === (record.amountUsdtCents ?? 0) + (record.commissionUsdtCents ?? 0) &&
    Number.isSafeInteger(record.rateNumerator) &&
    (record.rateNumerator ?? 0) > 0 &&
    Number.isSafeInteger(record.rateDenominator) &&
    (record.rateDenominator ?? 0) > 0 &&
    Number.isSafeInteger(record.createdAtMs) &&
    (record.status === 'completed' || record.status === 'failed') &&
    record.simulation === true
  );
}

export function readGlobalTransferState(storage: Pick<Storage, 'getItem'>): GlobalTransferState {
  const raw = storage.getItem(GLOBAL_TRANSFER_STORAGE_KEY);
  if (raw === null) return createGlobalTransferState();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('No se pudo leer el historial de giros de ejemplo.');
  }
  if (!value || typeof value !== 'object') {
    throw new Error('El historial de giros de ejemplo tiene un formato inválido.');
  }
  const parsed = value as Partial<GlobalTransferState>;
  if (
    !Number.isSafeInteger(parsed.nextTransferNumber) ||
    (parsed.nextTransferNumber ?? 0) < 1 ||
    !Array.isArray(parsed.transfers) ||
    !parsed.transfers.every(isGlobalTransferRecord)
  ) {
    throw new Error('El historial de giros de ejemplo tiene un formato inválido.');
  }
  return parsed as GlobalTransferState;
}

export function writeGlobalTransferState(
  storage: Pick<Storage, 'setItem'>,
  state: GlobalTransferState,
): void {
  storage.setItem(GLOBAL_TRANSFER_STORAGE_KEY, JSON.stringify(state));
}

export function completeGlobalTransfer(
  state: GlobalTransferState,
  draft: GlobalTransferDraft,
): { state: GlobalTransferState; transfer: GlobalTransferRecord; duplicate: boolean } {
  if (
    !draft.idempotencyKey.trim() ||
    !draft.countryId.trim() ||
    !draft.recipientId.trim() ||
    !draft.recipientAccount.includes('NO ') ||
    !Number.isSafeInteger(draft.amountLocalCents) ||
    draft.amountLocalCents <= 0 ||
    !Number.isSafeInteger(draft.amountUsdtCents) ||
    draft.amountUsdtCents <= 0 ||
    !Number.isSafeInteger(draft.commissionUsdtCents) ||
    draft.commissionUsdtCents < 0 ||
    draft.totalUsdtCents !== draft.amountUsdtCents + draft.commissionUsdtCents ||
    !Number.isSafeInteger(draft.createdAtMs)
  ) {
    throw new RangeError('No se pudo confirmar el giro de ejemplo.');
  }
  const existing = state.transfers.find((transfer) => transfer.idempotencyKey === draft.idempotencyKey);
  if (existing) return { state, transfer: existing, duplicate: true };
  const transfer: GlobalTransferRecord = {
    ...draft,
    id: `DEMO-GIRO-${String(state.nextTransferNumber).padStart(6, '0')}`,
    status: 'completed',
    simulation: true,
  };
  return {
    state: {
      nextTransferNumber: state.nextTransferNumber + 1,
      transfers: [transfer, ...state.transfers],
    },
    transfer,
    duplicate: false,
  };
}

export function getGlobalTransferAccountDebitCents(state: GlobalTransferState): number {
  return state.transfers
    .filter((transfer) => transfer.status === 'completed')
    .reduce((total, transfer) => total + transfer.totalUsdtCents, 0);
}
