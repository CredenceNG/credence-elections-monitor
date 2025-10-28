"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dataSourceOptions = void 0;
require("reflect-metadata");
const typeorm_1 = require("typeorm");
const state_entity_1 = require("./entities/state.entity");
const lga_entity_1 = require("./entities/lga.entity");
const ward_entity_1 = require("./entities/ward.entity");
const polling_unit_entity_1 = require("./entities/polling-unit.entity");
const user_entity_1 = require("./entities/user.entity");
const observer_assignment_entity_1 = require("./entities/observer-assignment.entity");
const incident_entity_1 = require("./entities/incident.entity");
const result_entity_1 = require("./entities/result.entity");
const flag_entity_1 = require("./entities/flag.entity");
const audit_event_entity_1 = require("./entities/audit-event.entity");
const webhook_entity_1 = require("./entities/webhook.entity");
const approval_entity_1 = require("./entities/approval.entity");
const sitrep_entity_1 = require("./entities/sitrep.entity");
const checkin_entity_1 = require("./entities/checkin.entity");
const inec_polling_unit_entity_1 = require("./entities/inec-polling-unit.entity");
exports.dataSourceOptions = {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || 'postgres',
    database: process.env.DB_NAME || 'elex',
    entities: [state_entity_1.State, lga_entity_1.Lga, ward_entity_1.Ward, polling_unit_entity_1.PollingUnit, user_entity_1.User, observer_assignment_entity_1.ObserverAssignment, incident_entity_1.Incident, result_entity_1.Result, flag_entity_1.Flag, audit_event_entity_1.AuditEvent, webhook_entity_1.Webhook, approval_entity_1.Approval, sitrep_entity_1.Sitrep, checkin_entity_1.Checkin, inec_polling_unit_entity_1.InecPollingUnit],
    synchronize: true,
    logging: false
};
const AppDataSource = new typeorm_1.DataSource(exports.dataSourceOptions);
exports.default = AppDataSource;
