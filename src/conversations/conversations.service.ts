import { Injectable, NotFoundException } from '@nestjs/common';
import { ConversationStatus, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListConversationsQueryDto } from './dto/list-conversations-query.dto.js';

const conversationListSelect = {
  id: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  closedAt: true,
  lead: {
    select: {
      id: true,
      name: true,
      email: true,
      temperature: true,
      score: true,
      status: true,
    },
  },
  messages: {
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 1,
    select: { role: true, content: true, createdAt: true },
  },
  _count: { select: { messages: true } },
} satisfies Prisma.ConversationSelect;

@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListConversationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.ConversationWhereInput = {};

    if (query.status) where.status = query.status;
    if (search) {
      where.OR = [
        { lead: { is: { name: { contains: search, mode: 'insensitive' } } } },
        { lead: { is: { email: { contains: search, mode: 'insensitive' } } } },
        { lead: { is: { phone: { contains: search, mode: 'insensitive' } } } },
        { messages: { some: { content: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        select: conversationListSelect,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.conversation.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        closedAt: true,
        lead: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            requirements: true,
            temperature: true,
            score: true,
            status: true,
          },
        },
        messages: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: 500,
          select: { id: true, role: true, content: true, createdAt: true },
        },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found.');
    return conversation;
  }

  async updateStatus(id: string, status: ConversationStatus) {
    const exists = await this.prisma.conversation.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundException('Conversation not found.');

    return this.prisma.conversation.update({
      where: { id },
      data: {
        status,
        closedAt: status === ConversationStatus.CLOSED ? new Date() : null,
      },
      select: { id: true, status: true, closedAt: true, updatedAt: true },
    });
  }
}
