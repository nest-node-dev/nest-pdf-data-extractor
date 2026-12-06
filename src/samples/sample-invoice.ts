import PDFDocument from 'pdfkit';
import { FieldDefinition, FieldType } from '../extraction/extraction.types';

/**
 * Sample invoice used by `npm run sample`, the seeded template and the tests.
 * Coordinates are PDF points with the origin at the top-left (same as pdfkit).
 */

export const SAMPLE_TEMPLATE_NAME = 'Sample invoice';

const ROW_TOP = [260, 285, 310];

const box = (
  key: string,
  label: string,
  x: number,
  textY: number,
  width: number,
  type: FieldType,
  extra: Partial<FieldDefinition> = {},
): FieldDefinition => ({
  key,
  label,
  page: 1,
  x,
  y: textY - 4,
  width,
  height: 20,
  type,
  ...extra,
});

export const SAMPLE_TEMPLATE_FIELDS: FieldDefinition[] = [
  box('invoice_number', 'Invoice number', 136, 110, 170, FieldType.Text),
  box('invoice_date', 'Invoice date', 406, 110, 130, FieldType.Date),
  box('customer', 'Customer', 136, 140, 300, FieldType.Text),
  box('po_number', 'PO number', 136, 170, 300, FieldType.Text, { regex: 'PO-\\d+' }),
  box('line1_amount', 'Line 1 amount', 476, ROW_TOP[0], 80, FieldType.Number),
  box('line2_amount', 'Line 2 amount', 476, ROW_TOP[1], 80, FieldType.Number),
  box('line3_amount', 'Line 3 amount', 476, ROW_TOP[2], 80, FieldType.Number),
  box('subtotal', 'Subtotal', 476, 360, 80, FieldType.Number, { includeInTotals: false }),
  box('tax', 'Tax', 476, 385, 80, FieldType.Number, { includeInTotals: false }),
  box('total', 'Total due', 476, 410, 80, FieldType.Number, { includeInTotals: false }),
  // nothing is printed here, so it shows up as a missing field
  box('approved_by', 'Approved by', 136, 480, 250, FieldType.Text),
];

/** What a correct extraction of the sample PDF returns, keyed by field key. */
export const SAMPLE_EXPECTED: Record<string, string | number | null> = {
  invoice_number: 'INV-2024-0042',
  invoice_date: '2024-03-15',
  customer: 'Acme Industries Ltd.',
  po_number: 'PO-77812',
  line1_amount: 1200,
  line2_amount: 240,
  line3_amount: 160.5,
  subtotal: 1600.5,
  tax: 160.05,
  total: 1760.55,
  approved_by: null,
};

export function buildSampleInvoicePdf(): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: { Title: 'Sample invoice INV-2024-0042' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const label = (text: string, x: number, y: number) =>
      doc.font('Helvetica').fontSize(10).fillColor('#555555').text(text, x, y, { lineBreak: false });
    const value = (text: string, x: number, y: number, bold = false) =>
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(10)
        .fillColor('#000000')
        .text(text, x, y, { lineBreak: false });

    doc.font('Helvetica-Bold').fontSize(24).fillColor('#000000').text('INVOICE', 50, 50);
    doc.font('Helvetica').fontSize(10).fillColor('#555555').text('Northwind Design Studio', 50, 82);

    label('Invoice No:', 50, 110);
    value('INV-2024-0042', 140, 110, true);
    label('Invoice Date:', 320, 110);
    value('15/03/2024', 410, 110);
    label('Bill To:', 50, 140);
    value('Acme Industries Ltd.', 140, 140);
    label('Reference:', 50, 170);
    value('PO-77812 / Project Atlas', 140, 170);

    doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000');
    doc.text('Description', 50, 230, { lineBreak: false });
    doc.text('Qty', 330, 230, { lineBreak: false });
    doc.text('Unit price', 390, 230, { lineBreak: false });
    doc.text('Amount', 480, 230, { lineBreak: false });
    doc.moveTo(50, 248).lineTo(545, 248).strokeColor('#999999').stroke();

    const rows = [
      ['Brand identity design', '1', '$1,200.00', '$1,200.00'],
      ['Website hosting (12 months)', '12', '$20.00', '$240.00'],
      ['Support hours', '3', '$53.50', '$160.50'],
    ];
    rows.forEach((row, i) => {
      const y = ROW_TOP[i];
      value(row[0], 50, y);
      value(row[1], 330, y);
      value(row[2], 390, y);
      value(row[3], 480, y);
    });

    label('Subtotal:', 390, 360);
    value('$1,600.50', 480, 360);
    label('Tax (10%):', 390, 385);
    value('$160.05', 480, 385);
    label('Total:', 390, 410);
    value('$1,760.55', 480, 410, true);

    label('Approved by:', 50, 480);
    doc.moveTo(136, 494).lineTo(386, 494).strokeColor('#999999').stroke();

    doc.end();
  });
}
