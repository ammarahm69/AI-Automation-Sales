import { Injectable } from '@nestjs/common';
import {
  ConversationStatus,
  LeadStatus,
  LeadTemperature,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - 29);

    const [
      totalLeads,
      totalConversations,
      openConversations,
      hotLeads,
      averageLeadScore,
      leadStatusGroups,
      temperatureGroups,
      conversationStatusGroups,
      recentLeads,
      recentConversations,
      recentMessages,
    ] = await Promise.all([
      this.prisma.lead.count(),
      this.prisma.conversation.count(),
      this.prisma.conversation.count({ where: { status: ConversationStatus.OPEN } }),
      this.prisma.lead.count({ where: { temperature: LeadTemperature.HOT } }),
      this.prisma.lead.aggregate({ _avg: { score: true } }),
      this.prisma.lead.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.lead.groupBy({ by: ['temperature'], _count: { _all: true } }),
      this.prisma.conversation.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.lead.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      this.prisma.conversation.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      this.prisma.message.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    ]);

    const leadStatusCount = new Map(leadStatusGroups.map((group) => [group.status, group._count._all]));
    const temperatureCount = new Map(temperatureGroups.map((group) => [group.temperature, group._count._all]));
    const conversationStatusCount = new Map(conversationStatusGroups.map((group) => [group.status, group._count._all]));
    const days = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(since);
      date.setUTCDate(since.getUTCDate() + index);
      return date.toISOString().slice(0, 10);
    });
    const activity = new Map(days.map((date) => [date, { date, leads: 0, conversations: 0, messages: 0 }]));

    for (const lead of recentLeads) {
      const day = activity.get(lead.createdAt.toISOString().slice(0, 10));
      if (day) day.leads += 1;
    }
    for (const conversation of recentConversations) {
      const day = activity.get(conversation.createdAt.toISOString().slice(0, 10));
      if (day) day.conversations += 1;
    }
    for (const message of recentMessages) {
      const day = activity.get(message.createdAt.toISOString().slice(0, 10));
      if (day) day.messages += 1;
    }

    return {
      summary: {
        totalLeads,
        totalConversations,
        openConversations,
        hotLeads,
        averageLeadScore: Math.round(averageLeadScore._avg.score ?? 0),
      },
      leadStatusBreakdown: Object.values(LeadStatus).map((status) => ({
        status,
        count: leadStatusCount.get(status) ?? 0,
      })),
      temperatureBreakdown: [
        ...Object.values(LeadTemperature).map((temperature) => ({
          temperature,
          count: temperatureCount.get(temperature) ?? 0,
        })),
        { temperature: 'UNSCORED', count: temperatureCount.get(null) ?? 0 },
      ],
      conversationStatusBreakdown: Object.values(ConversationStatus).map((status) => ({
        status,
        count: conversationStatusCount.get(status) ?? 0,
      })),
      dailyActivity: [...activity.values()],
    };
  }
}
