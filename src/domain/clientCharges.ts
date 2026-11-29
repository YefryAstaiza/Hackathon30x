import {
  convertLinkAmountCents,
  formatLinkMoney,
  type LinkCurrencyCode,
} from './paymentLink';
import { formatUsdtCents } from './receiveAbroad';

export type ClientChargeFlowId = 'merchant_qr' | 'receipts_log';

export type ChargeChannel = 'link' | 'qr';

export interface ChargeRecord {
  id: string;
  refCode: string;
  channel: ChargeChannel;
  dateLabel: string;
  payerName: string;
  payerDoc: string;
  concept: string;
  methodLabel: string;
  paidDisplay: string;
  creditedUsdtCents: number;
}

export const INITIAL_CHARGE_HISTORY: ChargeRecord[] = [
  {
    id: 'chg-seed-1',
    refCode: 'BELO-78412',
    channel: 'link',
    dateLabel: '28 nov 2026 · 14:20',
    payerName: 'Northwind Studio LLC',
    payerDoc: 'ABA 021000021',
    concept: 'Diseño UX — Sprint inicial',
    methodLabel: 'Link · FedNow Instant (USD)',
    paidDisplay: 'US$ 450,00 USD',
    creditedUsdtCents: 45000,
  },
  {
    id: 'chg-seed-2',
    refCode: 'QR-63904',
    channel: 'qr',
    dateLabel: '27 nov 2026 · 17:45',
    payerName: 'Café Origen Popayán SAS',
    payerDoc: 'NIT 901482910',
    concept: 'Identidad visual empaques',
    methodLabel: 'QR mostrador · Bre-B (COP)',
    paidDisplay: '$ 420.000,00 COP',
    creditedUsdtCents: 10000,
  },
];

export const QR_CURRENCIES: LinkCurrencyCode[] = ['COP', 'USDT', 'BRL', 'MXN', 'BOB', 'CLP'];

export const QR_PRESETS: Record<LinkCurrencyCode, string[]> = {
  COP: ['42.000', '84.000', '210.000'],
  USDT: ['10', '25', '50'],
  USD: ['10', '25', '50'],
  BRL: ['57', '114', '285'],
  MXN: ['202', '505', '1.010'],
  BOB: ['70', '174', '348'],
  CLP: ['9.700', '24.250', '48.500'],
};

export const QR_NETWORK_LABELS: Record<LinkCurrencyCode, string> = {
  COP: 'Bre-B · Redeban / Credibanco QR',
  USDT: '$belotag · Polygon / Tron QR',
  USD: 'belo Pay · USD Instant',
  BRL: 'Pix QR (Banco Central do Brasil)',
  MXN: 'CoDi / SPEI QR México',
  BOB: 'QR Simple Bolivia',
  CLP: 'QR Transferencia / Webpay Chile',
};

export function calculateQrCreditedUsdtCents(
  amountCents: number,
  currency: LinkCurrencyCode,
): number {
  if (amountCents <= 0) return 0;
  return convertLinkAmountCents(amountCents, currency, 'USDT');
}

export function buildQrPayloadString(
  handle: string,
  amountCents: number,
  currency: LinkCurrencyCode,
  concept: string,
): string {
  const cleanConcept = concept.trim() || 'Cobro presencial';
  return `belo://qr?to=${encodeURIComponent(handle)}&amt=${amountCents}&cur=${currency}&ref=${encodeURIComponent(cleanConcept)}`;
}

/** Deterministic 11x11 boolean matrix for crisp SVG QR rendering that updates dynamically with input. */
export function buildQrMatrix(seedText: string): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const size = 13;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const isBorder = r === 0 || r === 3 || c === 0 || c === 3;
        const isInner = r >= 1 && r <= 2 && c >= 1 && c <= 2;
        grid[r0 + r][c0 + c] = isBorder || isInner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 4);
  drawFinder(size - 4, 0);

  let state = hash >>> 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 5 && c < 5;
      const inTopRight = r < 5 && c >= size - 5;
      const inBottomLeft = r >= size - 5 && c < 5;
      const inCenterBadge = r >= 5 && r <= 7 && c >= 5 && c <= 7;
      if (inTopLeft || inTopRight || inBottomLeft || inCenterBadge) continue;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      grid[r][c] = (state & 3) !== 0;
    }
  }
  grid[6][6] = true;
  return grid;
}

export function formatReceiptSummaryText(record: ChargeRecord): string {
  return [
    `COMPROBANTE DE COBRO BELO — ${record.refCode}`,
    `Fecha: ${record.dateLabel}`,
    `Pagador: ${record.payerName} (${record.payerDoc})`,
    `Concepto: ${record.concept}`,
    `Medio: ${record.methodLabel}`,
    `Monto pagado: ${record.paidDisplay}`,
    `Acreditado neto: ${formatUsdtCents(record.creditedUsdtCents)}`,
  ].join('\n');
}

export function formatConciliationReport(records: ChargeRecord[]): string {
  const totalCents = records.reduce((acc, r) => acc + r.creditedUsdtCents, 0);
  const header = [
    `REPORTE DE CONCILIACIÓN — $camila.disena`,
    `Operaciones conciliadas: ${records.length}`,
    `Total acreditado: ${formatUsdtCents(totalCents)}`,
    '----------------------------------------',
  ];
  const rows = records.map(
    (r) =>
      `• [${r.refCode}] ${r.dateLabel} | ${r.payerName} (${r.payerDoc}) | ${r.concept} | ${r.paidDisplay} -> +${formatUsdtCents(r.creditedUsdtCents)}`,
  );
  return [...header, ...rows].join('\n');
}

export function formatQrMoneyDisplay(amountCents: number, currency: LinkCurrencyCode): string {
  return formatLinkMoney(amountCents, currency);
}
