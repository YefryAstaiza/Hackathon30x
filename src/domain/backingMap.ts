import { formatMoney, parseMoney, sameMoney } from './money';
import { daysBetween, normalizeName, normalizeText } from './normalize';
import { publishedFee, RAILS } from './rails';
import type {
  BackingRow,
  BackingStatus,
  CaseDocument,
  DeclaredPayment,
  DocKind,
  EvidenceItem,
  ExplanationKind,
  ExtractedField,
  FieldKey,
} from './types';

interface Collected {
  doc: CaseDocument;
  field: ExtractedField;
}

function collect(docs: CaseDocument[], key: FieldKey, kinds?: DocKind[]): Collected[] {
  return docs
    .filter((doc) => !kinds || kinds.includes(doc.kind))
    .flatMap((doc) => doc.fields.filter((f) => f.key === key).map((field) => ({ doc, field })));
}

function toEvidence({ doc, field }: Collected, matches: boolean): EvidenceItem {
  return {
    docId: doc.id,
    docKind: doc.kind,
    docTitle: doc.title,
    value: field.value,
    fragment: field.fragment,
    matches,
  };
}

function statusOf(evidence: EvidenceItem[]): BackingStatus {
  if (evidence.length === 0) return 'sin_respaldo';
  return evidence.every((e) => e.matches) ? 'coincide' : 'revisar';
}

function payerRow(declared: DeclaredPayment, docs: CaseDocument[]): BackingRow {
  const target = normalizeName(declared.pagador);
  const items = collect(docs, 'pagador');
  const evidence = items.map((item) => toEvidence(item, normalizeName(item.field.value) === target));

  const intermediaryDoc = docs.find((d) => d.kind === 'comprobante' && d.intermediary);
  const chain = intermediaryDoc ? [declared.pagador, intermediaryDoc.intermediary!, 'belo'] : undefined;

  const onlyNamesPlatform = items.some(
    ({ doc, field }) => doc.intermediary && normalizeName(field.value) === normalizeName(doc.intermediary),
  );

  return {
    field: 'pagador',
    declared: declared.pagador,
    status: statusOf(evidence),
    evidence,
    chain,
    suggestions: onlyNamesPlatform ? ['pago_via_intermediario'] : [],
  };
}

function amountRow(declared: DeclaredPayment, docs: CaseDocument[]): BackingRow {
  const items = collect(docs, 'monto');
  const parsed = items.map((item) => ({ item, money: parseMoney(item.field.value) }));
  const evidence = parsed.map(({ item, money }) => toEvidence(item, !!money && sameMoney(money, declared.monto)));

  let difference: string | undefined;
  let feeMatch: BackingRow['feeMatch'];
  let suggestions: ExplanationKind[] = [];
  const firstMismatch = parsed.find((_, i) => !evidence[i].matches);

  if (firstMismatch) {
    const { money, item } = firstMismatch;
    if (!money) {
      difference = `No se pudo leer el monto en ${item.doc.title}`;
    } else if (money.currency !== declared.monto.currency) {
      difference = `Llegó en ${money.currency}; la factura está en ${declared.monto.currency}`;
      suggestions = ['conversion_moneda'];
    } else {
      const delta = money.cents - declared.monto.cents;
      const amount = formatMoney({ cents: Math.abs(delta), currency: money.currency });
      difference = `${amount} ${delta < 0 ? 'menos' : 'más'} de lo facturado`;

      const rail = item.doc.rail;
      const fee = rail ? publishedFee(declared.monto, rail) : null;
      if (rail && fee && fee.cents === -delta) {
        // Exact match only. The code reports the coincidence; the person confirms the explanation.
        feeMatch = { rail, fee: formatMoney(fee), source: RAILS[rail].source };
        difference += ` — coincide con la comisión publicada de ${RAILS[rail].label} (${formatMoney(fee)})`;
      }
      if (delta < 0) {
        suggestions = feeMatch || item.doc.intermediary ? ['comision_intermediario', 'pago_parcial'] : ['pago_parcial'];
      }
    }
  }

  return {
    field: 'monto',
    declared: formatMoney(declared.monto),
    status: statusOf(evidence),
    evidence,
    difference,
    feeMatch,
    suggestions,
  };
}

function dateRow(declared: DeclaredPayment, docs: CaseDocument[]): BackingRow {
  // A contract's signing date is not the invoice date, so only invoices and receipts count.
  const items = collect(docs, 'fecha', ['factura', 'comprobante']);
  const evidence = items.map((item) => toEvidence(item, item.field.value === declared.fecha));

  let difference: string | undefined;
  let suggestions: ExplanationKind[] = [];
  const firstMismatch = items.find((_, i) => !evidence[i].matches);

  if (firstMismatch) {
    const days = daysBetween(declared.fecha, firstMismatch.field.value);
    if (days === null) {
      difference = `No se pudo leer la fecha en ${firstMismatch.doc.title}`;
    } else {
      const unit = Math.abs(days) === 1 ? 'día' : 'días';
      difference = `${Math.abs(days)} ${unit} ${days > 0 ? 'después' : 'antes'} de la factura`;
      suggestions = days > 0 ? ['plazo_acreditacion'] : ['anticipo'];
    }
  }

  return { field: 'fecha', declared: declared.fecha, status: statusOf(evidence), evidence, difference, suggestions };
}

function conceptRow(declared: DeclaredPayment, docs: CaseDocument[]): BackingRow {
  const target = normalizeText(declared.concepto);
  const evidence = collect(docs, 'concepto').map((item) =>
    toEvidence(item, normalizeText(item.field.canonical ?? item.field.value) === target),
  );
  return { field: 'concepto', declared: declared.concepto, status: statusOf(evidence), evidence, suggestions: [] };
}

/** Builds the backing map: one row per declared field, in a fixed order. Comparisons are exact. */
export function buildBackingMap(declared: DeclaredPayment, docs: CaseDocument[]): BackingRow[] {
  return [payerRow(declared, docs), amountRow(declared, docs), dateRow(declared, docs), conceptRow(declared, docs)];
}
