import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @Column({ name: 'display_name', nullable: true })
  displayName: string;
  @Column({ unique: true, nullable: true })
  email: string;
  @Column({ name: 'password_hash', nullable: true })
  passwordHash: string;
  @Column('text', { array: true, default: ['observer'] })
  roles: string[];
  @Column({ name: 'is_active', default: true })
  isActive: boolean;
}
