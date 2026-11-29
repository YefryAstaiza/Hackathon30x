import { CLARIFICATIONS, type ClarificationId, FIELD_LABELS, KIND_LABELS, STATUS_LABELS } from './clarifications';
import { RAILS } from './rails';
import type { BackingRow, CaseDocument, FieldKey } from './types';

export interface SupportNoteInput {
  docs: CaseDocument[];
  rows: BackingRow[];
  clarifications: Partial<Record<FieldKey, ClarificationId>>;
}

function detail(row: BackingRow, hasLocalAttachments: boolean): string {
  if (row.status !== 'coincide') {
    return row.differences.join('; ') || (
      hasLocalAttachments
        ? 'datos pendientes de ingresar; los archivos reales no se leyeron automáticamente'
        : 'sin evidencia en los archivos'
    );
  }
  if (row.field === 'fecha') return row.evidence.map((e) => e.value).join(' → ');
  const titles = [...new Set(row.evidence.map((e) => e.docTitle))].join(', ');
  return `${row.reference} (en ${titles})`;
}

/**
 * Plain-text note the person pastes into belo's support chat.
 * Built from a fixed template (no AI) so it never adds content the person did not confirm.
 */
export function buildSupportNote({ docs, rows, clarifications }: SupportNoteInput): string {
  const hasLocalAttachments = docs.some((doc) => doc.attachment);
  const files = docs.map((d) => {
    const rail = d.kind === 'comprobante' && d.rail ? ` (riel: ${RAILS[d.rail].label})` : '';
    return `- ${KIND_LABELS[d.kind]}: ${d.title}${rail}`;
  });

  const fields = rows.flatMap((row) => {
    const lines = [`- ${FIELD_LABELS[row.field]}: ${STATUS_LABELS[row.status]} — ${detail(row, hasLocalAttachments)}`];
    if (row.chain) lines.push(`  Cadena del pago: ${row.chain.join(' → ')}`);
    const chosen = clarifications[row.field];
    if (chosen && row.status !== 'coincide') lines.push(`  Aclaración: ${CLARIFICATIONS[chosen].label}`);
    return lines;
  });

  return [
    'Hola, equipo de soporte de belo.',
    'Les comparto el respaldo ordenado de un cobro del exterior.',
    '',
    'Archivos adjuntos:',
    ...files,
    ...(hasLocalAttachments
      ? ['', 'Nota: el contenido de los archivos reales no se extrajo automáticamente; completa los datos manualmente y adjunta los archivos por separado.']
      : []),
    '',
    'Revisión de los 4 datos:',
    ...fields,
    '',
    '¿Necesitan algún documento adicional sobre este cobro?',
  ].join('\n');
}
