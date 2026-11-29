import type { DocumentExtractor } from '../application/ports';
import type { CaseDocument, DocKind, ExtractedField, PayerKind, Rail } from '../domain/types';
import { relateConcept } from './conceptRelator';
import { type CaseId, loadDocument } from './syntheticCases';

const MONTHS_EN: Record<string, string> = {
  january: '01', jan: '01',
  february: '02', feb: '02',
  march: '03', mar: '03',
  april: '04', apr: '04',
  may: '05',
  june: '06', jun: '06',
  july: '07', jul: '07',
  august: '08', aug: '08',
  september: '09', sep: '09', sept: '09',
  october: '10', oct: '10',
  november: '11', nov: '11',
  december: '12', dec: '12',
};

const CORPORATE_ACRONYMS = new Set(['LLC', 'INC', 'CORP', 'SAS', 'SA', 'LTDA', 'SPA', 'GMBH', 'BV', 'LP', 'LLP', 'PLC', 'USA', 'TX']);

function decodeLatin1(bytes: Uint8Array): string {
  let out = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return out;
}

async function inflateBytes(compressed: Uint8Array, format: 'deflate' | 'deflate-raw'): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream(format);
    const writer = ds.writable.getWriter();
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    void writer.write(copy).then(() => writer.close()).catch(() => undefined);

    const reader = ds.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return merged;
  } catch {
    return null;
  }
}

async function decompressPdfStream(rawStream: Uint8Array): Promise<string> {
  const zlibOut = await inflateBytes(rawStream, 'deflate');
  if (zlibOut) return decodeLatin1(zlibOut);
  const rawDeflate = await inflateBytes(rawStream, 'deflate-raw');
  if (rawDeflate) return decodeLatin1(rawDeflate);
  return decodeLatin1(rawStream);
}

function decodeHexToUnicode(hex: string): string {
  let out = '';
  const step = hex.length >= 4 && hex.length % 4 === 0 ? 4 : 2;
  for (let i = 0; i < hex.length; i += step) {
    const code = parseInt(hex.slice(i, i + step), 16);
    if (!Number.isNaN(code)) out += String.fromCodePoint(code);
  }
  return out;
}

function parseCMap(cmapStream: string): Map<number, string> {
  const map = new Map<number, string>();

  const bfCharBlocks = cmapStream.matchAll(/beginbfchar([\s\S]*?)endbfchar/g);
  for (const block of bfCharBlocks) {
    for (const pair of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      map.set(parseInt(pair[1], 16), decodeHexToUnicode(pair[2]));
    }
  }

  const bfRangeBlocks = cmapStream.matchAll(/beginbfrange([\s\S]*?)endbfrange/g);
  for (const block of bfRangeBlocks) {
    const lines = block[1].split(/\r?\n/);
    for (const line of lines) {
      const arrMatch = line.match(/^\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[(.*)\]/);
      if (arrMatch) {
        const start = parseInt(arrMatch[1], 16);
        const end = parseInt(arrMatch[2], 16);
        const items = [...arrMatch[3].matchAll(/<([0-9A-Fa-f]+)>/g)].map((m) => m[1]);
        items.forEach((dst, idx) => {
          if (start + idx <= end) {
            map.set(start + idx, decodeHexToUnicode(dst));
          }
        });
        continue;
      }
      const rngMatch = line.match(/^\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/);
      if (rngMatch) {
        const start = parseInt(rngMatch[1], 16);
        const end = parseInt(rngMatch[2], 16);
        const dst0 = parseInt(rngMatch[3], 16);
        for (let code = start; code <= end; code += 1) {
          map.set(code, String.fromCodePoint(dst0 + (code - start)));
        }
      }
    }
  }

  return map;
}

