import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { FieldDefinition, FieldType } from '../../extraction/extraction.types';

export class FieldDefinitionDto implements FieldDefinition {
  @ApiProperty({ example: 'invoice_number', description: 'Unique within the template' })
  @IsString()
  @Matches(/^[A-Za-z_][A-Za-z0-9_]*$/, {
    message: 'key must start with a letter or underscore and contain only letters, digits and underscores',
  })
  @MaxLength(64)
  key: string;

  @ApiProperty({ example: 'Invoice number' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  label: string;

  @ApiProperty({ example: 1, description: 'Page number, starting at 1' })
  @IsInt()
  @Min(1)
  page: number;

  @ApiProperty({ example: 136, description: 'Left edge in points, origin top-left' })
  @IsNumber()
  @Min(0)
  @Max(20000)
  x: number;

  @ApiProperty({ example: 106, description: 'Top edge in points, origin top-left' })
  @IsNumber()
  @Min(0)
  @Max(20000)
  y: number;

  @ApiProperty({ example: 170 })
  @IsNumber()
  @Min(1)
  @Max(20000)
  width: number;

  @ApiProperty({ example: 20 })
  @IsNumber()
  @Min(1)
  @Max(20000)
  height: number;

  @ApiProperty({ enum: FieldType, example: FieldType.Text })
  @IsEnum(FieldType)
  type: FieldType;

  @ApiPropertyOptional({
    example: 'PO-\\d+',
    description:
      'Applied to the text found in the box. The first capture group is used if present, otherwise the whole match.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  regex?: string;

  @ApiPropertyOptional({
    default: true,
    description: 'Number fields only: include the value in the numeric total of the report',
  })
  @IsOptional()
  @IsBoolean()
  includeInTotals?: boolean;
}

export class CreateTemplateDto {
  @ApiProperty({ example: 'Sample invoice' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'Layout of the sample invoice PDF' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ type: [FieldDefinitionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => FieldDefinitionDto)
  fields: FieldDefinitionDto[];
}

export class UpdateTemplateDto extends PartialType(CreateTemplateDto) {}
