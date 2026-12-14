import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface QualifiedLeadEvent {
  event: 'lead.qualified';
  occurredAt: string;
  conversationId: string;
  lead: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    requirements: string | null;
    estimatedBudget: number | null;
    budgetCurrency: string | null;
    buyingTimeline: string | null;
    temperature: string | null;
    score: number;
    status: string;
  };
}

@Injectable()
export class AutomationService {
  private readonly logger = new Logger(AutomationService.name);

  constructor(private readonly config: ConfigService) {}

  async notifyQualifiedLead(event: QualifiedLeadEvent): Promise<void> {
    const webhookUrl = this.config.get<string>('N8N_WEBHOOK_URL')?.trim();
    const secret = this.config.get<string>('N8N_WEBHOOK_SECRET')?.trim();

    if (!webhookUrl || !secret) {
      if (webhookUrl || secret) {
        this.logger.warn(
          'Qualified-lead webhook is not configured: set both N8N_WEBHOOK_URL and N8N_WEBHOOK_SECRET.',
        );
      }
      return;
    }

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'X-CRM-Webhook-Secret': secret,
        },
        body: JSON.stringify(event),
        signal: AbortSignal.timeout(8_000),
      });

      if (!response.ok) {
        this.logger.warn(
          `n8n rejected qualified-lead event with HTTP ${response.status}.`,
        );
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown network error';
      this.logger.warn(`Could not deliver qualified-lead event to n8n: ${reason}`);
    }
  }
}
