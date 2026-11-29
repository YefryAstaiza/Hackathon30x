export type CryptoAsset = 'USDT' | 'BTC';
export type CryptoNetwork =
  | 'tron'
  | 'polygon'
  | 'arbitrum'
  | 'optimism'
  | 'ethereum'
  | 'lightning'
  | 'bitcoin'
  | 'belotag';
export type CryptoTransferRail = 'belotag' | 'usdt' | 'btc-lightning' | 'btc-onchain';
export type CryptoTransferStatus = 'pending' | 'unknown' | 'completed' | 'failed';
export type OnchainSpeed = 'economy' | 'standard' | 'priority';

export interface BelotagContact {
  id: string;
  name: string;
  alias: string;
}

export interface CryptoRecipient {
  id: string;
  name: string;
  destination: string;
  acceptsNetworks: CryptoNetwork[];
}

export interface LightningInvoiceExample {
  id: string;
  recipientId: string;
  recipientName: string;
  amountSats: number;
  description: string;
  expiryMinutes: number;
  state: 'available' | 'expired' | 'paid' | 'no-route';
}

export interface CryptoTransferDraft {
  idempotencyKey: string;
  rail: CryptoTransferRail;
  recipientId: string;
  amountAtomic: number;
  network?: CryptoNetwork;
  invoiceId?: string;
  invoiceExpiresAtMs?: number;
  speed?: OnchainSpeed;
  networkConfirmed?: boolean;
}

export interface CryptoTransferQuote {
  transferId: string;
  draft: CryptoTransferDraft;
  asset: CryptoAsset;
  amountAtomic: number;
  feeAtomic: number;
  totalAtomic: number;
  usdEquivalentCents: number;
  minimumAtomic: number;
  estimatedTime: string;
  createdAtMs: number;
  completesAtMs: number;
}

export interface CryptoTransferRecord {
  id: string;
  idempotencyKey: string;
  rail: CryptoTransferRail;
  asset: CryptoAsset;
  recipientId: string;
  recipientName: string;
  destination: string;
  network: CryptoNetwork;
  amountAtomic: number;
  feeAtomic: number;
  totalAtomic: number;
  reservedAtomic: number;
  usdEquivalentCents: number;
  estimatedTime: string;
  status: CryptoTransferStatus;
  createdAtMs: number;
  updatedAtMs: number;
  completesAtMs: number;
  simulation: true;
}

export interface CryptoTransferState {
  balances: {
    usdtCents: number;
    btcSats: number;
  };
  nextTransferNumber: number;
  transfers: CryptoTransferRecord[];
}

export interface CryptoTransferStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type CryptoQuoteResult =
  | { kind: 'ready'; quote: CryptoTransferQuote }
  | { kind: 'invalid' }
  | { kind: 'below-minimum'; minimumAtomic: number }
  | { kind: 'insufficient' }
  | { kind: 'network-not-accepted'; recipient: CryptoRecipient }
  | { kind: 'recipient-not-found' }
  | { kind: 'invoice-expired' }
  | { kind: 'invoice-paid' };

export type StartCryptoTransferResult =
  | { kind: 'completed'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'failed'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'pending'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'offline'; state: CryptoTransferState }
  | { kind: 'insufficient'; state: CryptoTransferState }
  | { kind: 'network-not-confirmed'; state: CryptoTransferState }
  | { kind: 'already-pending'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'already-completed'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'already-failed'; state: CryptoTransferState; transfer: CryptoTransferRecord };

export type ResolveCryptoTransferResult =
  | { kind: 'completed'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'already-completed'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'pending'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'unknown'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'already-failed'; state: CryptoTransferState; transfer: CryptoTransferRecord }
  | { kind: 'not-found'; state: CryptoTransferState };

export const CRYPTO_DEMO_STORAGE_KEY = 'belo-crypto-transfer-demo-v1';
export const INITIAL_USDT_BALANCE_CENTS = 50_000;
export const INITIAL_BTC_BALANCE_SATS = 100_000;
export const SATOSHIS_PER_BTC = 100_000_000;
export const BTC_USD_CENTS_PER_BTC = 8_000_000;
export const SIMULATED_CONFIRMATION_DELAY_MS = 1_800;
export const SENDER_BELOTAG_ALIAS = '$camila.disena';

export const BELOTAG_CONTACTS: BelotagContact[] = [
  { id: 'mateo-rivera', name: 'Mateo Rivera', alias: '$mateo.rivera' },
  { id: 'valentina-mora', name: 'Valentina Mora', alias: '$valentina.mora' },
  { id: 'lucas-paz', name: 'Lucas Paz', alias: '$lucas.paz' },
];

