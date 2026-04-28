import { Controller, Get, Patch, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AgentsService } from './agents.service';

@ApiTags('Agents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('agents')
export class AgentsController {
  constructor(private agentsService: AgentsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all agents' })
  findAll(@Request() req) {
    return this.agentsService.findAll(req.user.id);
  }

  @Get('activity')
  @ApiOperation({ summary: 'Get recent agent activity for dashboard' })
  getDashboardActivity(@Request() req) {
    return this.agentsService.getDashboardActivity(req.user.id);
  }

  @Patch(':id/toggle')
  @ApiOperation({ summary: 'Toggle agent active/inactive status' })
  toggleStatus(@Request() req, @Param('id') id: string) {
    return this.agentsService.toggleStatus(id, req.user.id);
  }

  @Get(':id/logs')
  @ApiOperation({ summary: 'Get agent logs' })
  getLogs(@Request() req, @Param('id') id: string) {
    return this.agentsService.getLogs(id, req.user.id);
  }
}
