import { Entity, Column, PrimaryColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Lga } from './lga.entity';
import { PollingUnit } from './polling-unit.entity';

@Entity('wards')
export class Ward {
  @PrimaryColumn()
  id: string; // INEC ward_id like "1", "2", etc.

  @Column({ unique: true })
  code: string; // e.g. "NG-ABIA-ABA-NORTH-EZIAMA"

  @Column()
  name: string; // e.g. "EZIAMA"

  @ManyToOne(() => Lga, lga => lga.wards, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lga_id', referencedColumnName: 'id' })
  lga: Lga;

  @Column({ name: 'lga_id' })
  lgaId: string;

  @OneToMany(() => PollingUnit, (pu) => pu.ward)
  pollingUnits: PollingUnit[];

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
  updatedAt: Date;
}