export const USDT_RECIPIENTS: CryptoRecipient[] = [
  {
    id: 'recipient-multi',
    name: 'Valentina Mora',
    destination: 'NO ES DIRECCIÓN VÁLIDA · EVM-DESTINO-01',
    acceptsNetworks: ['polygon', 'arbitrum', 'optimism', 'ethereum'],
  },
  {
    id: 'recipient-tron',
    name: 'Mateo Rivera',
    destination: 'NO ES DIRECCIÓN VÁLIDA · TRON-DESTINO-02',
    acceptsNetworks: ['tron'],
  },
  {
    id: 'recipient-mixed',
    name: 'Lucas Paz',
    destination: 'NO ES DIRECCIÓN VÁLIDA · DESTINO-03',
    acceptsNetworks: ['tron', 'polygon'],
  },
];

export const BTC_RECIPIENTS: CryptoRecipient[] = [
  {
    id: 'btc-recipient-1',
    name: 'Nicolás Vega',
    destination: 'NO ES UNA DIRECCIÓN BITCOIN VÁLIDA',
    acceptsNetworks: ['bitcoin'],
  },
  {
    id: 'btc-recipient-2',
    name: 'Ana Sol',
    destination: 'NO ES UNA DIRECCIÓN BITCOIN VÁLIDA',
    acceptsNetworks: ['bitcoin'],
  },
];

export const LIGHTNING_INVOICE_EXAMPLES: LightningInvoiceExample[] = [
  {
    id: 'invoice-active',
    recipientId: 'lightning-merchant',
    recipientName: 'Café de ejemplo',
    amountSats: 12_500,
    description: 'Pedido demo #104',
    expiryMinutes: 5,
    state: 'available',
  },
  {
    id: 'invoice-expired',
    recipientId: 'lightning-merchant',
    recipientName: 'Tienda de ejemplo',
    amountSats: 8_000,
    description: 'Factura demo vencida',
    expiryMinutes: 0,
    state: 'expired',
  },
  {
    id: 'invoice-paid',
    recipientId: 'lightning-merchant',
    recipientName: 'Café de ejemplo',
    amountSats: 5_000,
    description: 'Factura demo ya pagada',
    expiryMinutes: 5,
    state: 'paid',
  },
  {
    id: 'invoice-no-route',
    recipientId: 'lightning-merchant',
    recipientName: 'Comercio de ejemplo',
    amountSats: 9_000,
    description: 'Factura demo sin ruta disponible',
    expiryMinutes: 5,
    state: 'no-route',
  },
];

export const USDT_NETWORKS: Record<
  Exclude<CryptoNetwork, 'lightning' | 'bitcoin' | 'belotag'>,
  { feeCents: number; minimumCents: number; estimatedTime: string }
> = {
  tron: { feeCents: 90, minimumCents: 100, estimatedTime: 'Estimado de demo: 1–5 min' },
  polygon: { feeCents: 15, minimumCents: 25, estimatedTime: 'Estimado de demo: 1–5 min' },
  arbitrum: { feeCents: 25, minimumCents: 100, estimatedTime: 'Estimado de demo: 1–5 min' },
  optimism: { feeCents: 25, minimumCents: 100, estimatedTime: 'Estimado de demo: 1–5 min' },
  ethereum: { feeCents: 350, minimumCents: 500, estimatedTime: 'Estimado de demo: varios min' },
};

export const BTC_ONCHAIN_FEES: Record<OnchainSpeed, { feeSats: number; estimatedTime: string }> = {
  economy: { feeSats: 1_500, estimatedTime: 'Estimado de demo: hasta 60 min' },
  standard: { feeSats: 3_000, estimatedTime: 'Estimado de demo: hasta 30 min' },
  priority: { feeSats: 6_000, estimatedTime: 'Estimado de demo: hasta 10 min' },
};

export function createCryptoTransferState(): CryptoTransferState {
  return {
    balances: {
      usdtCents: INITIAL_USDT_BALANCE_CENTS,
      btcSats: INITIAL_BTC_BALANCE_SATS,
    },
    nextTransferNumber: 1,
    transfers: [],
  };
}

