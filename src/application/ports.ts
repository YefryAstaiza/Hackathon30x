import type { CaseDocument, ExtractedField } from '../domain/types';

export type SourceDocument = Omit<CaseDocument, 'fields'>;

/**
 * Reads the four fields from a document. The MVP ships a synthetic adapter;
 * an AI-backed adapter can implement the same port later.
 */
export interface DocumentExtractor {
  extract(doc: SourceDocument): Promise<ExtractedField[]>;
}
