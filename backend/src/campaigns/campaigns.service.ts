import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    private prisma: PrismaService,
    @InjectQueue('campaigns') private campaignQueue: Queue,
  ) {}

  async findAll(userId: string) {
    const campaigns = await this.prisma.campaign.findMany({
      where: { userId },
      include: {
        nodes: { orderBy: { order: 'asc' } },
        campaignLeads: {
          select: {
            lead: { select: { status: true, engagementStatus: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return campaigns.map(({ campaignLeads, ...c }) => {
      const total = campaignLeads.length;
      const contacted = campaignLeads.filter((cl) =>
        ['CONTACTED', 'IN_DISCUSSION', 'CONVERTED'].includes(cl.lead.status),
      ).length;
      const replied = campaignLeads.filter(
        (cl) => cl.lead.engagementStatus === 'REPLIED',
      ).length;
      const converted = campaignLeads.filter(
        (cl) => cl.lead.status === 'CONVERTED',
      ).length;

      return {
        ...c,
        stats: { total, contacted, replied, converted },
      };
    });
  }

  async findOne(id: string, userId: string) {
    const campaign = await this.prisma.campaign.findFirst({
      where: { id, userId },
      include: { nodes: { orderBy: { order: 'asc' } } },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return campaign;
  }

  async create(userId: string, data: any) {
    const { nodes, ...campaignData } = data;
    return this.prisma.campaign.create({
      data: {
        ...campaignData,
        userId,
        nodes: nodes
          ? {
              create: nodes.map((n: any, i: number) => ({ ...n, order: n.order ?? i + 1 })),
            }
          : undefined,
      },
      include: { nodes: { orderBy: { order: 'asc' } } },
    });
  }

  async update(id: string, userId: string, data: any) {
    await this.findOne(id, userId);
    const { nodes, ...campaignData } = data;
    return this.prisma.campaign.update({
      where: { id },
      data: campaignData,
      include: { nodes: { orderBy: { order: 'asc' } } },
    });
  }

  async updateStatus(id: string, userId: string, status: string) {
    await this.findOne(id, userId);
    const updated = await this.prisma.campaign.update({
      where: { id },
      data: { status: status as any },
    });

    if (status === 'ACTIVE') {
      await this.enqueueCampaignLeads(id, userId).catch((err) =>
        this.logger.error(`Failed to enqueue leads for campaign ${id}: ${err.message}`),
      );
    }

    return updated;
  }

  private async enqueueCampaignLeads(campaignId: string, userId: string) {
    const [leads, campaign] = await Promise.all([
      this.prisma.campaignLead.findMany({
        where: { campaignId, status: 'ENROLLED' },
        select: { leadId: true },
      }),
      this.prisma.campaign.findUnique({ where: { id: campaignId } }),
    ]);

    const randomDelays = (campaign as any)?.randomDelays ?? false;

    for (let i = 0; i < leads.length; i++) {
      // When randomDelays is on, stagger sends by 2–5 min per lead to avoid burst detection
      const staggerMs = randomDelays
        ? i * (Math.floor(Math.random() * (5 * 60 * 1000 - 2 * 60 * 1000 + 1)) + 2 * 60 * 1000)
        : Math.floor(Math.random() * 5000);

      await this.campaignQueue.add(
        'execute-node',
        { campaignId, leadId: leads[i].leadId, userId, nodeIndex: 0 },
        { delay: staggerMs, attempts: 2 },
      );
    }

    this.logger.log(`Enqueued ${leads.length} leads for campaign ${campaignId} (staggered: ${randomDelays})`);
  }

  async remove(id: string, userId: string) {
    await this.findOne(id, userId);
    await this.prisma.campaign.delete({ where: { id } });
    return { success: true };
  }

  async getCampaignLeads(campaignId: string, userId: string) {
    await this.findOne(campaignId, userId);
    return this.prisma.campaignLead.findMany({
      where: { campaignId },
      include: { lead: true },
      orderBy: { joinedAt: 'desc' },
    });
  }

  async enrollLeads(campaignId: string, userId: string, leadIds: string[], force = false) {
    await this.findOne(campaignId, userId);

    const leads = await this.prisma.lead.findMany({
      where: { id: { in: leadIds }, userId },
      select: { id: true, name: true, status: true },
    });

    const alreadyContacted = leads.filter((l) =>
      ['CONTACTED', 'IN_DISCUSSION', 'CONVERTED'].includes(l.status),
    );

    const toEnroll = force
      ? leads
      : leads.filter((l) => !['CONTACTED', 'IN_DISCUSSION', 'CONVERTED'].includes(l.status));

    let enrolled = 0;
    for (const lead of toEnroll) {
      await this.prisma.campaignLead.upsert({
        where: { campaignId_leadId: { campaignId, leadId: lead.id } },
        create: { campaignId, leadId: lead.id, status: 'ENROLLED' },
        update: { status: 'ENROLLED' },
      });
      enrolled++;
    }

    return {
      enrolled,
      skipped: alreadyContacted.length,
      skippedNames: alreadyContacted.map((l) => l.name),
    };
  }

  async removeLeadFromCampaign(campaignId: string, userId: string, leadId: string) {
    await this.findOne(campaignId, userId);
    await this.prisma.campaignLead.deleteMany({ where: { campaignId, leadId } });
    return { success: true };
  }

  async upsertNodes(campaignId: string, userId: string, nodes: any[]) {
    await this.findOne(campaignId, userId);
    await this.prisma.campaignNode.deleteMany({ where: { campaignId } });
    await this.prisma.campaignNode.createMany({
      data: nodes.map((n, i) => ({
        ...n,
        campaignId,
        order: n.order ?? i + 1,
        config: n.config ?? {},
      })),
    });
    return this.prisma.campaignNode.findMany({
      where: { campaignId },
      orderBy: { order: 'asc' },
    });
  }
}
