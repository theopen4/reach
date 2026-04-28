import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get analytics overview' })
  getOverview(@Request() req) {
    return this.analyticsService.getOverview(req.user.id);
  }

  @Get('funnel')
  @ApiOperation({ summary: 'Get conversion funnel data' })
  getFunnel(@Request() req) {
    return this.analyticsService.getFunnel(req.user.id);
  }

  @Get('sequences')
  @ApiOperation({ summary: 'Get sequence performance data' })
  getSequences(@Request() req) {
    return this.analyticsService.getSequences(req.user.id);
  }

  @Get('recommendations')
  @ApiOperation({ summary: 'Get AI recommendations' })
  getRecommendations(@Request() req) {
    return this.analyticsService.getRecommendations(req.user.id);
  }
}
