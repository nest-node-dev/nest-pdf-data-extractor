import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateTemplateDto, UpdateTemplateDto } from './dto/template.dto';
import { Template } from './template.entity';
import { TemplatesService } from './templates.service';

@ApiTags('templates')
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Post()
  @ApiOperation({ summary: 'Create an extraction template' })
  create(@Body() dto: CreateTemplateDto): Promise<Template> {
    return this.templates.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List templates' })
  findAll(): Promise<Template[]> {
    return this.templates.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one template' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Template> {
    return this.templates.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a template (send only the properties to change)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTemplateDto,
  ): Promise<Template> {
    return this.templates.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Delete a template',
    description: 'Existing extraction results are kept.',
  })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.templates.remove(id);
  }
}
