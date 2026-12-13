import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateLeadDto } from './dto/create-lead.dto.js';
import { ListLeadsQueryDto } from './dto/list-leads-query.dto.js';
import { UpdateLeadDto } from './dto/update-lead.dto.js';

const leadListSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  requirements: true,
  temperature: true,
  score: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.LeadSelect;

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateLeadDto) {
    const data = {
      name: this.nullIfEmpty(dto.name),
      email: this.nullIfEmpty(dto.email?.toLowerCase()),
      phone: this.nullIfEmpty(dto.phone),
      requirements: this.nullIfEmpty(dto.requirements),
    };

    if (!Object.values(data).some(Boolean)) {
      throw new BadRequestException(
        'Provide at least one lead detail: name, email, phone, or requirements.',
      );
    }

    return this.prisma.lead.create({ data, select: leadListSelect });
  }

  async findAll(query: ListLeadsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.LeadWhereInput = {};

    if (query.temperature) where.temperature = query.temperature;
    if (query.status) where.status = query.status;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { requirements: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        select: leadListSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.lead.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new NotFoundException(`Lead ${id} was not found.`);
    return lead;
  }

  async update(id: string, dto: UpdateLeadDto) {
    const existing = await this.prisma.lead.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException(`Lead ${id} was not found.`);

    const data: Prisma.LeadUpdateInput = {};
    if (dto.name !== undefined) data.name = this.nullIfEmpty(dto.name);
    if (dto.email !== undefined) data.email = this.nullIfEmpty(dto.email.toLowerCase());
    if (dto.phone !== undefined) data.phone = this.nullIfEmpty(dto.phone);
    if (dto.requirements !== undefined) data.requirements = this.nullIfEmpty(dto.requirements);
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.internalNotes !== undefined) data.internalNotes = this.nullIfEmpty(dto.internalNotes);

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one field to update.');
    }

    return this.prisma.lead.update({ where: { id }, data });
  }

  private nullIfEmpty(value: string | undefined): string | null {
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }
}
