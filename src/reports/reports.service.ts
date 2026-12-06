import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { DocumentRecord } from '../documents/document.entity';
import { FieldType } from '../extraction/extraction.types';
import { displayValue, formatAmount } from './report-format';

type ReportInput = Pick<
  DocumentRecord,
  'id' | 'originalName' | 'templateName' | 'pageCount' | 'fields' | 'summary' | 'createdAt'
>;

const COLUMNS = [
  { title: 'Field', width: 150 },
  { title: 'Type', width: 55 },
  { title: 'Value', width: 190 },
  { title: 'Status', width: 100 },
];
const ROW_HEIGHT = 20;
const MARGIN = 50;

@Injectable()
export class ReportsService {
  toPdf(record: ReportInput): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: MARGIN,
        info: { Title: `Extraction report - ${record.originalName}` },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const left = MARGIN;
      const bottom = doc.page.height - MARGIN - ROW_HEIGHT;
      const { summary } = record;

      doc.font('Helvetica-Bold').fontSize(18).text('Extraction report', left, MARGIN);
      doc.moveDown(0.5).font('Helvetica').fontSize(10).fillColor('#444444');
      doc.text(`Document: ${record.originalName}`);
      doc.text(`Template: ${record.templateName}`);
      doc.text(`Pages: ${record.pageCount}`);
      doc.text(`Extracted: ${record.createdAt.toISOString()}`);
      doc.text(
        `Fields: ${summary.found} of ${summary.totalFields} found, ${summary.missing} missing`,
      );

      let y = doc.y + 20;
      const drawHeader = () => {
        doc.rect(left, y, 495, ROW_HEIGHT).fill('#e8ecf1');
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000');
        let x = left;
        for (const col of COLUMNS) {
          doc.text(col.title, x + 5, y + 5, { width: col.width - 10, lineBreak: false });
          x += col.width;
        }
        y += ROW_HEIGHT;
      };
      const ensureRoom = () => {
        if (y > bottom) {
          doc.addPage();
          y = MARGIN;
          drawHeader();
        }
      };

      drawHeader();
      for (const field of record.fields) {
        ensureRoom();
        const missing = field.status === 'missing';
        const cells = [
          field.label,
          field.type,
          displayValue(field),
          missing ? `missing${field.note ? ` (${field.note})` : ''}` : 'found',
        ];
        doc.font('Helvetica').fontSize(9).fillColor(missing ? '#b00020' : '#000000');
        let x = left;
        cells.forEach((cell, i) => {
          doc.text(cell, x + 5, y + 5, {
            width: COLUMNS[i].width - 10,
            height: ROW_HEIGHT - 6,
            ellipsis: true,
          });
          x += COLUMNS[i].width;
        });
        y += ROW_HEIGHT;
        doc.moveTo(left, y).lineTo(left + 495, y).lineWidth(0.5).strokeColor('#dddddd').stroke();
      }

      // totals for numeric fields
      y += 20;
      ensureRoom();
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#000000').text('Numeric totals', left, y);
      y += 22;

      const counted = record.fields.filter(
        (f) => f.type === FieldType.Number && f.status === 'found',
      );
      if (counted.length === 0) {
        doc.font('Helvetica').fontSize(10).text('No numeric fields were found.', left, y);
      } else {
        doc.font('Helvetica').fontSize(10);
        doc.text(
          `Sum of ${summary.numericFieldsCounted} numeric field(s) included in totals: ${formatAmount(summary.numericTotal)}`,
          left,
          y,
        );
        y += 16;
        doc.fontSize(9).fillColor('#444444').text(
          'Fields marked "exclude from totals" in the template (for example a printed subtotal) are not added.',
          left,
          y,
          { width: 495 },
        );
      }

      doc.end();
    });
  }

  async toXlsx(record: ReportInput): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.created = record.createdAt;

    const summarySheet = workbook.addWorksheet('Summary');
    summarySheet.columns = [{ width: 24 }, { width: 50 }];
    const { summary } = record;
    const rows: [string, string | number][] = [
      ['Document', record.originalName],
      ['Template', record.templateName],
      ['Pages', record.pageCount],
      ['Extracted', record.createdAt.toISOString()],
      ['Fields total', summary.totalFields],
      ['Fields found', summary.found],
      ['Fields missing', summary.missing],
      ['Numeric fields in total', summary.numericFieldsCounted],
      ['Numeric total', summary.numericTotal],
    ];
    rows.forEach((row) => summarySheet.addRow(row));
    summarySheet.getColumn(1).font = { bold: true };
    summarySheet.getCell('B9').numFmt = '#,##0.00';
    summarySheet.getColumn(2).alignment = { horizontal: 'left' };

    const sheet = workbook.addWorksheet('Fields');
    sheet.columns = [
      { header: 'Field', key: 'label', width: 24 },
      { header: 'Key', key: 'key', width: 18 },
      { header: 'Type', key: 'type', width: 10 },
      { header: 'Page', key: 'page', width: 7 },
      { header: 'Value', key: 'value', width: 28 },
      { header: 'Status', key: 'status', width: 10 },
      { header: 'Note', key: 'note', width: 30 },
    ];
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];

    for (const field of record.fields) {
      const row = sheet.addRow({
        label: field.label,
        key: field.key,
        type: field.type,
        page: field.page,
        value: this.cellValue(field.type, field.value),
        status: field.status,
        note: field.note ?? '',
      });
      const valueCell = row.getCell('value');
      valueCell.alignment = { horizontal: 'left' };
      if (field.type === FieldType.Number) valueCell.numFmt = '#,##0.00';
      if (field.type === FieldType.Date) valueCell.numFmt = 'yyyy-mm-dd';
      if (field.status === 'missing') row.font = { color: { argb: 'FFB00020' } };
    }

    // total over the numeric fields that count towards the report total
    const totalRow = sheet.addRow({ label: 'Numeric total' });
    totalRow.font = { bold: true };
    const totalCell = totalRow.getCell('value');
    totalCell.value = { formula: this.totalFormula(record), result: summary.numericTotal };
    totalCell.numFmt = '#,##0.00';
    totalCell.alignment = { horizontal: 'left' };

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  private cellValue(type: FieldType, value: string | number | null): ExcelJS.CellValue {
    if (value === null) return null;
    if (type === FieldType.Date && typeof value === 'string') return new Date(`${value}T00:00:00Z`);
    return value;
  }

  /**
   * SUM over the value cells of the fields that count towards the total. The
   * Fields sheet has a header in row 1, so field i sits in row i + 2.
   */
  private totalFormula(record: ReportInput): string {
    const cells = record.fields.flatMap((f, i) => (f.inTotal ? [`E${i + 2}`] : []));
    return cells.length ? `SUM(${cells.join(',')})` : '0';
  }
}
