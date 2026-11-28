import type { DocumentExtractor, SourceDocument } from '../application/ports';
import type { ExtractedField } from '../domain/types';
import { SYNTHETIC_DOCS } from './syntheticDocs';

/** Simulates AI extraction over the bundled synthetic documents. */
export class SyntheticExtractor implements DocumentExtractor {
  private readonly delayMs: number;

  constructor({ delayMs = 700 }: { delayMs?: number } = {}) {
    this.delayMs = delayMs;
  }

  async extract(doc: SourceDocument): Promise<ExtractedField[]> {
    const source = SYNTHETIC_DOCS.find((d) => d.id === doc.id);
    if (!source) throw new Error(`Documento sintético desconocido: ${doc.id}`);
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));

    return source.readings.map((reading) => {
      const start = source.text.indexOf(reading.snippet);
      if (start < 0) throw new Error(`Fragmento no encontrado en ${doc.id}: ${reading.snippet}`);
      return {
        key: reading.key,
        value: reading.value,
        canonical: reading.canonical,
        fragment: { start, end: start + reading.snippet.length },
        corrected: false,
      };
    });
  }
}
