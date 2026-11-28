import { FIELD_LABELS } from './explanations';
import type { BackingRow, DeclaredPayment, FieldKey, UserExplanation } from './types';

export interface SupportCaseInput {
  declared: DeclaredPayment;
  rows: BackingRow[];
  explanations: Partial<Record<FieldKey, UserExplanation>>;
  question: string;
}

function docList(row: BackingRow): string {
  const titles = [...new Set(row.evidence.filter((e) => e.matches).map((e) => e.docTitle))];
  return titles.join(', ');
}

function describeRow(row: BackingRow, explanation?: UserExplanation): string[] {
  const label = `${FIELD_LABELS[row.field]}: ${row.declared}`;
  const lines: string[] = [];

  if (row.status === 'sin_respaldo') {
    lines.push(`- ${label} — no adjunté un documento que lo respalde.`);
  } else if (row.status === 'coincide') {
    lines.push(`- ${label} — figura en: ${docList(row)}.`);
  } else {
    const differing = row.evidence
      .filter((e) => !e.matches)
      .map((e) => `${e.docTitle} dice "${e.value}"`)
      .join('; ');
    lines.push(`- ${label} — hay una diferencia: ${row.difference ?? differing}.`);
    if (row.difference && differing) lines.push(`  Detalle: ${differing}.`);
  }

  if (row.chain) lines.push(`  Cadena del pago: ${row.chain.join(' → ')}.`);
  if (explanation?.text.trim()) lines.push(`  Mi explicación: ${explanation.text.trim()}`);
  return lines;
}

/**
 * Builds a plain-text message the user can paste into a support chat.
 * Generated from a fixed template (no AI) so it never adds content the user did not confirm.
 */
export function buildSupportCase({ declared, rows, explanations, question }: SupportCaseInput): string {
  const body = rows.flatMap((row) => describeRow(row, explanations[row.field]));
  return [
    'Hola, equipo de soporte de belo.',
    `Les escribo por un cobro del exterior de ${declared.pagador}. Ordené mis documentos así:`,
    '',
    ...body,
    '',
    'Adjunto los documentos mencionados.',
    question.trim(),
  ].join('\n');
}
