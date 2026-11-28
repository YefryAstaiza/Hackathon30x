import { describe, expect, it } from 'vitest';
import { buildBackingMap } from './backingMap';
import { parseMoney } from './money';
import { publishedFee } from './rails';
import type { CaseDocument, DeclaredPayment, ExtractedField, FieldKey } from './types';

const declared: DeclaredPayment = {
  pagador: 'Northwind Studio LLC',
  monto: { cents: 180000, currency: 'USD' },
  fecha: '2026-03-03',
  concepto: 'diseño de marca',
};

const f = (key: FieldKey, value: string): ExtractedField => ({ key, value, fragment: { start: 0, end: 1 }, corrected: false });
const receipt = (amount: string, extra: Partial<CaseDocument> = {}): CaseDocument => ({
  id: 'c', kind: 'comprobante', title: 'Comprobante', text: '', fields: [f('monto', amount)], ...extra,
});

describe('USDC credits', () => {
  it('reads USDC as dollars, as belo credits USD deposits in USDC', () => {
    expect(parseMoney('1.797,00 USDC')).toEqual({ cents: 179700, currency: 'USD' });
  });
});

describe('publishedFee', () => {
  it('applies the fixed ACH, FedNow and Wire fees', () => {
    expect(publishedFee(declared.monto, 'ach')).toEqual({ cents: 300, currency: 'USD' });
    expect(publishedFee(declared.monto, 'fednow')).toEqual({ cents: 300, currency: 'USD' });
    expect(publishedFee(declared.monto, 'wire')).toEqual({ cents: 2000, currency: 'USD' });
  });

  it('applies the 4% Payoneer withdrawal fee', () => {
    expect(publishedFee(declared.monto, 'payoneer')).toEqual({ cents: 7200, currency: 'USD' });
  });

  it('has no published fee for rails without one', () => {
    expect(publishedFee(declared.monto, 'sepa')).toBeNull();
  });
});

describe('amount difference explained by a published fee', () => {
  it('says the difference matches the ACH fee but leaves the decision to the person', () => {
    const monto = buildBackingMap(declared, [receipt('1.797,00 USDC', { rail: 'ach' })])[1];
    expect(monto.status).toBe('revisar');
    expect(monto.difference).toBe('USD 3,00 menos de lo facturado — coincide con la comisión publicada de ACH (USD 3,00)');
    expect(monto.feeMatch?.rail).toBe('ach');
    expect(monto.suggestions[0]).toBe('comision_intermediario');
  });

  it('recognizes the Payoneer withdrawal fee', () => {
    const monto = buildBackingMap(declared, [receipt('1.728,00 USDC', { rail: 'payoneer', intermediary: 'Payoneer' })])[1];
    expect(monto.feeMatch?.rail).toBe('payoneer');
  });

  it('does not claim a fee match when the numbers do not add up exactly', () => {
    const monto = buildBackingMap(declared, [receipt('1.796,99 USDC', { rail: 'ach' })])[1];
    expect(monto.feeMatch).toBeUndefined();
    expect(monto.difference).toBe('USD 3,01 menos de lo facturado');
  });
});
