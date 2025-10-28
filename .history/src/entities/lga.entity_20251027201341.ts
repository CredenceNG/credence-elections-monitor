import { Entity, Column, PrimaryColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { State } from './state.entity';
import { Ward } from './ward.entity';

@Entity('lgas')
export class Lga {
  @PrimaryColumn()
  id: string; // INEC local_government_id like "1", "2", etc.

  @Column({ unique: true })
  code: string; // e.g. "NG-ABIA-ABA-NORTH"

  @Column()
  name: string; // e.g. "ABA NORTH"

  @ManyToOne(() => State, state => state.lgas, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'state_id', referencedColumnName: 'id' })
  state: State;

  @Column({ name: 'state_id' })
  stateId: string;

  @OneToMany(() => Ward, (ward) => ward.lga)
  wards: Ward[];

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
  updatedAt: Date;
}
