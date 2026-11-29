import { describe, expect, it } from 'vitest';
import { buildBackingMap } from './backingMap';
import { buildSupportNote } from './supportCase';
import { testDoc } from './testDocs';

const docs = [
  testDoc('contrato', { pagador: 'Northwind Digital LLC', monto: 'USD 1,800.00', fecha: '2026-10-01', concepto: 'UX' }, { title: 'Contractor_Agreement.pdf' }),
  testDoc('factura', { pagador: 'Northwind Digital LLC', monto: 'USD 1.600,00', fecha: '2026-10-24', concepto: 'UX' }, { title: 'Cuenta_de_Cobro_014.pdf' }),
  testDoc('comprobante', { pagador: 'Northwind Digital LLC', monto: 'USD 1,597.00', fecha: '2026-10-25' }, { title: 'Voucher_ACH.pdf', rail: 'ach' }),
];
const rows = buildBackingMap(docs);
const note = buildSupportNote({ docs, rows, clarifications: { monto: 'monto_parcial', concepto: 'concepto_memo' } });

describe('buildSupportNote', () => {
  it('lists the three files and the rail', () => {
    expect(note).toContain('- Contrato: Contractor_Agreement.pdf');
    expect(note).toContain('- Cuenta de cobro: Cuenta_de_Cobro_014.pdf');
    expect(note).toContain('- Comprobante: Voucher_ACH.pdf (riel: ACH)');
  });

  it('states each field with its status and evidence', () => {
    expect(note).toContain('- Pagador: Coincide — Northwind Digital LLC');
    expect(note).toContain('- Monto: Revisar diferencia — Contractor_Agreement.pdf: USD 200,00 más que la cuenta de cobro');
    expect(note).toContain('coincide con la comisión publicada de ACH');
    expect(note).toContain('- Fecha y secuencia: Coincide — 2026-10-01 → 2026-10-24 → 2026-10-25');
    expect(note).toContain('- Servicio prestado: Sin respaldo en estos archivos — Voucher_ACH.pdf no muestra el servicio');
  });

  it('includes the clarification the person chose', () => {
    expect(note).toContain('  Aclaración: Pago parcial o anticipo');
    expect(note).toContain('  Aclaración: El comprobante no muestra el campo Memo');
  });

  it('clarifies that real attachments are not extracted automatically', () => {
    const docsWithAttachment = docs.map((doc, index) => ({
      ...doc,
      fields: [],
      ...(index === 0 ? { attachment: new File([], 'real.pdf', { type: 'application/pdf' }) } : {}),
    }));
    const result = buildSupportNote({
      docs: docsWithAttachment,
      rows: buildBackingMap(docsWithAttachment),
      clarifications: {},
    });

    expect(result).toContain('el contenido de los archivos reales no se extrajo automáticamente');
    expect(result).toContain('adjunta los archivos por separado');
    expect(result).toContain('datos pendientes de ingresar; los archivos reales no se leyeron automáticamente');
  });

  it('never uses forbidden approval language', () => {
    expect(note.toLowerCase()).not.toMatch(/aprobad|válid|valid|probabilidad/);
  });
});
