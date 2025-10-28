import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './user.entity';
import { PollingUnit } from './polling-unit.entity';
@Entity('observer_assignments')
export class ObserverAssignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
  @Column({ name: 'user_id' })
  userId: string;
  @ManyToOne(() => PollingUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pu_code', referencedColumnName: 'code' })
  pu: PollingUnit;
  @Column({ name: 'pu_code' })
  puCode: string;
  @Column({ type: 'timestamptz' })
  start_at: Date;
  @Column({ type: 'timestamptz' })
  end_at: Date;
}
