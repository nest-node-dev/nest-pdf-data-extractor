import { BadRequestException, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { memoryStorage } from 'multer';
import { ExtractionModule } from '../extraction/extraction.module';
import { ReportsModule } from '../reports/reports.module';
import { TemplatesModule } from '../templates/templates.module';
import { DocumentRecord } from './document.entity';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([DocumentRecord]),
    TemplatesModule,
    ExtractionModule,
    ReportsModule,
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        // files are small and validated before anything touches the disk
        storage: memoryStorage(),
        limits: { fileSize: Number(config.get('MAX_UPLOAD_MB', 10)) * 1024 * 1024, files: 1 },
        fileFilter: (_req, file, cb) => {
          if (file.mimetype !== 'application/pdf') {
            return cb(new BadRequestException('Only PDF files are accepted'), false);
          }
          cb(null, true);
        },
      }),
    }),
  ],
  controllers: [DocumentsController],
  providers: [DocumentsService],
})
export class DocumentsModule {}
