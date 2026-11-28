const LEGAL_SUFFIXES = /\b(llc|inc|ltd|ltda|sas|s a s|sa|s a|corp|co|gmbh)\b/g;

function base(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
}

/** Normalizes a company or person name so "Northwind Studio, LLC" equals "NORTHWIND STUDIO LLC". */
export function normalizeName(name: string): string {
  return base(name).replace(LEGAL_SUFFIXES, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeText(text: string): string {
  return base(text).replace(/\s+/g, ' ').trim();
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from `from` to `to` for ISO dates; null when either is not a valid ISO date. */
export function daysBetween(from: string, to: string): number | null {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(from) || !iso.test(to)) return null;
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / DAY_MS);
}