function unescapePdfLiteral(str: string): string {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function decodeHexToken(hex: string, cmap?: Map<number, string>): string {
  if (cmap && cmap.size > 0) {
    const step = hex.length % 4 === 0 ? 4 : 2;
    let out = '';
    for (let i = 0; i < hex.length; i += step) {
      const code = parseInt(hex.slice(i, i + step), 16);
      const mapped = cmap.get(code);
      if (mapped !== undefined) out += mapped;
      else if (code >= 32 && code < 127) out += String.fromCharCode(code);
    }
    return out;
  }
  return decodeHexToUnicode(hex);
}

/**
 * Extracts readable Unicode text from a PDF file using native Web Streams inflation
 * and PDF ToUnicode CMap decoding (zero external dependencies).
 */
export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const latin = decodeLatin1(bytes);
  const objBodies = new Map<number, string>();
  const objStreams = new Map<number, string>();

  const objRegex = /(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g;
  for (const match of latin.matchAll(objRegex)) {
    const objNum = parseInt(match[1], 10);
    const body = match[2];
    objBodies.set(objNum, body);

    const streamStart = body.search(/stream\r?\n/);
    const streamEnd = body.lastIndexOf('endstream');
    if (streamStart >= 0 && streamEnd > streamStart) {
      const headerMatch = body.slice(streamStart).match(/^stream\r?\n/);
      if (headerMatch) {
        const contentStartInBody = streamStart + headerMatch[0].length;
        let contentEndInBody = streamEnd;
        if (body[contentEndInBody - 1] === '\n') contentEndInBody -= 1;
        if (body[contentEndInBody - 1] === '\r') contentEndInBody -= 1;

        const absObjContentStart = (match.index ?? 0) + match[0].indexOf(body);
        const rawSlice = bytes.subarray(
          absObjContentStart + contentStartInBody,
          absObjContentStart + contentEndInBody,
        );
        objStreams.set(objNum, await decompressPdfStream(rawSlice));
      }
    }
  }

  const cmaps = new Map<number, Map<number, string>>();
  for (const [objNum, streamText] of objStreams.entries()) {
    if (streamText.includes('begincmap')) {
      cmaps.set(objNum, parseCMap(streamText));
    }
  }

  const fontCmaps = new Map<string, Map<number, string>>();
  for (const fontDict of latin.matchAll(/\/Font\s*<<([\s\S]*?)>>/g)) {
    for (const fRef of fontDict[1].matchAll(/\/([A-Za-z0-9_+.]+)\s+(\d+)\s+\d+\s+R/g)) {
      const fontName = fRef[1];
      const fontObjNum = parseInt(fRef[2], 10);
      const fontBody = objBodies.get(fontObjNum) ?? '';
      const tuMatch = fontBody.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
      if (tuMatch) {
        const cmap = cmaps.get(parseInt(tuMatch[1], 10));
        if (cmap) fontCmaps.set(fontName, cmap);
      }
    }
  }

  const extractedBlocks: string[] = [];
  const sortedEntries = [...objStreams.entries()].sort((a, b) => a[0] - b[0]);
  for (const [, streamText] of sortedEntries) {
    if (!streamText.includes('BT') || streamText.includes('begincmap')) continue;
    let currentFont: string | undefined;

    for (const btMatch of streamText.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)) {
      const bt = btMatch[1];
      let blockText = '';
      const tokenRe =
        /\/([A-Za-z0-9_+.]+)\s+[\d.-]+\s+Tf|\[([\s\S]*?)\]\s*TJ|<([0-9A-Fa-f]+)>\s*Tj|\(((?:\\.|[^\\)])*)\)\s*Tj|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+T[dD]\b|\b(T\*)\b/g;

      for (const tok of bt.matchAll(tokenRe)) {
        if (tok[1]) {
          currentFont = tok[1];
        } else if (tok[2] !== undefined) {
          const cmap = currentFont ? fontCmaps.get(currentFont) : undefined;
          for (const sub of tok[2].matchAll(/<([0-9A-Fa-f]+)>|\(((?:\\.|[^\\)])*)\)|(-?\d+(?:\.\d+)?)/g)) {
            if (sub[1]) {
              blockText += decodeHexToken(sub[1], cmap);
            } else if (sub[2] !== undefined) {
              blockText += unescapePdfLiteral(sub[2]);
            } else if (sub[3] && parseFloat(sub[3]) < -180) {
              blockText += ' ';
            }
          }
        } else if (tok[3]) {
          const cmap = currentFont ? fontCmaps.get(currentFont) : undefined;
          blockText += decodeHexToken(tok[3], cmap);
        } else if (tok[4] !== undefined) {
          blockText += unescapePdfLiteral(tok[4]);
        } else if (tok[5] !== undefined && tok[6] !== undefined) {
          const dy = parseFloat(tok[6]);
          if (Math.abs(dy) > 1) blockText += '\n';
        } else if (tok[7]) {
          blockText += '\n';
        }
      }

      const cleaned = blockText
        .split('\n')
        .map((l) => l.replace(/[ \t]+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');
      if (cleaned) extractedBlocks.push(cleaned);
    }
  }

  return extractedBlocks.join('\n');
}

