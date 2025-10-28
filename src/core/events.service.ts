import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EventsService {
  private logger = new Logger(EventsService.name);
  async emit(event: string, payload: any) {
    this.logger.log(`Event ${event}: ${JSON.stringify(payload).slice(0,200)}...`);
  }
}
