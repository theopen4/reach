import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bull';
import { InjectQueue } from '@nestjs/bull';
import { PrismaService } from '../prisma/prisma.service';
import { UnipileService } from '../unipile/unipile.service';
import { AiService } from '../ai/ai.service';
import { EventsGateway } from '../websockets/events.gateway';

interface CampaignJobData {
  campaignId: string;
  leadId: string;
  userId: string;
  nodeIndex: number;
}

@Processor('campaigns')
export class CampaignProcessor {
  private readonly logger = new Logger(CampaignProcessor.name);

  constructor(
    @InjectQueue('campaigns') private campaignQueue: Queue,
    private prisma: PrismaService,
    private unipileService: UnipileService,
    private aiService: AiService,
    private eventsGateway: EventsGateway,
  ) {}

  @Process('execute-node')
  async handleExecuteNode(job: Job<CampaignJobData>) {
    const { campaignId, leadId, userId, nodeIndex } = job.data;

    try {
      const campaign = await this.prisma.campaign.findFirst({
        where: { id: campaignId, userId },
        include: { nodes: { orderBy: { order: 'asc' } } },
      });

      if (!campaign || campaign.status !== 'ACTIVE') return;

      const lead = await this.prisma.lead.findFirst({ where: { id: leadId, userId } });
      if (!lead) return;

      const campaignLead = await this.prisma.campaignLead.findFirst({
        where: { campaignId, leadId },
      });

      if (!campaignLead || campaignLead.status === 'COMPLETED' || campaignLead.status === 'REPLIED') return;

      const node = campaign.nodes[nodeIndex];
      if (!node) {
        await this.prisma.campaignLead.update({
          where: { id: campaignLead.id },
          data: { status: 'COMPLETED' },
        });
        return;
      }

      this.logger.log(`Executing node [${node.type}] for lead ${lead.name} in campaign ${campaign.name}`);

      if (node.type === 'TRIGGER') {
        await this.enqueueNextNode(job.data, nodeIndex + 1, 0);
        return;
      }

      if (node.type === 'DELAY') {
        const config = node.config as any;
        const delayMs = this.parseDelay(config?.duration || '1d');
        await this.enqueueNextNode(job.data, nodeIndex + 1, delayMs);
        return;
      }

      if (node.type === 'CONDITION') {
        const hasReplied = lead.engagementStatus === 'REPLIED';
        if (hasReplied) {
          await this.prisma.campaignLead.update({
            where: { id: campaignLead.id },
            data: { status: 'REPLIED' },
          });
          return;
        }
        await this.enqueueNextNode(job.data, nodeIndex + 1, 0);
        return;
      }

      if (node.type === 'ACTION') {
        // --- Weekend pause check ---
        const now = new Date();
        const dayOfWeek = now.getDay(); // 0 = Sunday, 6 = Saturday
        if ((campaign as any).weekendPause && (dayOfWeek === 0 || dayOfWeek === 6)) {
          const daysUntilMonday = dayOfWeek === 0 ? 1 : 2;
          const monday = new Date(now);
          monday.setDate(monday.getDate() + daysUntilMonday);
          monday.setHours(9, 0, 0, 0);
          const delayMs = monday.getTime() - now.getTime();
          await this.enqueueNextNode(job.data, nodeIndex, delayMs);
          this.logger.log(`Weekend pause — re-queued for Monday ${monday.toISOString()} (campaign ${campaignId})`);
          return;
        }

        // Daily limit only applies when Unipile is sending automatically
        if (this.unipileService.isConfigured()) {
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          const sentToday = await this.prisma.message.count({
            where: {
              conversation: { userId },
              direction: 'SENT',
              createdAt: { gte: todayStart },
            },
          });
          if (sentToday >= campaign.dailyLimit) {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            tomorrow.setHours(9, 0, 0, 0);
            const delayMs = tomorrow.getTime() - Date.now();
            await this.enqueueNextNode(job.data, nodeIndex, delayMs);
            this.logger.log(`Daily limit (${campaign.dailyLimit}) reached for campaign ${campaignId} — re-queued for tomorrow`);
            return;
          }
        }

        const config = node.config as any;
        const rawTemplate = config?.message || '';

        // --- Interpolate template variables ---
        const interpolate = (tpl: string) =>
          tpl
            .replace(/{{name}}/gi, lead.name.split(' ')[0])
            .replace(/{{fullname}}/gi, lead.name)
            .replace(/{{company}}/gi, lead.company)
            .replace(/{{title}}/gi, lead.title)
            .replace(/{{industry}}/gi, lead.industry);

        const messageTemplate = rawTemplate ? interpolate(rawTemplate) : '';

        const user = await this.prisma.user.findUnique({ where: { id: userId } }) as any;
        const suggestion = await this.aiService.generateMessageSuggestion({
          leadName: lead.name,
          leadTitle: lead.title,
          company: lead.company,
          industry: lead.industry,
          tone: user?.outreachTone || 'expert',
          services: user?.services ? user.services.split(',') : [],
          previousMessages: [],
        });

        const message = messageTemplate || suggestion;

        let conversation = await this.prisma.conversation.findFirst({
          where: { userId, leadId },
        });

        if (!conversation) {
          conversation = await this.prisma.conversation.create({
            data: { userId, leadId },
          });
        }

        const convAny = conversation as any;

        if (!this.unipileService.isConfigured()) {
          // Semi-manual mode: pre-save the message so the dashboard send queue can display it,
          // but do NOT mark the lead as CONTACTED — the user triggers that manually.
          const alreadyDrafted = await this.prisma.message.findFirst({
            where: { conversationId: conversation.id, direction: 'SENT' },
          });
          if (!alreadyDrafted) {
            await this.prisma.message.create({
              data: {
                conversationId: conversation.id,
                content: message,
                direction: 'SENT',
                isAiGenerated: !messageTemplate,
              },
            });
          }
          this.logger.log(`Semi-manual: message pre-generated for lead ${lead.name} — awaiting manual send`);
          return; // Stop here; dashboard widget handles the rest
        }

        // --- Unipile configured: send automatically ---
        if (convAny.unipileChatId) {
          await this.unipileService.sendMessage(convAny.unipileChatId, message);
        } else if (lead.linkedinUrl && user?.unipileAccountId) {
          const linkedinId = this.extractLinkedInId(lead.linkedinUrl);
          if (linkedinId) {
            const result = await this.unipileService.startNewChat(user.unipileAccountId, linkedinId, message);
            if (result) {
              await (this.prisma.conversation.update as any)({
                where: { id: conversation.id },
                data: { unipileChatId: result.chatId },
              });
            }
          }
        }

        await this.prisma.message.create({
          data: {
            conversationId: conversation.id,
            content: message,
            direction: 'SENT',
            isAiGenerated: !messageTemplate,
          },
        });

        await this.prisma.conversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: new Date() },
        });

