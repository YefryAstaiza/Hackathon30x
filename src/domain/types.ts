export type DocKind = 'contrato' | 'factura' | 'comprobante';
export type FieldKey = 'pagador' | 'monto' | 'fecha' | 'concepto';
export type Currency = 'USD' | 'EUR' | 'COP' | 'BRL';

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
  /** Value as read (or as corrected by the person). */
  value: string;
  /** Where the value was read in the original text. Absent when the person added it. */
  fragment?: Fragment;
  /** Canonical concept proposed by the semantic reader (relates differently worded concepts). */
  canonical?: string;
  /** True when a person edited the value. */
  corrected: boolean;
}

/** Payment rails belo publishes rules for. */
export type Rail = 'ach' | 'fednow' | 'wire' | 'payoneer' | 'airtm' | 'sepa' | 'bre_b' | 'pix';

/** Who owns the account the money came from. Chosen by the person. */
export type PayerKind = 'empresa' | 'persona' | 'propia';

export interface CaseDocument {
  id: string;
  kind: DocKind;
  /** File name shown to the person. */
  title: string;
  /** Original file selected in the browser; it is kept only in the current session. */
  attachment?: File;
  /** Browser-local URL used to open the original attachment. */
  attachmentUrl?: string;
  /** Original text (rawSnippet). */
  text: string;
  fields: ExtractedField[];
  /** For receipts paid through a platform: the platform that sent the money. */
  intermediary?: string;
  rail?: Rail;
  payerKind?: PayerKind;
}

export type BackingStatus = 'coincide' | 'revisar' | 'sin_respaldo';

export interface EvidenceItem {
  docId: string;
  docKind: DocKind;
  docTitle: string;
  value: string;
  fragment?: Fragment;
  matches: boolean;
}

export interface BackingRow {
  field: FieldKey;
  /** Reference value, taken from the cuenta de cobro (the declared data). */
  reference: string;
  status: BackingStatus;
  evidence: EvidenceItem[];
  /** Human-readable differences found by the code. */
  differences: string[];
  /** Payment chain, e.g. ["Northwind Digital LLC", "Payoneer", "belo"]. Only for pagador. */
  chain?: string[];
  /** The amount difference equals a fee belo publishes for this rail. Informative: the person decides. */
  feeMatch?: { rail: Rail; fee: string; source: string };
  /** Canonical concept the semantic reader related across documents. Only for concepto. */
  relatedConcept?: string;
}
