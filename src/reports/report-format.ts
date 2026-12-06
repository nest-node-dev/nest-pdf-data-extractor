import { ExtractedField, FieldType } from '../extraction/extraction.types';

const amount = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatAmount(value: number): string {
  return amount.format(value);
}

/** Human readable value for tables; missing values show a dash. */
export function displayValue(field: ExtractedField): string {
  if (field.status === 'missing' || field.value === null) return '-';
  if (field.type === FieldType.Number && typeof field.value === 'number') {
    return formatAmount(field.value);
  }
  return String(field.value);
}
