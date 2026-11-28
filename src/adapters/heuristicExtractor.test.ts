import { describe, expect, it } from 'vitest';
import type { FieldKey } from '../domain/types';
import { detectRail, HeuristicExtractor } from './heuristicExtractor';
import { SYNTHETIC_DOCS } from './syntheticDocs';

const extractor = new HeuristicExtractor({ delayMs: 0 });

async function read(id: string) {
  const doc = SYNTHETIC_DOCS.find((d) => d.id === id)!;
  const fields = await extractor.extract(doc);
  const get = (key: FieldKey) => fields.find((f) => f.key === key);
  return { doc, fields, get };
}

describe('HeuristicExtractor on the bundled synthetic documents', () => {
  it('reads the invoice', async () => {
    const { get } = await read('factura-0042');
    expect(get('pagador')?.value).toBe('Northwind Studio, LLC');
    expect(get('fecha')?.value).toBe('2026-03-03');
    expect(get('monto')?.value).toBe('USD 1.800,00');
    expect(get('concepto')?.canonical).toBe('diseño de marca');
  });

  it('reads the bilingual contract', async () => {
    const { get } = await read('contrato-nw');
    expect(get('pagador')?.value).toBe('NORTHWIND STUDIOS LLC');
    expect(get('fecha')?.value).toBe('2026-01-10');
    expect(get('monto')?.value).toBe('USD 1.800,00');
    expect(get('concepto')?.canonical).toBe('diseño de marca');
  });

  it('reads the credited amount, not the gross one, from receipts', async () => {
    expect((await read('comprobante-payoneer')).get('monto')?.value).toBe('1.728,00 USDC');
    expect((await read('comprobante-ach')).get('monto')?.value).toBe('1.797,00 USDC');
  });

  it('reads the payer from receipts', async () => {
    expect((await read('comprobante-payoneer')).get('pagador')?.value).toBe('Northwind Studio LLC');
    expect((await read('comprobante-solo-plataforma')).get('pagador')?.value).toBe('Payoneer Inc.');
    expect((await read('comprobante-tercero')).get('pagador')?.value).toBe('John Miller');
  });

  it('points every value to its exact fragment', async () => {
    for (const doc of SYNTHETIC_DOCS) {
      for (const f of await extractor.extract(doc)) {
        const slice = doc.text.slice(f.fragment.start, f.fragment.end);
        expect(slice.length, `${doc.id}/${f.key}`).toBeGreaterThan(0);
        if (f.key !== 'fecha') expect(slice, `${doc.id}/${f.key}`).toBe(f.value);
      }
    }
  });
});

describe('HeuristicExtractor on a pasted document', () => {
  it('reads Spanish long dates and English dates', async () => {
    const es = await extractor.extract({ id: 'x', kind: 'factura', title: 'x', text: 'Fecha: 5 de marzo de 2026\nTotal: USD 950,00' });
    expect(es.find((f) => f.key === 'fecha')?.value).toBe('2026-03-05');
    const en = await extractor.extract({ id: 'y', kind: 'comprobante', title: 'y', text: 'Date: April 12, 2026\nNet amount credited: US$ 940.00' });
    expect(en.find((f) => f.key === 'fecha')?.value).toBe('2026-04-12');
    expect(en.find((f) => f.key === 'monto')?.value).toBe('US$ 940.00');
  });

  it('returns only the fields it finds', async () => {
    const fields = await extractor.extract({ id: 'z', kind: 'factura', title: 'z', text: 'Hola, esto no es una factura.' });
    expect(fields).toEqual([]);
  });
});

describe('detectRail', () => {
  it('detects the rail from the receipt text', () => {
    expect(detectRail('Transferencia ACH recibida')).toBe('ach');
    expect(detectRail('Origen: retiro desde Payoneer')).toBe('payoneer');
    expect(detectRail('Incoming Wire transfer')).toBe('wire');
    expect(detectRail('Transferencia SEPA')).toBe('sepa');
    expect(detectRail('Pago recibido')).toBeUndefined();
  });
});
