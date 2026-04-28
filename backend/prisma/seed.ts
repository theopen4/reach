import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Reach database...');

  // Clean up
  await prisma.agentLog.deleteMany();
  await prisma.agent.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.campaignLead.deleteMany();
  await prisma.campaignNode.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.analytics.deleteMany();
  await prisma.apiKey.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.user.deleteMany();

  // Demo user — consultant DevSecOps freelance
  const hashedPassword = await bcrypt.hash('demo1234', 10);
  const user = await (prisma.user.create as any)({
    data: {
      email: 'demo@reach.dev',
      password: hashedPassword,
      name: 'Alex Moreau',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AlexMoreau',
      role: 'OWNER',
      plan: 'PRO',
      linkedinConnected: true,
      onboardingComplete: true,
      outreachTone: 'expert',
      services: 'audit,pentest,conseil,conformite',
      dailyLimitDefault: 15,
    },
  });
  console.log('✅ Created demo user:', user.email);

  // Agents
  const agentNames = ['ALPHA', 'BETA', 'GAMMA', 'DELTA'] as const;
  const agentActions = [
    'Scoré 4 nouveaux prospects CISO/CTO',
    'Envoyé relance au CTO de SecureBank',
    'Archivé 2 conversations inactives',
    'Analytics journalières générées',
  ];
  for (let i = 0; i < agentNames.length; i++) {
    await prisma.agent.create({
      data: {
        name: agentNames[i],
        status: i < 3 ? 'ACTIVE' : 'INACTIVE',
        lastAction: agentActions[i],
        lastActionAt: new Date(Date.now() - i * 20 * 60 * 1000),
        userId: user.id,
      },
    });
  }
  console.log('✅ Created agents');

  // Leads — décideurs sécurité toutes industries
  const leadsData = [
    { name: 'Marie Dubois', title: 'CISO', company: 'BankSecure', industry: 'Fintech', companySize: '201-500', aiScore: 97, status: 'IN_DISCUSSION', engagementStatus: 'REPLIED', techStack: 'AWS, Kubernetes, GitHub Actions', complianceNeeds: 'PCI-DSS, SOC2', securityMaturity: 'medium' },
    { name: 'Thomas Laurent', title: 'CTO', company: 'HealthFlow SAS', industry: 'HealthTech', companySize: '51-200', aiScore: 93, status: 'CONTACTED', engagementStatus: 'READ', techStack: 'GCP, Docker, GitLab CI', complianceNeeds: 'HDS, ISO 27001', securityMaturity: 'low' },
    { name: 'Sophie Renard', title: 'VP Engineering', company: 'CloudOps France', industry: 'SaaS', companySize: '51-200', aiScore: 89, status: 'NEW', engagementStatus: 'NONE', techStack: 'Azure, Terraform, Jenkins', complianceNeeds: 'SOC2, ISO 27001', securityMaturity: 'medium' },
    { name: 'Pierre Martin', title: 'Head of Security', company: 'InsurTech Group', industry: 'Insurance', companySize: '201-500', aiScore: 86, status: 'CONTACTED', engagementStatus: 'FOLLOW_UP', techStack: 'AWS, Python, Jenkins', complianceNeeds: 'NIS2, DORA', securityMaturity: 'low' },
    { name: 'Clara Fontaine', title: 'CTO', company: 'GovData Solutions', industry: 'GovTech', companySize: '11-50', aiScore: 91, status: 'IN_DISCUSSION', engagementStatus: 'REPLIED', techStack: 'SecNumCloud, OpenShift', complianceNeeds: 'RGS, SecNumCloud', securityMaturity: 'low' },
    { name: 'Julien Bernard', title: 'CISO', company: 'E-Pay SAS', industry: 'Fintech', companySize: '51-200', aiScore: 94, status: 'NEW', engagementStatus: 'NONE', techStack: 'AWS, Node.js, GitHub Actions', complianceNeeds: 'PCI-DSS, RGPD', securityMaturity: 'low' },
    { name: 'Isabelle Chen', title: 'VP Infrastructure', company: 'MedTech Pro', industry: 'HealthTech', companySize: '201-500', aiScore: 82, status: 'NEW', engagementStatus: 'NONE', techStack: 'Azure, Docker, Ansible', complianceNeeds: 'HDS, HIPAA', securityMaturity: 'medium' },
    { name: 'Maxime Leroy', title: 'CTO', company: 'FinancePro', industry: 'Banking', companySize: '501-1000', aiScore: 78, status: 'CONVERTED', engagementStatus: 'ACTIVE', techStack: 'On-premise, VMware, Bitbucket', complianceNeeds: 'PCI-DSS, DORA, ISO 27001', securityMaturity: 'medium' },
    { name: 'Camille Petit', title: 'Head of DevOps', company: 'SaaSBuilder', industry: 'SaaS', companySize: '51-200', aiScore: 74, status: 'IN_DISCUSSION', engagementStatus: 'REPLIED', techStack: 'GCP, Kubernetes, ArgoCD', complianceNeeds: 'SOC2 Type II', securityMaturity: 'medium' },
    { name: 'Antoine Girard', title: 'CSO', company: 'RetailSecure', industry: 'E-commerce', companySize: '201-500', aiScore: 80, status: 'CONTACTED', engagementStatus: 'READ', techStack: 'AWS, Magento, GitHub Actions', complianceNeeds: 'PCI-DSS, RGPD', securityMaturity: 'low' },
    { name: 'Nathalie Blanc', title: 'CISO', company: 'AssurTech Digital', industry: 'Insurance', companySize: '51-200', aiScore: 96, status: 'IN_DISCUSSION', engagementStatus: 'REPLIED', techStack: 'Azure, Python, Terraform', complianceNeeds: 'DORA, NIS2, ISO 27001', securityMaturity: 'low' },
    { name: 'David Morel', title: 'VP Engineering', company: 'DevPlatform SAS', industry: 'SaaS', companySize: '51-200', aiScore: 85, status: 'NEW', engagementStatus: 'NONE', techStack: 'AWS, React, Node.js, CircleCI', complianceNeeds: 'SOC2', securityMaturity: 'low' },
  ];

  const leads = await Promise.all(
    leadsData.map((lead, i) =>
      (prisma.lead.create as any)({
        data: {
          ...lead,
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${lead.name.replace(' ', '')}`,
          linkedinUrl: `https://linkedin.com/in/${lead.name.toLowerCase().replace(' ', '-')}`,
          email: `${lead.name.toLowerCase().replace(' ', '.')}@${lead.company.toLowerCase().replace(/[\s-]/g, '')}.com`,
          lastContactDate: i % 3 !== 0 ? new Date(Date.now() - i * 24 * 60 * 60 * 1000) : null,
          userId: user.id,
        },
      })
    )
  );
  console.log(`✅ Created ${leads.length} leads`);

  // Campaigns
  const campaign1 = await prisma.campaign.create({
    data: {
      name: 'Audit Sécurité — CISO/CSO',
      status: 'ACTIVE',
      triggerType: 'LinkedIn Search',
      dailyLimit: 15,
      timezone: 'Europe/Paris',
      randomDelays: true,
      autoEngagement: true,
      weekendPause: true,
      messagesUsed: 127,
      messagesTotal: 500,
      userId: user.id,
      nodes: {
        create: [
          { type: 'TRIGGER', label: 'Recherche LinkedIn', config: { query: 'CISO OR "Chief Security Officer" France' }, order: 1 },
          { type: 'CONDITION', label: 'Score ≥ 80', config: { field: 'aiScore', operator: '>=', value: 80 }, order: 2 },
          { type: 'ACTION', label: 'Demande de connexion', config: { message: '{{name}}, votre rôle de {{title}} chez {{company}} m\'a interpellé. Je suis consultant DevSecOps spécialisé en audit de posture sécurité. Heureux de connecter.' }, order: 3 },
          { type: 'DELAY', label: 'Attendre 2 jours', config: { duration: '2d' }, order: 4 },
          { type: 'CONDITION', label: 'A répondu ?', config: { check: 'REPLIED' }, order: 5 },
          { type: 'ACTION', label: 'Message intro', config: { message: '{{name}}, merci pour la connexion. J\'accompagne des équipes sur l\'audit DevSecOps — pipeline CI/CD, SAST/DAST, threat modeling. Avez-vous ce type d\'évaluation planifié chez {{company}} ?' }, order: 6 },
          { type: 'DELAY', label: 'Attendre 5 jours', config: { duration: '5d' }, order: 7 },
          { type: 'ACTION', label: 'Relance finale', config: { message: '{{name}}, courte relance. Si la sécurité pipeline n\'est pas dans les priorités immédiates, pas de problème — je reste disponible si le sujet évolue.' }, order: 8 },
        ],
      },
    },
  });

  const campaign2 = await prisma.campaign.create({
    data: {
      name: 'Conformité NIS2/DORA — Finance',
      status: 'ACTIVE',
      triggerType: 'LinkedIn Search',
      dailyLimit: 10,
      timezone: 'Europe/Paris',
      randomDelays: true,
      autoEngagement: false,
      weekendPause: true,
      messagesUsed: 43,
      messagesTotal: 300,
      userId: user.id,
      nodes: {
        create: [
          { type: 'TRIGGER', label: 'Recherche LinkedIn', config: { query: 'CTO OR CISO Fintech Banking Insurance France' }, order: 1 },
          { type: 'ACTION', label: 'Connexion — angle conformité', config: { message: '{{name}}, avec DORA et NIS2 en vigueur, les équipes engineering du secteur financier ont beaucoup à traiter. Je suis consultant DevSecOps expert conformité. Je connecte.' }, order: 2 },
          { type: 'DELAY', label: 'Attendre 3 jours', config: { duration: '3d' }, order: 3 },
          { type: 'ACTION', label: 'Message technique', config: { message: '{{name}}, j\'accompagne les équipes sur la conformité DORA/NIS2 côté tech : cartographie des actifs critiques, tests de résilience, gestion des risques tiers. Le contexte de {{company}} est-il concerné par ces obligations ?' }, order: 4 },
        ],
      },
    },
  });

  const campaign3 = await prisma.campaign.create({
    data: {
      name: 'DevSecOps Shift-Left — SaaS',
      status: 'PAUSED',
      triggerType: 'LinkedIn Search',
      dailyLimit: 15,
      timezone: 'Europe/Paris',
      randomDelays: true,
      autoEngagement: false,
      weekendPause: false,
      messagesUsed: 18,
      messagesTotal: 400,
      userId: user.id,
      nodes: {
        create: [
          { type: 'TRIGGER', label: 'Recherche LinkedIn', config: { query: 'CTO OR "VP Engineering" SaaS startup France' }, order: 1 },
          { type: 'ACTION', label: 'Connexion', config: { message: '{{name}}, j\'aide les équipes engineering à intégrer la sécurité dans leur pipeline sans ralentir les déploiements. Votre rôle de {{title}} chez {{company}} me semble concerné. Je connecte.' }, order: 2 },
          { type: 'DELAY', label: 'Attendre 4 jours', config: { duration: '4d' }, order: 3 },
          { type: 'ACTION', label: 'Suivi technique', config: { message: '{{name}}, quand on scale rapidement, la dette sécurité s\'accumule vite — SAST dans la CI, secrets management, review de dépendances. Avez-vous structuré ces pratiques chez {{company}} ou c\'est encore en chantier ?' }, order: 4 },
        ],
      },
    },
  });

  const campaign4 = await prisma.campaign.create({
    data: {
      name: 'Formation Secure Coding',
      status: 'DRAFT',
      triggerType: 'LinkedIn Search',
      dailyLimit: 10,
      timezone: 'Europe/Paris',
      randomDelays: true,
      autoEngagement: false,
      weekendPause: true,
      messagesUsed: 0,
      messagesTotal: 200,
      userId: user.id,
      nodes: {
        create: [
          { type: 'TRIGGER', label: 'Recherche LinkedIn', config: { query: 'Engineering Manager OR "Head of Engineering" France' }, order: 1 },
          { type: 'ACTION', label: 'Connexion', config: { message: '{{name}}, je propose des formations secure coding pour les équipes dev. Votre rôle de {{title}} chez {{company}} me semble pertinent. Je connecte.' }, order: 2 },
          { type: 'DELAY', label: 'Attendre 3 jours', config: { duration: '3d' }, order: 3 },
          { type: 'ACTION', label: 'Proposition', config: { message: '{{name}}, je propose des formations courtes (0,5 à 2 jours) : OWASP Top 10, injection, secrets management. C\'est un format que vous avez déjà mis en place chez {{company}} ou pas encore ?' }, order: 4 },
        ],
      },
    },
  });

  await prisma.campaignLead.createMany({
    data: [
      { campaignId: campaign1.id, leadId: leads[0].id, status: 'REPLIED' },
      { campaignId: campaign1.id, leadId: leads[1].id, status: 'CONTACTED' },
      { campaignId: campaign1.id, leadId: leads[5].id, status: 'ENROLLED' },
      { campaignId: campaign2.id, leadId: leads[3].id, status: 'CONTACTED' },
      { campaignId: campaign2.id, leadId: leads[7].id, status: 'CONVERTED' },
      { campaignId: campaign3.id, leadId: leads[2].id, status: 'CONTACTED' },
      { campaignId: campaign3.id, leadId: leads[11].id, status: 'ENROLLED' },
    ],
  });
  console.log('✅ Created 4 DevSecOps campaigns');

  // Conversations réalistes
  const convoLeads = [leads[0], leads[4], leads[7], leads[8], leads[10]];
  for (const lead of convoLeads) {
    const conv = await prisma.conversation.create({
      data: {
        userId: user.id,
        leadId: lead.id,
        status: 'ACTIVE',
        aiEnabled: true,
        lastMessageAt: new Date(Date.now() - Math.random() * 48 * 60 * 60 * 1000),
      },
    });

    const firstName = lead.name.split(' ')[0];
    const complianceNeeds = (lead as any).complianceNeeds || 'SOC2, ISO 27001';
    await prisma.message.createMany({
      data: [
        {
          conversationId: conv.id,
          content: `${firstName}, votre rôle de ${lead.title} chez ${lead.company} m'a interpellé. Je suis consultant DevSecOps — j'accompagne des équipes sur l'audit de posture sécurité et la mise en conformité. Heureux de connecter.`,
          direction: 'SENT',
          isAiGenerated: true,
          createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        },
        {
          conversationId: conv.id,
          content: `Bonjour ! Avec plaisir. C'est un sujet très d'actualité chez nous. Qu'est-ce que vous proposez exactement ?`,
          direction: 'RECEIVED',
          isAiGenerated: false,
          createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        },
        {
          conversationId: conv.id,
          content: `J'interviens sur 3 axes : audit de maturité DevSecOps (pipeline CI/CD, SAST/DAST, secrets management), accompagnement conformité (${complianceNeeds}), et formation secure coding. Pour ${lead.company}, quel est le chantier le plus urgent ?`,
          direction: 'SENT',
          isAiGenerated: true,
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          conversationId: conv.id,
          content: `La conformité est notre priorité. On a un audit externe en Q2. Vous pouvez nous aider à nous y préparer ? Je serais partant pour un appel cette semaine.`,
          direction: 'RECEIVED',
          isAiGenerated: false,
          createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
        },
      ],
    });
  }
  console.log('✅ Created conversations');

  // Analytics 7 derniers jours
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    date.setHours(0, 0, 0, 0);
    await prisma.analytics.create({
      data: {
        userId: user.id,
        date,
        openRate: 52 + Math.random() * 18,
        replyRate: 28 + Math.random() * 14,
        bounceRate: 1.5 + Math.random() * 2,
        sourced: Math.floor(12 + Math.random() * 8),
        contacted: Math.floor(8 + Math.random() * 7),
        replied: Math.floor(3 + Math.random() * 5),
        converted: Math.floor(Math.random() * 2),
        sent: Math.floor(10 + Math.random() * 5),
      },
    });
  }
  console.log('✅ Created analytics');

  // Agent logs
  const agents = await prisma.agent.findMany({ where: { userId: user.id } });
  const logActions = [
    { action: 'Score prospect', target: 'Marie Dubois @ BankSecure', result: 'Score: 97/100' },
    { action: 'Envoi message', target: 'Thomas Laurent @ HealthFlow SAS', result: 'Délivré' },
    { action: 'Relance IA', target: 'Pierre Martin @ InsurTech Group', result: 'Relance envoyée' },
    { action: 'Score prospect', target: 'Nathalie Blanc @ AssurTech Digital', result: 'Score: 96/100' },
    { action: 'Archivage', target: '2 conversations inactives', result: 'Archivées' },
    { action: 'Analytics', target: 'Rapport journalier', result: '14 envois, 5 réponses' },
  ];
  for (const agent of agents) {
    for (let i = 0; i < 3; i++) {
      const log = logActions[(agents.indexOf(agent) * 3 + i) % logActions.length];
      await prisma.agentLog.create({
        data: { agentId: agent.id, action: log.action, target: log.target, result: log.result, createdAt: new Date(Date.now() - i * 40 * 60 * 1000) },
      });
    }
  }

  await prisma.apiKey.create({ data: { userId: user.id, name: 'Production Key', key: 'rch-' + Math.random().toString(36).substring(2, 18) } });
  await prisma.subscription.create({
    data: { userId: user.id, plan: 'PRO', status: 'ACTIVE', currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
  });

  console.log('\n🎉 Reach seeded successfully!');
  console.log('📧 Demo: demo@reach.dev / demo1234');
}

main()
  .catch((e) => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
