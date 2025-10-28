import 'reflect-metadata';
import { Queue, Worker, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379');

// Example OCR worker
const ocrWorker = new Worker('ocr', async (job) => {
  // TODO: implement OCR service. For now, echo.
  return { ok: true, media_id: job.data.media_id, result_id: job.data.result_id };
}, { connection });

const events = new QueueEvents('ocr', { connection });
events.on('completed', ({ jobId }) => console.log('OCR completed', jobId));
events.on('failed', ({ jobId, failedReason }) => console.error('OCR failed', jobId, failedReason));

console.log('Workers running...');


import './triage.worker';
// (Optional) You can enqueue daily sitreps with BullMQ repeatable jobs from your API or a small scheduler.
