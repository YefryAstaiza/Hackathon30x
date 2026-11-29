import { describe, expect, it } from 'vitest';
import {
  buildQrMatrix,
  buildQrPayloadString,
  calculateQrCreditedUsdtCents,
  formatConciliationReport,
  INITIAL_CHARGE_HISTORY,
} from './clientCharges';

describe('Cobrar a clientes domain (QR & Conciliación)', () => {
  it('calculates net USD₮ credited for QR payments across currencies', () => {
    // 84.000,00 COP -> 20,00 USD₮
    expect(calculateQrCreditedUsdtCents(8400000, 'COP')).toBe(2000);
    // 25,00 USDT -> 25,00 USD₮
    expect(calculateQrCreditedUsdtCents(2500, 'USDT')).toBe(2500);
  });

  it('builds deterministic 13x13 QR matrices with 3 corner finder patterns', () => {
    const payload = buildQrPayloadString('$camila.disena', 8400000, 'COP', 'Asesoría');
    const matrix = buildQrMatrix(payload);
    expect(matrix).toHaveLength(13);
    expect(matrix[0][0]).toBe(true);
    expect(matrix[0][12]).toBe(true);
    expect(matrix[12][0]).toBe(true);
    expect(matrix[6][6]).toBe(true);
  });

  it('generates structured conciliation reports summing all verified charges', () => {
    const report = formatConciliationReport(INITIAL_CHARGE_HISTORY);
    expect(report).toContain('$camila.disena');
    expect(report).toContain('550,00 USD₮');
    expect(report).toContain('Northwind Studio LLC');
  });
});
