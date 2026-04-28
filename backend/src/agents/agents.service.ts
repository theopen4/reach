import { Injectable, NotFoundException, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

const AGENT_CRON: Record<string, string> = {
  ALPHA: '0 */6 * * *',   // Toutes les 6 heures
  BETA:  '0 9 * * *',     // Chaque jour à 9h
  GAMMA: '0 2 * * *',     // Chaque jour à 2h
  DELTA: '0 23 * * *',    // Chaque jour à 23h
};

const AGENT_JOB: Record<string, string> = {
  ALPHA: 'score-leads',
  BETA:  'send-followups',
  GAMMA: 'archive-inactive',
  DELTA: 'generate-analytics',
};

@Injectable()
export class AgentsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AgentsService.name);

  constructor(
    private prisma: PrismaService,
    @InjectQueue('agents') private agentQueue: Queue,
  ) {}

  async onApplicationBootstrap() {
    try {
      const agents = await this.prisma.agent.findMany({ where: { status: 'ACTIVE' } });
      for (const agent of agents) {
        await this.scheduleAgentJob(agent.name, agent.id, (agent as any).userId).catch((err) =>
          this.logger.error(`Failed to reschedule ${agent.name}: ${err.message}`),
        );
      }
      if (agents.length > 0) this.logger.log(`Rescheduled ${agents.length} active agents on startup`);
    } catch (err) {
      this.logger.error(`onApplicationBootstrap error: ${err.message}`);
    }
  }

  async findAll(userId: string) {
    return this.prisma.agent.findMany({
      where: { userId },
      include: {
        agentLogs: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async toggleStatus(id: string, userId: string) {
    const agent = await this.prisma.agent.findFirst({ where: { id, userId } });
    if (!agent) throw new NotFoundException('Agent not found');

    const newStatus = agent.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    const updated = await this.prisma.agent.update({
      where: { id },
      data: { status: newStatus },
    });

    if (newStatus === 'ACTIVE') {
      await this.scheduleAgentJob(agent.name, id, userId);
    }

    return updated;
  }

  async scheduleAgentJob(agentName: string, agentId: string, userId: string) {
    const cron = AGENT_CRON[agentName];
    const jobName = AGENT_JOB[agentName];
    if (!cron || !jobName) return;

    await this.agentQueue.add(
      jobName,
      { userId, agentId },
      { repeat: { cron }, jobId: `agent-${agentId}-${jobName}` },
    );

    this.logger.log(`Scheduled ${agentName} (${jobName}) with cron: ${cron}`);
  }

  async scheduleAllActiveAgents(userId: string) {
    const agents = await this.prisma.agent.findMany({ where: { userId, status: 'ACTIVE' } });
    for (const agent of agents) {
      await this.scheduleAgentJob(agent.name, agent.id, userId).catch((err) =>
        this.logger.error(`Failed to schedule agent ${agent.name}: ${err.message}`),
      );
    }
  }

  async getLogs(agentId: string, userId: string) {
    const agent = await this.prisma.agent.findFirst({ where: { id: agentId, userId } });
    if (!agent) throw new NotFoundException('Agent not found');

    return this.prisma.agentLog.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async getDashboardActivity(userId: string) {
    const logs = await this.prisma.agentLog.findMany({
      where: { agent: { userId } },
      include: { agent: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return logs.map((l) => ({
      id: l.id,
      agentName: l.agent.name,
      action: l.action,
      target: l.target,
      result: l.result,
      createdAt: l.createdAt,
    }));
  }
}
