"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const bullmq_1 = require("bullmq");
const ioredis_1 = require("ioredis");
const connection = new ioredis_1.default(process.env.REDIS_URL || 'redis://127.0.0.1:6379');
const ocrWorker = new bullmq_1.Worker('ocr', async (job) => {
    return { ok: true, media_id: job.data.media_id, result_id: job.data.result_id };
}, { connection });
const events = new bullmq_1.QueueEvents('ocr', { connection });
events.on('completed', ({ jobId }) => console.log('OCR completed', jobId));
events.on('failed', ({ jobId, failedReason }) => console.error('OCR failed', jobId, failedReason));
console.log('Workers running...');
require("./triage.worker");
