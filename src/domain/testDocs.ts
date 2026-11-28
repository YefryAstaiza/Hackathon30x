import type { CaseDocument, DocKind, ExtractedField, FieldKey } from './types';

/** Test helper: builds a document from plain field values. Empty strings are omitted. */
export function testDoc(kind: DocKind, values: Partial<Record<FieldKey, string>>, extra: Partial<CaseDocument> = {}): CaseDocument {
  const fields: ExtractedField[] = (Object.entries(values) as Array<[FieldKey, string]>)
    .filter(([, v]) => v !== '')
    .map(([key, value]) => ({ key, value, corrected: false }));
  return { id: kind, kind, title: `${kind}.pdf`, text: '', fields, ...extra };
}
