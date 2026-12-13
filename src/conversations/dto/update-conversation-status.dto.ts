import { IsEnum } from 'class-validator';
import { ConversationStatus } from '../../generated/prisma/enums.js';

export class UpdateConversationStatusDto {
  @IsEnum(ConversationStatus)
  status!: ConversationStatus;
}
