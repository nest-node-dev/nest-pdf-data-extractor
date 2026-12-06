import {
  ExtractedField,
  ExtractionSummary,
  FieldDefinition,
  FieldType,
  PageText,
  TextItem,
} from './extraction.types';
import { normalizeText, parseDate, parseNumber } from './normalizers';

/**
 * An item belongs to a box when the centre of its bounding box lies inside it.
 * Using the centre keeps neighbouring boxes from stealing each other's text
 * when a run overlaps an edge by a point or two.
 */
export function itemsInBox(items: TextItem[], field: FieldDefinition): TextItem[] {
  return items.filter((item) => {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    return (
      cx >= field.x &&
      cx <= field.x + field.width &&
      cy >= field.y &&
      cy <= field.y + field.height
    );
  });
}

/** Reading order: group into lines by vertical centre, then left to right. */
export function joinItems(items: TextItem[]): string {
  const sorted = [...items].sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2));
  const lines: { cy: number; items: TextItem[] }[] = [];

  for (const item of sorted) {
    const cy = item.y + item.height / 2;
    const line = lines[lines.length - 1];
    if (line && Math.abs(cy - line.cy) <= Math.max(item.height, 1) / 2) {
      line.items.push(item);
    } else {
      lines.push({ cy, items: [item] });
    }
  }

  return normalizeText(
    lines
      .map((line) =>
        line.items
          .sort((a, b) => a.x - b.x)
          .map((i) => i.str)
          .join(' '),
      )
      .join(' '),
  );
}

export function extractField(field: FieldDefinition, pages: PageText[]): ExtractedField {
  const base = {
    key: field.key,
    label: field.label,
    type: field.type,
    page: field.page,
  };
  const missing = (note: string, raw: string | null = null): ExtractedField => ({
    ...base,
    raw,
    value: null,
    status: 'missing',
    inTotal: false,
    note,
  });

  const page = pages.find((p) => p.page === field.page);
  if (!page) return missing(`page ${field.page} not in document`);

  let raw = joinItems(itemsInBox(page.items, field));
  if (!raw) return missing('no text inside the box');

  if (field.regex) {
    let match: RegExpExecArray | null;
    try {
      match = new RegExp(field.regex).exec(raw);
    } catch {
      return missing('invalid regex', raw);
    }
    if (!match) return missing('regex did not match', raw);
    raw = normalizeText(match[1] ?? match[0]);
    if (!raw) return missing('regex matched empty text');
  }

  switch (field.type) {
    case FieldType.Number: {
      const value = parseNumber(raw);
      return value === null
        ? missing('could not parse as number', raw)
        : {
            ...base,
            raw,
            value,
            status: 'found',
            inTotal: field.includeInTotals !== false,
          };
    }
    case FieldType.Date: {
      const value = parseDate(raw);
      return value === null
        ? missing('could not parse as date', raw)
        : { ...base, raw, value, status: 'found', inTotal: false };
    }
    default:
      return { ...base, raw, value: raw, status: 'found', inTotal: false };
  }
}

export function extractFields(
  definitions: FieldDefinition[],
  pages: PageText[],
): ExtractedField[] {
  return definitions.map((definition) => extractField(definition, pages));
}

export function summarize(fields: ExtractedField[]): ExtractionSummary {
  const counted = fields.filter((f) => f.inTotal && typeof f.value === 'number');
  const sum = counted.reduce((acc, f) => acc + (f.value as number), 0);
  const found = fields.filter((f) => f.status === 'found').length;

  return {
    totalFields: fields.length,
    found,
    missing: fields.length - found,
    numericFieldsCounted: counted.length,
    // rounded to hide binary floating point noise (0.1 + 0.2)
    numericTotal: Math.round(sum * 1e6) / 1e6,
  };
}
