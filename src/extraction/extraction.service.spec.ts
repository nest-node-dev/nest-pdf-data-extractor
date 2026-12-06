import { UnprocessableEntityException } from '@nestjs/common';
import {
  buildSampleInvoicePdf,
  SAMPLE_EXPECTED,
  SAMPLE_TEMPLATE_FIELDS,
} from '../samples/sample-invoice';
import { ExtractionService } from './extraction.service';
import { FieldDefinition, FieldType } from './extraction.types';
import { PdfTextService } from './pdf-text.service';

describe('ExtractionService (real PDF)', () => {
  const pdfText = new PdfTextService();
  const service = new ExtractionService(pdfText);
  let pdf: Buffer;

  beforeAll(async () => {
    pdf = await buildSampleInvoicePdf();
  });

  it('reads text items with top-left coordinates', async () => {
    const [page] = await pdfText.extract(pdf);
    expect(page.width).toBeCloseTo(595.28, 0);
    expect(page.height).toBeCloseTo(841.89, 0);

    const invoiceNo = page.items.find((i) => i.str.includes('INV-2024-0042'));
    expect(invoiceNo).toBeDefined();
    // printed at (140, 110) in the sample layout
    expect(invoiceNo!.x).toBeCloseTo(140, 0);
    expect(invoiceNo!.y).toBeGreaterThan(100);
    expect(invoiceNo!.y).toBeLessThan(120);
  });

  it('extracts every field of the sample template', async () => {
    const result = await service.extract(pdf, SAMPLE_TEMPLATE_FIELDS);

    expect(result.pageCount).toBe(1);
    for (const field of result.fields) {
      expect(field.value).toEqual(SAMPLE_EXPECTED[field.key]);
    }
  });

  it('flags the empty box as missing and the rest as found', async () => {
    const result = await service.extract(pdf, SAMPLE_TEMPLATE_FIELDS);
    const missing = result.fields.filter((f) => f.status === 'missing').map((f) => f.key);

    expect(missing).toEqual(['approved_by']);
    expect(result.summary).toMatchObject({ totalFields: 11, found: 10, missing: 1 });
  });

  it('totals only the line items, not subtotal, tax or total', async () => {
    const result = await service.extract(pdf, SAMPLE_TEMPLATE_FIELDS);
    expect(result.summary.numericFieldsCounted).toBe(3);
    expect(result.summary.numericTotal).toBe(1600.5);
  });

  it('follows the box, not the label: moving a box changes the value', async () => {
    const customerBox = SAMPLE_TEMPLATE_FIELDS.find((f) => f.key === 'customer')!;
    const moved: FieldDefinition = { ...customerBox, y: customerBox.y - 30 }; // now over "Invoice No" row
    const result = await service.extract(pdf, [moved]);
    expect(result.fields[0].value).not.toBe('Acme Industries Ltd.');
  });

  it('reports a box over blank space as missing', async () => {
    const blank: FieldDefinition = {
      key: 'blank',
      label: 'Blank',
      page: 1,
      x: 50,
      y: 700,
      width: 100,
      height: 20,
      type: FieldType.Text,
    };
    const result = await service.extract(pdf, [blank]);
    expect(result.fields[0]).toMatchObject({ status: 'missing', value: null });
  });

  it('rejects data that is not a PDF', async () => {
    await expect(pdfText.extract(Buffer.from('not a pdf'))).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });
});
