import { RAILS, THIRD_PARTY_USD_CAP_CENTS, publishedFee, USD_RAILS } from './rails';
import type { Money, PayerKind, Rail } from './types';

/** Monthly amount the dollar account credits automatically (belo help center). */
export const MONTHLY_USD_LIMIT_CENTS = 1400000;

const PLAN_RAILS: Rail[] = ['ach', 'fednow', 'wire', 'payoneer'];

export interface PlanOption {
  rail: Rail;
  label: string;
  fee: Money;
  /** What would be credited after the published fee. */
  net: Money;
  /** True when belo's published rules say this payment would not be credited. */
  returned: boolean;
  notes: string[];
  source: string;
}

/**
 * Compares how much a payment costs and what arrives on each rail, using only fees and rules belo publishes.
 * It informs; it never recommends a way around a control.
 */
export function planCollection({ amount, payerKind }: { amount: Money; payerKind: PayerKind }): PlanOption[] {
  if (amount.currency !== 'USD') return [];

  const options = PLAN_RAILS.map((rail): PlanOption => {
    const fee = publishedFee(amount, rail)!;
    const notes: string[] = [];
    let returned = false;
    const isUsdRail = USD_RAILS.includes(rail);

    if (fee.cents >= amount.cents) {
      returned = true;
      notes.push('No se acredita: el monto no cubre la comisión publicada.');
    }
    if (isUsdRail && payerKind === 'persona' && amount.cents > THIRD_PARTY_USD_CAP_CENTS) {
      returned = true;
      notes.push('belo devuelve al origen los pagos de terceros mayores a 4.000 USD por operación. Consulta con soporte cómo recibirlo.');
    }
    if (isUsdRail && amount.cents > MONTHLY_USD_LIMIT_CENTS) {
      notes.push('Supera el tope mensual de 14.000 USDC de la cuenta en dólares: no se acreditará automáticamente y tendrás que contactar a soporte.');
    }
    if (rail === 'payoneer') {
      notes.push('Solo aplica si tu cliente te paga en Payoneer y luego retiras a belo.');
    }

    return {
      rail,
      label: RAILS[rail].label,
      fee,
      net: { cents: returned ? 0 : amount.cents - fee.cents, currency: 'USD' },
      returned,
      notes,
      source: RAILS[rail].source,
    };
  });

  // Options that would be credited first, then by published fee.
  return options.sort((a, b) => Number(a.returned) - Number(b.returned) || a.fee.cents - b.fee.cents);
}
