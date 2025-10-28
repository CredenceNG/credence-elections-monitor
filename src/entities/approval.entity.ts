import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity('approvals')
export class Approval {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  target_type: 'incident' | 'result' | 'flag';

  @Column()
  target_id: string;

  @Column()
  action: 'verify' | 'reject' | 'close';

  @Column({ default: 'pending' })
  status: 'pending' | 'approved' | 'rejected';

  @Column({ nullable: true })
  note?: string;

  @Column({ nullable: true })
  decided_by?: string;

  @Column({ type: 'timestamptz', nullable: true })
  decided_at?: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at: Date;
}
