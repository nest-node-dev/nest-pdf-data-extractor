import { normalizeText, parseDate, parseNumber } from './normalizers';

describe('normalizers', () => {
  describe('parseNumber', () => {
    it.each([
      ['$1,200.00', 1200],
      ['1,234,567.89', 1234567.89],
      ['1.234,50', 1234.5],
      ['EUR 12,5', 12.5],
      ['1,234', 1234],
      ['1.234.567', 1234567],
      ['42', 42],
      ['(45.10)', -45.1],
      ['-12.5', -12.5],
      ['$-5', -5],
      ['USD 99.', 99],
    ])('parses %s', (input, expected) => {
      expect(parseNumber(input)).toBe(expected);
    });

    it.each(['', 'n/a', 'abc', '1,2,3'])('rejects "%s"', (input) => {
      expect(parseNumber(input)).toBeNull();
    });
  });

  describe('parseDate', () => {
    it.each([
      ['2024-03-15', '2024-03-15'],
      ['2024/3/5', '2024-03-05'],
      ['15/03/2024', '2024-03-15'],
      ['15.03.2024', '2024-03-15'],
      ['03/15/2024', '2024-03-15'], // second part cannot be a month
      ['03/04/2024', '2024-04-03'], // ambiguous, read day-first
      ['March 15, 2024', '2024-03-15'],
      ['15 Mar 2024', '2024-03-15'],
      ['1st Sept 2023', '2023-09-01'],
      ['Due: 2024-12-31', '2024-12-31'],
    ])('parses %s', (input, expected) => {
      expect(parseDate(input)).toBe(expected);
    });

    it.each(['', 'soon', '31/02/2024', '2024-13-01', 'Foo 12, 2024'])('rejects "%s"', (input) => {
      expect(parseDate(input)).toBeNull();
    });
  });

  it('normalizeText collapses whitespace', () => {
    expect(normalizeText('  a \n  b\t c ')).toBe('a b c');
  });
});
