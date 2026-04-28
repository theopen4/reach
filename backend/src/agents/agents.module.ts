import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { AgentsController } from './agents.controller';
import { AgentsService } from './agents.service';
import { AgentProcessor } from './agent.processor';
import { UnipileModule } from '../unipile/unipile.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'agents' }),
    UnipileModule,
  ],
  controllers: [AgentsController],
  providers: [AgentsService, AgentProcessor],
  exports: [AgentsService],
})
export class AgentsModule {}
