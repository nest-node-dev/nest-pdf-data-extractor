import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SAMPLE_TEMPLATE_FIELDS, SAMPLE_TEMPLATE_NAME } from '../samples/sample-invoice';
import { TemplatesService } from './templates.service';

/** Creates the template that matches `npm run sample` so the flow works out of the box. */
@Injectable()
export class TemplateSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TemplateSeederService.name);

  constructor(
    private readonly templates: TemplatesService,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get<string>('SEED_SAMPLE_TEMPLATE', 'true') === 'false') return;
    if (await this.templates.findByName(SAMPLE_TEMPLATE_NAME)) return;

    const template = await this.templates.create({
      name: SAMPLE_TEMPLATE_NAME,
      description: 'Layout of the PDF created by "npm run sample"',
      fields: SAMPLE_TEMPLATE_FIELDS,
    });
    this.logger.log(`Seeded template "${template.name}" (${template.id})`);
  }
}
