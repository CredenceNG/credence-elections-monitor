import 'reflect-metadata';
import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../data-source';
import { Incident } from '../entities/incident.entity';

const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379');

function tokenize(t: string): string[] {
  return (t || '').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(Boolean);
}
function tf(tokens: string[]): Record<string, number> {
  const m: Record<string, number> = {};
  for (const tok of tokens) m[tok] = (m[tok]||0)+1;
  return m;
}
function cosine(a: Record<string,number>, b: Record<string,number>): number {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let dot=0, na=0, nb=0;
  for (const k of keys) {
    const va = a[k]||0, vb = b[k]||0;
    dot += va*vb; na += va*va; nb += vb*vb;
  }
  if (na===0 || nb===0) return 0;
  return dot / (Math.sqrt(na)*Math.sqrt(nb));
}

async function run() {
  const ds = new DataSource({ ...dataSourceOptions, synchronize: false });
  await ds.initialize();
  const repo = ds.getRepository(Incident);

  // Dedup job
  const worker = new Worker('triage', async (job) => {
    const { incident_id, radius_m = 100, window_min = 10, similarity = 0.7 } = job.data;
    const inc = await repo.findOne({ where: { id: incident_id } });
    if (!inc) return { ok:false, reason:'not_found' };

    // Query candidates: within time window & same ward/lga if present; else spatial query requires SQL
    const since = new Date(new Date(inc.server_ts || new Date()).getTime() - window_min*60000);

    // Try spatial/time query via raw SQL to leverage PostGIS when coords present
    const candidates = await repo.query(`
      SELECT i.* FROM incidents i
      WHERE i.id <> $1
        AND i.server_ts >= $2
        AND (
            ($3::geography IS NOT NULL AND i.coords IS NOT NULL AND ST_DWithin(i.coords, $3::geography, $4))
            OR (i.ward_code = $5 AND i.ward_code IS NOT NULL)
            OR (i.lga_code = $6 AND i.lga_code IS NOT NULL)
        )
      ORDER BY i.server_ts DESC
      LIMIT 50
    `, [inc.id, since.toISOString(), inc.coords || null, radius_m, inc.ward_code || null, inc.lga_code || null]);

    const tA = tf(tokenize((inc.category||'') + ' ' + (inc.description||'')));
    let bestSim = 0;
    let bestId: string | undefined = undefined;

    for (const c of candidates) {
      if (c.duplicate_of) continue;
      const tB = tf(tokenize((c.category||'') + ' ' + (c.description||'')));
      const sim = cosine(tA, tB);
      if (sim > bestSim) { bestSim = sim; bestId = c.id; }
    }

    if (bestId && bestSim >= similarity) {
      await repo.update(inc.id, { duplicate_of: bestId });
      return { ok:true, duplicate_of: bestId, similarity: bestSim };
    }
    return { ok:true, duplicate_of: null, bestSim };
  }, { connection });

  console.log('Triage worker running...');
}

run().catch(e => { console.error(e); process.exit(1); });
