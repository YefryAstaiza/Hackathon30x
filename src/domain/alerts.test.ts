import { describe, expect, it } from 'vitest';
import { buildAlerts } from './alerts';
import { testDoc } from './testDocs';

const contrato = testDoc('contrato', { pagador: 'Northwind Digital LLC', monto: 'USD 1,800.00' });
const factura = testDoc('factura', { pagador: 'Northwind Digital LLC', monto: 'USD 1.800,00' });
const kinds = (comprobante: ReturnType<typeof testDoc>) => buildAlerts([contrato, factura, comprobante]).map((a) => a.kind);

describe('buildAlerts', () => {
  it('stays silent when the client pays the invoice minus a fee', () => {
    expect(kinds(testDoc('comprobante', { pagador: 'NORTHWIND DIGITAL LLC', monto: 'USD 1,797.00' }, { rail: 'ach', payerKind: 'empresa' }))).toEqual([]);
  });

  it('stays silent when the payer is the known platform', () => {
    expect(kinds(testDoc('comprobante', { pagador: 'Payoneer Inc.', monto: '1,728.00 USDC' }, { intermediary: 'Payoneer', rail: 'payoneer' }))).toEqual([]);
  });

  it('warns about an unknown third party on the payer row', () => {
    const alerts = buildAlerts([contrato, factura, testDoc('comprobante', { pagador: 'Carlos Alberto Méndez', monto: 'USD 1,800.00' }, { rail: 'ach' })]);
    expect(alerts.map((a) => [a.kind, a.field])).toEqual([['tercero_desconocido', 'pagador']]);
    expect(alerts[0].text).toContain('puede ser una estafa');
  });

  it('warns about an overpayment on the amount row', () => {
    const alerts = buildAlerts([contrato, factura, testDoc('comprobante', { pagador: 'Northwind Digital LLC', monto: 'USD 2,400.00' }, { rail: 'ach' })]);
    expect(alerts.map((a) => [a.kind, a.field])).toEqual([['sobrepago', 'monto']]);
    expect(alerts[0].text).toContain('devolver la diferencia');
  });

  it('raises both alerts for an unknown third party who overpays', () => {
    expect(kinds(testDoc('comprobante', { pagador: 'Carlos Alberto Méndez (Cuenta Personal)', monto: 'USD 2,400.00' }, { rail: 'ach', payerKind: 'persona' })))
      .toEqual(['tercero_desconocido', 'sobrepago']);
  });

  it('informs the 4.000 USD cap only for individuals on USD rails', () => {
    const big = (payerKind: 'persona' | 'empresa') =>
      testDoc('comprobante', { pagador: 'Northwind Digital LLC', monto: 'USD 4,500.00' }, { rail: 'ach', payerKind });
    expect(kinds(big('persona'))).toContain('tope_terceros_usd');
    expect(kinds(big('empresa'))).not.toContain('tope_terceros_usd');
  });

  it('informs that SEPA transfers from individuals are returned', () => {
    expect(kinds(testDoc('comprobante', { pagador: 'Northwind Digital LLC', monto: 'EUR 1.650,00' }, { rail: 'sepa', payerKind: 'persona' }))).toContain('sepa_terceros');
    expect(kinds(testDoc('comprobante', { pagador: 'Northwind Digital LLC', monto: 'EUR 1.650,00' }, { rail: 'sepa', payerKind: 'empresa' }))).not.toContain('sepa_terceros');
  });

  it('never suggests splitting a payment or states fraud as a fact', () => {
    const text = buildAlerts([contrato, factura, testDoc('comprobante', { pagador: 'Carlos Méndez', monto: 'USD 4,500.00' }, { rail: 'ach', payerKind: 'persona' })])
      .map((a) => a.text).join(' ').toLowerCase();
    expect(text).not.toMatch(/divid|fraccion|varios pagos|es una estafa/);
  });
});