/**
 * Extracts UTF-8 `iTXt` or Latin-1 `tEXt` document metadata chunks from a PNG image.
 */
export async function extractPngText(bytes: Uint8Array): Promise<string> {
  if (
    bytes.length < 8 ||
    bytes[0] !== 0x89 ||
    bytes[1] !== 0x50 ||
    bytes[2] !== 0x4e ||
    bytes[3] !== 0x47
  ) {
    return '';
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoderUtf8 = new TextDecoder('utf-8');
  const texts: string[] = [];
  let offset = 8;

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false);
    const type = decodeLatin1(bytes.subarray(offset + 4, offset + 8));
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd > bytes.length) break;

    const chunk = bytes.subarray(dataStart, dataEnd);
    if (type === 'tEXt') {
      const nul = chunk.indexOf(0);
      if (nul > 0) {
        const val = decodeLatin1(chunk.subarray(nul + 1)).trim();
        if (val) texts.push(val);
      }
    } else if (type === 'iTXt') {
      const nul1 = chunk.indexOf(0);
      if (nul1 > 0 && nul1 + 3 <= chunk.length) {
        const compFlag = chunk[nul1 + 1];
        // Skip language tag (null-terminated) and translated keyword (null-terminated)
        const nul2 = chunk.indexOf(0, nul1 + 3);
        const nul3 = nul2 >= 0 ? chunk.indexOf(0, nul2 + 1) : -1;
        if (nul3 >= 0 && nul3 + 1 <= chunk.length) {
          const payload = chunk.subarray(nul3 + 1);
          if (compFlag === 1) {
            const inflated = await inflateBytes(payload, 'deflate');
            if (inflated) {
              const val = decoderUtf8.decode(inflated).trim();
              if (val) texts.push(val);
            }
          } else {
            const val = decoderUtf8.decode(payload).trim();
            if (val) texts.push(val);
          }
        }
      }
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  return texts.join('\n');
}

