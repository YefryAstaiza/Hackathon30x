import { formatMoney, parseMoney, sameMoney } from './money';
import { normalizeName, normalizeText } from './normalize';
import { publishedFee, RAILS } from './rails';
import type { BackingRow, BackingStatus, CaseDocument, DocKind, EvidenceItem, ExtractedField, FieldKey } from './types';

const ORDER: DocKind[] = ['contrato', 'factura', 'comprobante'];

function sorted(docs: CaseDocument[]): CaseDocument[] {
  return [...docs].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}

/** A field with an empty value counts as missing. */
function fieldOf(doc: CaseDocument | undefined, key: FieldKey): ExtractedField | undefined {
  const f = doc?.fields.find((x) => x.key === key);
  return f && f.value.trim() ? f : undefined;
}

/** The cuenta de cobro holds the declared data; the contract is the fallback reference. */
function referenceDoc(docs: CaseDocument[], key: FieldKey): CaseDocument | undefined {
  return [docs.find((d) => d.kind === 'factura'), docs.find((d) => d.kind === 'contrato')].find((d) => fieldOf(d, key));
}

function evidence(doc: CaseDocument, field: ExtractedField, matches: boolean): EvidenceItem {
  return { docId: doc.id, docKind: doc.kind, docTitle: doc.title, value: field.value, fragment: field.fragment, matches };
}

function statusOf(items: EvidenceItem[]): BackingStatus {
  if (items.length === 0) return 'sin_respaldo';
  return items.every((e) => e.matches) ? 'coincide' : 'revisar';
}

function payerRow(docs: CaseDocument[]): BackingRow {
  const ref = fieldOf(referenceDoc(docs, 'pagador'), 'pagador');
  const comprobante = docs.find((d) => d.kind === 'comprobante');
  const chain = ref && comprobante?.intermediary ? [ref.value, comprobante.intermediary, 'belo'] : undefined;
  if (!ref) return { field: 'pagador', reference: '—', status: 'sin_respaldo', evidence: [], differences: [], chain };

  const target = normalizeName(ref.value);
  const differences: string[] = [];
  const items = docs.flatMap((doc) => {
    const f = fieldOf(doc, 'pagador');
    if (!f) return [];
    const matches = normalizeName(f.value) === target;
    if (!matches) {
      const isPlatform = doc.intermediary && normalizeName(f.value) === normalizeName(doc.intermediary);
      differences.push(
        isPlatform
          ? `${doc.title}: figura ${f.value}, la plataforma intermediaria, y no el cliente`
          : `${doc.title}: el remitente es "${f.value}", distinto del cliente "${ref.value}"`,
      );
    }
    return [evidence(doc, f, matches)];
  });

  return { field: 'pagador', reference: ref.value, status: statusOf(items), evidence: items, differences, chain };
}

function amountRow(docs: CaseDocument[]): BackingRow {
  const refField = fieldOf(referenceDoc(docs, 'monto'), 'monto');
  const refMoney = refField ? parseMoney(refField.value) : null;
  if (!refMoney) return { field: 'monto', reference: '—', status: 'sin_respaldo', evidence: [], differences: [] };

  const differences: string[] = [];
  let feeMatch: BackingRow['feeMatch'];
  const items = docs.flatMap((doc) => {
    const f = fieldOf(doc, 'monto');
    if (!f) return [];
    const money = parseMoney(f.value);
    const matches = !!money && sameMoney(money, refMoney);
    if (matches) return [evidence(doc, f, true)];

    if (!money) {
      differences.push(`${doc.title}: no se pudo leer el monto`);
    } else if (money.currency !== refMoney.currency) {
      differences.push(`${doc.title}: llegó en ${money.currency}; la cuenta de cobro está en ${refMoney.currency}`);
    } else {
      const delta = money.cents - refMoney.cents;
      let text = `${doc.title}: ${formatMoney({ cents: Math.abs(delta), currency: money.currency })} ${delta < 0 ? 'menos' : 'más'} que la cuenta de cobro`;
      const fee = doc.kind === 'comprobante' && doc.rail ? publishedFee(refMoney, doc.rail) : null;
      if (doc.rail && fee && fee.cents === -delta) {
        // Exact match only. The code reports the coincidence; the person confirms the clarification.
        feeMatch = { rail: doc.rail, fee: formatMoney(fee), source: RAILS[doc.rail].source };
        text += ` — coincide con la comisión publicada de ${RAILS[doc.rail].label} (${formatMoney(fee)})`;
      }
      differences.push(text);
    }
    return [evidence(doc, f, false)];
  });

  return { field: 'monto', reference: formatMoney(refMoney), status: statusOf(items), evidence: items, differences, feeMatch };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function dateRow(docs: CaseDocument[]): BackingRow {
  const byKind = (kind: DocKind) => docs.find((d) => d.kind === kind);
  const dateOf = (kind: DocKind) => {
    const f = fieldOf(byKind(kind), 'fecha');
    return f && ISO.test(f.value) ? f.value : undefined;
  };
  const [c, f, p] = [dateOf('contrato'), dateOf('factura'), dateOf('comprobante')];

  const differences: string[] = [];
  for (const doc of docs) if (!dateOf(doc.kind)) differences.push(`Falta la fecha en ${doc.title}`);
  if (c && f && f < c) differences.push(`La cuenta de cobro (${f}) es anterior al contrato (${c})`);
  if (f && p && p < f) differences.push(`El pago (${p}) es anterior a la cuenta de cobro (${f})`);

  const items = docs.flatMap((doc) => {
    const field = fieldOf(doc, 'fecha');
    return field ? [evidence(doc, field, differences.length === 0)] : [];
  });
  const status: BackingStatus = items.length === 0 ? 'sin_respaldo' : differences.length ? 'revisar' : 'coincide';
  return { field: 'fecha', reference: f ?? '—', status, evidence: items, differences };
}

function conceptRow(docs: CaseDocument[]): BackingRow {
  const ref = fieldOf(referenceDoc(docs, 'concepto'), 'concepto');
  if (!ref) return { field: 'concepto', reference: '—', status: 'sin_respaldo', evidence: [], differences: [] };

  const key = (f: ExtractedField) => normalizeText(f.canonical ?? f.value);
  const target = key(ref);
  const differences: string[] = [];
  const items = docs.flatMap((doc) => {
    const f = fieldOf(doc, 'concepto');
    if (!f) {
      differences.push(`${doc.title} no muestra el servicio`);
      return [];
    }
    const matches = key(f) === target;
    if (!matches) differences.push(`${doc.title}: "${f.value}" no se relaciona con el servicio de la cuenta de cobro`);
    return [evidence(doc, f, matches)];
  });

  // Unrelated concepts need review first; a missing concept means no support in these files.
  const unrelated = items.some((e) => !e.matches);
  const missing = items.length < docs.length;
  const status: BackingStatus = unrelated ? 'revisar' : missing ? 'sin_respaldo' : 'coincide';
  return {
    field: 'concepto',
    reference: ref.value,
    status,
    evidence: items,
    differences,
    relatedConcept: status === 'coincide' ? ref.canonical : undefined,
  };
}

/**
 * Builds the backing map for the three documents of a payment: one row per field, in a fixed order.
 * The cuenta de cobro is the declared reference. Comparisons are exact; no AI decides a status.
 */
export function buildBackingMap(docs: CaseDocument[]): BackingRow[] {
  const ordered = sorted(docs);
  return [payerRow(ordered), amountRow(ordered), dateRow(ordered), conceptRow(ordered)];
}
