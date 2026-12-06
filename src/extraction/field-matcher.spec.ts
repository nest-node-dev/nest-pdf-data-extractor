import { FieldDefinition, FieldType, PageText, TextItem } from './extraction.types';
import { extractField, itemsInBox, joinItems, summarize } from './field-matcher';

const item = (str: string, x: number, y: number, width = 40, height = 10): TextItem => ({
  str,
  x,
  y,
  width,
  height,
});

const page = (items: TextItem[], n = 1): PageText => ({
  page: n,
  width: 595,
  height: 842,
  items,
});

const def = (overrides: Partial<FieldDefinition> = {}): FieldDefinition => ({
  key: 'f',
  label: 'F',
  page: 1,
  x: 100,
  y: 100,
  width: 100,
  height: 20,
  type: FieldType.Text,
  ...overrides,
});

describe('field matcher', () => {
  describe('itemsInBox', () => {
    const field = def();

    it('keeps items whose centre is inside the box', () => {
      const inside = item('in', 110, 102); // centre (130, 107)
      expect(itemsInBox([inside], field)).toEqual([inside]);
    });

    it('drops items outside the box', () => {
      const items = [
        item('left', 20, 102),
        item('right', 250, 102),
        item('above', 110, 60),
        item('below', 110, 140),
      ];
      expect(itemsInBox(items, field)).toEqual([]);
    });

    it('uses the centre so a run that only touches the edge is ignored', () => {
      // starts inside the box but is so wide that its centre is far right
      expect(itemsInBox([item('wide', 190, 102, 200)], field)).toEqual([]);
    });
  });

  describe('joinItems', () => {
    it('reads left to right on a line and top to bottom across lines', () => {
      const items = [
        item('world', 150, 100),
        item('second', 100, 120),
        item('Hello', 100, 101),
      ];
      expect(joinItems(items)).toBe('Hello world second');
    });
  });

  describe('extractField', () => {
    it('returns a trimmed text value', () => {
      const result = extractField(def(), [page([item('  Acme  Ltd ', 110, 102)])]);
      expect(result).toMatchObject({ status: 'found', raw: 'Acme Ltd', value: 'Acme Ltd' });
    });

    it('marks an empty box as missing', () => {
      const result = extractField(def(), [page([item('elsewhere', 400, 400)])]);
      expect(result).toMatchObject({ status: 'missing', value: null });
    });

    it('marks a field on a page that does not exist as missing', () => {
      const result = extractField(def({ page: 3 }), [page([item('x', 110, 102)])]);
      expect(result).toMatchObject({ status: 'missing' });
      expect(result.note).toContain('page 3');
    });

    it('only reads the page named in the field', () => {
      const pages = [page([item('one', 110, 102)], 1), page([item('two', 110, 102)], 2)];
      expect(extractField(def({ page: 2 }), pages).value).toBe('two');
    });

    it('normalises numbers and flags totals', () => {
      const result = extractField(def({ type: FieldType.Number }), [
        page([item('$1,250.50', 110, 102)]),
      ]);
      expect(result).toMatchObject({ status: 'found', value: 1250.5, inTotal: true });
    });

    it('respects includeInTotals: false', () => {
      const result = extractField(def({ type: FieldType.Number, includeInTotals: false }), [
        page([item('10', 110, 102)]),
      ]);
      expect(result).toMatchObject({ value: 10, inTotal: false });
    });

    it('normalises dates to ISO', () => {
      const result = extractField(def({ type: FieldType.Date }), [
        page([item('15/03/2024', 110, 102)]),
      ]);
      expect(result.value).toBe('2024-03-15');
    });

    it('marks unparseable numbers as missing but keeps the raw text', () => {
      const result = extractField(def({ type: FieldType.Number }), [
        page([item('n/a', 110, 102)]),
      ]);
      expect(result).toMatchObject({ status: 'missing', raw: 'n/a', value: null });
    });

    it('uses the first capture group of a regex when present', () => {
      const result = extractField(def({ regex: 'Ref:\\s*(\\w+-\\d+)' }), [
        page([item('Ref: AB-123 (rush)', 110, 102)]),
      ]);
      expect(result.value).toBe('AB-123');
    });

    it('falls back to the whole match without a capture group', () => {
      const result = extractField(def({ regex: 'PO-\\d+' }), [
        page([item('PO-77812 / Atlas', 110, 102)]),
      ]);
      expect(result.value).toBe('PO-77812');
    });

    it('marks a field missing when the regex does not match', () => {
      const result = extractField(def({ regex: '^\\d+$' }), [page([item('abc', 110, 102)])]);
      expect(result).toMatchObject({ status: 'missing', raw: 'abc' });
    });
  });

  describe('summarize', () => {
    it('sums counted numeric fields and counts found/missing', () => {
      const pages = [
        page([item('10.10', 110, 102), item('20.20', 110, 202), item('99', 110, 302)]),
      ];
      const defs = [
        def({ key: 'a', type: FieldType.Number }),
        def({ key: 'b', type: FieldType.Number, y: 200 }),
        def({ key: 'c', type: FieldType.Number, y: 300, includeInTotals: false }),
        def({ key: 'd', y: 500 }),
      ];
      const fields = defs.map((d) => extractField(d, pages));
      expect(summarize(fields)).toEqual({
        totalFields: 4,
        found: 3,
        missing: 1,
        numericFieldsCounted: 2,
        numericTotal: 30.3,
      });
    });
  });
});
