"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const typeorm_1 = require("@nestjs/typeorm");
const data_source_1 = require("./data-source");
const auth_module_1 = require("./auth/auth.module");
const reference_module_1 = require("./reference/reference.module");
const observer_module_1 = require("./observer/observer.module");
const reports_module_1 = require("./reports/reports.module");
const results_module_1 = require("./results/results.module");
const admin_module_1 = require("./admin/admin.module");
const storage_module_1 = require("./storage/storage.module");
const agent_module_1 = require("./agent/agent.module");
const serve_static_1 = require("@nestjs/serve-static");
const path_1 = require("path");
const sitrep_module_1 = require("./sitreps/sitrep.module");
const maps_module_1 = require("./maps/maps.module");
const data_quality_module_1 = require("./data-quality/data-quality.module");
const bull_1 = require("@nestjs/bull");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            serve_static_1.ServeStaticModule.forRoot({ rootPath: (0, path_1.join)(__dirname, '..', 'public'), serveRoot: '/' }),
            bull_1.BullModule.forRoot({
                redis: { host: process.env.REDIS_HOST || '127.0.0.1', port: parseInt(process.env.REDIS_PORT || '6379', 10) }
            }),
            config_1.ConfigModule.forRoot({ isGlobal: true }),
            typeorm_1.TypeOrmModule.forRoot(data_source_1.dataSourceOptions),
            auth_module_1.AuthModule,
            reference_module_1.ReferenceModule,
            observer_module_1.ObserverModule,
            reports_module_1.ReportsModule,
            results_module_1.ResultsModule,
            admin_module_1.AdminModule,
            storage_module_1.StorageModule,
            agent_module_1.AgentModule,
            sitrep_module_1.SitrepModule,
            maps_module_1.MapsModule,
            data_quality_module_1.DataQualityModule
        ]
    })
], AppModule);
