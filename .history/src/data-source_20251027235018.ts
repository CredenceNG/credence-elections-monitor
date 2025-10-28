import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { State } from './entities/state.entity';
import { Lga } from './entities/lga.entity';
import { Ward } from './entities/ward.entity';
import { PollingUnit } from './entities/polling-unit.entity';
import { User } from './entities/user.entity';
import { ObserverAssignment } from './entities/observer-assignment.entity';
import { Incident } from './entities/incident.entity';
import { Result } from './entities/result.entity';
import { Flag } from './entities/flag.entity';
import { AuditEvent } from './entities/audit-event.entity';
import { Webhook } from './entities/webhook.entity';
import { Approval } from './entities/approval.entity';
import { Sitrep } from './entities/sitrep.entity';
import { Checkin } from './entities/checkin.entity';
import { InecPollingUnit } from './entities/inec-polling-unit.entity';

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || 'postgres',
  database: process.env.DB_NAME || 'elex',
  entities: [State, Lga, Ward, PollingUnit, User, ObserverAssignment, Incident, Result, Flag, AuditEvent, Webhook, Approval, Sitrep, Checkin, InecPollingUnit],
  synchronize: true,
  logging: false
};

const AppDataSource = new DataSource(dataSourceOptions);
export default AppDataSource;
