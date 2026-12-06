export enum FieldType {
  Text = 'text',
  Number = 'number',
  Date = 'date',
}

/**
 * A rectangular region on a page. Units are PDF points (1/72 inch) and the
 * origin is the top-left corner of the page, like most layout tools use.
 */
export interface FieldDefinition {
  key: string;
  label: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  type: FieldType;
  regex?: string;
  includeInTotals?: boolean;
}

/** One text run from the PDF. `y` is the top edge, origin top-left. */
export interface TextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageText {
  page: number;
  width: number;
  height: number;
  items: TextItem[];
}

export type FieldStatus = 'found' | 'missing';

export interface ExtractedField {
  key: string;
  label: string;
  type: FieldType;
  page: number;
  /** text read from the box, whitespace collapsed */
  raw: string | null;
  /** normalised value: string for text/date (ISO), number for number */
  value: string | number | null;
  status: FieldStatus;
  /** true when the value is a number that counts towards the numeric total */
  inTotal: boolean;
  note?: string;
}

export interface ExtractionSummary {
  totalFields: number;
  found: number;
  missing: number;
  numericFieldsCounted: number;
  numericTotal: number;
}

export interface ExtractionResult {
  pageCount: number;
  fields: ExtractedField[];
  summary: ExtractionSummary;
}