export function getCryptoAvailableBalance(state: CryptoTransferState, asset: CryptoAsset): number {
  const balance = asset === 'USDT' ? state.balances.usdtCents : state.balances.btcSats;
  const reserved = state.transfers
    .filter((transfer) => transfer.asset === asset && (transfer.status === 'pending' || transfer.status === 'unknown'))
    .reduce((total, transfer) => total + transfer.reservedAtomic, 0);
  return Math.max(0, balance - reserved);
}

export function getCryptoReservedBalance(state: CryptoTransferState, asset: CryptoAsset): number {
  return state.transfers
    .filter((transfer) => transfer.asset === asset && (transfer.status === 'pending' || transfer.status === 'unknown'))
    .reduce((total, transfer) => total + transfer.reservedAtomic, 0);
}

export function getCryptoMaxSendAmount(
  state: CryptoTransferState,
  asset: CryptoAsset,
  feeAtomic: number,
): number {
  if (!Number.isSafeInteger(feeAtomic) || feeAtomic < 0) {
    throw new RangeError('La comisión debe ser un entero no negativo.');
  }
  return Math.max(0, getCryptoAvailableBalance(state, asset) - feeAtomic);
}

export function getCryptoUsdEquivalentCents(asset: CryptoAsset, amountAtomic: number): number {
  if (!Number.isSafeInteger(amountAtomic) || amountAtomic < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }
  if (asset === 'USDT') return amountAtomic;
  return Number(
    (BigInt(amountAtomic) * BigInt(BTC_USD_CENTS_PER_BTC)) / BigInt(SATOSHIS_PER_BTC),
  );
}

export function getCryptoAccountBalanceDebitCents(state: CryptoTransferState): number {
  return state.transfers
    .filter((transfer) => transfer.status !== 'failed')
    .reduce(
      (total, transfer) => total + getCryptoUsdEquivalentCents(transfer.asset, transfer.totalAtomic),
      0,
    );
}

function getRecipientForDraft(draft: CryptoTransferDraft): CryptoRecipient | null {
  if (draft.rail === 'usdt') return USDT_RECIPIENTS.find((recipient) => recipient.id === draft.recipientId) ?? null;
  if (draft.rail === 'btc-onchain') return BTC_RECIPIENTS.find((recipient) => recipient.id === draft.recipientId) ?? null;
  return null;
}

function getMinimumAndFee(
  draft: CryptoTransferDraft,
): { asset: CryptoAsset; feeAtomic: number; minimumAtomic: number; estimatedTime: string } {
  if (draft.rail === 'belotag') {
    return { asset: 'USDT', feeAtomic: 25, minimumAtomic: 100, estimatedTime: 'Se completa al confirmar la demo' };
  }
  if (draft.rail === 'usdt') {
    const network = draft.network;
    if (!network || network === 'lightning' || network === 'bitcoin' || network === 'belotag') {
      throw new RangeError('Selecciona una red USDT válida.');
    }
    const config = USDT_NETWORKS[network];
    return {
      asset: 'USDT',
      feeAtomic: config.feeCents,
      minimumAtomic: config.minimumCents,
      estimatedTime: config.estimatedTime,
    };
  }
  if (draft.rail === 'btc-lightning') {
    return { asset: 'BTC', feeAtomic: 100, minimumAtomic: 1_000, estimatedTime: 'Resultado al autorizar · valor de prueba' };
  }
  const speed = draft.speed ?? 'standard';
  return {
    asset: 'BTC',
    feeAtomic: BTC_ONCHAIN_FEES[speed].feeSats,
    minimumAtomic: 10_000,
    estimatedTime: BTC_ONCHAIN_FEES[speed].estimatedTime,
  };
}

function getLightningInvoice(draft: CryptoTransferDraft): LightningInvoiceExample | null {
  if (draft.rail !== 'btc-lightning' || !draft.invoiceId) return null;
  return LIGHTNING_INVOICE_EXAMPLES.find((invoice) => invoice.id === draft.invoiceId) ?? null;
}

