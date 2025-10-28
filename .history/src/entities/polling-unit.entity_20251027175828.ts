import { Entity, Column, PrimaryColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Ward } from './ward.entity';
import { Lga } from './lga.entity';
import { State } from './state.entity';

@Entity('polling_units')
export class PollingUnit {
  @PrimaryColumn()
  id: string; // INEC unit id like "1", "2", etc.

  @Column({ unique: true })
  code: string; // Auto-generated or delimitation-based

  @Column()
  name: string; // Polling unit name

  // INEC-specific fields
  @Column({ nullable: true })
  abbreviation: string; // e.g. "005", "006"

  @Column({ nullable: true })
  units: string; // Same as abbreviation usually

  @Column({ nullable: true })
  delimitation: string; // e.g. "01/01/01/005"

  @Column({ nullable: true })
  remark: string; // e.g. "EXISTING PU", "NEW PU"

  @Column({ name: 'registration_area_id', nullable: true })
  registrationAreaId: string;

  @Column({ name: 'precise_location', type: 'text', nullable: true })
  preciseLocation: string | null;

  // Geographic data
  @Column({ type: 'geography', spatialFeatureType: 'Point', srid: 4326, nullable: true })
  geom: string | null;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  latitude: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  longitude: number | null;

  // Google Maps data
  @Column({ name: 'google_place_id', type: 'text', nullable: true })
  googlePlaceId: string | null;

  @Column({ name: 'formatted_address', type: 'text', nullable: true })
  formattedAddress: string | null;

  @Column({ name: 'google_map_url', type: 'text', nullable: true })
  googleMapUrl: string | null;

  // Viewport bounds (stored as JSON)
  @Column({ type: 'jsonb', nullable: true })
  viewport: {
    northeast: { lat: number; lng: number };
    southwest: { lat: number; lng: number };
  } | null;

  // Relationships
  @ManyToOne(() => Ward, ward => ward.pollingUnits, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ward_id', referencedColumnName: 'id' })
  ward: Ward;

  @Column({ name: 'ward_id' })
  wardId: string;

  @ManyToOne(() => Lga, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lga_id', referencedColumnName: 'id' })
  lga: Lga;

  @Column({ name: 'lga_id' })
  lgaId: string;

  @ManyToOne(() => State, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'state_id', referencedColumnName: 'id' })
  state: State;

  @Column({ name: 'state_id' })
  stateId: string;

  // Legacy field for geofencing
  @Column({ name: 'geofence_m', type: 'int', default: 75 })
  geofenceM: number;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
  updatedAt: Date;
}
