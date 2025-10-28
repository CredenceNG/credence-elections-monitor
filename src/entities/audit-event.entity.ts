import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity('audit_events')
export class AuditEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  actor_user_id: string;

  @Column()
  action: string;

  @Column({ nullable: true })
  target_type?: string;

  @Column({ nullable: true })
  target_id?: string;

  @Column({ type: 'jsonb', default: {} })
  meta: Record<string, any>;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at: Date;
}
