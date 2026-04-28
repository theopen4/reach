import { Controller, Get, Post, Put, Patch, Delete, Param, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CampaignsService } from './campaigns.service';

@ApiTags('Campaigns')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('campaigns')
export class CampaignsController {
  constructor(private campaignsService: CampaignsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all campaigns' })
  findAll(@Request() req) {
    return this.campaignsService.findAll(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get campaign by ID' })
  findOne(@Request() req, @Param('id') id: string) {
    return this.campaignsService.findOne(id, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new campaign' })
  create(@Request() req, @Body() body: any) {
    return this.campaignsService.create(req.user.id, body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a campaign' })
  update(@Request() req, @Param('id') id: string, @Body() body: any) {
    return this.campaignsService.update(id, req.user.id, body);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update campaign status' })
  updateStatus(@Request() req, @Param('id') id: string, @Body() body: { status: string }) {
    return this.campaignsService.updateStatus(id, req.user.id, body.status);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a campaign' })
  remove(@Request() req, @Param('id') id: string) {
    return this.campaignsService.remove(id, req.user.id);
  }

  @Put(':id/nodes')
  @ApiOperation({ summary: 'Update campaign workflow nodes' })
  upsertNodes(@Request() req, @Param('id') id: string, @Body() body: { nodes: any[] }) {
    return this.campaignsService.upsertNodes(id, req.user.id, body.nodes);
  }

  @Get(':id/leads')
  @ApiOperation({ summary: 'Get leads enrolled in campaign' })
  getCampaignLeads(@Request() req, @Param('id') id: string) {
    return this.campaignsService.getCampaignLeads(id, req.user.id);
  }

  @Post(':id/leads')
  @ApiOperation({ summary: 'Enroll leads into campaign. Pass force:true to enroll already-contacted leads.' })
  enrollLeads(@Request() req, @Param('id') id: string, @Body() body: { leadIds: string[]; force?: boolean }) {
    return this.campaignsService.enrollLeads(id, req.user.id, body.leadIds, body.force ?? false);
  }

  @Delete(':id/leads/:leadId')
  @ApiOperation({ summary: 'Remove lead from campaign' })
  removeLeadFromCampaign(@Request() req, @Param('id') id: string, @Param('leadId') leadId: string) {
    return this.campaignsService.removeLeadFromCampaign(id, req.user.id, leadId);
  }
}
