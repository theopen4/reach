import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('settings')
export class SettingsController {
  constructor(private settingsService: SettingsService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get user profile settings' })
  getProfile(@Request() req) {
    return this.settingsService.getProfile(req.user.id);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update user profile' })
  updateProfile(@Request() req, @Body() body: any) {
    return this.settingsService.updateProfile(req.user.id, body);
  }

  @Get('team')
  @ApiOperation({ summary: 'Get team members' })
  getTeam(@Request() req) {
    return this.settingsService.getTeamMembers(req.user.id);
  }

  @Post('team')
  @ApiOperation({ summary: 'Invite a team member' })
  inviteTeamMember(@Request() req, @Body() body: { email: string; role: string; name?: string }) {
    return this.settingsService.inviteTeamMember(req.user.id, body);
  }

  @Delete('team/:id')
  @ApiOperation({ summary: 'Remove a team member' })
  removeTeamMember(@Request() req, @Param('id') id: string) {
    return this.settingsService.removeTeamMember(id, req.user.id);
  }

  @Get('api-keys')
  @ApiOperation({ summary: 'Get API keys' })
  getApiKeys(@Request() req) {
    return this.settingsService.getApiKeys(req.user.id);
  }

  @Post('api-keys')
  @ApiOperation({ summary: 'Create a new API key' })
  createApiKey(@Request() req, @Body() body: { name: string }) {
    return this.settingsService.createApiKey(req.user.id, body.name);
  }

  @Delete('api-keys/:id')
  @ApiOperation({ summary: 'Delete an API key' })
  deleteApiKey(@Request() req, @Param('id') id: string) {
    return this.settingsService.deleteApiKey(id, req.user.id);
  }

  @Get('plans')
  @ApiOperation({ summary: 'Get available plans' })
  getPlans() {
    return this.settingsService.getPlans();
  }

  @Get('billing')
  @ApiOperation({ summary: 'Get billing information' })
  getBilling(@Request() req) {
    return this.settingsService.getBilling(req.user.id);
  }
}
