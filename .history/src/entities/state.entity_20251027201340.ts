import { Entity, Column, PrimaryColumn, OneToMany } from 'typeorm';
import { Lga } from './lga.entity';

@Entity('states')
export class State {
  @PrimaryColumn()
  id: string; // INEC state_id like "1", "2", etc.

  @Column({ unique: true })
  code: string; // e.g. "NG-ABIA", "NG-LAGOS"

  @Column()
  name: string; // e.g. "ABIA", "LAGOS"

  @OneToMany(() => Lga, (lga) => lga.state)
  lgas: Lga[];

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
  updatedAt: Date;
}
