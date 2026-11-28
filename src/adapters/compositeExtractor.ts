import type { DocumentExtractor, SourceDocument } from '../application/ports';
import type { ExtractedField } from '../domain/types';
import { HeuristicExtractor } from './heuristicExtractor';
import { SYNTHETIC_DOCS } from './syntheticDocs';
import { SyntheticExtractor } from './syntheticExtractor';

/**
 * Bundled demo documents use curated readings (including a deliberate misreading for the demo script).
 * Any pasted document goes through the rule-based reader.
 */
export class CompositeExtractor implements DocumentExtractor {
  private readonly curated = new SyntheticExtractor();
  private readonly heuristic = new HeuristicExtractor();

  extract(doc: SourceDocument): Promise<ExtractedField[]> {
    const isCurated = SYNTHETIC_DOCS.some((d) => d.id === doc.id);
    return isCurated ? this.curated.extract(doc) : this.heuristic.extract(doc);
  }
}
