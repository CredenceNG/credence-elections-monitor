import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sitrep } from '../entities/sitrep.entity';
import { Incident } from '../entities/incident.entity';
import { Result } from '../entities/result.entity';

@Injectable()
export class SitrepService {
  constructor(
    @InjectRepository(Sitrep) private repo: Repository<Sitrep>,
    @InjectRepository(Incident) private incidents: Repository<Incident>,
    @InjectRepository(Result) private results: Repository<Result>,
  ) {}

  async generate(lga_code: string, dateISO: string) {
    const date = new Date(dateISO);
    const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0,0,0));
    const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()+1, 0,0,0));

    const incRows = await this.incidents.createQueryBuilder('i')
      .where('i.lga_code = :lga', { lga: lga_code })
      .andWhere('i.server_ts >= :start AND i.server_ts < :end', { start, end })
      .andWhere('(i.duplicate_of IS NULL)')
      .getMany();

    const resRows = await this.results.createQueryBuilder('r')
      .where('r.server_ts >= :start AND r.server_ts < :end', { start, end })
      .andWhere('r.pu_code LIKE :prefix', { prefix: `${lga_code}-%` })
      .getMany();

    const bySeverity: Record<string, number> = {};
    for (const i of incRows) { const s = i.severity || 'unknown'; bySeverity[s] = (bySeverity[s]||0)+1; }

    const resultStatus: Record<string, number> = {};
    for (const r of resRows) { resultStatus[r.status] = (resultStatus[r.status]||0)+1; }

    const stats = {
      lga_code,
      date: dateISO.slice(0,10),
      incidents_total: incRows.length,
      incidents_by_severity: bySeverity,
      results_total: resRows.length,
      results_by_status: resultStatus
    };

    const summary = `LGA ${lga_code} | ${stats.date}: ${stats.incidents_total} incidents (${Object.entries(bySeverity).map(([k,v])=>k+':'+v).join(', ') || 'none'}); results ${stats.results_total} (${Object.entries(resultStatus).map(([k,v])=>k+':'+v).join(', ') || 'none'}).`;

    const sitrep = this.repo.create({ lga_code, report_date: stats.date, stats, summary });
    return this.repo.save(sitrep);
  }
}
