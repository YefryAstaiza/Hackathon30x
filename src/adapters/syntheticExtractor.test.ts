import { describe, expect, it } from 'vitest';
import { SYNTHETIC_DOCS } from './syntheticDocs';
import { SyntheticExtractor } from './syntheticExtractor';

describe('SyntheticExtractor', () => {
  const extractor = new SyntheticExtractor({ delayMs: 0 });

  it('points every reading to its exact fragment in the original text', async () => {
    for (const doc of SYNTHETIC_DOCS) {
      const fields = await extractor.extract(doc);
      expect(fields.length).toBeGreaterThan(0);
      for (const f of fields) {
        const slice = doc.text.slice(f.fragment.start, f.fragment.end);
        expect(slice.length, `${doc.id}/${f.key}`).toBeGreaterThan(0);
        expect(doc.text.indexOf(slice), `${doc.id}/${f.key}`).toBe(f.fragment.start);
      }
    }
  });

  it('returns dates in ISO format so code can compare them exactly', async () => {
    for (const doc of SYNTHETIC_DOCS) {
      const fecha = (await extractor.extract(doc)).find((f) => f.key === 'fecha');
      if (fecha) expect(fecha.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('fails loudly for documents it does not know', async () => {
    await expect(
      extractor.extract({ id: 'x', kind: 'factura', title: 'x', text: 'x' }),
    ).rejects.toThrow('x');
  });
});
