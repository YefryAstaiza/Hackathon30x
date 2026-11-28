import type { DocumentExtractor, SourceDocument } from '../application/ports';
import { parseMoney } from '../domain/money';
import { normalizeText } from '../domain/normalize';
import type { DocKind, ExtractedField, Rail } from '../domain/types';

/**
 * Rule-based reader that stands in for the AI extractor in this prototype.
 * It works on any pasted synthetic document and always points to the exact fragment it read.
 * In production an AI model would implement the same DocumentExtractor port.
 */

interface Line {
  text: string;
  start: number;
}

interface Hit {
  value: string;
  start: number;
  end: number;
}

function splitLines(text: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  for (const part of text.split('\n')) {
    lines.push({ text: part, start });
    start += part.length + 1;
  }
  return lines;
}

// ---------- Payer ----------
const PAYER_PATTERNS = [
  /^\s*(?:cliente|client|ordenante|payer|pagador)\s*:\s*(.+)$/i,
  /(?:recibido|received)\b.*?\b(?:de|from)\s*:\s*(.+)$/i,
  /^\s*(?:between|entre)\s+(.+?)\s*\(/i,
];

function findPayer(lines: Line[]): Hit | null {
  for (const pattern of PAYER_PATTERNS) {
    for (const line of lines) {
      const match = line.text.match(pattern);
      if (!match) continue;
      const captured = match[1];
      const head = captured.split(/\s+[—–-]\s+/)[0].trim();
      // Drop a sentence-ending period, but keep legal abbreviations such as "Inc." or "S.A.".
      const value = /\b(inc|ltd|ltda|corp|co|s\.a|s\.a\.s)\.$/i.test(head) ? head : head.replace(/\.$/, '');
      const offset = line.text.indexOf(captured, match.index ?? 0);
      if (!value) continue;
      const start = line.start + offset;
      return { value, start, end: start + value.length };
    }
  }
  return null;
}

// ---------- Dates ----------
const MONTHS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

const DATE_READERS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/\b(\d{4})-(\d{2})-(\d{2})\b/, (m) => iso(+m[1], +m[2], +m[3])],
  // LATAM documents use day/month/year.
  [/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/, (m) => iso(+m[3], +m[2], +m[1])],
  [new RegExp(`\\b(${MONTHS_EN.join('|')})\\s+(\\d{1,2}),\\s*(\\d{4})\\b`, 'i'), (m) => iso(+m[3], MONTHS_EN.indexOf(m[1].toLowerCase()) + 1, +m[2])],
  [new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${MONTHS_ES.join('|')})\\s+de\\s+(\\d{4})\\b`, 'i'), (m) => iso(+m[3], MONTHS_ES.indexOf(m[2].toLowerCase()) + 1, +m[1])],
];

function dateIn(line: Line): Hit | null {
  for (const [pattern, toIso] of DATE_READERS) {
    const m = line.text.match(pattern);
    if (m && m.index !== undefined) {
      const start = line.start + m.index;
      return { value: toIso(m), start, end: start + m[0].length };
    }
  }
  return null;
}

const DATE_KEYWORDS: Record<DocKind, RegExp> = {
  factura: /emisi|fecha|date|issued/i,
  contrato: /firmad|signed|fecha|date/i,
  comprobante: /acredit|fecha|date/i,
};

// ---------- Amounts ----------
const AMOUNT = /(?:USD|US\$|U\$S|EUR|€|COP)\s?\d[\d.,]*\d|\d[\d.,]*\d\s?(?:USDC|USD|EUR|COP)\b/;

const AMOUNT_KEYWORDS: Record<DocKind, RegExp> = {
  factura: /total/i,
  contrato: /valor|fee|honorario|precio|total/i,
  comprobante: /acreditad|credited|\bnet\b|neto/i,
};

function amountIn(line: Line): Hit | null {
  const m = line.text.match(AMOUNT);
  if (!m || m.index === undefined || !parseMoney(m[0])) return null;
  const start = line.start + m.index;
  return { value: m[0], start, end: start + m[0].length };
}

// ---------- Concept ----------
const CONCEPT = /^\s*(?:descripci[oó]n|concepto|objeto|scope|description|servicio)\s*:\s*(.+?)\.?\s*$/i;

/** Simulates how an AI model relates differently worded concepts to one canonical concept. */
const CONCEPT_SYNONYMS: Array<{ canonical: string; terms: string[] }> = [
  { canonical: 'diseño de marca', terms: ['branding', 'brand design', 'diseno de marca', 'identidad visual', 'logo'] },
  { canonical: 'desarrollo de software', terms: ['software', 'desarrollo web', 'web development', 'app development', 'programacion'] },
  { canonical: 'traducción', terms: ['traduccion', 'translation'] },
  { canonical: 'consultoría', terms: ['consultoria', 'consulting', 'asesoria'] },
  { canonical: 'marketing digital', terms: ['marketing', 'redes sociales', 'social media', 'publicidad'] },
];

function canonicalConcept(value: string): string | undefined {
  const text = normalizeText(value);
  return CONCEPT_SYNONYMS.find((c) => c.terms.some((t) => text.includes(t)))?.canonical;
}

function findConcept(lines: Line[]): (Hit & { canonical?: string }) | null {
  for (const line of lines) {
    const m = line.text.match(CONCEPT);
    if (!m) continue;
    const start = line.start + line.text.indexOf(m[1]);
    return { value: m[1], start, end: start + m[1].length, canonical: canonicalConcept(m[1]) };
  }
  return null;
}

function firstHit(lines: Line[], keyword: RegExp, reader: (l: Line) => Hit | null, exclude?: RegExp): Hit | null {
  for (const line of lines) if (keyword.test(line.text)) { const h = reader(line); if (h) return h; }
  for (const line of lines) if (!exclude?.test(line.text)) { const h = reader(line); if (h) return h; }
  return null;
}

/** Detects the payment rail mentioned in a receipt. */
export function detectRail(text: string): Rail | undefined {
  if (/payoneer/i.test(text)) return 'payoneer';
  if (/\bACH\b/.test(text)) return 'ach';
  if (/fednow/i.test(text)) return 'fednow';
  if (/\bwire\b/i.test(text)) return 'wire';
  if (/\bSEPA\b/i.test(text)) return 'sepa';
  if (/bre-?b/i.test(text)) return 'bre_b';
  return undefined;
}

export class HeuristicExtractor implements DocumentExtractor {
  private readonly delayMs: number;

  constructor({ delayMs = 900 }: { delayMs?: number } = {}) {
    this.delayMs = delayMs;
  }

  async extract(doc: SourceDocument): Promise<ExtractedField[]> {
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
    const lines = splitLines(doc.text);
    const fields: ExtractedField[] = [];
    const push = (key: ExtractedField['key'], hit: (Hit & { canonical?: string }) | null) => {
      if (hit) fields.push({ key, value: hit.value, canonical: hit.canonical, fragment: { start: hit.start, end: hit.end }, corrected: false });
    };

    push('pagador', findPayer(lines));
    push('fecha', firstHit(lines, DATE_KEYWORDS[doc.kind], dateIn));
    push('concepto', findConcept(lines));
    push('monto', firstHit(lines, AMOUNT_KEYWORDS[doc.kind], amountIn, /comisi|fee/i));
    return fields;
  }
}
