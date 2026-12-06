const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

export function normalizeText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/**
 * Parses amounts such as "$1,200.00", "1.234,50", "(45.10)" or "-12".
 * Returns null when no usable number is found.
 */
export function parseNumber(raw: string): number | null {
  const text = raw.trim();
  const firstDigit = text.search(/\d/);
  if (firstDigit === -1) return null;

  const lead = text.slice(0, firstDigit);
  const negative =
    /[-−]/.test(lead) ||
    (lead.includes('(') && text.includes(')')) ||
    /\d\s*[-−]$/.test(text);

  const token = /\d[\d.,]*/.exec(text.slice(firstDigit))?.[0].replace(/[.,]+$/, '');
  if (!token) return null;

  const commas = (token.match(/,/g) ?? []).length;
  const dots = (token.match(/\./g) ?? []).length;
  let normalized: string;

  if (commas && dots) {
    // the separator that appears last is the decimal mark
    const decimalMark = token.lastIndexOf(',') > token.lastIndexOf('.') ? ',' : '.';
    const thousandsMark = decimalMark === ',' ? '.' : ',';
    if (token.split(decimalMark).length > 2) return null;
    normalized = token.split(thousandsMark).join('').replace(decimalMark, '.');
  } else if (commas) {
    if (/^\d{1,3}(,\d{3})+$/.test(token)) normalized = token.replace(/,/g, '');
    else if (commas === 1) normalized = token.replace(',', '.');
    else return null;
  } else if (dots > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(token)) return null;
    normalized = token.replace(/\./g, '');
  } else {
    normalized = token;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

function toIsoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!valid) return null;
  return [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
}

/**
 * Returns an ISO date (YYYY-MM-DD) or null. Numeric dates like 03/04/2024 are
 * read day-first unless the second part cannot be a month.
 */
export function parseDate(raw: string): string | null {
  const text = raw.trim();

  let m = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
  if (m) return toIsoDate(+m[1], +m[2], +m[3]);

  m = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(text);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    return b > 12 ? toIsoDate(+m[3], a, b) : toIsoDate(+m[3], b, a);
  }

  m = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})/.exec(text);
  if (m) {
    const month = MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (month) return toIsoDate(+m[3], month, +m[1]);
  }

  m = /([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/.exec(text);
  if (m) {
    const month = MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (month) return toIsoDate(+m[3], month, +m[2]);
  }

  return null;
}
