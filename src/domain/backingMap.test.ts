import { describe, expect, it } from 'vitest';
import { buildBackingMap } from './backingMap';
import { formatMoney, parseMoney } from './money';
import { testDoc } from './testDocs';

const CONCEPT = { concepto: 'Diseño UX/UI' };
const contrato = (extra = {}) =>
  testDoc('contrato', { pagador: 'Northwind Digital LLC', monto: 'USD 1,800.00', fecha: '2026-10-01', ...CONCEPT, ...extra });
const factura = (extra = {}) =>
  testDoc('factura', { pagador: 'NORTHWIND DIGITAL LLC', monto: 'USD 1.800,00', fecha: '2026-10-24', ...CONCEPT, ...extra });
const row = (docs: Parameters<typeof buildBackingMap>[0], i: number) => buildBackingMap(docs)[i];

describe('money', () => {
  it('parses Spanish, English and USDC formats into exact cents', () => {
    expect(parseMoney('USD 1.800,00')).toEqual({ cents: 180000, currency: 'USD' });
    expect(parseMoney('USD $1,800.00')).toEqual({ cents: 180000, currency: 'USD' });
    expect(parseMoney('1,797.00 USDC')).toEqual({ cents: 179700, currency: 'USD' });
    expect(parseMoney('mil ochocientos')).toBeNull();
  });

  it('formats in Spanish style', () => {
    expect(formatMoney({ cents: 159700, currency: 'USD' })).toBe('USD 1.597,00');
  });
});

describe('buildBackingMap — the cuenta de cobro is the declared reference', () => {
  it('marks every field as matching when the three documents agree', () => {
    const comprobante = testDoc('comprobante', { pagador: 'Northwind Digital, LLC', monto: 'USD 1,800.00', fecha: '2026-10-25', ...CONCEPT });
    const rows = buildBackingMap([contrato(), factura(), comprobante]);
    expect(rows.map((r) => r.status)).toEqual(['coincide', 'coincide', 'coincide', 'coincide']);
    expect(rows[0].reference).toBe('NORTHWIND DIGITAL LLC');
  });

  describe('pagador', () => {
    it('flags a sender different from the client', () => {
      const comprobante = testDoc('comprobante', { pagador: 'Carlos Alberto Méndez', monto: 'USD 1,800.00', fecha: '2026-10-25' });
      const pagador = row([contrato(), factura(), comprobante], 0);
      expect(pagador.status).toBe('revisar');
      expect(pagador.differences[0]).toContain('Carlos Alberto Méndez');
    });

    it('shows the payment chain when a platform pays on behalf of the client', () => {
      const comprobante = testDoc('comprobante', { pagador: 'Payoneer Inc.' }, { intermediary: 'Payoneer', rail: 'payoneer' });
      const pagador = row([contrato(), factura(), comprobante], 0);
      expect(pagador.status).toBe('revisar');
      expect(pagador.chain).toEqual(['NORTHWIND DIGITAL LLC', 'Payoneer', 'belo']);
      expect(pagador.differences[0]).toContain('plataforma intermediaria');
    });
  });

  describe('monto', () => {
    it('reports the contract difference and the published ACH fee on the receipt', () => {
      const facturaParcial = factura({ monto: 'USD 1.600,00' });
      const comprobante = testDoc('comprobante', { monto: 'USD 1,597.00' }, { rail: 'ach' });
      const monto = row([contrato(), facturaParcial, comprobante], 1);
      expect(monto.status).toBe('revisar');
      expect(monto.differences).toEqual([
        'contrato.pdf: USD 200,00 más que la cuenta de cobro',
        'comprobante.pdf: USD 3,00 menos que la cuenta de cobro — coincide con la comisión publicada de ACH (USD 3,00)',
      ]);
      expect(monto.feeMatch?.rail).toBe('ach');
    });

    it('recognizes the Wire and Payoneer fees exactly', () => {
      const wire = testDoc('comprobante', { monto: 'USD 1,780.00' }, { rail: 'wire' });
      expect(row([factura(), wire], 1).feeMatch?.rail).toBe('wire');
      const payoneer = testDoc('comprobante', { monto: '1,728.00 USDC' }, { rail: 'payoneer' });
      expect(row([factura(), payoneer], 1).feeMatch?.rail).toBe('payoneer');
    });

    it('never claims a fee match when one cent is off', () => {
      const comprobante = testDoc('comprobante', { monto: 'USD 1,796.99' }, { rail: 'ach' });
      const monto = row([factura(), comprobante], 1);
      expect(monto.feeMatch).toBeUndefined();
      expect(monto.status).toBe('revisar');
    });

    it('explains a currency difference', () => {
      const comprobante = testDoc('comprobante', { monto: 'EUR 1.650,00' }, { rail: 'sepa' });
      expect(row([factura(), comprobante], 1).differences[0]).toContain('llegó en EUR');
    });
  });

  describe('fecha y secuencia', () => {
    it('matches when contract ≤ cuenta de cobro ≤ payment', () => {
      const comprobante = testDoc('comprobante', { fecha: '2026-10-28' });
      expect(row([contrato(), factura(), comprobante], 2).status).toBe('coincide');
    });

    it('flags a payment before the cuenta de cobro', () => {
      const comprobante = testDoc('comprobante', { fecha: '2026-10-20' });
      const fecha = row([contrato(), factura(), comprobante], 2);
      expect(fecha.status).toBe('revisar');
      expect(fecha.differences).toEqual(['El pago (2026-10-20) es anterior a la cuenta de cobro (2026-10-24)']);
    });

    it('flags a missing date', () => {
      const comprobante = testDoc('comprobante', { fecha: '' });
      const fecha = row([contrato(), factura(), comprobante], 2);
      expect(fecha.status).toBe('revisar');
      expect(fecha.differences).toEqual(['Falta la fecha en comprobante.pdf']);
    });
  });

  describe('servicio prestado', () => {
    it('matches only when the semantic reader relates all three concepts', () => {
      const docs = [
        contrato({ concepto: 'UX/UI Design & Frontend services' }),
        factura({ concepto: 'Sprint 1 y 2 - Diseño UX/UI' }),
        testDoc('comprobante', { concepto: 'Contractor UI Design' }),
      ].map((d) => ({ ...d, fields: d.fields.map((f) => (f.key === 'concepto' ? { ...f, canonical: 'diseño UX/UI y desarrollo web' } : f)) }));
      const concepto = row(docs, 3);
      expect(concepto.status).toBe('coincide');
      expect(concepto.relatedConcept).toBe('diseño UX/UI y desarrollo web');
    });

    it('does not match unrelated concepts just because they are not empty', () => {
      const comprobante = testDoc('comprobante', { concepto: 'Payroll bonus' });
      expect(row([contrato(), factura(), comprobante], 3).status).toBe('revisar');
    });

    it('is unsupported when one document has no concept', () => {
      const comprobante = testDoc('comprobante', { concepto: '' });
      const concepto = row([contrato(), factura(), comprobante], 3);
      expect(concepto.status).toBe('sin_respaldo');
      expect(concepto.differences).toEqual(['comprobante.pdf no muestra el servicio']);
    });
  });

  it('marks fields as unsupported when there is no evidence at all', () => {
    const rows = buildBackingMap([testDoc('comprobante', {})]);
    expect(rows.every((r) => r.status === 'sin_respaldo')).toBe(true);
  });
});
