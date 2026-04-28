import {
  Controller, Get, Post, Put, Delete, Param, Body, Query,
  UseGuards, Request, Res, UseInterceptors, UploadedFile, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery, ApiConsumes } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LeadsService } from './leads.service';

@ApiTags('Leads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('leads')
export class LeadsController {
  constructor(private leadsService: LeadsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all leads with filters and pagination' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'industry', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'minScore', required: false, type: Number })
  @ApiQuery({ name: 'maxScore', required: false, type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(@Request() req, @Query() query: any) {
    return this.leadsService.findAll(req.user.id, query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get lead statistics' })
  getStats(@Request() req) {
    return this.leadsService.getStats(req.user.id);
  }

  @Get('routine')
  @ApiOperation({ summary: 'Get daily routine: connection requests to send + messages to send post-acceptance' })
  getRoutine(@Request() req) {
    return this.leadsService.getRoutine(req.user.id);
  }

  @Post(':id/connection-sent')
  @ApiOperation({ summary: 'Mark connection request as sent (NEW → CONNECTION_SENT)' })
  markConnectionSent(@Request() req, @Param('id') id: string) {
    return this.leadsService.markConnectionSent(id, req.user.id);
  }

  @Post(':id/accepted')
  @ApiOperation({ summary: 'Mark connection accepted and message sent (CONNECTION_SENT → CONTACTED)' })
  markAccepted(@Request() req, @Param('id') id: string, @Body() body: { message?: string }) {
    return this.leadsService.markAccepted(id, req.user.id, body.message);
  }

  @Get('send-queue')
  @ApiOperation({ summary: 'Get leads ready to contact today with AI-generated messages' })
  getSendQueue(@Request() req) {
    return this.leadsService.getSendQueue(req.user.id);
  }

  @Post(':id/mark-sent')
  @ApiOperation({ summary: 'Mark a lead as contacted and save the sent message' })
  markAsSent(@Request() req, @Param('id') id: string, @Body() body: { message?: string }) {
    return this.leadsService.markAsSent(id, req.user.id, body.message);
  }

  @Post('google-search')
  @ApiOperation({ summary: 'Search LinkedIn profiles via Google and auto-import as leads' })
  googleSearch(@Request() req, @Body() body: { role: string; city: string; industry?: string; maxResults?: number }) {
    return this.leadsService.googleSearchLeads(req.user.id, body);
  }

  @Post('import/csv')
  @ApiOperation({ summary: 'Import leads from a CSV file' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async importCsv(@Request() req, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded — send a "file" field');
    return this.leadsService.importFromCsv(req.user.id, file.buffer.toString('utf-8'));
  }

  @Post(':id/enrich')
  @ApiOperation({ summary: 'Enrich lead data from LinkedIn profile via Unipile' })
  enrichLead(@Request() req, @Param('id') id: string) {
    return this.leadsService.enrichFromLinkedIn(id, req.user.id);
  }

  @Get('export/csv')
  @ApiOperation({ summary: 'Export leads as CSV' })
  async exportCsv(@Request() req, @Res() res: Response) {
    const csv = await this.leadsService.exportCsv(req.user.id);
    const filename = `leads-${new Date().toISOString().split('T')[0]}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a lead by ID' })
  findOne(@Request() req, @Param('id') id: string) {
    return this.leadsService.findOne(id, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new lead' })
  create(@Request() req, @Body() body: any) {
    return this.leadsService.create(req.user.id, body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a lead' })
  update(@Request() req, @Param('id') id: string, @Body() body: any) {
    return this.leadsService.update(id, req.user.id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a lead' })
  remove(@Request() req, @Param('id') id: string) {
    return this.leadsService.remove(id, req.user.id);
  }
}
