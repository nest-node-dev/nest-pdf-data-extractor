import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ExtractedField, ExtractionSummary } from '../extraction/extraction.types';
import { Template } from '../templates/template.entity';

/** One uploaded PDF together with the result of running a template over it. */
@Entity('documents')
export class DocumentRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  originalName: string;

  /** file name inside the upload directory */
  @Column({ type: 'varchar' })
  storedName: string;

  @Column({ type: 'integer' })
  size: number;

  @Column({ type: 'integer' })
  pageCount: number;

  @Column({ type: 'varchar', nullable: true })
  templateId: string | null;

  @ManyToOne(() => Template, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'templateId' })
  template?: Template | null;

  /** kept separately so reports still make sense after the template is deleted */
  @Column({ type: 'varchar' })
  templateName: string;

  @Column({ type: 'simple-json' })
  fields: ExtractedField[];

  @Column({ type: 'simple-json' })
  summary: ExtractionSummary;

  @CreateDateColumn()
  createdAt: Date;
}
