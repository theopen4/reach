import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { EventsGateway } from '../websockets/events.gateway';
import { EmailService } from '../email/email.service';
import { UnipileService } from '../unipile/unipile.service';

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
    private events: EventsGateway,
    private emailService: EmailService,
    private unipileService: UnipileService,
  ) {}

  async findAll(userId: string, search?: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        userId,
        ...(search
          ? {
              lead: {
                OR: [
                  { name: { contains: search, mode: 'insensitive' } },
                  { company: { contains: search, mode: 'insensitive' } },
                ],
              },
            }
          : {}),
      },
      include: {
        lead: true,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    return conversations.map((c) => ({
      ...c,
      lastMessage: c.messages[0]?.content ?? '',
    }));
  }

  async findOne(id: string, userId: string) {
    const conv = await this.prisma.conversation.findFirst({
      where: { id, userId },
      include: {
        lead: true,
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    return conv;
  }

  async sendMessage(id: string, userId: string, content: string, isAiGenerated = false) {
    const conv = await this.findOne(id, userId);

    const convAny = conv as any;
    // Send via Unipile (real LinkedIn) if configured and chat exists
    if (this.unipileService.isConfigured() && convAny.unipileChatId) {
      await this.unipileService.sendMessage(convAny.unipileChatId, content).catch((err) =>
        this.logger.error(`Unipile sendMessage failed: ${err.message}`),
      );
    } else if (this.unipileService.isConfigured() && conv.lead.linkedinUrl) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } }) as any;
      if (user?.unipileAccountId) {
        const linkedinId = conv.lead.linkedinUrl.match(/linkedin\.com\/in\/([^/?]+)/)?.[1];
        if (linkedinId) {
          const result = await this.unipileService.startNewChat(user.unipileAccountId, linkedinId, content).catch(() => null);
          if (result) {
            await (this.prisma.conversation.update as any)({ where: { id }, data: { unipileChatId: result.chatId } });
          }
        }
      }
    }

    const message = await this.prisma.message.create({
      data: { conversationId: id, content, direction: 'SENT', isAiGenerated },
    });

    await this.prisma.conversation.update({
      where: { id },
      data: { lastMessageAt: new Date() },
    });

    return message;
  }

  async receiveMessage(conversationId: string, content: string, userId: string) {
    const conv = await this.findOne(conversationId, userId);

    const message = await this.prisma.message.create({
      data: {
        conversationId,
        content,
        direction: 'RECEIVED',
        isAiGenerated: false,
      },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });

    // Emit WebSocket event
    this.events.emitNewMessage(userId, {
      conversationId,
      leadName: conv.lead.name,
      preview: content.substring(0, 80),
    });

    // Get user email and send notification
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      this.emailService.sendNewReplyNotification(
        user.email,
        user.name,
        conv.lead.name,
        conv.lead.company,
        content.substring(0, 150),
      ).catch(() => {});
    }

    return message;
  }

  async toggleAi(id: string, userId: string) {
    const conv = await this.findOne(id, userId);
    return this.prisma.conversation.update({
      where: { id },
      data: { aiEnabled: !conv.aiEnabled },
    });
  }

  async generateAiResponse(id: string, userId: string) {
    const conv = await this.findOne(id, userId);

    const previousMessages = conv.messages.slice(-6).map(
      m => `${m.direction === 'SENT' ? 'Me' : conv.lead.name}: ${m.content}`
    );

    const content = await this.aiService.generateMessageSuggestion({
      leadName: conv.lead.name,
      leadTitle: conv.lead.title,
      company: conv.lead.company,
      industry: conv.lead.industry,
      previousMessages,
      tone: 'professional',
    });

    return { content };
  }

  async analyzeSentiment(id: string, userId: string) {
    const conv = await this.findOne(id, userId);
    const messages = conv.messages.map(m => m.content);
    return this.aiService.analyzeConversationSentiment(messages);
  }

  async create(userId: string, leadId: string) {
    const existing = await this.prisma.conversation.findFirst({
      where: { userId, leadId },
    });
    if (existing) return existing;

    return this.prisma.conversation.create({
      data: { userId, leadId },
      include: { lead: true, messages: true },
    });
  }
}
