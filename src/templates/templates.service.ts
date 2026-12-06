import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FieldDefinition } from '../extraction/extraction.types';
import { CreateTemplateDto, UpdateTemplateDto } from './dto/template.dto';
import { Template } from './template.entity';

@Injectable()
export class TemplatesService {
  constructor(
    @InjectRepository(Template) private readonly repo: Repository<Template>,
  ) {}

  findAll(): Promise<Template[]> {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<Template> {
    const template = await this.repo.findOneBy({ id });
    if (!template) throw new NotFoundException(`Template ${id} not found`);
    return template;
  }

  findByName(name: string): Promise<Template | null> {
    return this.repo.findOneBy({ name });
  }

  async create(dto: CreateTemplateDto): Promise<Template> {
    this.assertFields(dto.fields);
    await this.assertNameFree(dto.name);
    return this.repo.save(
      this.repo.create({
        name: dto.name,
        description: dto.description ?? null,
        fields: dto.fields,
      }),
    );
  }

  async update(id: string, dto: UpdateTemplateDto): Promise<Template> {
    const template = await this.findOne(id);
    if (dto.name !== undefined && dto.name !== template.name) {
      await this.assertNameFree(dto.name);
      template.name = dto.name;
    }
    if (dto.description !== undefined) template.description = dto.description;
    if (dto.fields !== undefined) {
      this.assertFields(dto.fields);
      template.fields = dto.fields;
    }
    return this.repo.save(template);
  }

  async remove(id: string): Promise<void> {
    const template = await this.findOne(id);
    await this.repo.remove(template);
  }

  private async assertNameFree(name: string): Promise<void> {
    if (await this.findByName(name)) {
      throw new ConflictException(`A template named "${name}" already exists`);
    }
  }

  /** Checks that go beyond what class-validator can express per property. */
  private assertFields(fields: FieldDefinition[]): void {
    const seen = new Set<string>();
    for (const field of fields) {
      if (seen.has(field.key)) {
        throw new BadRequestException(`Duplicate field key "${field.key}"`);
      }
      seen.add(field.key);

      if (field.regex !== undefined) {
        try {
          new RegExp(field.regex);
        } catch {
          throw new BadRequestException(
            `Field "${field.key}" has an invalid regex: ${field.regex}`,
          );
        }
      }
    }
  }
}
