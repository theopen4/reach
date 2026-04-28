import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private client: Anthropic | null = null;

  constructor(private config: ConfigService) {
    const apiKey = this.config.get('ANTHROPIC_API_KEY');
    if (apiKey && apiKey !== 'your-anthropic-api-key') {
      this.client = new Anthropic({ apiKey });
      this.logger.log('Anthropic AI client initialized');
    } else {
      this.logger.warn('ANTHROPIC_API_KEY not set — using fallback responses');
    }
  }

  async generateConnectionNote(context: {
    leadName: string;
    leadTitle: string;
    company: string;
    industry: string;
    senderFirstName?: string;
  }): Promise<string> {
    const firstName = context.leadName.split(' ')[0];
    const senderName = context.senderFirstName || 'Ezekiel';
    const insight = await this.researchCompany(context.company, context.industry);

    return `Bonjour ${firstName}, votre parcours de ${context.leadTitle} chez ${context.company} m'a interpellé — notamment ${insight}. Au plaisir d'échanger ! ${senderName}`;
  }

  async researchCompany(company: string, industry: string): Promise<string> {
    const apiKey = this.config.get<string>('SERPAPI_API_KEY');

    if (apiKey && company && company !== 'Unknown') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { getJson } = require('serpapi');
        const response = await getJson({
          engine: 'google',
          api_key: apiKey,
          q: `"${company}" ${industry} actualité recrutement technique infrastructure`,
          num: 3,
        });

        const results: any[] = response.organic_results || [];
        const snippets = results
          .slice(0, 3)
          .map((r: any) => r.snippet || r.title || '')
          .filter(Boolean)
          .join('\n');

        if (snippets && this.client) {
          const res = await this.client.messages.create({
            model: 'claude-haiku-4-5-20251001',
            max_tokens: 60,
            messages: [{
              role: 'user',
              content: `Voici des extraits Google sur l'entreprise "${company}" (secteur: ${industry}) :\n\n${snippets}\n\nExtrait une observation précise sur cette entreprise (croissance, techno, recrutement, défi sectoriel). Formule en une courte phrase nominale (5-10 mots) qui complète naturellement "notamment votre approche sur [...]". Retourne uniquement la phrase, sans guillemets ni ponctuation finale.`,
            }],
          });
          const raw = (res.content[0] as any).text.trim()
            .replace(/^[Nn]otamment\s+/i, '')
            .replace(/^[Vv]otre\s+approche\s+sur\s+/i, '');
          const insight = raw.charAt(0).toLowerCase() + raw.slice(1);
          if (insight.length > 5) return insight;
        }
      } catch (err) {
        this.logger.warn(`Company research failed for ${company}: ${err.message}`);
      }
    }

    return this.fallbackCompanyInsight(company, industry);
  }

  async generateMessageSuggestion(context: {
    leadName: string;
    leadTitle: string;
    company: string;
    industry: string;
    previousMessages?: string[];
    tone?: string;
    services?: string[];
    companyInsight?: string;
    senderFirstName?: string;
  }): Promise<string> {
    const firstName = context.leadName.split(' ')[0];
    const senderName = context.senderFirstName || 'Ezekiel';
    const insight = context.companyInsight ?? await this.researchCompany(context.company, context.industry);

    const titleLower = (context.leadTitle || '').toLowerCase();
    let roleGroup = 'CTO / Founders';
    if (titleLower.includes('ciso') || titleLower.includes('security')) roleGroup = 'CISO / Security Leaders';
    else if (titleLower.includes('ceo') || titleLower.includes('founder') || titleLower.includes('président')) roleGroup = 'CEO / Founders';
    else if (titleLower.includes('vp') || titleLower.includes('director') || titleLower.includes('directeur')) roleGroup = 'VP Engineering / Directors';
    else if (titleLower.includes('manager') || titleLower.includes('lead')) roleGroup = 'Tech Leads / Engineering Managers';

    return `Bonjour ${firstName},

Je parcourais votre profil et le travail que vous faites chez ${context.company} m'a vraiment interpellé — notamment ${insight}.

Je m'adresse souvent à des ${roleGroup} qui font face à l'un de ces défis :
→ Des déploiements lents qui freinent les releases
→ Une dette technique qui s'accumule côté infra et sécurité
→ Une équipe dev qui passe trop de temps sur des incidents plutôt que sur le produit

Si l'un de ces points résonne, ce n'est pas un hasard — c'est souvent le signe qu'il y a un levier concret à activer du côté DevOps / DevSecOps.

J'accompagne des équipes techniques à automatiser leurs pipelines CI/CD, sécuriser leur chaîne de livraison (SAST, DAST, gestion des secrets) et réduire significativement leur time-to-market — sans recruter en interne.

Pas de grande promesse, juste une conversation de 20 minutes pour voir si je peux vous apporter de la valeur. Ça vous dirait ?

Bonne journée,
${senderName}`;
  }

  async scoreLeadWithAI(lead: {
    title: string;
    company: string;
    industry: string;
    companySize: string;
    techStack?: string;
    complianceNeeds?: string;
  }): Promise<{ score: number; reasoning: string }> {
    if (!this.client) {
      return this.fallbackLeadScore(lead);
    }

    const prompt = `Score this prospect from 0-100 for a DevSecOps freelance consultant. Return JSON only.

Prospect:
- Title: ${lead.title}
- Company: ${lead.company}
- Industry: ${lead.industry}
- Company Size: ${lead.companySize}
${lead.techStack ? `- Tech Stack: ${lead.techStack}` : ''}
${lead.complianceNeeds ? `- Compliance Needs: ${lead.complianceNeeds}` : ''}

Scoring criteria for DevSecOps services (audit, pentest, compliance, consulting):
- Decision maker power: CISO/CSO = +35, CTO = +30, VP Eng/VP Infra = +25, Security Manager = +20, DevOps Lead = +15, CTO assistant = +5
- Industry security risk: Banking/Fintech = +20, HealthTech/MedTech = +18, GovTech/Defense = +18, Insurance = +15, SaaS (Series A+) = +15, E-commerce = +12, Other = +5
- Company size sweet spot (50-500 = has budget + not too bureaucratic): 50-200 = +15, 201-500 = +12, 11-50 = +8, 500+ = +5
- Compliance needs mentioned: +10
- Modern tech stack (K8s, cloud-native, CI/CD) = +5

Return: {"score": 85, "reasoning": "brief explanation in French"}`;

    try {
      const response = await this.client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 128,
        messages: [{ role: 'user', content: prompt }],
      });

      const text = (response.content[0] as any).text.trim();
      const json = JSON.parse(text.match(/\{.*\}/s)?.[0] || '{}');
      return { score: Math.min(json.score || 60, 100), reasoning: json.reasoning || 'Scoré par IA' };
    } catch (error) {
      this.logger.error('AI scoring failed:', error.message);
      return this.fallbackLeadScore(lead);
    }
  }

  async generateCampaignSubject(campaignName: string, industry: string): Promise<string[]> {
    if (!this.client) {
      return this.fallbackSubjects();
    }

    try {
      const response = await this.client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `Génère 3 accroches d'ouverture pour un message LinkedIn d'un consultant DevSecOps ciblant des ${industry} professionnels. Campagne : "${campaignName}". Retourne un tableau JSON de strings. Max 15 mots chacun. En français. Ton expert, pas commercial.`,
        }],
      });

      const text = (response.content[0] as any).text.trim();
      const arr = JSON.parse(text.match(/\[.*\]/s)?.[0] || '[]');
      return arr.length ? arr : this.fallbackSubjects();
    } catch {
      return this.fallbackSubjects();
    }
  }

  async analyzeConversationSentiment(messages: string[]): Promise<{
    sentiment: 'positive' | 'neutral' | 'negative';
    score: number;
    recommendation: string;
  }> {
    if (!this.client || !messages.length) {
      return { sentiment: 'neutral', score: 50, recommendation: 'Continuez l\'échange naturellement.' };
    }

    try {
      const response = await this.client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 150,
        messages: [{
          role: 'user',
          content: `Analyse le sentiment de cette conversation LinkedIn entre un consultant DevSecOps et un prospect. Retourne JSON uniquement.

Messages : ${messages.slice(-4).join(' | ')}

Retourne : {"sentiment":"positive|neutral|negative","score":75,"recommendation":"conseil actionnable en français"}`,
        }],
      });

      const text = (response.content[0] as any).text.trim();
      const json = JSON.parse(text.match(/\{.*\}/s)?.[0] || '{}');
      return {
        sentiment: json.sentiment || 'neutral',
        score: json.score || 50,
        recommendation: json.recommendation || 'Continuez à engager le prospect.',
      };
    } catch {
      return { sentiment: 'neutral', score: 50, recommendation: 'Continuez à engager le prospect.' };
    }
  }

  async generateAnalyticsRecommendations(metrics: {
    avgReplyRate: number;
    avgOpenRate: number;
    highScoreLeads: number;
    stalledLeads: number;
  }): Promise<Array<{ id: string; type: string; title: string; description: string; impact: string; icon: string }>> {
    if (!this.client) {
      return this.ruleBasedRecommendations(metrics);
    }

    const prompt = `Tu es un expert en prospection LinkedIn pour consultants DevSecOps. Basé sur ces métriques, retourne 3-4 recommandations actionnables en JSON.

Métriques :
- Taux de réponse moyen : ${metrics.avgReplyRate.toFixed(1)}%
- Taux d'ouverture moyen : ${metrics.avgOpenRate.toFixed(1)}%
- Prospects à fort score (≥70) non encore contactés : ${metrics.highScoreLeads}
- Prospects contactés sans réponse : ${metrics.stalledLeads}

Retourne uniquement un tableau JSON :
[{"id":"1","type":"timing|personalization|followup|targeting","title":"titre court","description":"conseil précis avec les chiffres réels","impact":"high|medium|low","icon":"Clock|Zap|TrendingUp|MessageSquare|Target|Users"}]`;

    try {
      const response = await this.client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 600,
        messages: [{ role: 'user', content: prompt }],
      });

      const text = (response.content[0] as any).text.trim();
      const arr = JSON.parse(text.match(/\[.*\]/s)?.[0] || '[]');
      return arr.length ? arr : this.ruleBasedRecommendations(metrics);
    } catch (error) {
      this.logger.error('AI recommendations failed:', error.message);
      return this.ruleBasedRecommendations(metrics);
    }
  }

  private ruleBasedRecommendations(metrics: {
    avgReplyRate: number;
    avgOpenRate: number;
    highScoreLeads: number;
    stalledLeads: number;
  }): Array<{ id: string; type: string; title: string; description: string; impact: string; icon: string }> {
    const recs: Array<{ id: string; type: string; title: string; description: string; impact: string; icon: string }> = [];
    let id = 1;

    if (metrics.highScoreLeads > 0) {
      recs.push({
        id: String(id++),
        type: 'targeting',
        title: 'Prospects prioritaires en attente',
        description: `${metrics.highScoreLeads} prospect${metrics.highScoreLeads > 1 ? 's' : ''} avec score ≥70 non encore contactés. Lancez une campagne ciblée dès maintenant.`,
        impact: 'high',
        icon: 'Target',
      });
    }

    if (metrics.avgReplyRate < 20) {
      recs.push({
        id: String(id++),
        type: 'personalization',
        title: 'Personnaliser les messages',
        description: `Votre taux de réponse est de ${metrics.avgReplyRate.toFixed(1)}%. Mentionnez un défi sécurité spécifique au secteur du prospect pour augmenter l'engagement.`,
        impact: 'high',
        icon: 'Zap',
      });
    }

    if (metrics.stalledLeads > 0) {
      recs.push({
        id: String(id++),
        type: 'followup',
        title: 'Relancer les prospects silencieux',
        description: `${metrics.stalledLeads} prospect${metrics.stalledLeads > 1 ? 's' : ''} sans réponse. Un message de relance court avec une question technique peut rouvrir la conversation.`,
        impact: metrics.stalledLeads > 5 ? 'high' : 'medium',
        icon: 'TrendingUp',
      });
    }

    if (metrics.avgOpenRate < 40) {
      recs.push({
        id: String(id++),
        type: 'timing',
        title: 'Optimiser les horaires d\'envoi',
        description: `Taux d'ouverture de ${metrics.avgOpenRate.toFixed(1)}%. Envoyez le mardi-jeudi entre 9h et 11h (heure du prospect) pour maximiser la visibilité.`,
        impact: 'medium',
        icon: 'Clock',
      });
    }

    if (recs.length === 0) {
      recs.push({
        id: '1',
        type: 'personalization',
        title: 'Bons résultats',
        description: 'Vos métriques sont saines. Continuez à personnaliser vos messages avec des références aux enjeux sécurité spécifiques de chaque secteur.',
        impact: 'low',
        icon: 'MessageSquare',
      });
    }

    return recs;
  }

  private fallbackCompanyInsight(company: string, industry: string): string {
    const industryLower = industry.toLowerCase();
    if (industryLower.includes('fintech') || industryLower.includes('finance') || industryLower.includes('banking')) {
      return 'la sécurisation de votre infrastructure de paiement et conformité réglementaire';
    }
    if (industryLower.includes('health') || industryLower.includes('medical') || industryLower.includes('santé')) {
      return 'votre approche de la conformité HDS et de la protection des données patients';
    }
    if (industryLower.includes('saas') || industryLower.includes('software') || industryLower.includes('tech')) {
      return 'votre croissance produit et la scalabilité de votre architecture';
    }
    if (industryLower.includes('ecommerce') || industryLower.includes('retail') || industryLower.includes('commerce')) {
      return 'votre infrastructure de paiement et la résilience de votre plateforme';
    }
    return `votre stratégie engineering et les enjeux d'infrastructure chez ${company}`;
  }

  private fallbackMessageSuggestion(context: {
    leadName: string;
    leadTitle: string;
    company: string;
    industry: string;
    services?: string[];
    senderFirstName?: string;
  }): string {
    const firstName = context.leadName.split(' ')[0];
    const senderName = context.senderFirstName || 'Ezekiel';
    const insight = this.fallbackCompanyInsight(context.company, context.industry);

    const titleLower = (context.leadTitle || '').toLowerCase();
    let roleGroup = 'CTO / Founders';
    if (titleLower.includes('ciso') || titleLower.includes('security')) roleGroup = 'CISO / Security Leaders';
    else if (titleLower.includes('ceo') || titleLower.includes('founder')) roleGroup = 'CEO / Founders';
    else if (titleLower.includes('vp') || titleLower.includes('director')) roleGroup = 'VP Engineering / Directors';

    return `Bonjour ${firstName},

Je parcourais votre profil et le travail que vous faites chez ${context.company} m'a vraiment interpellé — notamment ${insight}.

Je m'adresse souvent à des ${roleGroup} qui font face à l'un de ces défis :
→ Des déploiements lents qui freinent les releases
→ Une dette technique qui s'accumule côté infra et sécurité
→ Une équipe dev qui passe trop de temps sur des incidents plutôt que sur le produit

Si l'un de ces points résonne, ce n'est pas un hasard — c'est souvent le signe qu'il y a un levier concret à activer du côté DevOps / DevSecOps.

J'accompagne des équipes techniques à automatiser leurs pipelines CI/CD, sécuriser leur chaîne de livraison (SAST, DAST, gestion des secrets) et réduire significativement leur time-to-market — sans recruter en interne.

Pas de grande promesse, juste une conversation de 20 minutes pour voir si je peux vous apporter de la valeur. Ça vous dirait ?

Bonne journée,
${senderName}`;
  }

  private fallbackLeadScore(lead: { title: string; industry: string; companySize: string }): { score: number; reasoning: string } {
    let score = 40;
    const titleLower = lead.title.toLowerCase();

    if (titleLower.includes('ciso') || titleLower.includes('chief security') || titleLower.includes('cso')) score += 35;
    else if (titleLower.includes('cto') || titleLower.includes('chief technology')) score += 30;
    else if (titleLower.includes('vp') && (titleLower.includes('engineering') || titleLower.includes('infra'))) score += 25;
    else if (titleLower.includes('security manager') || titleLower.includes('head of security')) score += 22;
    else if (titleLower.includes('devops') && (titleLower.includes('lead') || titleLower.includes('head'))) score += 15;
    else if (titleLower.includes('director') || titleLower.includes('head of')) score += 18;
    else if (titleLower.includes('manager')) score += 10;

    const industryLower = lead.industry.toLowerCase();
    if (industryLower.includes('fintech') || industryLower.includes('banking') || industryLower.includes('finance')) score += 18;
    else if (industryLower.includes('health') || industryLower.includes('medical') || industryLower.includes('pharma')) score += 16;
    else if (industryLower.includes('gov') || industryLower.includes('defense') || industryLower.includes('defence')) score += 16;
    else if (industryLower.includes('insurance')) score += 14;
    else if (industryLower.includes('saas') || industryLower.includes('software')) score += 12;
    else if (industryLower.includes('ecommerce') || industryLower.includes('e-commerce') || industryLower.includes('retail')) score += 10;
    else score += 5;

    if (['51-200', '201-500'].includes(lead.companySize)) score += 12;
    else if (['11-50'].includes(lead.companySize)) score += 7;
    else if (['501-1000', '500+'].includes(lead.companySize)) score += 5;

    return { score: Math.min(score, 100), reasoning: 'Scoré selon séniorité du rôle, risque sectoriel et taille de l\'entreprise.' };
  }

  private fallbackSubjects(): string[] {
    return [
      'Question sur votre posture DevSecOps',
      'Sécurité CI/CD — avez-vous ce sujet en chantier ?',
      'Conformité SOC2/NIS2 — retour d\'expérience',
    ];
  }
}