function normalizeCorporateDisplay(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  // Convert only if the entire string is uppercase letters/spaces/punctuation
  if (trimmed === trimmed.toUpperCase() && /[A-Z]{3}/.test(trimmed)) {
    return trimmed
      .split(' ')
      .map((word) => {
        const clean = word.replace(/[^A-Za-zÀ-ÿ]/g, '').toUpperCase();
        if (CORPORATE_ACRONYMS.has(clean)) return word.toUpperCase();
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  }
  return trimmed;
}

function toIsoDate(rawDate: string): string | undefined {
  const trimmed = rawDate.trim();
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  const eng = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (eng) {
    const mm = MONTHS_EN[eng[1].toLowerCase()];
    if (mm) return `${eng[3]}-${mm}-${eng[2].padStart(2, '0')}`;
  }
  return undefined;
}

function findSnippetField(
  text: string,
  key: ExtractedField['key'],
  snippet: string,
  value: string,
  canonical?: string,
): ExtractedField | null {
  const cleanSnippet = snippet.trim();
  if (!cleanSnippet) return null;
  const start = text.indexOf(cleanSnippet);
  return {
    key,
    value: value.trim(),
    ...(canonical ? { canonical } : {}),
    ...(start >= 0 ? { fragment: { start, end: start + cleanSnippet.length } } : {}),
    corrected: false,
  };
}

export interface ParsedDocumentMetadata {
  fields: ExtractedField[];
  rail?: Rail;
  payerKind?: PayerKind;
  intermediary?: string;
}

/**
 * Deterministically detects Pagador, Monto, Fecha, Concepto, Rail and PayerKind
 * from extracted document text across contracts, invoices/cuentas de cobro, and bank receipts.
 */
export function parseDocumentVariables(text: string, kind: DocKind): ParsedDocumentMetadata {
  const fields: ExtractedField[] = [];

  // 1. PAGADOR
  const payerPatterns: RegExp[] = [
    /Originator\s*\(Sender\)\s*\n\s*([^\n|]+)/i,
    /Originator\s*:\s*([^\n|]+)/i,
    /Ordenante\s*:\s*([^\n|]+)/i,
    /CLIENT\s*\(HIRING ENTITY\)\s*\n\s*([^\n]+)/i,
    /Client\s*\((?!Hiring\s+Entity)([^,)\n]+)/i,
    /CLIENTE\s*\/\s*PAGADOR\s*\n\s*([^\n]+)/i,
    /\b([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9 .,&-]{2,}?)\s+debe\s+a\b/,
    /Pagador\s*:\s*([^\n|]+)/i,
  ];
  for (const re of payerPatterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const rawSnippet = m[1].trim();
      const f = findSnippetField(text, 'pagador', rawSnippet, normalizeCorporateDisplay(rawSnippet));
      if (f) {
        fields.push(f);
        break;
      }
    }
  }

  // 2. MONTO
  const amountToken = String.raw`((?:USD\s*)?\$[\d,]+(?:\.\d{2})?|[\d,]+(?:\.\d{2})?\s*USDC|(?:USD|EUR|COP)\s*[\d.,]+)`;
  const amountPatternsByKind: Record<DocKind, RegExp[]> = {
    comprobante: [
      new RegExp(`Net\\s+credited\\s*:\\s*${amountToken}`, 'i'),
      new RegExp(`Net\\s+Credited\\s*\\n\\s*${amountToken}`, 'i'),
      new RegExp(`(?:Monto\\s+)?acreditado\\s*:\\s*${amountToken}`, 'i'),
      new RegExp(`NET\\s+AMOUNT\\s+CREDITED[\\s\\S]{0,90}?${amountToken}`, 'i'),
      new RegExp(`Gross\\s+Amount\\s+Sent\\s*:?\\s*${amountToken}`, 'i'),
    ],
    contrato: [
      new RegExp(`total\\s+fee\\s+of\\s+${amountToken}`, 'i'),
      new RegExp(`Total\\s+Contract\\s+Value\\s*\\n?\\s*${amountToken}`, 'i'),
    ],
    factura: [
      new RegExp(`la\\s+suma\\s+de\\s*:?\\s*\\n?\\s*${amountToken}`, 'i'),
      new RegExp(`TOTAL\\s+A\\s+PAGAR[^\\n]*\\n?\\s*${amountToken}`, 'i'),
    ],
  };

  const fallbackAmountPatterns = [
    new RegExp(amountToken, 'i'),
  ];

  for (const re of [...amountPatternsByKind[kind], ...fallbackAmountPatterns]) {
    const m = text.match(re);
    if (m?.[1]) {
      const rawAmt = m[1].replace(/\s+/g, ' ').trim();
      const normalizedAmt = rawAmt.startsWith('$') ? `USD ${rawAmt}` : rawAmt;
      const f = findSnippetField(text, 'monto', m[1].trim(), normalizedAmt);
      if (f) {
        fields.push(f);
        break;
      }
    }
  }

  // 3. FECHA
  const dateToken = String.raw`(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s*\d{4})`;
  const datePatterns: RegExp[] = [
    new RegExp(`(?:Effective\\s+date|Settlement\\s+Date|Fecha(?:\\s+de\\s+acreditaci[oó]n)?|Date)\\s*:?\\s*\\n?\\s*${dateToken}`, 'i'),
    new RegExp(`\\b${dateToken}\\b`, 'i'),
  ];
  for (const re of datePatterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const iso = toIsoDate(m[1]);
      if (iso) {
        const f = findSnippetField(text, 'fecha', m[1], iso);
        if (f) {
          fields.push(f);
          break;
        }
      }
    }
  }

  // 4. CONCEPTO / SERVICIO
  const conceptPatterns: RegExp[] = [
    /por\s+concepto\s+de\s*:\s*\n?\s*([^.(\n]+)/i,
    /total\s+fee\s+of\s+[^\n]+?\s+for\s+([^.\n]+)/i,
    /perform\s+\n?\s*([^\n.]+?\s+services)\b/i,
    /(?:Memo\/Reference|Originator\s+Memo\s*\/\s*Reference|Referencia|Invoice\s+Reference)\s*:?\s*\n?\s*([^\n|]+)/i,
    /Concepto\s*:\s*([^\n|]+)/i,
  ];
  for (const re of conceptPatterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const candidate = m[1].trim().replace(/\.$/, '');
      if (
        !candidate ||
        /^\[?(?:empty|vac[ií]o|sin\s+referencia)\]?/i.test(candidate) ||
        /not\s+provided/i.test(candidate)
      ) {
        continue;
      }
      const f = findSnippetField(text, 'concepto', candidate, candidate, relateConcept(candidate));
      if (f) {
        fields.push(f);
        break;
      }
    }
  }

  let rail: Rail | undefined;
  let payerKind: PayerKind | undefined;
  let intermediary: string | undefined;

  if (kind === 'comprobante') {
    if (/\bPayoneer\b/i.test(text)) {
      rail = 'payoneer';
      intermediary = 'Payoneer';
    } else if (/\bFedNow\b/i.test(text)) {
      rail = 'fednow';
    } else if (/\bACH\b/i.test(text)) {
      rail = 'ach';
    } else if (/\bSEPA\b/i.test(text)) {
      rail = 'sepa';
    } else if (/\bBre-B\b/i.test(text)) {
      rail = 'bre_b';
    } else if (/\b(?:Wire|SWIFT)\b/i.test(text)) {
      rail = 'wire';
    }

    const payerVal = fields.find((f) => f.key === 'pagador')?.value ?? '';
    if (/cuenta\s+personal|persona\s+natural/i.test(text) || /cuenta\s+personal/i.test(payerVal)) {
      payerKind = 'persona';
    } else if (/\b(?:LLC|Inc|Corp|S\.?A\.?S\.?|Ltda|GmbH|PLC)\b/i.test(payerVal) || /\b(?:LLC|Inc|Corp)\b/i.test(text)) {
      payerKind = 'empresa';
    }
  }

  return { fields, rail, payerKind, intermediary };
}

