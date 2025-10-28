import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSourceOptions } from './data-source';
import { AuthModule } from './auth/auth.module';
import { ReferenceModule } from './reference/reference.module';
import { ObserverModule } from './observer/observer.module';
import { ReportsModule } from './reports/reports.module';
import { ResultsModule } from './results/results.module';
import { AdminModule } from './admin/admin.module';
import { StorageModule } from './storage/storage.module';
import { AgentModule } from './agent/agent.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { SitrepModule } from './sitreps/sitrep.module';
import { MapsModule } from './maps/maps.module';
import { DataQualityModule } from './data-quality/data-quality.module';
import { BullModule } from '@nestjs/bull';

@Module({
  imports: [
    ServeStaticModule.forRoot({ rootPath: join(__dirname, '..', 'public'), serveRoot: '/' }),
    BullModule.forRoot({
      redis: { host: process.env.REDIS_HOST || '127.0.0.1', port: parseInt(process.env.REDIS_PORT || '6379', 10) }
    }),
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot(dataSourceOptions),
    AuthModule,
    ReferenceModule,
    ObserverModule,
    ReportsModule,
    ResultsModule,
    AdminModule,
    StorageModule,
    AgentModule,
    SitrepModule,
    MapsModule,
    DataQualityModule
  ]
})
export class AppModule {}
