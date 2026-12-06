import * as ExcelJS from 'exceljs';
import { ExtractionService } from '../extraction/extraction.service';
import { PdfTextService } from '../extraction/pdf-text.service';
import { buildSampleInvoicePdf, SAMPLE_TEMPLATE_FIELDS } from '../samples/sample-invoice';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  const reports = new ReportsService();
  let record: Parameters<ReportsService['toPdf']>[0];

  beforeAll(async () => {
    const extraction = new ExtractionService(new PdfTextService());
    const result = await extraction.extract(await buildSampleInvoicePdf(), SAMPLE_TEMPLATE_FIELDS);
    record = {
      id: '00000000-0000-4000-8000-000000000000',
      originalName: 'sample-invoice.pdf',
      templateName: 'Sample invoice',
      pageCount: result.pageCount,
      fields: result.fields,
      summary: result.summary,
      createdAt: new Date('2024-03-20T10:00:00Z'),
    };
  });

  it('builds a PDF report', async () => {
    const buffer = await reports.toPdf(record);
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it('builds an Excel report with values and a numeric total', async () => {
    const buffer = await reports.toXlsx(record);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);

    const sheet = workbook.getWorksheet('Fields')!;
    const rows = new Map<string, ExcelJS.CellValue>();
    sheet.eachRow((row, n) => {
      if (n > 1) rows.set(String(row.getCell('B').value ?? row.getCell('A').value), row.getCell('E').value);
    });

    expect(rows.get('invoice_number')).toBe('INV-2024-0042');
    expect(rows.get('line3_amount')).toBe(160.5);
    expect(rows.get('approved_by')).toBeNull();

    const total = rows.get('Numeric total') as ExcelJS.CellFormulaValue;
    expect(total.result).toBe(1600.5);

    const summary = workbook.getWorksheet('Summary')!;
    expect(summary.getCell('B9').value).toBe(1600.5);
  });
});