/**
 * Reads an uploaded local `.pdf` or image `File`, extracts its embedded text and variables,
 * and falls back gracefully to the active synthetic scenario if a raw camera capture has no OCR layer.
 */
export async function readUploadedDocument(
  file: File,
  kind: DocKind,
  caseId: CaseId,
  fallbackExtractor: DocumentExtractor,
  attachmentUrl: string,
): Promise<CaseDocument> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);

  let extractedText = '';
  if (isPdf) {
    extractedText = await extractPdfText(bytes);
  } else if (isPng) {
    extractedText = await extractPngText(bytes);
  } else if (file.type.startsWith('text/')) {
    extractedText = await file.text();
  }

  if (extractedText.trim()) {
    const parsed = parseDocumentVariables(extractedText, kind);
    if (parsed.fields.length > 0) {
      return {
        id: `${caseId}-${kind}-${Date.now()}`,
        kind,
        title: file.name,
        attachment: file,
        attachmentUrl,
        text: extractedText,
        fields: parsed.fields,
        rail: parsed.rail,
        payerKind: parsed.payerKind,
        intermediary: parsed.intermediary,
      };
    }
  }

  // Fallback for raw smartphone camera captures (.jpg/.heic) without an embedded text layer
  const fallbackDoc = await loadDocument(
    caseId,
    kind,
    fallbackExtractor,
    isPdf ? 'pdf' : 'foto',
  );
  return {
    ...fallbackDoc,
    id: `${caseId}-${kind}-${Date.now()}`,
    title: file.name,
    attachment: file,
    attachmentUrl,
  };
}
