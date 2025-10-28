export class GetPuDto { pu_code: string; }

export class CreateFlagDto {
  target_type: 'incident'|'result';
  target_id: string;
  reason: string;
  details?: string;
  severity?: 'low'|'medium'|'high'|'critical';
}

export class NotifyDto {
  event_type: string;   // e.g., 'incident.critical'
  org_id: string;       // routing scope for webhooks
  payload: Record<string, any>;
}

export class EnqueueOcrDto {
  media_id: string;
  result_id: string;
}
