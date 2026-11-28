import { describe, expect, it } from 'vitest';
import type { CaseDocument } from '../domain/types';
import { editDocument, toEditValues } from './editDocument';

const doc: CaseDocument = {
  id: 'c',
  kind: 'comprobante',
  title: 'c.pdf',
  text: 'Originator: NORTHWIND | USD $1,597.00 | 2026-10-25',
  rail: 'ach',
  payerKind: 'empresa',
  fields: [
    { key: 'pagador', value: 'Northwind Digital LLC', fragment: { start: 12, end: 21 }, corrected: false },
    { key: 'monto', value: 'USD $1,597.00', fragment: { start: 24, end: 37 }, corrected: false },
    { key: 'fecha', value: '2026-10-25', fragment: { start: 40, end: 50 }, corrected: false },
  ],
};
const relate = (v: string) => (v.toLowerCase().includes('ux') ? 'diseño UX/UI y desarrollo web' : undefined);

describe('editDocument', () => {
  it('prefills plain values for the form', () => {
    expect(toEditValues(doc)).toEqual({ pagador: 'Northwind Digital LLC', monto: '1597.00', fecha: '2026-10-25', concepto: '', rail: 'ach', payerKind: 'empresa' });
  });

  it('keeps untouched fields as read, including the same amount written differently', () => {
    const edited = editDocument(doc, { ...toEditValues(doc), monto: '1597' }, relate);
    expect(edited.fields).toEqual(doc.fields);
  });

  it('marks edited values as corrected and keeps the original fragment', () => {
    const edited = editDocument(doc, { ...toEditValues(doc), monto: '2400' }, relate);
    expect(edited.fields.find((f) => f.key === 'monto')).toEqual({ key: 'monto', value: 'USD 2400.00', fragment: { start: 24, end: 37 }, corrected: true });
  });

  it('relates a new concept through the semantic reader', () => {
    const edited = editDocument(doc, { ...toEditValues(doc), concepto: 'UX review' }, relate);
    expect(edited.fields.find((f) => f.key === 'concepto')).toMatchObject({ value: 'UX review', canonical: 'diseño UX/UI y desarrollo web', corrected: true });
  });

  it('removes a field the person empties', () => {
    const edited = editDocument(doc, { ...toEditValues(doc), pagador: '' }, relate);
    expect(edited.fields.some((f) => f.key === 'pagador')).toBe(false);
  });

  it('updates the rail, the payer kind and the platform', () => {
    const edited = editDocument(doc, { ...toEditValues(doc), rail: 'payoneer', payerKind: 'persona' }, relate);
    expect([edited.rail, edited.payerKind, edited.intermediary]).toEqual(['payoneer', 'persona', 'Payoneer']);
  });
});
