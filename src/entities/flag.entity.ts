import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity('flags')
export class Flag {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  target_type: 'incident' | 'result';

  @Column()
  target_id: string;

  @Column()
  reason: string;

  @Column({ nullable: true })
  details?: string;

  @Column({ default: 'low' })
  severity: 'low' | 'medium' | 'high' | 'critical';

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at: Date;

  @Column({ nullable: true })
  created_by?: string;
}
