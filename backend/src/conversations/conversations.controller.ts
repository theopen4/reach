import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ConversationsService } from './conversations.service';

@ApiTags('Conversations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ConversationsController {
  constructor(private conversationsService: ConversationsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all conversations' })
  findAll(@Request() req, @Query('search') search?: string) {
    return this.conversationsService.findAll(req.user.id, search);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get conversation with messages' })
  findOne(@Request() req, @Param('id') id: string) {
    return this.conversationsService.findOne(id, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Start a conversation with a lead' })
  create(@Request() req, @Body() body: { leadId: string }) {
    return this.conversationsService.create(req.user.id, body.leadId);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Send a message in a conversation' })
  sendMessage(@Request() req, @Param('id') id: string, @Body() body: { content: string; isAiGenerated?: boolean }) {
    return this.conversationsService.sendMessage(id, req.user.id, body.content, body.isAiGenerated);
  }

  @Patch(':id/ai-toggle')
  @ApiOperation({ summary: 'Toggle AI for a conversation' })
  toggleAi(@Request() req, @Param('id') id: string) {
    return this.conversationsService.toggleAi(id, req.user.id);
  }

  @Get(':id/ai-response')
  @ApiOperation({ summary: 'Generate AI response suggestion' })
  generateAiResponse(@Request() req, @Param('id') id: string) {
    return this.conversationsService.generateAiResponse(id, req.user.id);
  }

  @Get(':id/sentiment')
  @ApiOperation({ summary: 'Analyze conversation sentiment' })
  analyzeSentiment(@Request() req, @Param('id') id: string) {
    return this.conversationsService.analyzeSentiment(id, req.user.id);
  }
}
