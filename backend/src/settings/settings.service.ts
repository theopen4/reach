import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import * as crypto from 'crypto';

@Injectable()
export class SettingsService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
  ) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    const { password, linkedinAccessToken, ...result } = user;
    return result;
  }

  async updateProfile(userId: string, data: any) {
    // Remove fields that shouldn't be updated via this endpoint
    const { password, linkedinAccessToken, email, ...safeData } = data;
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: safeData,
    });
    const { password: pw, linkedinAccessToken: lat, ...result } = user;
    return result;
  }

  async getTeamMembers(userId: string) {
    return this.prisma.teamMember.findMany({
      where: { ownerId: userId },
      orderBy: { invitedAt: 'desc' },
    });
  }

  async inviteTeamMember(userId: string, data: { email: string; role: string; name?: string }) {
    const owner = await this.prisma.user.findUnique({ where: { id: userId } });

    const member = await this.prisma.teamMember.create({
      data: {
        ownerId: userId,
        email: data.email,
        name: data.name,
        role: data.role as any,
      },
    });

    // Send invite email
    if (owner) {
      this.emailService.sendTeamInvite(data.email, owner.name, data.role).catch(() => {});
    }

    return member;
  }

  async removeTeamMember(id: string, userId: string) {
    const member = await this.prisma.teamMember.findFirst({ where: { id, ownerId: userId } });
    if (!member) throw new NotFoundException('Team member not found');
    await this.prisma.teamMember.delete({ where: { id } });
    return { success: true };
  }

  async getApiKeys(userId: string) {
    const keys = await this.prisma.apiKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return keys.map((k) => ({ ...k, key: k.key.substring(0, 12) + '...' }));
  }

  async createApiKey(userId: string, name: string) {
    const key = 'sk-salesai-' + crypto.randomBytes(16).toString('hex');
    return this.prisma.apiKey.create({
      data: { userId, name, key },
    });
  }

  async deleteApiKey(id: string, userId: string) {
    const key = await this.prisma.apiKey.findFirst({ where: { id, userId } });
    if (!key) throw new NotFoundException('API key not found');
    await this.prisma.apiKey.delete({ where: { id } });
    return { success: true };
  }

  async getPlans() {
    return [
      {
        id: 'free',
        name: 'Basic',
        price: 0,
        description: 'Perfect for getting started',
        features: ['100 messages/month', '1 campaign', 'Basic analytics', 'Email support'],
        isPopular: false,
      },
      {
        id: 'pro',
        name: 'Pro',
        price: 49,
        description: 'For growing sales teams',
        features: ['10,000 messages/month', 'Unlimited campaigns', 'AI lead scoring', 'Advanced analytics', 'Priority support', 'Multi-agent system'],
        isPopular: true,
      },
      {
        id: 'agency',
        name: 'Agency',
        price: 149,
        description: 'For agencies and enterprises',
        features: ['Unlimited messages', 'Unlimited campaigns', 'White label', 'Custom AI training', 'Dedicated account manager', 'API access', 'Team collaboration'],
        isPopular: false,
      },
    ];
  }

  async getBilling(userId: string) {
    const subscription = await this.prisma.subscription.findUnique({ where: { userId } });
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    const messagesUsed = await this.prisma.campaign.aggregate({
      where: { userId },
      _sum: { messagesUsed: true },
    });

    return {
      plan: user?.plan ?? 'FREE',
      subscription,
      messagesUsed: messagesUsed._sum.messagesUsed ?? 0,
      messagesTotal: user?.plan === 'PRO' ? 10000 : user?.plan === 'AGENCY' ? 999999 : 100,
      invoices: [],
    };
  }
}
