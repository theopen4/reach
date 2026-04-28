import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CampaignsController } from './campaigns.controller';
import { CampaignsService } from './campaigns.service';
import { CampaignProcessor } from './campaign.processor';
import { UnipileModule } from '../unipile/unipile.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'campaigns' }),
    UnipileModule,
  ],
  controllers: [CampaignsController],
  providers: [CampaignsService, CampaignProcessor],
})
export class CampaignsModule {}
