import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'yaml';

@Injectable()
export class PoliciesService {
  private policy: any = {};

  load(filePath?: string) {
    const p = filePath || process.env.POLICY_FILE || path.resolve(process.cwd(), 'policies', 'default.policy.yaml');
    if (!fs.existsSync(p)) return;
    const raw = fs.readFileSync(p, 'utf-8');
    this.policy = p.endsWith('.yaml') || p.endsWith('.yml') ? yaml.parse(raw) : JSON.parse(raw);
  }

  get() { return this.policy; }

  // Example: decide severity based on keywords
  classifyIncident(text: string): 'low'|'medium'|'high'|'critical' {
    const pol = this.policy?.incident || {};
    const critical = (pol.critical_keywords || []) as string[];
    const high = (pol.high_keywords || []) as string[];
    const t = (text || '').toLowerCase();
    if (critical.some(k => t.includes(k))) return 'critical';
    if (high.some(k => t.includes(k))) return 'high';
    return 'medium';
  }
}
