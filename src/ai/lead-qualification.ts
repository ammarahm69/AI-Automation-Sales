import { Type } from '@google/genai';
import { LeadTemperature } from '../generated/prisma/enums.js';

export type BuyingIntent = 'STRONG' | 'MODERATE' | 'WEAK' | 'UNKNOWN';
export type TimelineUrgency = 'URGENT' | 'SOON' | 'LATER' | 'UNKNOWN';

export interface ExtractedLeadDetails {
  name: string | null;
  email: string | null;
  phone: string | null;
  requirements: string | null;
  estimatedBudget: number | null;
  budgetCurrency: string | null;
  buyingTimeline: string | null;
  buyingIntent: BuyingIntent;
  timelineUrgency: TimelineUrgency;
}

export const chatResponseSchema = {
  type: Type.OBJECT,
  required: ['reply', 'lead'],
  propertyOrdering: ['reply', 'lead'],
  properties: {
    reply: { type: Type.STRING },
    lead: {
      type: Type.OBJECT,
      required: [
        'name',
        'email',
        'phone',
        'requirements',
        'estimatedBudget',
        'budgetCurrency',
        'buyingTimeline',
        'buyingIntent',
        'timelineUrgency',
      ],
      propertyOrdering: [
        'name',
        'email',
        'phone',
        'requirements',
        'estimatedBudget',
        'budgetCurrency',
        'buyingTimeline',
        'buyingIntent',
        'timelineUrgency',
      ],
      properties: {
        name: { type: Type.STRING, nullable: true },
        email: { type: Type.STRING, nullable: true },
        phone: { type: Type.STRING, nullable: true },
        requirements: { type: Type.STRING, nullable: true },
        estimatedBudget: { type: Type.NUMBER, nullable: true },
        budgetCurrency: { type: Type.STRING, nullable: true },
        buyingTimeline: { type: Type.STRING, nullable: true },
        buyingIntent: {
          type: Type.STRING,
          format: 'enum',
          enum: ['STRONG', 'MODERATE', 'WEAK', 'UNKNOWN'],
        },
        timelineUrgency: {
          type: Type.STRING,
          format: 'enum',
          enum: ['URGENT', 'SOON', 'LATER', 'UNKNOWN'],
        },
      },
    },
  },
};

const buyingIntents = new Set<BuyingIntent>(['STRONG', 'MODERATE', 'WEAK', 'UNKNOWN']);
const timelineUrgencies = new Set<TimelineUrgency>(['URGENT', 'SOON', 'LATER', 'UNKNOWN']);

export function parseChatAnalysis(raw: string): { reply: string; lead: ExtractedLeadDetails } {
  const parsed = JSON.parse(raw) as {
    reply?: unknown;
    lead?: Record<string, unknown>;
  };
  if (typeof parsed.reply !== 'string' || !parsed.reply.trim() || !parsed.lead) {
    throw new Error('Gemini returned an incomplete chat analysis.');
  }

  const lead = parsed.lead;
  const estimatedBudget = typeof lead.estimatedBudget === 'number' ? lead.estimatedBudget : null;
  const buyingIntent = lead.buyingIntent;
  const timelineUrgency = lead.timelineUrgency;

  return {
    reply: parsed.reply.trim(),
    lead: {
      name: cleanText(lead.name, 200),
      email: cleanEmail(lead.email),
      phone: cleanText(lead.phone, 40),
      requirements: cleanText(lead.requirements, 10000),
      estimatedBudget:
        estimatedBudget !== null && Number.isFinite(estimatedBudget) && estimatedBudget >= 0
          ? Math.min(estimatedBudget, 9_999_999_999.99)
          : null,
      budgetCurrency: cleanCurrency(lead.budgetCurrency),
      buyingTimeline: cleanText(lead.buyingTimeline, 200),
      buyingIntent: isOneOf(buyingIntents, buyingIntent) ? buyingIntent : 'UNKNOWN',
      timelineUrgency: isOneOf(timelineUrgencies, timelineUrgency)
        ? timelineUrgency
        : 'UNKNOWN',
    },
  };
}

export function hasUsefulLeadDetails(lead: ExtractedLeadDetails): boolean {
  return Boolean(
    lead.name ||
      lead.email ||
      lead.phone ||
      lead.requirements ||
      lead.estimatedBudget !== null ||
      lead.buyingTimeline ||
      lead.buyingIntent !== 'UNKNOWN',
  );
}

export function qualifyLead(lead: ExtractedLeadDetails) {
  const reasons: string[] = [];
  let score = 0;
  const add = (points: number, reason: string) => {
    if (points > 0) {
      score += points;
      reasons.push(`${reason} (+${points})`);
    }
  };

  if (lead.buyingIntent === 'STRONG') add(30, 'strong buying intent');
  else if (lead.buyingIntent === 'MODERATE') add(20, 'moderate buying intent');
  else if (lead.buyingIntent === 'WEAK') add(5, 'early buying interest');

  if (lead.requirements) add(25, 'customer requirements captured');
  if (lead.email || lead.phone) add(20, 'contact method provided');
  if (lead.name) add(5, 'customer name captured');
  if (lead.timelineUrgency === 'URGENT') add(20, 'timeline is within one month');
  else if (lead.timelineUrgency === 'SOON') add(10, 'timeline is within three months');
  else if (lead.timelineUrgency === 'LATER') add(5, 'future timeline identified');
  if (lead.estimatedBudget !== null) add(10, 'budget identified');

  score = Math.min(score, 100);
  const temperature =
    score >= 70
      ? LeadTemperature.HOT
      : score >= 40
        ? LeadTemperature.WARM
        : LeadTemperature.COLD;
  const qualificationReason = reasons.length
    ? `${reasons.join('; ')}. Score: ${score}/100.`
    : 'No buying signals captured yet. Score: 0/100.';

  return { score, temperature, qualificationReason };
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().slice(0, maxLength);
  return normalized || null;
}

function cleanEmail(value: unknown): string | null {
  const normalized = cleanText(value, 320)?.toLowerCase();
  return normalized && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}

function cleanCurrency(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(normalized) ? normalized : null;
}

function isOneOf<T extends string>(values: Set<T>, value: unknown): value is T {
  return typeof value === 'string' && values.has(value as T);
}
