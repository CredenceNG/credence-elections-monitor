import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity('checkins')
export class Checkin {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  user_id: string;

  @Column()
  pu_code: string;

  // geography(Point,4326) as WKT string "SRID=4326;POINT(lon lat)"
  @Column({ type: 'geography', spatialFeatureType: 'Point', srid: 4326, nullable: true })
  coords: string | null;

  @Column({ type: 'timestamptz' })
  device_ts: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  server_ts: Date;

  @Column({ nullable: true })
  notes?: string;
}
