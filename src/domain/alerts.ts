import { parseMoney } from './money';
import { normalizeName } from './normalize';
import { RAILS, THIRD_PARTY_USD_CAP_CENTS, USD_RAILS } from './rails';
import type { CaseDocument, FieldKey } from './types';

export const SEPA_ALERT_TEXT =
  'belo devuelve automáticamente las transferencias SEPA desde cuentas de terceros. ' +
  'Se aceptan desde cuentas a tu nombre, pagos de nómina o cuentas de empresas.';

export type AlertKind = 'tercero_desconocido' | 'sobrepago' | 'tope_terceros_usd' | 'sepa_terceros';

export interface ContextAlert {
  kind: AlertKind;
  field: FieldKey;
  tone: 'warning' | 'info';
  title: string;
  text: string;
  source?: string;
}

// Fixed, reviewed copy. Alerts inform a rule or a risk; they never suggest how to avoid a control
// and never state that something IS fraud.
const UNKNOWN_PAYER_TEXT =
  'Si alguien que no es tu cliente te envió dinero y te pide por llamada o WhatsApp devolverlo o reenviarlo ' +
  'a otra cuenta o billetera, detente: puede ser una estafa de triangulación. Escribe a soporte de belo desde la app.';

const OVERPAYMENT_TEXT =
  'Si el pagador te dice por llamada o WhatsApp que envió dinero de más por error y te pide devolver la diferencia ' +
  'a otra cuenta o billetera cripto, detente: puede ser una estafa de triangulación.';

function field(doc: CaseDocument | undefined, key: FieldKey): string | undefined {
  const value = doc?.fields.find((f) => f.key === key)?.value.trim();
  return value || undefined;
}

/** Contextual alerts shown inside the backing map. Deterministic rules, no AI. */
export function buildAlerts(docs: CaseDocument[]): ContextAlert[] {
  const factura = docs.find((d) => d.kind === 'factura');
  const contrato = docs.find((d) => d.kind === 'contrato');
  const comprobante = docs.find((d) => d.kind === 'comprobante');
  if (!comprobante) return [];

  const alerts: ContextAlert[] = [];
  const knownPayers = [field(factura, 'pagador'), field(contrato, 'pagador'), comprobante.intermediary]
    .filter((p): p is string => !!p)
    .map(normalizeName);

  const payer = field(comprobante, 'pagador');
  if (payer && knownPayers.length > 0 && !knownPayers.includes(normalizeName(payer))) {
    alerts.push({ kind: 'tercero_desconocido', field: 'pagador', tone: 'warning', title: 'Posible triangulación: remitente desconocido', text: UNKNOWN_PAYER_TEXT });
  }

  const received = parseMoney(field(comprobante, 'monto') ?? '');
  const invoiced = parseMoney(field(factura, 'monto') ?? field(contrato, 'monto') ?? '');
  if (received && invoiced && received.currency === invoiced.currency && received.cents > invoiced.cents) {
    alerts.push({ kind: 'sobrepago', field: 'monto', tone: 'warning', title: 'Posible triangulación: te pagaron de más', text: OVERPAYMENT_TEXT });
  }

  const isIndividual = comprobante.payerKind === 'persona';
  if (isIndividual && comprobante.rail && USD_RAILS.includes(comprobante.rail) && received?.currency === 'USD' && received.cents > THIRD_PARTY_USD_CAP_CENTS) {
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

  if (isIndividual && comprobante.rail === 'sepa') {
    alerts.push({
      kind: 'sepa_terceros',
      field: 'pagador',
      tone: 'info',
      title: 'Regla de la cuenta en euros',
      text:
        SEPA_ALERT_TEXT,
      source: RAILS.sepa.source,
    });
  }
  return alerts;
}
