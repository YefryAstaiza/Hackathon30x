import type { DocumentExtractor, SourceDocument } from '../application/ports';
import type { ExtractedField } from '../domain/types';
import { findSyntheticDoc } from './syntheticCases';

/**
 * Simulates the AI reader over the bundled synthetic documents.
 * In production an AI model would implement the same DocumentExtractor port.
 */
export class SyntheticExtractor implements DocumentExtractor {
  private readonly delayMs: number;

  constructor({ delayMs = 600 }: { delayMs?: number } = {}) {
    this.delayMs = delayMs;
  }

  async extract(doc: SourceDocument): Promise<ExtractedField[]> {
    const source = findSyntheticDoc(doc.id);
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
