import { parseMoney } from './money';
import { normalizeName } from './normalize';
import { RAILS, THIRD_PARTY_USD_CAP_CENTS, USD_RAILS } from './rails';
import type { CaseDocument, DeclaredPayment, FieldKey } from './types';

export type AlertKind = 'posible_triangulacion' | 'tope_terceros_usd' | 'sepa_terceros';

export interface ContextAlert {
  kind: AlertKind;
  field: FieldKey;
  tone: 'warning' | 'info';
  title: string;
  text: string;
  source?: string;
}

// Fixed, reviewed copy. Alerts inform a rule or a risk; they never suggest how to avoid a control.
const TRIANGULATION_TEXT =
  'Si alguien te envió dinero desde la cuenta de un tercero que no conoces, o te depositó de más, ' +
  'y te pide por llamada o WhatsApp devolver o reenviar una parte a otra cuenta o billetera, detente: ' +
  'puede ser una estafa. Antes de mover el dinero, escribe a soporte de belo por sus canales oficiales.';

function isUnknownThirdParty(doc: CaseDocument, payer: string, declared: DeclaredPayment): boolean {
  const name = normalizeName(payer);
  if (name === normalizeName(declared.pagador)) return false;
  if (doc.intermediary && name === normalizeName(doc.intermediary)) return false;
  return true;
}

/** Contextual alerts shown inside the backing map. Deterministic rules, no AI. */
export function buildAlerts(declared: DeclaredPayment, docs: CaseDocument[]): ContextAlert[] {
  const alerts: ContextAlert[] = [];
  const receipts = docs.filter((d) => d.kind === 'comprobante');

  for (const doc of receipts) {
    const payer = doc.fields.find((f) => f.key === 'pagador')?.value;
    const amountText = doc.fields.find((f) => f.key === 'monto')?.value;
    const received = amountText ? parseMoney(amountText) : null;

    const unknownPayer = !!payer && isUnknownThirdParty(doc, payer, declared);
    const paidMore = !!received && received.currency === declared.monto.currency && received.cents > declared.monto.cents;

    if ((unknownPayer || paidMore) && !alerts.some((a) => a.kind === 'posible_triangulacion')) {
      alerts.push({
        kind: 'posible_triangulacion',
        field: unknownPayer ? 'pagador' : 'monto',
        tone: 'warning',
        title: 'Posible triangulación',
        text: TRIANGULATION_TEXT,
      });
    }

    const isIndividual = doc.payerKind === 'persona';
    if (
      isIndividual && doc.rail && USD_RAILS.includes(doc.rail) &&
      declared.monto.currency === 'USD' && declared.monto.cents > THIRD_PARTY_USD_CAP_CENTS &&
      !alerts.some((a) => a.kind === 'tope_terceros_usd')
    ) {
      alerts.push({
        kind: 'tope_terceros_usd',
        field: 'monto',
        tone: 'info',
        title: 'Regla de la cuenta en dólares',
        text:
          'belo devuelve al origen las transferencias de terceros mayores a 4.000 USD por operación. ' +
          'No aplica a cuentas propias ni a empresas. Si esperas un pago así, consulta con soporte de belo cómo recibirlo.',
        source: 'Cuenta en dólares: límites para recibir transferencias',
      });
    }

    if (isIndividual && doc.rail === 'sepa' && !alerts.some((a) => a.kind === 'sepa_terceros')) {
      alerts.push({
        kind: 'sepa_terceros',
        field: 'pagador',
        tone: 'info',
        title: 'Regla de la cuenta en euros',
        text:
          'belo devuelve automáticamente las transferencias SEPA desde cuentas de terceros. ' +
          'Se aceptan desde cuentas a tu nombre, pagos de nómina o cuentas de empresas.',
        source: RAILS.sepa.source,
      });
    }
  }
  return alerts;
}
