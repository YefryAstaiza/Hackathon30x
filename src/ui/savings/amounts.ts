import { parseHumanAmountToCents } from '../../domain/paymentLink';
import { formatCents } from '../../domain/savings';

export const money = (cents: number) => `${formatCents(cents)} USD₮`;

/** Empty input -> null (optional). Filled but invalid -> error. */
export function parseOptionalAmount(raw: string): { cents: number | null; error: string | null } {
  if (!raw.trim()) return { cents: null, error: null };
  const cents = parseHumanAmountToCents(raw);
  if (cents === null) return { cents: null, error: 'Ingresa un monto mayor a 0 (por ejemplo 50 o 150,50).' };
  return { cents, error: null };
}

export function parseRequiredAmount(raw: string): { cents: number | null; error: string | null } {
  const cents = parseHumanAmountToCents(raw);
  if (cents === null) return { cents: null, error: 'Ingresa un monto mayor a 0 (por ejemplo 50 o 150,50).' };
  return { cents, error: null };
}
