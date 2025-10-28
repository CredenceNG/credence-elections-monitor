import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';
@Entity('results')
export class Result {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @Column({ name: 'pu_code' })
  puCode: string;
  @Column({ type: 'jsonb' })
  tallies: Record<string, number>;
  @Column({ type: 'timestamptz' })
  device_ts: Date;
  @Column({ type: 'timestamptz', default: () => 'now()' })
  server_ts: Date;
  @Column({ default: 'pending' })
  status: string;
}
