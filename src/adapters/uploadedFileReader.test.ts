import { describe, expect, it } from 'vitest';
import { buildAlerts } from '../domain/alerts';
import { buildBackingMap } from '../domain/backingMap';
import { SyntheticExtractor } from './syntheticExtractor';
import { parseDocumentVariables, readUploadedDocument } from './uploadedFileReader';

const extractor = new SyntheticExtractor({ delayMs: 0 });
const encoder = new TextEncoder();

/** Builds a valid minimal PDF containing an uncompressed BT..ET text stream. */
function buildMinimalPdfFile(name: string, lines: string[]): File {
  const escapedLines = lines
    .map((line) => `(${line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')}) Tj`)
    .join('\n0 -16 Td\n');
  const contentStream = `BT\n/F1 12 Tf\n50 750 Td\n${escapedLines}\nET`;
  const pdf = [
    '%PDF-1.4',
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R >> endobj',
    `4 0 obj << /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj`,
    '%%EOF',
  ].join('\n');
  return new File([encoder.encode(pdf)], name, { type: 'application/pdf' });
}

/** Builds a valid minimal PNG with an uncompressed UTF-8 iTXt DocumentText chunk. */
function buildMinimalPngFile(name: string, docText: string): File {
  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const keyBytes = encoder.encode('DocumentText');
  const textBytes = encoder.encode(docText);
  // iTXt data: keyword \0 compFlag(0) compMethod(0) langTag("") \0 transKeyword("") \0 text
  const itxtData = new Uint8Array(keyBytes.length + 5 + textBytes.length);
  itxtData.set(keyBytes, 0);
  itxtData.set(textBytes, keyBytes.length + 5);

  function makeChunk(type: string, data: Uint8Array): Uint8Array {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length, false);
    out.set(encoder.encode(type), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, 0, false);
    return out;
  }

  const ihdr = makeChunk('IHDR', new Uint8Array(13));
  const itxt = makeChunk('iTXt', itxtData);
  const iend = makeChunk('IEND', new Uint8Array(0));

  const total = signature.length + ihdr.length + itxt.length + iend.length;
  const png = new Uint8Array(total);
  let offset = 0;
  for (const part of [signature, ihdr, itxt, iend]) {
    png.set(part, offset);
    offset += part.length;
  }
  return new File([png], name, { type: 'image/png' });
}

describe('parseDocumentVariables', () => {
  it('extracts payer, amount, ISO date and canonical concept from an English contract', () => {
    const text = [
      'CONTRACTOR AGREEMENT — Effective date: October 1, 2026.',
      'Section 3. Compensation: Client (Northwind Digital LLC, Austin TX) agrees to pay Contractor (Camila Andrade, Popayán, Colombia) a total fee of USD $1,800.00 for UX/UI Design & Frontend Web Development services.',
    ].join('\n');

    const res = parseDocumentVariables(text, 'contrato');
    expect(res.fields.find((f) => f.key === 'pagador')?.value).toBe('Northwind Digital LLC');
    expect(res.fields.find((f) => f.key === 'monto')?.value).toBe('USD $1,800.00');
    expect(res.fields.find((f) => f.key === 'fecha')?.value).toBe('2026-10-01');
    expect(res.fields.find((f) => f.key === 'concepto')?.canonical).toBe('diseño UX/UI y desarrollo web');
  });

  it('extracts net credited amount, rail, payerKind and omits [EMPTY] memo on ACH voucher', () => {
    const text = [
      'ACH CREDIT RECEIVED — Date: 2026-10-25',
      'Originator: NORTHWIND DIGITAL LLC | Gross Amount Sent: USD $1,600.00 | ACH fee: USD $3.00 | Net credited: USD $1,597.00',
      'Rail: Bridge Ventures Inc. (belo USD account) | Memo/Reference: [EMPTY]',
    ].join('\n');

    const res = parseDocumentVariables(text, 'comprobante');
    expect(res.fields.find((f) => f.key === 'pagador')?.value).toBe('Northwind Digital LLC');
    expect(res.fields.find((f) => f.key === 'monto')?.value).toBe('USD $1,597.00');
    expect(res.fields.find((f) => f.key === 'fecha')?.value).toBe('2026-10-25');
    expect(res.fields.find((f) => f.key === 'concepto')).toBeUndefined();
    expect(res.rail).toBe('ach');
    expect(res.payerKind).toBe('empresa');
  });
});

