import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

/**
 * INEC Polling Unit Entity
 * Stores official data scraped from INEC CVR portal
 * This is the source of truth for polling unit data
 */
@Entity('inec_polling_units')
@Index(['state', 'lga', 'ward'])
@Index(['inecCode'], { unique: true })
export class InecPollingUnit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'inec_code', unique: true })
  inecCode: string; // Official INEC code

  @Column({ name: 'pu_name' })
  puName: string;

  @Column()
  state: string;

  @Column({ name: 'state_code' })
  stateCode: string; // e.g., "05" for Bauchi

  @Column()
  lga: string;

  @Column({ name: 'lga_code', type: 'varchar', nullable: true })
  lgaCode: string | null;

  @Column({ name: 'registration_area' })
  registrationArea: string; // Ward/RA

  @Column({ type: 'varchar', nullable: true })
  ward: string | null;

  @Column({ name: 'delimitation_code', type: 'varchar', nullable: true })
  delimitationCode: string | null;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  latitude: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  longitude: number | null;

  @Column({ type: 'geography', spatialFeatureType: 'Point', srid: 4326, nullable: true })
  geom: any | null;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ name: 'formatted_address', type: 'text', nullable: true })
  formattedAddress: string | null;

  @Column({ name: 'registered_voters', type: 'integer', nullable: true })
  registeredVoters: number | null;

  @Column({ name: 'scraped_at', type: 'timestamp' })
  scrapedAt: Date;

  @Column({ name: 'verified', type: 'boolean', default: false })
  verified: boolean; // Whether coordinates have been verified

  @Column({ name: 'data_source', default: 'INEC_CVR' })
  dataSource: string; // INEC_CVR, INEC_API, MANUAL, etc.

  @Column({ type: 'jsonb', nullable: true })
  metadata: any; // Additional data from INEC

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
