import { mkdirSync } from 'fs';
import * as path from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentsModule } from './documents/documents.module';
import { TemplatesModule } from './templates/templates.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const location = path.resolve(config.get<string>('DATABASE_PATH', './data/app.sqlite'));
        mkdirSync(path.dirname(location), { recursive: true });
        return {
          type: 'sqljs' as const,
          location,
          autoSave: true,
          autoLoadEntities: true,
          synchronize: true,
        };
      },
    }),
    TemplatesModule,
    DocumentsModule,
  ],
})
export class AppModule {}