export function quoteCryptoTransfer(
  draft: CryptoTransferDraft,
  state: CryptoTransferState,
  nowMs: number,
): CryptoQuoteResult {
  if (
    !draft.idempotencyKey.trim() ||
    !Number.isSafeInteger(draft.amountAtomic) ||
    draft.amountAtomic < 0 ||
    !Number.isSafeInteger(nowMs)
  ) {
    return { kind: 'invalid' };
  }

  const invoice = getLightningInvoice(draft);
  if (draft.rail === 'btc-lightning') {
    if (!invoice) return { kind: 'invalid' };
    if (invoice.state === 'expired' || (draft.invoiceExpiresAtMs !== undefined && nowMs >= draft.invoiceExpiresAtMs)) {
      return { kind: 'invoice-expired' };
    }
    if (invoice.state === 'paid') return { kind: 'invoice-paid' };
  }

  const recipient = getRecipientForDraft(draft);
  if ((draft.rail === 'usdt' || draft.rail === 'btc-onchain') && !recipient) {
    return { kind: 'recipient-not-found' };
  }
  if (draft.rail === 'usdt' && recipient && (!draft.network || !recipient.acceptsNetworks.includes(draft.network))) {
    return { kind: 'network-not-accepted', recipient };
  }
  if (draft.rail === 'btc-onchain' && draft.network !== 'bitcoin') {
    return { kind: 'invalid' };
  }

  const normalizedDraft =
    draft.rail === 'btc-lightning' && invoice
      ? { ...draft, amountAtomic: invoice.amountSats, network: 'lightning' as const }
      : draft;
  const config = getMinimumAndFee(normalizedDraft);
  if (
    normalizedDraft.rail === 'btc-lightning' &&
    normalizedDraft.amountAtomic === 0 &&
    invoice
  ) {
    normalizedDraft.amountAtomic = invoice.amountSats;
  }
  if (normalizedDraft.amountAtomic < config.minimumAtomic) {
    return { kind: 'below-minimum', minimumAtomic: config.minimumAtomic };
  }

  const totalAtomic = normalizedDraft.amountAtomic + config.feeAtomic;
  if (!Number.isSafeInteger(totalAtomic)) return { kind: 'invalid' };
  if (totalAtomic > getCryptoAvailableBalance(state, config.asset)) return { kind: 'insufficient' };

  const number = state.nextTransferNumber;
  const quote: CryptoTransferQuote = {
    transferId: `DEMO-ENVIO-${String(number).padStart(6, '0')}`,
    draft: normalizedDraft,
    asset: config.asset,
    amountAtomic: normalizedDraft.amountAtomic,
    feeAtomic: config.feeAtomic,
    totalAtomic,
    usdEquivalentCents: getCryptoUsdEquivalentCents(config.asset, normalizedDraft.amountAtomic),
    minimumAtomic: config.minimumAtomic,
    estimatedTime: config.estimatedTime,
    createdAtMs: nowMs,
    completesAtMs:
      nowMs +
      (normalizedDraft.rail === 'usdt' || normalizedDraft.rail === 'btc-onchain'
        ? SIMULATED_CONFIRMATION_DELAY_MS
        : 0),
  };
  return { kind: 'ready', quote };
}

export function startCryptoTransfer(
  state: CryptoTransferState,
  quote: CryptoTransferQuote,
  nowMs: number,
  isOnline: boolean,
): StartCryptoTransferResult {
  const existing = state.transfers.find((transfer) => transfer.idempotencyKey === quote.draft.idempotencyKey);
  if (existing) {
    if (existing.status === 'pending' || existing.status === 'unknown') {
      return { kind: 'already-pending', state, transfer: existing };
    }
    if (existing.status === 'completed') {
      return { kind: 'already-completed', state, transfer: existing };
    }
    return { kind: 'already-failed', state, transfer: existing };
  }
  if (quote.draft.rail === 'usdt' && !quote.draft.networkConfirmed) {
    return { kind: 'network-not-confirmed', state };
  }
  if (!isOnline) return { kind: 'offline', state };
  if (quote.totalAtomic > getCryptoAvailableBalance(state, quote.asset)) {
    return { kind: 'insufficient', state };
  }

  const belotagContact =
    quote.draft.rail === 'belotag'
      ? BELOTAG_CONTACTS.find((contact) => contact.id === quote.draft.recipientId)
      : null;
  const cryptoRecipient = getRecipientForDraft(quote.draft);
  const invoice = getLightningInvoice(quote.draft);
  const recipientName =
    belotagContact?.name ??
    cryptoRecipient?.name ??
    invoice?.recipientName ??
    'Contacto de ejemplo';
  const destination =
    belotagContact?.alias ??
    cryptoRecipient?.destination ??
    invoice?.id ??
    'Destino demo';
  const network = quote.draft.network ?? (quote.draft.rail === 'belotag' ? 'belotag' : 'lightning');
  const isPending = quote.draft.rail === 'usdt' || quote.draft.rail === 'btc-onchain';
  const isFailed = invoice?.state === 'no-route';
  const transfer: CryptoTransferRecord = {
    id: quote.transferId,
    idempotencyKey: quote.draft.idempotencyKey,
    rail: quote.draft.rail,
    asset: quote.asset,
    recipientId: quote.draft.recipientId,
    recipientName,
    destination,
    network,
    amountAtomic: quote.amountAtomic,
    feeAtomic: quote.feeAtomic,
    totalAtomic: quote.totalAtomic,
    reservedAtomic: isPending ? quote.totalAtomic : 0,
    usdEquivalentCents: quote.usdEquivalentCents,
    estimatedTime: quote.estimatedTime,
    status: isFailed ? 'failed' : isPending ? 'pending' : 'completed',
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    completesAtMs: isPending ? nowMs + SIMULATED_CONFIRMATION_DELAY_MS : quote.completesAtMs,
    simulation: true,
  };

  const nextState: CryptoTransferState = {
    ...state,
    balances: isPending || isFailed
      ? state.balances
      : {
          ...state.balances,
          usdtCents:
            quote.asset === 'USDT' ? state.balances.usdtCents - quote.totalAtomic : state.balances.usdtCents,
          btcSats:
            quote.asset === 'BTC' ? state.balances.btcSats - quote.totalAtomic : state.balances.btcSats,
        },
    nextTransferNumber: state.nextTransferNumber + 1,
    transfers: [transfer, ...state.transfers],
  };
  if (isFailed) return { kind: 'failed', state: nextState, transfer };
  return isPending ? { kind: 'pending', state: nextState, transfer } : { kind: 'completed', state: nextState, transfer };
}

