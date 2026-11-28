import { describe, expect, it } from 'vitest';
import { buildBackingMap } from './backingMap';
import { parseMoney, formatMoney } from './money';
import type { CaseDocument, DeclaredPayment, ExtractedField, FieldKey } from './types';

const declared: DeclaredPayment = {
  pagador: 'Northwind Studio LLC',
  monto: { cents: 180000, currency: 'USD' },
  fecha: '2026-03-03',
  concepto: 'diseño de marca',
};

function field(key: FieldKey, value: string, canonical?: string): ExtractedField {
  return { key, value, canonical, fragment: { start: 0, end: value.length }, corrected: false };
}

function doc(id: string, kind: CaseDocument['kind'], fields: ExtractedField[], intermediary?: string): CaseDocument {
  return { id, kind, title: id, text: '', fields, intermediary };
}

const factura = doc('factura', 'factura', [
  field('pagador', 'Northwind Studio, LLC'),
  field('monto', 'USD 1.800,00'),
  field('fecha', '2026-03-03'),
  field('concepto', 'Branding y diseño de identidad', 'diseño de marca'),
]);

const contrato = doc('contrato', 'contrato', [
  field('pagador', 'NORTHWIND STUDIO LLC'),
  field('concepto', 'Servicios de diseño de marca', 'diseño de marca'),
]);

describe('money', () => {
  it('parses Spanish and English formats into exact cents', () => {
    expect(parseMoney('USD 1.800,00')).toEqual({ cents: 180000, currency: 'USD' });
    expect(parseMoney('US$ 1,765.00')).toEqual({ cents: 176500, currency: 'USD' });
    expect(parseMoney('1800 USD')).toEqual({ cents: 180000, currency: 'USD' });
  });

  it('returns null for unreadable amounts', () => {
    expect(parseMoney('mil ochocientos')).toBeNull();
  });

  it('formats in Spanish style', () => {
    expect(formatMoney({ cents: 176500, currency: 'USD' })).toBe('USD 1.765,00');
  });
});

describe('buildBackingMap', () => {
  it('marks every field as matching when documents agree', () => {
    const comprobante = doc('comprobante', 'comprobante', [
      field('pagador', 'Northwind Studio LLC'),
      field('monto', 'USD 1.800,00'),
      field('fecha', '2026-03-03'),
    ]);
    const rows = buildBackingMap(declared, [factura, contrato, comprobante]);
    expect(rows.map((r) => r.status)).toEqual(['coincide', 'coincide', 'coincide', 'coincide']);
  });

  it('shows the payment chain when a platform pays on behalf of the client', () => {
    const comprobante = doc(
      'comprobante',
      'comprobante',
      [field('pagador', 'Northwind Studio LLC'), field('monto', 'USD 1.800,00'), field('fecha', '2026-03-03')],
      'Payoneer',
    );
    const pagador = buildBackingMap(declared, [factura, contrato, comprobante])[0];
    expect(pagador.status).toBe('coincide');
    expect(pagador.chain).toEqual(['Northwind Studio LLC', 'Payoneer', 'belo']);
  });

  it('asks to review when the receipt only names the platform', () => {
    const comprobante = doc(
      'comprobante',
      'comprobante',
      [field('pagador', 'Payoneer Inc.'), field('monto', 'USD 1.800,00'), field('fecha', '2026-03-03')],
      'Payoneer',
    );
    const pagador = buildBackingMap(declared, [factura, contrato, comprobante])[0];
    expect(pagador.status).toBe('revisar');
    expect(pagador.suggestions).toEqual(['pago_via_intermediario']);
    expect(pagador.chain).toEqual(['Northwind Studio LLC', 'Payoneer', 'belo']);
  });

  it('flags a smaller received amount with the exact difference and fee suggestion', () => {
    const comprobante = doc('comprobante', 'comprobante', [
      field('pagador', 'Northwind Studio LLC'),
      field('monto', 'USD 1.765,00'),
      field('fecha', '2026-03-03'),
    ], 'Payoneer');
    const monto = buildBackingMap(declared, [factura, contrato, comprobante])[1];
    expect(monto.status).toBe('revisar');
    expect(monto.difference).toBe('USD 35,00 menos de lo facturado');
    expect(monto.suggestions).toEqual(['comision_intermediario', 'pago_parcial']);
  });

  it('never treats an amount one cent off as matching', () => {
    const comprobante = doc('comprobante', 'comprobante', [field('monto', 'USD 1.799,99')]);
    const monto = buildBackingMap(declared, [factura, comprobante])[1];
    expect(monto.status).toBe('revisar');
  });

  it('suggests currency conversion when currencies differ', () => {
    const comprobante = doc('comprobante', 'comprobante', [field('monto', 'EUR 1.650,00')]);
    const monto = buildBackingMap(declared, [factura, comprobante])[1];
    expect(monto.status).toBe('revisar');
    expect(monto.suggestions).toEqual(['conversion_moneda']);
  });

  it('suggests crediting time when the receipt date is later', () => {
    const comprobante = doc('comprobante', 'comprobante', [field('fecha', '2026-03-05')]);
    const fecha = buildBackingMap(declared, [factura, comprobante])[2];
    expect(fecha.status).toBe('revisar');
    expect(fecha.difference).toBe('2 días después de la factura');
    expect(fecha.suggestions).toEqual(['plazo_acreditacion']);
  });

  it('suggests an advance payment when the receipt date is earlier', () => {
    const comprobante = doc('comprobante', 'comprobante', [field('fecha', '2026-02-28')]);
    const fecha = buildBackingMap(declared, [factura, comprobante])[2];
    expect(fecha.difference).toBe('3 días antes de la factura');
    expect(fecha.suggestions).toEqual(['anticipo']);
  });

  it('ignores the contract signing date when comparing dates', () => {
    const contratoConFecha = doc('contrato', 'contrato', [field('fecha', '2026-01-10')]);
    const fecha = buildBackingMap(declared, [factura, contratoConFecha])[2];
    expect(fecha.status).toBe('coincide');
    expect(fecha.evidence.map((e) => e.docId)).toEqual(['factura']);
  });

  it('relates concepts written differently through the canonical form', () => {
    const concepto = buildBackingMap(declared, [factura, contrato])[3];
    expect(concepto.status).toBe('coincide');
    expect(concepto.evidence).toHaveLength(2);
  });

  it('marks a field without evidence as unsupported', () => {
    const rows = buildBackingMap(declared, [contrato]);
    expect(rows[1].status).toBe('sin_respaldo');
    expect(rows[2].status).toBe('sin_respaldo');
  });

  it('flags a different payer name', () => {
    const otra = doc('factura', 'factura', [field('pagador', 'Contoso Ltd')]);
    expect(buildBackingMap(declared, [otra])[0].status).toBe('revisar');
  });
});
