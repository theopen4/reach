import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    const { password, linkedinAccessToken, ...result } = user;
    return result;
  }

  async update(id: string, data: { name?: string; avatar?: string; email?: string }) {
    const user = await this.prisma.user.update({
      where: { id },
      data,
    });
    const { password, linkedinAccessToken, ...result } = user;
    return result;
  }

  async getStats(userId: string) {
    const [leads, campaigns, conversations, sent] = await Promise.all([
      this.prisma.lead.count({ where: { userId } }),
      this.prisma.campaign.count({ where: { userId, status: 'ACTIVE' } }),
      this.prisma.conversation.count({ where: { userId, status: 'ACTIVE' } }),
      this.prisma.message.count({ where: { conversation: { userId }, direction: 'SENT' } }),
    ]);

    const analytics = await this.prisma.analytics.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 1,
    });

    const received = await this.prisma.message.count({
      where: { conversation: { userId }, direction: 'RECEIVED' },
    });
    const replyRate = sent > 0 ? Math.round((received / sent) * 100) : 0;

    return {
      sent,
      totalLeads: leads,
      activeCampaigns: campaigns,
      activeConversations: conversations,
      replyRate: analytics[0]?.replyRate ?? replyRate,
    };
  }
}
