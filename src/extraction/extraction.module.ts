import { Module } from '@nestjs/common';
import { ExtractionService } from './extraction.service';
import { PdfTextService } from './pdf-text.service';

@Module({
  providers: [PdfTextService, ExtractionService],
  exports: [ExtractionService],
})
export class ExtractionModule {}
