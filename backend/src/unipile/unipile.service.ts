import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UnipileClient } from 'unipile-node-sdk';

@Injectable()
export class UnipileService {
  private readonly logger = new Logger(UnipileService.name);
  private client: UnipileClient | null = null;
  private readonly configured: boolean;

  constructor(private config: ConfigService) {
    const dsn = config.get<string>('UNIPILE_DSN');
    const apiKey = config.get<string>('UNIPILE_API_KEY');

    if (dsn && apiKey && !dsn.includes('REPLACE') && !apiKey.includes('REPLACE')) {
      this.client = new UnipileClient(`https://${dsn}`, apiKey);
      this.configured = true;
      this.logger.log('Unipile client initialized');
    } else {
      this.configured = false;
      this.logger.warn('Unipile not configured — LinkedIn messaging will be local only');
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  async sendMessage(chatId: string, text: string): Promise<{ messageId: string } | null> {
    if (!this.client) return null;
    try {
      const res = await this.client.messaging.sendMessage({ chat_id: chatId, text });
      return { messageId: (res as any).message_id || chatId };
    } catch (err) {
      this.logger.error(`sendMessage error: ${err.message}`);
      return null;
    }
  }

  async startNewChat(accountId: string, attendeeId: string, text: string): Promise<{ chatId: string; messageId: string } | null> {
    if (!this.client) return null;
    try {
      const res = await this.client.messaging.startNewChat({
        account_id: accountId,
        attendees_ids: [attendeeId],
        text,
      }) as any;
      return { chatId: res.chat_id, messageId: res.message_id };
    } catch (err) {
      this.logger.error(`startNewChat error: ${err.message}`);
      return null;
    }
  }

  async getMessages(chatId: string): Promise<any[]> {
    if (!this.client) return [];
    try {
      const res = await this.client.messaging.getAllMessagesFromChat({ chat_id: chatId }) as any;
      return res.data || [];
    } catch (err) {
      this.logger.error(`getMessages error: ${err.message}`);
      return [];
    }
  }

  async getChats(accountId: string): Promise<any[]> {
    if (!this.client) return [];
    try {
      const res = await this.client.messaging.getAllChats({ account_id: accountId }) as any;
      return res.data || [];
    } catch (err) {
      this.logger.error(`getChats error: ${err.message}`);
      return [];
    }
  }

  async getHostedAuthUrl(successUrl: string, failureUrl: string, notifyUrl: string): Promise<string | null> {
    if (!this.client) return null;
    try {
      const res = await (this.client as any).account.createHostedAuthLink({
        type: 'create',
        providers: ['LINKEDIN'],
        success_redirect_url: successUrl,
        failure_redirect_url: failureUrl,
        notify_url: notifyUrl,
      }) as any;
      return res.url || null;
    } catch (err) {
      this.logger.error(`getHostedAuthUrl error: ${err.message}`);
      return null;
    }
  }

  async createWebhook(url: string): Promise<boolean> {
    if (!this.client) return false;
    try {
      await this.client.webhook.create({
        url,
        events: ['message.created'],
      } as any);
      return true;
    } catch (err) {
      this.logger.error(`createWebhook error: ${err.message}`);
      return false;
    }
  }

  async listAccounts(): Promise<any[]> {
    if (!this.client) return [];
    try {
      const res = await this.client.account.getAll() as any;
      return res.data || res || [];
    } catch (err) {
      this.logger.error(`listAccounts error: ${err.message}`);
      return [];
    }
  }

  async getProfile(accountId: string, linkedinIdentifier: string): Promise<{
    name: string;
    title: string;
    company: string;
  } | null> {
    if (!this.client) return null;
    try {
      const profile = await (this.client as any).users.getProfile({
        account_id: accountId,
        identifier: linkedinIdentifier,
      }) as any;

      const firstName = profile.first_name || profile.provider_first_name || '';
      const lastName = profile.last_name || profile.provider_last_name || '';
      const name = `${firstName} ${lastName}`.trim();
      const title = profile.headline || profile.occupation || '';
      const company = profile.work_experiences?.[0]?.company_name
        || profile.current_company?.name
        || '';

      return { name, title, company };
    } catch (err) {
      this.logger.error(`getProfile error for ${linkedinIdentifier}: ${err.message}`);
      return null;
    }
  }
}
