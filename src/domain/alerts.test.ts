import { describe, expect, it } from 'vitest';
import { buildAlerts } from './alerts';
import type { CaseDocument, DeclaredPayment, ExtractedField, FieldKey } from './types';

const declared: DeclaredPayment = {
  pagador: 'Northwind Studio LLC',
  monto: { cents: 180000, currency: 'USD' },
  fecha: '2026-03-03',
  concepto: 'diseño de marca',
};

const f = (key: FieldKey, value: string): ExtractedField => ({ key, value, fragment: { start: 0, end: 1 }, corrected: false });
const receipt = (payer: string, amount: string, extra: Partial<CaseDocument> = {}): CaseDocument => ({
  id: 'c', kind: 'comprobante', title: 'Comprobante', text: '', fields: [f('pagador', payer), f('monto', amount)], ...extra,
});
const kinds = (docs: CaseDocument[], d = declared) => buildAlerts(d, docs).map((a) => a.kind);

describe('buildAlerts', () => {
  it('stays silent when the client pays the invoiced amount minus a fee', () => {
    expect(kinds([receipt('Northwind Studio LLC', '1.797,00 USDC', { rail: 'ach', payerKind: 'empresa' })])).toEqual([]);
  });

  it('stays silent when the payer is the known platform', () => {
    expect(kinds([receipt('Payoneer Inc.', '1.728,00 USDC', { intermediary: 'Payoneer', rail: 'payoneer' })])).toEqual([]);
  });

  it('warns about possible triangulation when an unknown third party pays', () => {
    const alerts = buildAlerts(declared, [receipt('John Miller', '1.797,00 USDC', { rail: 'ach', payerKind: 'persona' })]);
    expect(alerts.map((a) => a.kind)).toEqual(['posible_triangulacion']);
    expect(alerts[0].field).toBe('pagador');
    expect(alerts[0].text).toContain('puede ser una estafa');
  });

  it('warns about possible triangulation when more than invoiced arrives', () => {
    const alerts = buildAlerts(declared, [receipt('Northwind Studio LLC', '2.297,00 USDC', { rail: 'ach' })]);
    expect(alerts.map((a) => [a.kind, a.field])).toEqual([['posible_triangulacion', 'monto']]);
  });

  it('informs the third-party cap only for individuals above 4.000 USD on USD rails', () => {
    const big = { ...declared, monto: { cents: 450000, currency: 'USD' as const } };
    expect(kinds([receipt('Northwind Studio LLC', '4.497,00 USDC', { rail: 'ach', payerKind: 'persona' })], big)).toContain('tope_terceros_usd');
    expect(kinds([receipt('Northwind Studio LLC', '4.497,00 USDC', { rail: 'ach', payerKind: 'empresa' })], big)).not.toContain('tope_terceros_usd');
    expect(kinds([receipt('Northwind Studio LLC', '1.797,00 USDC', { rail: 'ach', payerKind: 'persona' })])).not.toContain('tope_terceros_usd');
  });

  it('never suggests splitting a payment to stay under a limit', () => {
    const big = { ...declared, monto: { cents: 450000, currency: 'USD' as const } };
    const text = buildAlerts(big, [receipt('Northwind Studio LLC', '4.497,00 USDC', { rail: 'ach', payerKind: 'persona' })])
      .map((a) => a.text).join(' ').toLowerCase();
    expect(text).not.toMatch(/divid|fraccion|partes|varios pagos/);
  });

  it('informs that SEPA transfers from individual third parties are returned', () => {
    expect(kinds([receipt('Northwind Studio LLC', 'EUR 1.650,00', { rail: 'sepa', payerKind: 'persona' })])).toContain('sepa_terceros');
    expect(kinds([receipt('Northwind Studio LLC', 'EUR 1.650,00', { rail: 'sepa', payerKind: 'empresa' })])).not.toContain('sepa_terceros');
  });
});
