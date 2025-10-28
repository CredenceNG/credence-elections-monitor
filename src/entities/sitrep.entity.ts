import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity('sitreps')
export class Sitrep {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  lga_code: string;

  @Column({ type: 'date' })
  report_date: string; // YYYY-MM-DD

  @Column({ type: 'jsonb' })
  stats: Record<string, any>;

  @Column({ type: 'text', nullable: true })
  summary?: string;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at: Date;
}
