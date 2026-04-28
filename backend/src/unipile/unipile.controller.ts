import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  UseGuards,
  Logger,
  HttpCode,
} from '@nestjs/common';
import { UnipileService } from './unipile.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../websockets/events.gateway';
import { ConfigService } from '@nestjs/config';

@Controller('unipile')
export class UnipileController {
  private readonly logger = new Logger(UnipileController.name);

  constructor(
    private unipileService: UnipileService,
    private prisma: PrismaService,
    private eventsGateway: EventsGateway,
    private config: ConfigService,
  ) {}

  @Post('connect')
  @UseGuards(JwtAuthGuard)
  async connectLinkedIn(@CurrentUser() user: any) {
    const frontendUrl = this.config.get('FRONTEND_URL') || 'http://localhost:3000';
    const backendUrl = this.config.get('BACKEND_URL') || 'http://localhost:3001';

    const url = await this.unipileService.getHostedAuthUrl(
      `${frontendUrl}/settings?linkedin=connected`,
      `${frontendUrl}/settings?linkedin=failed`,
      `${backendUrl}/api/unipile/account-notify?userId=${user.id}`,
    );

    if (!url) {
      return { configured: false, message: 'Unipile not configured. Add UNIPILE_DSN and UNIPILE_API_KEY to your .env' };
    }

    return { url };
  }

  @Get('accounts')
  @UseGuards(JwtAuthGuard)
  async getAccounts(@CurrentUser() user: any) {
    const accounts = await this.unipileService.listAccounts();
    const dbUser = await this.prisma.user.findUnique({ where: { id: user.id } }) as any;
    return { accounts, connectedAccountId: dbUser?.unipileAccountId };
  }

  @Post('account-notify')
  @HttpCode(200)
  async accountNotify(@Req() req: any, @Body() body: any) {
    try {
      const userId = req.query?.userId;
      if (userId && body?.account_id) {
        await (this.prisma.user.update as any)({
          where: { id: userId },
          data: { unipileAccountId: body.account_id, linkedinConnected: true },
        });
        this.logger.log(`User ${userId} connected Unipile account ${body.account_id}`);
      }
    } catch (err) {
      this.logger.error(`accountNotify error: ${err.message}`);
    }
    return { received: true };
  }

  @Post('webhook')
  @HttpCode(200)
  async handleWebhook(@Body() body: any) {
    try {
      if (body?.event === 'message.created' && body?.data) {
        const msg = body.data;

        if (msg.is_user_account) return { received: true };

        const conversation = await (this.prisma.conversation.findFirst as any)({
          where: { unipileChatId: msg.chat_id },
          include: { lead: true, user: true },
        }) as any;

        if (!conversation) {
          this.logger.warn(`No conversation found for Unipile chat ${msg.chat_id}`);
          return { received: true };
        }

        await (this.prisma.message.create as any)({
          data: {
            conversationId: conversation.id,
            content: msg.text || '',
            direction: 'RECEIVED',
            unipileMessageId: msg.id,
          },
        });

        await this.prisma.conversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: new Date() },
        });

        await this.prisma.lead.update({
          where: { id: conversation.leadId },
          data: { engagementStatus: 'REPLIED', status: 'IN_DISCUSSION' },
        });

        this.eventsGateway.emitNewMessage(conversation.userId, {
          conversationId: conversation.id,
          leadName: conversation.lead.name,
          preview: (msg.text || '').substring(0, 80),
        });

        this.logger.log(`Received LinkedIn message for conversation ${conversation.id}`);
      }
    } catch (err) {
      this.logger.error(`Webhook error: ${err.message}`);
    }
    return { received: true };
  }
}
