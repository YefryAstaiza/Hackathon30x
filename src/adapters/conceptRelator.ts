import { normalizeText } from '../domain/normalize';

/**
 * Simulates how an AI model relates differently worded concepts ("cuenta de cobro" ↔ "invoice",
 * "Contractor UI Design" ↔ "Diseño UX/UI") to one canonical concept. Used when the person edits a concept.
 */
const CONCEPTS: Array<{ canonical: string; terms: string[] }> = [
  { canonical: 'diseño UX/UI y desarrollo web', terms: ['ux', 'ui design', 'diseno', 'design', 'frontend', 'desarrollo web', 'web development'] },
  { canonical: 'desarrollo de software', terms: ['software', 'backend', 'app development', 'programacion'] },
  { canonical: 'traducción', terms: ['traduccion', 'translation'] },
  { canonical: 'consultoría', terms: ['consultoria', 'consulting', 'asesoria'] },
  { canonical: 'marketing digital', terms: ['marketing', 'redes sociales', 'social media', 'publicidad'] },
];

export function relateConcept(value: string): string | undefined {
  const text = normalizeText(value);
  return CONCEPTS.find((c) => c.terms.some((t) => text.includes(t)))?.canonical;
}
