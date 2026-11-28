import { describe, expect, it } from 'vitest';
import { buildSupportCase } from './supportCase';
import type { BackingRow, DeclaredPayment } from './types';

const declared: DeclaredPayment = {
  pagador: 'Northwind Studio LLC',
  monto: { cents: 180000, currency: 'USD' },
  fecha: '2026-03-03',
  concepto: 'diseño de marca',
};

const rows: BackingRow[] = [
  {
    field: 'pagador', declared: 'Northwind Studio LLC', status: 'coincide', suggestions: [],
    chain: ['Northwind Studio LLC', 'Payoneer', 'belo'],
    evidence: [{ docId: 'f', docKind: 'factura', docTitle: 'Factura FV-0042', value: 'Northwind Studio, LLC', fragment: { start: 0, end: 1 }, matches: true }],
  },
  {
    field: 'monto', declared: 'USD 1.800,00', status: 'revisar', suggestions: ['comision_intermediario'],
    difference: 'USD 35,00 menos de lo facturado',
    evidence: [{ docId: 'c', docKind: 'comprobante', docTitle: 'Comprobante Payoneer', value: 'USD 1.765,00', fragment: { start: 0, end: 1 }, matches: false }],
  },
  { field: 'fecha', declared: '2026-03-03', status: 'coincide', suggestions: [], evidence: [] },
  { field: 'concepto', declared: 'diseño de marca', status: 'sin_respaldo', suggestions: [], evidence: [] },
];

describe('buildSupportCase', () => {
  const text = buildSupportCase({
    declared,
    rows,
    explanations: { monto: { kind: 'comision_intermediario', text: 'Payoneer descontó USD 35 de comisión.' } },
    question: '¿Qué documento adicional necesitan para este cobro?',
  });

  it('lists each declared field with its document', () => {
    expect(text).toContain('Pagador: Northwind Studio LLC');
    expect(text).toContain('Cadena del pago: Northwind Studio LLC → Payoneer → belo');
    expect(text).toContain('Factura FV-0042');
  });

  it('includes the difference and the user explanation', () => {
    expect(text).toContain('USD 35,00 menos de lo facturado');
    expect(text).toContain('Payoneer descontó USD 35 de comisión.');
  });

  it('states openly what has no support', () => {
    expect(text).toContain('Concepto: diseño de marca — no adjunté un documento que lo respalde');
  });

  it('ends with the user question', () => {
    expect(text.trim().endsWith('¿Qué documento adicional necesitan para este cobro?')).toBe(true);
  });

  it('never uses forbidden approval language', () => {
    expect(text.toLowerCase()).not.toMatch(/aprobad|válid|valid/);
  });
});
