import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ReportsService } from '../reports/reports.service';
import {
  DocumentListItemDto,
  DocumentResponseDto,
  UploadDocumentDto,
} from './dto/document.dto';
import { DocumentsService } from './documents.service';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@ApiTags('documents')
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documents: DocumentsService,
    private readonly reports: ReportsService,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('pdf'))
  @ApiOperation({
    summary: 'Upload a PDF and extract data with a template',
    description: 'Multipart form with the PDF in field "pdf" and the template id in "templateId".',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadDocumentDto })
  @ApiCreatedResponse({ type: DocumentResponseDto })
  create(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: UploadDocumentDto,
  ): Promise<DocumentResponseDto> {
    return this.documents.create(file, dto.templateId);
  }

  @Get()
  @ApiOperation({ summary: 'List extraction results' })
  @ApiOkResponse({ type: [DocumentListItemDto] })
  list(): Promise<DocumentListItemDto[]> {
    return this.documents.list();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get extracted data for a document' })
  @ApiOkResponse({ type: DocumentResponseDto })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<DocumentResponseDto> {
    return this.documents.get(id);
  }

  @Get(':id/report.pdf')
  @ApiOperation({ summary: 'Summary report as PDF' })
  @ApiProduces('application/pdf')
  async reportPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const record = await this.documents.findOne(id);
    const buffer = await this.reports.toPdf(record);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="report-${id}.pdf"`,
    });
    return new StreamableFile(buffer);
  }

  @Get(':id/report.xlsx')
  @ApiOperation({ summary: 'Summary report as Excel workbook' })
  @ApiProduces(XLSX_MIME)
  async reportXlsx(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const record = await this.documents.findOne(id);
    const buffer = await this.reports.toXlsx(record);
    res.set({
      'Content-Type': XLSX_MIME,
      'Content-Disposition': `attachment; filename="report-${id}.xlsx"`,
    });
    return new StreamableFile(buffer);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a result and its stored PDF' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.documents.remove(id);
  }
}
