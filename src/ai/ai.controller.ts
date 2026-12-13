import { Body, Controller, Post } from '@nestjs/common';
import { AiService } from './ai.service.js';
import { SendMessageDto } from './dto/send-message.dto.js';

@Controller('chat')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('messages')
  sendMessage(@Body() dto: SendMessageDto) {
    return this.aiService.sendMessage(dto);
  }
}
