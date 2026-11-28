import { describe, expect, it } from 'vitest';
import { buildAlerts } from '../domain/alerts';
import { buildBackingMap } from '../domain/backingMap';
import { exampleFor, loadCase, loadDocument, SYNTHETIC_CASES } from './syntheticCases';
import { SyntheticExtractor } from './syntheticExtractor';

const extractor = new SyntheticExtractor({ delayMs: 0 });
const statusesOf = async (id: string) => {
  const docs = await loadCase(id, extractor);
  return { docs, rows: buildBackingMap(docs), alerts: buildAlerts(docs).map((a) => a.kind) };
};

describe('loading one document at a time', () => {
  it('offers the example file of each kind for a case', () => {
    expect(exampleFor('camila_parcial', 'factura')?.title).toBe('Cuenta_de_Cobro_014_Camila.pdf');
    expect(exampleFor('camila_fraude', 'comprobante')?.title).toBe('Transferencia_Tercero_Desconocido.pdf');
  });

  it('names a photo upload as an image of the same document', async () => {
    const doc = await loadDocument('camila_parcial', 'factura', extractor, 'foto');
    expect(doc.title).toBe('Foto_Cuenta_de_Cobro_014_Camila.jpg');
    expect(doc.fields.find((f) => f.key === 'monto')?.value).toBe('USD $1,600.00');
  });

  it('reads a single document through the extractor', async () => {
    const doc = await loadDocument('camila_bridge', 'comprobante', extractor);
    expect(doc.kind).toBe('comprobante');
    expect(doc.rail).toBe('ach');
    expect(doc.fields.find((f) => f.key === 'monto')?.value).toBe('1,797.00 USDC');
  });
});

describe('synthetic cases', () => {
  it('every reading points to its exact fragment in the original text', async () => {
    for (const c of SYNTHETIC_CASES) {
      for (const doc of await loadCase(c.id, extractor)) {
        for (const f of doc.fields) {
          expect(f.fragment, `${doc.id}/${f.key}`).toBeDefined();
          expect(doc.text.slice(f.fragment!.start, f.fragment!.end).length, `${doc.id}/${f.key}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('camila_parcial: partial payment with the ACH fee, no fraud alert', async () => {
    const { rows, alerts } = await statusesOf('camila_parcial');
    expect(rows.map((r) => r.status)).toEqual(['coincide', 'revisar', 'coincide', 'sin_respaldo']);
    expect(rows[1].feeMatch?.rail).toBe('ach');
    expect(alerts).toEqual([]);
  });

  it('camila_bridge: only the ACH fee differs', async () => {
    const { rows, alerts } = await statusesOf('camila_bridge');
    expect(rows.map((r) => r.status)).toEqual(['coincide', 'revisar', 'coincide', 'coincide']);
    expect(rows[1].feeMatch?.rail).toBe('ach');
    expect(alerts).toEqual([]);
  });

  it('camila_fraude: unknown third party who overpays', async () => {
    const { rows, alerts } = await statusesOf('camila_fraude');
    expect(rows[0].status).toBe('revisar');
    expect(rows[1].status).toBe('revisar');
    expect(alerts).toEqual(['tercero_desconocido', 'sobrepago']);
  });

  it('camila_limpio: everything matches across CO and US formats', async () => {
    const { rows, alerts } = await statusesOf('camila_limpio');
    expect(rows.map((r) => r.status)).toEqual(['coincide', 'coincide', 'coincide', 'coincide']);
    expect(alerts).toEqual([]);
  });
});