export function resolveCryptoTransfer(
  state: CryptoTransferState,
  transferId: string,
  nowMs: number,
  isOnline: boolean,
): ResolveCryptoTransferResult {
  const transfer = state.transfers.find((item) => item.id === transferId);
  if (!transfer) return { kind: 'not-found', state };
  if (transfer.status === 'completed') return { kind: 'already-completed', state, transfer };
  if (transfer.status === 'failed') return { kind: 'already-failed', state, transfer };
  if (!isOnline) {
    const unknownTransfer = { ...transfer, status: 'unknown' as const, updatedAtMs: nowMs };
    const nextState = replaceTransfer(state, unknownTransfer);
    return { kind: 'unknown', state: nextState, transfer: unknownTransfer };
  }
  if (nowMs < transfer.completesAtMs) return { kind: 'pending', state, transfer };

  const balanceKey = transfer.asset === 'USDT' ? 'usdtCents' : 'btcSats';
  const balance = state.balances[balanceKey];
  if (balance < transfer.totalAtomic) {
    const failedTransfer = { ...transfer, status: 'failed' as const, reservedAtomic: 0, updatedAtMs: nowMs };
    const nextState = replaceTransfer(state, failedTransfer);
    return { kind: 'already-failed', state: nextState, transfer: failedTransfer };
  }

  const completedTransfer = {
    ...transfer,
    status: 'completed' as const,
    reservedAtomic: 0,
    updatedAtMs: nowMs,
  };
  const nextState = replaceTransfer(
    {
      ...state,
      balances: { ...state.balances, [balanceKey]: balance - transfer.totalAtomic },
    },
    completedTransfer,
  );
  return { kind: 'completed', state: nextState, transfer: completedTransfer };
}

function replaceTransfer(state: CryptoTransferState, transfer: CryptoTransferRecord): CryptoTransferState {
  return {
    ...state,
    transfers: state.transfers.map((item) => (item.id === transfer.id ? transfer : item)),
  };
}

export function resolveBelotagAlias(
  alias: string,
  senderAlias: string,
): { kind: 'recipient'; recipient: BelotagContact } | { kind: 'self' } | { kind: 'not-found' } {
  const normalizedAlias = alias.trim().toLocaleLowerCase();
  if (normalizedAlias && normalizedAlias === senderAlias.trim().toLocaleLowerCase()) {
    return { kind: 'self' };
  }
  const recipient = BELOTAG_CONTACTS.find((contact) => contact.alias.toLocaleLowerCase() === normalizedAlias);
  return recipient ? { kind: 'recipient', recipient } : { kind: 'not-found' };
}

export function writeCryptoTransferState(storage: CryptoTransferStorage, state: CryptoTransferState): void {
  storage.setItem(CRYPTO_DEMO_STORAGE_KEY, JSON.stringify(state));
}

