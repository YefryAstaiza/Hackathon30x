import type { Money, Rail } from './types';

/** Date the published fees below were checked against belo's public documentation. */
export const RULES_CHECKED_ON = '2026-11-28';

interface RailInfo {
  label: string;
  fee?: { fixedCents?: number; basisPoints?: number };
  source: string;
}

/**
 * Fees and rules belo publishes. Fees change: keep the source and RULES_CHECKED_ON up to date.
 * Sources refer to the public export in "Qué es belo.md".
 */
export const RAILS: Record<Rail, RailInfo> = {
  ach: { label: 'ACH', fee: { fixedCents: 300 }, source: 'Cuenta en dólares: ACH y FedNow, 3 USD por transacción' },
  fednow: { label: 'FedNow', fee: { fixedCents: 300 }, source: 'Cuenta en dólares: ACH y FedNow, 3 USD por transacción' },
  wire: { label: 'Wire', fee: { fixedCents: 2000 }, source: 'Cuenta en dólares: Wire, 20 USD por transacción' },
  payoneer: { label: 'retiro desde Payoneer', fee: { basisPoints: 400 }, source: 'Servicio de retiro desde Payoneer: comisión del 4%' },
  airtm: { label: 'retiro desde Airtm', fee: { fixedCents: 0 }, source: 'Retiros desde Airtm (Stellar USDC): comisión 0%' },
  sepa: { label: 'SEPA', source: 'Cuenta en euros: solo cuentas propias, nómina o empresas' },
  pix: { label: 'cobro con Pix', fee: { basisPoints: 250 }, source: 'Cómo cobrar con Pix y recibir reales: comisión total del 2,5%' },
  bre_b: { label: 'Bre-B', source: 'Términos de operaciones con Bre-B' },
};

export const USD_RAILS: Rail[] = ['ach', 'fednow', 'wire'];

/** Max per operation belo accepts from third parties on USD rails; larger ones are returned to the sender. */
export const THIRD_PARTY_USD_CAP_CENTS = 400000;

/** Fee belo publishes for receiving `gross` through `rail`, or null when there is none to apply. */
export function publishedFee(gross: Money, rail: Rail): Money | null {
  const fee = RAILS[rail].fee;
  if (!fee || gross.currency !== 'USD') return null;
  if (fee.fixedCents !== undefined) return { cents: fee.fixedCents, currency: 'USD' };
  if (fee.basisPoints !== undefined) return { cents: Math.round((gross.cents * fee.basisPoints) / 10000), currency: 'USD' };
  return null;
}
