import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';
@Entity('incidents')
export class Incident {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @Column({ name: 'pu_code' })
  puCode: string;
  @Column({ name: 'category', nullable: true })
  category: string;
  @Column({ name: 'severity', nullable: true })
  severity: string;
  @Column({ name: 'description', nullable: true })
  description: string;
  @Column({ type: 'timestamptz' })
  device_ts: Date;

  @Column({ type: 'geography', spatialFeatureType: 'Point', srid: 4326, nullable: true })
  coords: string | null;

  @Column({ nullable: true })
  ward_code?: string;

  @Column({ nullable: true })
  lga_code?: string;

  @Column({ nullable: true })
  duplicate_of?: string;  // points to canonical incident id when deduped
  @Column({ type: 'timestamptz', default: () => 'now()' })
  server_ts: Date;
}
