import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { LeadsModule } from './leads/leads.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { ConversationsModule } from './conversations/conversations.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AgentsModule } from './agents/agents.module';
import { SettingsModule } from './settings/settings.module';
import { AiModule } from './ai/ai.module';
import { EmailModule } from './email/email.module';
import { EventsModule } from './websockets/events.module';
import { UploadModule } from './upload/upload.module';
import { StripeModule } from './stripe/stripe.module';
import { UnipileModule } from './unipile/unipile.module';
import { QueueModule } from './queue/queue.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        name: 'global',
        ttl: 60000,  // 1 minute window
        limit: 100,  // 100 requests/min per IP by default
      },
    ]),
    QueueModule,
    PrismaModule,
    AiModule,
    EmailModule,
    EventsModule,
    AuthModule,
    UsersModule,
    LeadsModule,
    CampaignsModule,
    ConversationsModule,
    AnalyticsModule,
    AgentsModule,
    SettingsModule,
    UploadModule,
    StripeModule,
    UnipileModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
