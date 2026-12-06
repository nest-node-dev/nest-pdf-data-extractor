import { Injectable } from '@nestjs/common';
import { extractFields, summarize } from './field-matcher';
import { ExtractionResult, FieldDefinition, PageText } from './extraction.types';
import { PdfTextService } from './pdf-text.service';

@Injectable()
export class ExtractionService {
  constructor(private readonly pdfText: PdfTextService) {}

  async extract(pdf: Buffer, definitions: FieldDefinition[]): Promise<ExtractionResult> {
    const pages = await this.pdfText.extract(pdf);
    return this.match(pages, definitions);
  }

  /** Pure part of the pipeline, handy for tests and for re-running a template. */
  match(pages: PageText[], definitions: FieldDefinition[]): ExtractionResult {
    const fields = extractFields(definitions, pages);
    return {
      pageCount: pages.length,
      fields,
      summary: summarize(fields),
    };
  }
}
