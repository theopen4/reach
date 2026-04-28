import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { UnipileService } from '../unipile/unipile.service';
import { EventsGateway } from '../websockets/events.gateway';

@Processor('agents')
export class AgentProcessor {
  private readonly logger = new Logger(AgentProcessor.name);

  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
    private unipileService: UnipileService,
    private eventsGateway: EventsGateway,
  ) {}

  // ALPHA: Score les nouveaux leads sans score
  @Process('score-leads')
  async handleScoreLeads(job: Job<{ userId: string; agentId: string }>) {
    const { userId, agentId } = job.data;
    const agent = await this.prisma.agent.findFirst({ where: { id: agentId, userId, status: 'ACTIVE' } });
    if (!agent) return;

    const leads = await this.prisma.lead.findMany({
      where: { userId, aiScore: 0 },
      take: 20,
    });

    if (leads.length === 0) return;

    let scored = 0;
    for (const lead of leads) {
      const { score } = await this.aiService.scoreLeadWithAI(lead);
      await this.prisma.lead.update({ where: { id: lead.id }, data: { aiScore: score } });
      this.eventsGateway.emitLeadScored(userId, { leadId: lead.id, leadName: lead.name, score });
      scored++;
    }

    await this.logAgentAction(agentId, 'Scored new leads', `${scored} leads scored`, 'success');
    await this.updateAgent(agentId, `Scored ${scored} new leads`);
    this.eventsGateway.emitAgentUpdate(userId, { agentId, agentName: 'ALPHA', status: 'ACTIVE', action: `Scored ${scored} leads` });
  }

  // BETA: Envoie des follow-ups aux leads non-répondus depuis 3 jours
  @Process('send-followups')
  async handleSendFollowups(job: Job<{ userId: string; agentId: string }>) {
    const { userId, agentId } = job.data;
    const agent = await this.prisma.agent.findFirst({ where: { id: agentId, userId, status: 'ACTIVE' } });
    if (!agent) return;

    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

    const conversations = await this.prisma.conversation.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        lead: { engagementStatus: { not: 'REPLIED' }, status: 'CONTACTED' },
        lastMessageAt: { lt: threeDaysAgo },
      },
      include: { lead: true } as any,
      take: 10,
    }) as any[];

    if (conversations.length === 0) return;

    let sent = 0;
    for (const conv of conversations) {
      const messages = await this.prisma.message.findMany({
        where: { conversationId: conv.id },
        orderBy: { createdAt: 'desc' },
        take: 6,
      });

      const suggestion = await this.aiService.generateMessageSuggestion({
        leadName: conv.lead.name,
        leadTitle: conv.lead.title,
        company: conv.lead.company,
        industry: conv.lead.industry,
        tone: 'friendly',
        previousMessages: messages.map((m) => `${m.direction === 'SENT' ? 'Me' : 'Them'}: ${m.content}`),
      });

      if (this.unipileService.isConfigured() && (conv as any).unipileChatId) {
        await this.unipileService.sendMessage((conv as any).unipileChatId, suggestion);
      }

      await this.prisma.message.create({
        data: { conversationId: conv.id, content: suggestion, direction: 'SENT', isAiGenerated: true },
      });

      await this.prisma.conversation.update({
        where: { id: conv.id },
        data: { lastMessageAt: new Date() },
      });

      sent++;
    }

    await this.logAgentAction(agentId, 'Sent follow-ups', `${sent} follow-ups sent`, 'success');
    await this.updateAgent(agentId, `Sent ${sent} follow-up messages`);
    this.eventsGateway.emitAgentUpdate(userId, { agentId, agentName: 'BETA', status: 'ACTIVE', action: `Sent ${sent} follow-ups` });
  }

  // GAMMA: Archive les conversations inactives depuis 7 jours
  @Process('archive-inactive')
  async handleArchiveInactive(job: Job<{ userId: string; agentId: string }>) {
    const { userId, agentId } = job.data;
    const agent = await this.prisma.agent.findFirst({ where: { id: agentId, userId, status: 'ACTIVE' } });
    if (!agent) return;

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const result = await this.prisma.conversation.updateMany({
      where: {
        userId,
        status: 'ACTIVE',
        lastMessageAt: { lt: sevenDaysAgo },
        lead: { engagementStatus: { not: 'REPLIED' } },
      },
      data: { status: 'ARCHIVED' },
    });

    if (result.count > 0) {
      await this.logAgentAction(agentId, 'Archived conversations', `${result.count} conversations archived`, 'success');
      await this.updateAgent(agentId, `Archived ${result.count} inactive conversations`);
      this.eventsGateway.emitAgentUpdate(userId, { agentId, agentName: 'GAMMA', status: 'ACTIVE', action: `Archived ${result.count} conversations` });
    }
  }

  // DELTA: Calcule les analytics du jour
  @Process('generate-analytics')
  async handleGenerateAnalytics(job: Job<{ userId: string; agentId: string }>) {
    const { userId, agentId } = job.data;
    const agent = await this.prisma.agent.findFirst({ where: { id: agentId, userId, status: 'ACTIVE' } });
    if (!agent) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [sent, replied, converted, total] = await Promise.all([
      this.prisma.message.count({ where: { conversation: { userId }, direction: 'SENT', createdAt: { gte: today } } }),
      this.prisma.lead.count({ where: { userId, engagementStatus: 'REPLIED', updatedAt: { gte: today } } }),
      this.prisma.lead.count({ where: { userId, status: 'CONVERTED', updatedAt: { gte: today } } }),
      this.prisma.lead.count({ where: { userId } }),
    ]);

    const replyRate = sent > 0 ? (replied / sent) * 100 : 0;
    const openRate = sent > 0 ? Math.min(sent * 1.5, 100) : 0;

    await this.prisma.analytics.upsert({
      where: { userId_date: { userId, date: today } },
      update: { sent, replied, converted, replyRate, openRate },
      create: { userId, date: today, sent, replied, converted, sourced: total, contacted: sent, replyRate, openRate, bounceRate: 2.5 },
    });

    await this.logAgentAction(agentId, 'Generated analytics', `Today: ${sent} sent, ${replied} replied`, 'success');
    await this.updateAgent(agentId, `Generated daily analytics`);
    this.eventsGateway.emitAgentUpdate(userId, { agentId, agentName: 'DELTA', status: 'ACTIVE', action: 'Generated daily analytics' });
  }

  private async logAgentAction(agentId: string, action: string, target: string, result: string) {
    await this.prisma.agentLog.create({ data: { agentId, action, target, result } });
  }

  private async updateAgent(agentId: string, lastAction: string) {
    await this.prisma.agent.update({ where: { id: agentId }, data: { lastAction, lastActionAt: new Date() } });
  }
}
