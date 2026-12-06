import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import { Repository } from 'typeorm';
import { ExtractionService } from '../extraction/extraction.service';
import { TemplatesService } from '../templates/templates.service';
import { DocumentRecord } from './document.entity';
import { DocumentListItemDto, DocumentResponseDto } from './dto/document.dto';

@Injectable()
export class DocumentsService implements OnModuleInit {
  private readonly uploadDir: string;

  constructor(
    @InjectRepository(DocumentRecord) private readonly repo: Repository<DocumentRecord>,
    private readonly templates: TemplatesService,
    private readonly extraction: ExtractionService,
    config: ConfigService,
  ) {
    this.uploadDir = path.resolve(config.get<string>('UPLOAD_DIR', './uploads'));
  }

  async onModuleInit(): Promise<void> {
    await fs.mkdir(this.uploadDir, { recursive: true });
  }

  async create(
    file: Express.Multer.File | undefined,
    templateId: string,
  ): Promise<DocumentResponseDto> {
    if (!file) {
      throw new BadRequestException('PDF file is required (multipart field "pdf")');
    }
    // the mime type is client supplied, so also check the file signature
    if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      throw new BadRequestException('File content is not a PDF');
    }

    const template = await this.templates.findOne(templateId);
    const result = await this.extraction.extract(file.buffer, template.fields);

    const storedName = `${randomUUID()}.pdf`;
    const storedPath = path.join(this.uploadDir, storedName);
    await fs.writeFile(storedPath, file.buffer);

    try {
      const saved = await this.repo.save(
        this.repo.create({
          originalName: file.originalname,
          storedName,
          size: file.size,
          pageCount: result.pageCount,
          templateId: template.id,
          templateName: template.name,
          fields: result.fields,
          summary: result.summary,
        }),
      );
      return this.toResponse(saved);
    } catch (err) {
      await fs.rm(storedPath, { force: true });
      throw err;
    }
  }

  async list(): Promise<DocumentListItemDto[]> {
    const records = await this.repo.find({ order: { createdAt: 'DESC' } });
    return records.map(({ id, originalName, templateName, createdAt, summary }) => ({
      id,
      originalName,
      templateName,
      createdAt,
      summary,
    }));
  }

  async findOne(id: string): Promise<DocumentRecord> {
    const record = await this.repo.findOneBy({ id });
    if (!record) throw new NotFoundException(`Document ${id} not found`);
    return record;
  }

  async get(id: string): Promise<DocumentResponseDto> {
    return this.toResponse(await this.findOne(id));
  }

  async remove(id: string): Promise<void> {
    const record = await this.findOne(id);
    await this.repo.remove(record);
    await fs.rm(path.join(this.uploadDir, record.storedName), { force: true });
  }

  private toResponse(record: DocumentRecord): DocumentResponseDto {
    return {
      id: record.id,
      originalName: record.originalName,
      size: record.size,
      pageCount: record.pageCount,
      templateId: record.templateId,
      templateName: record.templateName,
      createdAt: record.createdAt,
      summary: record.summary,
      fields: record.fields,
    };
  }
}