export function readCryptoTransferState(storage: CryptoTransferStorage): CryptoTransferState {
  const raw = storage.getItem(CRYPTO_DEMO_STORAGE_KEY);
  if (raw === null) return createCryptoTransferState();
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('El historial de envíos demo no tiene un formato válido.');
  }
  const state = parsed as Partial<CryptoTransferState>;
  if (
    !state.balances ||
    !Number.isSafeInteger(state.balances.usdtCents) ||
    Number(state.balances.usdtCents) < 0 ||
    !Number.isSafeInteger(state.balances.btcSats) ||
    Number(state.balances.btcSats) < 0 ||
    !Number.isSafeInteger(state.nextTransferNumber) ||
    Number(state.nextTransferNumber) < 1 ||
    !Array.isArray(state.transfers) ||
    !state.transfers.every(isCryptoTransferRecord)
  ) {
    throw new Error('El historial de envíos demo está incompleto. Reinicia el módulo para continuar.');
  }
  return state as CryptoTransferState;
}

export function resetCryptoTransferState(storage: CryptoTransferStorage): CryptoTransferState {
  storage.removeItem(CRYPTO_DEMO_STORAGE_KEY);
  const state = createCryptoTransferState();
  writeCryptoTransferState(storage, state);
  return state;
}

function isCryptoTransferRecord(value: unknown): value is CryptoTransferRecord {
  if (!value || typeof value !== 'object') return false;
  const transfer = value as Partial<CryptoTransferRecord>;
  return (
    typeof transfer.id === 'string' &&
    typeof transfer.idempotencyKey === 'string' &&
    (transfer.status === 'pending' ||
      transfer.status === 'unknown' ||
      transfer.status === 'completed' ||
      transfer.status === 'failed') &&
    (transfer.asset === 'USDT' || transfer.asset === 'BTC') &&
    Number.isSafeInteger(transfer.amountAtomic) &&
    Number.isSafeInteger(transfer.feeAtomic) &&
    Number.isSafeInteger(transfer.totalAtomic) &&
    Number.isSafeInteger(transfer.reservedAtomic) &&
    Number.isSafeInteger(transfer.createdAtMs) &&
    Number.isSafeInteger(transfer.updatedAtMs) &&
    Number.isSafeInteger(transfer.completesAtMs) &&
    transfer.simulation === true
  );
}

export function parseCryptoAmountToAtomic(asset: CryptoAsset, raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned || !/^\d+(?:[.,]\d+)?$/.test(cleaned)) return null;

  const [wholeText, fractionText = ''] = cleaned.replace(',', '.').split('.');
  const fractionDigits = asset === 'USDT' ? 2 : 8;
  if (fractionText.length > fractionDigits) return null;
  const multiplier = asset === 'USDT' ? 100 : SATOSHIS_PER_BTC;
  const fraction = Number(fractionText.padEnd(fractionDigits, '0') || '0');
  const whole = Number(wholeText);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(fraction)) return null;
  const amountAtomic = whole * multiplier + fraction;
  return Number.isSafeInteger(amountAtomic) && amountAtomic > 0 ? amountAtomic : null;
}

export function formatCryptoAmountForInput(asset: CryptoAsset, amountAtomic: number): string {
  if (!Number.isSafeInteger(amountAtomic) || amountAtomic < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }
  const multiplier = asset === 'USDT' ? 100 : SATOSHIS_PER_BTC;
  const fractionDigits = asset === 'USDT' ? 2 : 8;
  const whole = Math.floor(amountAtomic / multiplier);
  const fraction = String(amountAtomic % multiplier).padStart(fractionDigits, '0');
  return `${whole},${fraction}`;
}

export function formatCryptoAmount(asset: CryptoAsset, amountAtomic: number): string {
  if (!Number.isSafeInteger(amountAtomic) || amountAtomic < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }
  if (asset === 'USDT') {
    const whole = Math.floor(amountAtomic / 100);
    const cents = String(amountAtomic % 100).padStart(2, '0');
    return `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(whole)},${cents} USDT`;
  }
  const whole = Math.floor(amountAtomic / SATOSHIS_PER_BTC);
  const sats = String(amountAtomic % SATOSHIS_PER_BTC).padStart(8, '0');
  return `${whole},${sats} BTC`;
}

export function formatCryptoUsd(amountCents: number): string {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError('El monto debe ser un entero no negativo.');
  }
  const whole = Math.floor(amountCents / 100);
  const cents = String(amountCents % 100).padStart(2, '0');
  return `≈ USD ${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(whole)},${cents}`;
}

export const simulatedCryptoTransferProvider = {
  send: startCryptoTransfer,
  checkStatus: resolveCryptoTransfer,
};