describe('readUploadedDocument (.pdf and .png)', () => {
  it('reads variables from uploaded PDF files and computes the backing map', async () => {
    const d1 = await readUploadedDocument(
      buildMinimalPdfFile('1_Contractor_Agreement_Northwind_2026.pdf', [
        'CONTRACTOR AGREEMENT - Effective date: October 1, 2026.',
        'Section 3. Compensation: Client (Northwind Digital LLC, Austin TX) agrees to pay a total fee of USD $1,800.00 for UX/UI Design & Frontend Web Development services.',
      ]),
      'contrato',
      'camila_parcial',
      extractor,
      'blob:pdf-1',
    );
    const d2 = await readUploadedDocument(
      buildMinimalPdfFile('2_Cuenta_de_Cobro_014_Camila.pdf', [
        'CUENTA DE COBRO No. 014 - Fecha: 24/10/2026.',
        'NORTHWIND DIGITAL LLC debe a CAMILA ANDRADE la suma de USD $1,600.00 por concepto de: Entregable Sprint 1 y 2 - Diseno UX/UI plataforma web.',
      ]),
      'factura',
      'camila_parcial',
      extractor,
      'blob:pdf-2',
    );
    const d3 = await readUploadedDocument(
      buildMinimalPdfFile('3_Voucher_ACH_Transfer_Bridge.pdf', [
        'ACH CREDIT RECEIVED - Date: 2026-10-25',
        'Originator: NORTHWIND DIGITAL LLC | Gross Amount Sent: USD $1,600.00 | ACH fee: USD $3.00 | Net credited: USD $1,597.00',
        'Memo/Reference: [EMPTY]',
      ]),
      'comprobante',
      'camila_parcial',
      extractor,
      'blob:pdf-3',
    );

    const rows = buildBackingMap([d1, d2, d3]);
    const alerts = buildAlerts([d1, d2, d3]);
    expect(rows.map((r) => r.status)).toEqual(['coincide', 'revisar', 'coincide', 'sin_respaldo']);
    expect(rows[1].feeMatch?.rail).toBe('ach');
    expect(alerts).toEqual([]);
  });

  it('reads UTF-8 iTXt variables from uploaded PNG images and computes the backing map', async () => {
    const p1 = await readUploadedDocument(
      buildMinimalPngFile(
        '1_Contractor_Agreement_Northwind_2026.png',
        'CONTRACTOR AGREEMENT — Effective date: October 1, 2026.\nClient (Northwind Digital LLC, Austin TX) agrees to pay a total fee of USD $1,800.00 for UX/UI Design & Frontend Web Development services.',
      ),
      'contrato',
      'camila_parcial',
      extractor,
      'blob:png-1',
    );
    const p2 = await readUploadedDocument(
      buildMinimalPngFile(
        '2_Cuenta_de_Cobro_014_Camila.png',
        'CUENTA DE COBRO No. 014 — Ciudad: Popayán, Cauca. Fecha: 24/10/2026.\nNORTHWIND DIGITAL LLC debe a CAMILA ANDRADE la suma de USD $1,600.00 por concepto de: Entregable Sprint 1 y 2 - Diseño UX/UI plataforma web.',
      ),
      'factura',
      'camila_parcial',
      extractor,
      'blob:png-2',
    );
    const p3 = await readUploadedDocument(
      buildMinimalPngFile(
        '3_Voucher_ACH_Transfer_Bridge.png',
        'ACH CREDIT RECEIVED — Date: 2026-10-25\nOriginator: NORTHWIND DIGITAL LLC | Gross Amount Sent: USD $1,600.00 | ACH fee: USD $3.00 | Net credited: USD $1,597.00\nMemo/Reference: [EMPTY]',
      ),
      'comprobante',
      'camila_parcial',
      extractor,
      'blob:png-3',
    );

    const rows = buildBackingMap([p1, p2, p3]);
    expect(rows.map((r) => r.status)).toEqual(['coincide', 'revisar', 'coincide', 'sin_respaldo']);
    expect(rows[1].feeMatch?.rail).toBe('ach');
  });
});
