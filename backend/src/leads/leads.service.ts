import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { UnipileService } from '../unipile/unipile.service';

interface FilterLeadsDto {
  search?: string;
  industry?: string;
  status?: string;
  minScore?: number;
  maxScore?: number;
  page?: number;
  limit?: number;
}

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
    private unipileService: UnipileService,
    private config: ConfigService,
  ) {}

  async findAll(userId: string, filters: FilterLeadsDto) {
    const { search, industry, status, minScore, maxScore, page = 1, limit = 10 } = filters;

    const where: any = { userId };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { company: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (industry && industry !== 'All') {
      where.industry = { contains: industry, mode: 'insensitive' };
    }

    if (status) {
      where.status = status;
    }

    if (minScore !== undefined || maxScore !== undefined) {
      where.aiScore = {};
      if (minScore !== undefined) where.aiScore.gte = Number(minScore);
      if (maxScore !== undefined) where.aiScore.lte = Number(maxScore);
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [data, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        orderBy: { aiScore: 'desc' },
        skip,
        take: Number(limit),
      }),
      this.prisma.lead.count({ where }),
    ]);

    return {
      data,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / Number(limit)),
    };
  }

  async findOne(id: string, userId: string) {
    const lead = await this.prisma.lead.findFirst({ where: { id, userId } });
    if (!lead) throw new NotFoundException('Lead not found');
    return lead;
  }

  async create(userId: string, data: any) {
    // Score the lead with AI
    const { score, reasoning } = await this.aiService.scoreLeadWithAI({
      title: data.title || '',
      company: data.company || '',
      industry: data.industry || '',
      companySize: data.companySize || '',
    });

    return this.prisma.lead.create({
      data: {
        ...data,
        userId,
        companySize: data.companySize || '',
        aiScore: data.aiScore || score,
        avatar: data.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.name.replace(' ', '')}`,
      },
    });
  }

  async update(id: string, userId: string, data: any) {
    await this.findOne(id, userId);
    return this.prisma.lead.update({ where: { id }, data });
  }

  async remove(id: string, userId: string) {
    await this.findOne(id, userId);
    await this.prisma.lead.delete({ where: { id } }).catch(() => {});
    return { success: true };
  }

  async getStats(userId: string) {
    const [total, contacted, inDiscussion, converted] = await Promise.all([
      this.prisma.lead.count({ where: { userId } }),
      this.prisma.lead.count({ where: { userId, status: 'CONTACTED' } }),
      this.prisma.lead.count({ where: { userId, status: 'IN_DISCUSSION' } }),
      this.prisma.lead.count({ where: { userId, status: 'CONVERTED' } }),
    ]);

    return { total, contacted, inDiscussion, converted };
  }

  async getRoutine(userId: string): Promise<{ toConnect: any[]; toMessage: any[] }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } }) as any;
    const senderFirstName = user?.name ? user.name.split(' ')[0] : undefined;
    const tone = user?.outreachTone || 'expert';
    const services = user?.services ? user.services.split(',') : [];

    const [newLeads, pendingLeads] = await Promise.all([
      this.prisma.lead.findMany({
        where: { userId, status: 'NEW' },
        orderBy: { aiScore: 'desc' },
        take: 20,
      }),
      this.prisma.lead.findMany({
        where: { userId, status: 'CONNECTION_SENT' },
        orderBy: { updatedAt: 'asc' },
        take: 20,
      }),
    ]);

    const toConnect = await Promise.all(newLeads.map(async (lead) => {
      const note = await this.aiService.generateConnectionNote({
        leadName: lead.name,
        leadTitle: lead.title,
        company: lead.company,
        industry: lead.industry,
        senderFirstName,
      });
      return { lead, note };
    }));

    const toMessage = await Promise.all(pendingLeads.map(async (lead) => {
      const conversation = await this.prisma.conversation.findFirst({
        where: { userId, leadId: lead.id },
        include: {
          messages: { where: { direction: 'SENT' }, orderBy: { createdAt: 'desc' }, take: 1 },
        },
      });
      const message = conversation?.messages[0]?.content
        || await this.aiService.generateMessageSuggestion({
            leadName: lead.name,
            leadTitle: lead.title,
            company: lead.company,
            industry: lead.industry,
            tone,
            services,
            senderFirstName,
          });
      return { lead, message, conversationId: conversation?.id ?? null };
    }));

    return { toConnect, toMessage };
  }

  async markConnectionSent(leadId: string, userId: string): Promise<any> {
    await this.findOne(leadId, userId);
    return this.prisma.lead.update({
      where: { id: leadId },
      data: { status: 'CONNECTION_SENT' },
    });
  }

  async markAccepted(leadId: string, userId: string, message?: string): Promise<any> {
    const lead = await this.findOne(leadId, userId);

    let conversation = await this.prisma.conversation.findFirst({ where: { userId, leadId } });
    if (!conversation) {
      conversation = await this.prisma.conversation.create({ data: { userId, leadId } });
    }

    if (message) {
      const already = await this.prisma.message.findFirst({
        where: { conversationId: conversation.id, content: message, direction: 'SENT' },
      });
      if (!already) {
        await this.prisma.message.create({
          data: { conversationId: conversation.id, content: message, direction: 'SENT', isAiGenerated: true },
        });
      }
    }

    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });

    return this.prisma.lead.update({
      where: { id: leadId },
      data: { status: 'CONTACTED', lastContactDate: new Date() },
    });
  }

  async getSendQueue(userId: string, limit = 15): Promise<any[]> {
    // Tous les leads NEW, triés par score — aucune campagne requise
    const leads = await this.prisma.lead.findMany({
      where: { userId, status: 'NEW' },
      orderBy: { aiScore: 'desc' },
      take: limit,
    });

    if (!leads.length) return [];

    const user = await this.prisma.user.findUnique({ where: { id: userId } }) as any;
    const tone = user?.outreachTone || 'expert';
    const services = user?.services ? user.services.split(',') : [];

    const result = [];
    for (const lead of leads) {
      const conversation = await this.prisma.conversation.findFirst({
        where: { userId, leadId: lead.id },
        include: {
          messages: {
            where: { direction: 'SENT' },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });

      const senderFirstName = user?.name ? user.name.split(' ')[0] : undefined;
      const message = conversation?.messages[0]?.content
        || await this.aiService.generateMessageSuggestion({
            leadName: lead.name,
            leadTitle: lead.title,
            company: lead.company,
            industry: lead.industry,
            tone,
            services,
            senderFirstName,
          });

      result.push({ lead, message, conversationId: conversation?.id ?? null });
    }

    return result;
  }

  async markAsSent(leadId: string, userId: string, message?: string): Promise<any> {
    const lead = await this.findOne(leadId, userId);

    let conversation = await this.prisma.conversation.findFirst({ where: { userId, leadId } });
    if (!conversation) {
      conversation = await this.prisma.conversation.create({ data: { userId, leadId } });
    }

    if (message) {
      const already = await this.prisma.message.findFirst({
        where: { conversationId: conversation.id, content: message, direction: 'SENT' },
      });
      if (!already) {
        await this.prisma.message.create({
          data: { conversationId: conversation.id, content: message, direction: 'SENT', isAiGenerated: true },
        });
      }
    }

    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });

    return this.prisma.lead.update({
      where: { id: leadId },
      data: { status: 'CONTACTED', lastContactDate: new Date() },
    });
  }

  async googleSearchLeads(userId: string, params: {
    role: string;
    city: string;
    industry?: string;
    maxResults?: number;
  }): Promise<{ imported: number; skipped: number; leads: any[] }> {
    const apiKey = this.config.get<string>('SERPAPI_API_KEY');
    if (!apiKey) throw new BadRequestException('SERPAPI_API_KEY not configured');

    const { role, city, industry, maxResults = 10 } = params;
    if (!role?.trim() || !city?.trim()) throw new BadRequestException('role and city are required');

    const query = industry?.trim()
      ? `site:linkedin.com/in "${role}" "${city}" "${industry}"`
      : `site:linkedin.com/in "${role}" "${city}"`;

    this.logger.log(`Google search: ${query}`);

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getJson } = require('serpapi');
    const response = await getJson({
      engine: 'google',
      api_key: apiKey,
      q: query,
      num: Math.min(maxResults, 10),
    });

    const results: any[] = response.organic_results || [];
    const created: any[] = [];
    let skipped = 0;

    for (const result of results) {
      const parsed = this.parseLinkedInResult(result.title || '', result.link || '', role, industry);
      if (!parsed) { skipped++; continue; }

      const existing = await this.prisma.lead.findFirst({
        where: { userId, linkedinUrl: parsed.linkedinUrl },
      });
      if (existing) { skipped++; continue; }

      const { score } = await this.aiService.scoreLeadWithAI({
        title: parsed.title,
        company: parsed.company,
        industry: industry || 'Unknown',
        companySize: '',
      });

      const lead = await this.prisma.lead.create({
        data: {
          userId,
          name: parsed.name,
          title: parsed.title,
          company: parsed.company,
          industry: industry || 'Unknown',
          companySize: '',
          aiScore: score,
          linkedinUrl: parsed.linkedinUrl,
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${parsed.name.replace(/\s+/g, '')}`,
        },
      });
      created.push(lead);
    }

    return { imported: created.length, skipped, leads: created };
  }

  private parseLinkedInResult(title: string, link: string, searchRole: string, searchIndustry?: string): {
    name: string; title: string; company: string; linkedinUrl: string;
  } | null {
    if (!link.includes('linkedin.com/in/')) return null;
    const linkedinUrl = link.split('?')[0].replace(/\/$/, '');

    // Strip "| LinkedIn" suffix
    const clean = title.replace(/\s*[|·]\s*LinkedIn.*$/i, '').trim();
    if (!clean) return null;

    // Pattern: "Name - Title at Company" or "Name - Title chez Company"
    const dashIdx = clean.indexOf(' - ');
    if (dashIdx === -1) {
      return { name: clean, title: searchRole, company: 'Unknown', linkedinUrl };
    }

    const name = clean.slice(0, dashIdx).trim();
    const rest = clean.slice(dashIdx + 3).trim();

    // Extract "Title at/chez Company"
    const atMatch = rest.match(/^(.+?)\s+(?:at|chez|@|·|—|-)\s+(.+)$/i);
    if (atMatch) {
      return { name, title: atMatch[1].trim(), company: atMatch[2].trim(), linkedinUrl };
    }

    return { name, title: rest || searchRole, company: 'Unknown', linkedinUrl };
  }

  async importFromCsv(userId: string, csvContent: string): Promise<{ imported: number; skipped: number }> {
    const lines = csvContent.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) throw new BadRequestException('CSV file must have a header and at least one data row');

    const parseCsvLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
          else { inQuotes = !inQuotes; }
        } else if (ch === ',' && !inQuotes) {
          result.push(current.trim()); current = '';
        } else {
          current += ch;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
    const nameIdx = headers.findIndex((h) => h === 'name' || h === 'fullname');
    const titleIdx = headers.findIndex((h) => h === 'title' || h === 'jobtitle');
    const companyIdx = headers.findIndex((h) => h === 'company');
    const industryIdx = headers.findIndex((h) => h === 'industry');
    const sizeIdx = headers.findIndex((h) => h === 'companysize' || h === 'size');
    const linkedinIdx = headers.findIndex((h) => h === 'linkedinurl' || h === 'linkedin');
    const emailIdx = headers.findIndex((h) => h === 'email');

    if (nameIdx === -1) throw new BadRequestException('CSV must have a "Name" column');

    let imported = 0;
    let skipped = 0;

    for (const line of lines.slice(1)) {
      const cols = parseCsvLine(line);
      const name = cols[nameIdx] || '';
      if (!name) { skipped++; continue; }

      const title = titleIdx >= 0 ? cols[titleIdx] || '' : '';
      const company = companyIdx >= 0 ? cols[companyIdx] || '' : '';
      const industry = industryIdx >= 0 ? cols[industryIdx] || 'Unknown' : 'Unknown';
      const companySize = sizeIdx >= 0 ? cols[sizeIdx] || '' : '';
      const linkedinUrl = linkedinIdx >= 0 ? cols[linkedinIdx] || '' : '';
      const email = emailIdx >= 0 ? cols[emailIdx] || '' : '';

      if (linkedinUrl) {
        const existing = await this.prisma.lead.findFirst({ where: { userId, linkedinUrl } });
        if (existing) { skipped++; continue; }
      }

      const { score } = await this.aiService.scoreLeadWithAI({ title, company, industry, companySize });

      await this.prisma.lead.create({
        data: {
          userId, name, title, company, industry, companySize,
          linkedinUrl: linkedinUrl || null,
          email: email || null,
          aiScore: score,
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name.replace(/\s+/g, '')}`,
        },
      });
      imported++;
    }

    return { imported, skipped };
  }

  async enrichFromLinkedIn(leadId: string, userId: string): Promise<any> {
    const lead = await this.findOne(leadId, userId);
    if (!lead.linkedinUrl) throw new BadRequestException('Lead has no LinkedIn URL');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!(user as any)?.unipileAccountId) throw new BadRequestException('LinkedIn not connected via Unipile');

    const identifier = lead.linkedinUrl.match(/linkedin\.com\/in\/([^/?#]+)/)?.[1];
    if (!identifier) throw new BadRequestException('Cannot extract LinkedIn identifier from URL');

    const profile = await this.unipileService.getProfile((user as any).unipileAccountId, identifier);
    if (!profile) throw new BadRequestException('Could not fetch LinkedIn profile — check Unipile connection');

    const updateData: any = {};
    if (profile.name && profile.name.length > 1) updateData.name = profile.name;
    if (profile.title) updateData.title = profile.title;
    if (profile.company) updateData.company = profile.company;

    if (Object.keys(updateData).length === 0) throw new BadRequestException('No new data returned from LinkedIn profile');

    const updated = await this.prisma.lead.update({ where: { id: leadId }, data: updateData });
    this.logger.log(`Enriched lead ${leadId}: ${JSON.stringify(updateData)}`);
    return updated;
  }

  async exportCsv(userId: string): Promise<string> {
    const leads = await this.prisma.lead.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    const headers = ['Name', 'Title', 'Company', 'Industry', 'Company Size', 'AI Score', 'Status', 'Engagement', 'Last Contact', 'Created'];
    const rows = leads.map(l => [
      l.name,
      l.title,
      l.company,
      l.industry,
      l.companySize,
      l.aiScore,
      l.status,
      l.engagementStatus,
      l.lastContactDate ? new Date(l.lastContactDate).toISOString().split('T')[0] : '',
      new Date(l.createdAt).toISOString().split('T')[0],
    ]);

    const csvLines = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ];

    return csvLines.join('\n');
  }
}
