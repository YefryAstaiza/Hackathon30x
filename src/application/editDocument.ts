import { parseMoney } from '../domain/money';
import type { CaseDocument, ExtractedField, FieldKey, PayerKind, Rail } from '../domain/types';

export interface EditValues {
  pagador: string;
  /** Plain USD amount, e.g. "1597.00". */
  monto: string;
  /** ISO date. */
  fecha: string;
  concepto: string;
  rail: Rail | '';
  payerKind: PayerKind | '';
}

const KEYS: FieldKey[] = ['pagador', 'monto', 'fecha', 'concepto'];

function plainAmount(value: string): string {
  const money = parseMoney(value);
  return money ? (money.cents / 100).toFixed(2) : value;
}

export function toEditValues(doc: CaseDocument): EditValues {
  const get = (key: FieldKey) => doc.fields.find((f) => f.key === key)?.value ?? '';
  return {
    pagador: get('pagador'),
    monto: get('monto') ? plainAmount(get('monto')) : '',
    fecha: get('fecha'),
    concepto: get('concepto'),
    rail: doc.rail ?? '',
    payerKind: doc.payerKind ?? '',
  };
}

function unchanged(key: FieldKey, previous: ExtractedField | undefined, next: string): boolean {
  if (!previous) return next === '';
  if (key === 'monto') return plainAmount(previous.value) === plainAmount(`USD ${next}`);
  return previous.value === next;
}

/**
 * Applies the person's edits ("Editar / Simular otro"). Edited values are marked as corrected and keep
 * the original fragment, so the person can still compare them with the source text.
 */
export function editDocument(doc: CaseDocument, values: EditValues, relate: (concept: string) => string | undefined): CaseDocument {
  const fields = KEYS.flatMap((key): ExtractedField[] => {
    const previous = doc.fields.find((f) => f.key === key);
    const next = values[key].trim();
    if (unchanged(key, previous, next)) return previous ? [previous] : [];
    if (!next) return [];
    const value = key === 'monto' ? `USD ${plainAmount(`USD ${next}`)}` : next;
    return [{
      key,
      value,
      fragment: previous?.fragment,
      ...(key === 'concepto' ? { canonical: relate(next) } : {}),
      corrected: true,
    }];
  });

  const rail = values.rail || undefined;
  return {
    ...doc,
    fields,
    rail,
    payerKind: values.payerKind || undefined,
    intermediary: rail === 'payoneer' ? 'Payoneer' : undefined,
  };
}
