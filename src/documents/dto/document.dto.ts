import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { FieldType } from '../../extraction/extraction.types';

export class UploadDocumentDto {
  @ApiProperty({ type: 'string', format: 'binary', description: 'PDF file, up to 10 MB' })
  pdf: unknown;

  @ApiProperty({ format: 'uuid', description: 'Template that describes where the fields are' })
  @IsUUID()
  templateId: string;
}

export class ExtractedFieldDto {
  @ApiProperty() key: string;
  @ApiProperty() label: string;
  @ApiProperty({ enum: FieldType }) type: FieldType;
  @ApiProperty() page: number;
  @ApiProperty({ nullable: true, type: String }) raw: string | null;
  @ApiProperty({ nullable: true, oneOf: [{ type: 'string' }, { type: 'number' }] })
  value: string | number | null;
  @ApiProperty({ enum: ['found', 'missing'] }) status: 'found' | 'missing';
  @ApiProperty() inTotal: boolean;
  @ApiPropertyOptional() note?: string;
}

export class SummaryDto {
  @ApiProperty() totalFields: number;
  @ApiProperty() found: number;
  @ApiProperty() missing: number;
  @ApiProperty() numericFieldsCounted: number;
  @ApiProperty() numericTotal: number;
}

export class DocumentResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() originalName: string;
  @ApiProperty() size: number;
  @ApiProperty() pageCount: number;
  @ApiProperty({ nullable: true, type: String }) templateId: string | null;
  @ApiProperty() templateName: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: SummaryDto }) summary: SummaryDto;
  @ApiProperty({ type: [ExtractedFieldDto] }) fields: ExtractedFieldDto[];
}

export class DocumentListItemDto {
  @ApiProperty() id: string;
  @ApiProperty() originalName: string;
  @ApiProperty() templateName: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: SummaryDto }) summary: SummaryDto;
}
