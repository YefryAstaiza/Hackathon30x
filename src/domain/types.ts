export type DocKind = 'factura' | 'contrato' | 'comprobante';
export type FieldKey = 'pagador' | 'monto' | 'fecha' | 'concepto';
export type Currency = 'USD' | 'EUR' | 'COP';

export interface Money {
  /** Integer minor units (cents) to keep comparisons exact. */
  cents: number;
  currency: Currency;
}

/** Exact location of a value inside the original document text. */
export interface Fragment {
  start: number;
  end: number;
}

export interface ExtractedField {
  key: FieldKey;
  /** Raw value as read from the document. */
  value: string;
  fragment: Fragment;
  /** Canonical form proposed by the extractor (AI relates differently worded concepts). */
  canonical?: string;
  /** True when a person edited the value. */
  corrected: boolean;
}

/** Payment rails belo publishes rules for. */
export type Rail = 'ach' | 'fednow' | 'wire' | 'payoneer' | 'sepa' | 'bre_b';

/** Who owns the account the money came from. Human-correctable. */
export type PayerKind = 'empresa' | 'persona' | 'propia';

export interface CaseDocument {
  id: string;
  kind: DocKind;
  title: string;
  text: string;
  fields: ExtractedField[];
  /** For receipts paid through a platform: the platform that sent the money. */
  intermediary?: string;
  /** For receipts: the rail the money arrived through. */
  rail?: Rail;
  payerKind?: PayerKind;
}

export interface DeclaredPayment {
  pagador: string;
  monto: Money;
  /** ISO date (YYYY-MM-DD) of the invoice. */
  fecha: string;
  concepto: string;
}

export type BackingStatus = 'coincide' | 'revisar' | 'sin_respaldo';

export type ExplanationKind =
  | 'comision_intermediario'
  | 'conversion_moneda'
  | 'plazo_acreditacion'
  | 'anticipo'
  | 'pago_parcial'
  | 'pago_via_intermediario';

export interface EvidenceItem {
  docId: string;
  docKind: DocKind;
  docTitle: string;
  value: string;
  fragment: Fragment;
  matches: boolean;
}

export interface BackingRow {
  field: FieldKey;
  declared: string;
  status: BackingStatus;
  evidence: EvidenceItem[];
  /** Payment chain, e.g. ["Northwind Studio", "Payoneer", "belo"]. Only for pagador. */
  chain?: string[];
  /** Human-readable difference, e.g. "USD 35,00 menos". */
  difference?: string;
  /** The difference equals a fee belo publishes for this rail. Informative: the person decides. */
  feeMatch?: { rail: Rail; fee: string; source: string };
  suggestions: ExplanationKind[];
}

export interface UserExplanation {
  kind: ExplanationKind | 'otra';
  text: string;
}
