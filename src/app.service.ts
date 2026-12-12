import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return {
      status: 'ok',
      service: 'ai-sales-automation-api',
      timestamp: new Date().toISOString(),
    };
  }
}
