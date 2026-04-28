import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';

@Injectable()
export class AnalyticsService {
  constructor(
    private prisma: PrismaService,
    private ai: AiService,
  ) {}

  async getOverview(userId: string) {
    const analytics = await this.prisma.analytics.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 7,
    });

    if (!analytics.length) {
      return {
        openRate: 0,
        replyRate: 0,
        bounceRate: 0,
        sent: 0,
        weeklyData: [],
      };
    }

    const latest = analytics[0];
    const weeklyData = analytics.reverse().map((a) => ({
      date: a.date,
      sent: a.sent,
      replied: a.replied,
      converted: a.converted,
    }));

    return {
      openRate: latest.openRate,
      replyRate: latest.replyRate,
      bounceRate: latest.bounceRate,
      sent: analytics.reduce((sum, a) => sum + a.sent, 0),
      weeklyData,
    };
  }

  async getFunnel(userId: string) {
    const analytics = await this.prisma.analytics.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 7,
    });

    const totals = analytics.reduce(
      (acc, a) => ({
        sourced: acc.sourced + a.sourced,
        contacted: acc.contacted + a.contacted,
        replied: acc.replied + a.replied,
        converted: acc.converted + a.converted,
      }),
      { sourced: 0, contacted: 0, replied: 0, converted: 0 },
    );

    const contactRate = totals.sourced > 0 ? ((totals.contacted / totals.sourced) * 100).toFixed(1) : '0';
    const replyRate = totals.contacted > 0 ? ((totals.replied / totals.contacted) * 100).toFixed(1) : '0';
    const convertRate = totals.replied > 0 ? ((totals.converted / totals.replied) * 100).toFixed(1) : '0';

    return {
      ...totals,
      contactRate: `${contactRate}%`,
      replyRate: `${replyRate}%`,
      convertRate: `${convertRate}%`,
    };
  }

  async getSequences(userId: string) {
    const campaigns = await this.prisma.campaign.findMany({
      where: { userId },
      include: {
        campaignLeads: {
          select: {
            lastMessageAt: true,
            lead: { select: { engagementStatus: true } },
          },
        },
      },
    });

    return campaigns.map((c) => {
      const total = c.campaignLeads.length;
      const messaged = c.campaignLeads.filter((cl) => cl.lastMessageAt !== null).length;
      const replied = c.campaignLeads.filter(
        (cl) => cl.lead.engagementStatus === 'REPLIED',
      ).length;

      const openRate = total > 0 ? ((messaged / total) * 100).toFixed(1) : '0.0';
      const replyRate = messaged > 0 ? ((replied / messaged) * 100).toFixed(1) : '0.0';
      const bounceRate =
        messaged > 0 ? (((messaged - replied) / messaged) * 100).toFixed(1) : '0.0';

      return {
        id: c.id,
        name: c.name,
        openRate,
        replyRate,
        bounceRate,
        leads: total,
      };
    });
  }

  async getRecommendations(userId: string) {
    const [analytics, leads] = await Promise.all([
      this.prisma.analytics.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
        take: 7,
      }),
      this.prisma.lead.findMany({
        where: { userId },
        select: { status: true, engagementStatus: true, aiScore: true },
      }),
    ]);

    const avgReplyRate =
      analytics.length
        ? analytics.reduce((s, a) => s + a.replyRate, 0) / analytics.length
        : 0;
    const avgOpenRate =
      analytics.length
        ? analytics.reduce((s, a) => s + a.openRate, 0) / analytics.length
        : 0;
    const highScoreLeads = leads.filter(
      (l) => l.aiScore >= 70 && l.status === 'NEW',
    ).length;
    const stalledLeads = leads.filter(
      (l) => l.status === 'CONTACTED' && l.engagementStatus === 'NONE',
    ).length;

    return this.ai.generateAnalyticsRecommendations({
      avgReplyRate,
      avgOpenRate,
      highScoreLeads,
      stalledLeads,
    });
  }
}
