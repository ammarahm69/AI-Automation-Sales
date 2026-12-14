import { Module } from '@nestjs/common';
import { AutomationModule } from '../automation/automation.module.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

@Module({
  imports: [AutomationModule],
  controllers: [AiController],
  providers: [AiService],
})
export class AiModule {}