        await this.prisma.lead.update({
          where: { id: leadId },
          data: { status: 'CONTACTED', lastContactDate: new Date() },
        });

        await (this.prisma.campaignLead.update as any)({
          where: { id: campaignLead.id },
          data: { stepIndex: nodeIndex, lastMessageAt: new Date() },
        });

        await this.prisma.campaign.update({
          where: { id: campaignId },
          data: { messagesUsed: { increment: 1 } },
        });

        this.eventsGateway.emitCampaignProgress(userId, {
          campaignId,
          campaignName: campaign.name,
          sent: campaign.messagesUsed + 1,
          total: campaign.messagesTotal,
        });

        // --- Random delay between sends (anti-ban) ---
        const nextDelay = (campaign as any).randomDelays
          ? Math.floor(Math.random() * (4 * 60 * 1000 - 30 * 1000 + 1)) + 30 * 1000 // 30s – 4min
          : 0;
        await this.enqueueNextNode(job.data, nodeIndex + 1, nextDelay);
      }
    } catch (err) {
      this.logger.error(`execute-node error: ${err.message}`, err.stack);
      throw err;
    }
  }

  private async enqueueNextNode(data: CampaignJobData, nextIndex: number, delayMs: number) {
    const job = await this.campaignQueue.add(
      'execute-node',
      { ...data, nodeIndex: nextIndex },
      { delay: delayMs, attempts: 2 },
    );
    await (this.prisma.campaignLead.updateMany as any)({
      where: { campaignId: data.campaignId, leadId: data.leadId },
      data: { nextJobId: String(job.id) },
    });
  }

  private parseDelay(duration: string): number {
    const match = duration.match(/^(\d+)(m|h|d)$/);
    if (!match) return 24 * 60 * 60 * 1000;
    const value = parseInt(match[1]);
    switch (match[2]) {
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      default: return 24 * 60 * 60 * 1000;
    }
  }

  private extractLinkedInId(linkedinUrl: string): string | null {
    const match = linkedinUrl.match(/linkedin\.com\/in\/([^/?]+)/);
    return match ? match[1] : null;
  }
}
