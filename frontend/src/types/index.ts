export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: 'ADMIN' | 'MEMBER' | 'OWNER';
  plan: 'FREE' | 'PRO' | 'AGENCY';
  linkedinConnected: boolean;
  onboardingComplete: boolean;
  createdAt: string;
}

export interface Lead {
  id: string;
  name: string;
  avatar?: string;
  title: string;
  company: string;
  industry: string;
  companySize: string;
  aiScore: number;
  status: 'NEW' | 'CONTACTED' | 'IN_DISCUSSION' | 'CONVERTED';
  engagementStatus: 'REPLIED' | 'FOLLOW_UP' | 'READ' | 'ACTIVE' | 'NONE';
  lastContactDate?: string;
  linkedinUrl?: string;
  email?: string;
  notes?: string;
  createdAt: string;
}

export interface LeadsResponse {
  data: Lead[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Campaign {
  id: string;
  name: string;
  status: 'ACTIVE' | 'PAUSED' | 'DRAFT';
  triggerType: string;
  dailyLimit: number;
  timezone: string;
  randomDelays: boolean;
  autoEngagement: boolean;
  weekendPause: boolean;
  messagesUsed: number;
  messagesTotal: number;
  nodes?: CampaignNode[];
  stats?: {
    total: number;
    contacted: number;
    replied: number;
    converted: number;
  };
  createdAt: string;
}

export interface CampaignNode {
  id: string;
  campaignId: string;
  type: 'TRIGGER' | 'CONDITION' | 'ACTION' | 'DELAY';
  label: string;
  config: Record<string, unknown>;
  order: number;
}

export interface Conversation {
  id: string;
  leadId: string;
  lead: Lead;
  status: 'ACTIVE' | 'ARCHIVED';
  aiEnabled: boolean;
  lastMessageAt: string;
  lastMessage?: string;
  messages?: Message[];
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  content: string;
  direction: 'SENT' | 'RECEIVED';
  isAiGenerated: boolean;
  readAt?: string;
  createdAt: string;
}

export interface Agent {
  id: string;
  name: 'ALPHA' | 'BETA' | 'GAMMA' | 'DELTA';
  status: 'ACTIVE' | 'INACTIVE';
  lastAction?: string;
  lastActionAt?: string;
  agentLogs?: AgentLog[];
}

export interface AgentLog {
  id: string;
  agentId: string;
  action: string;
  target: string;
  result: string;
  createdAt: string;
}

export interface Analytics {
  openRate: number;
  replyRate: number;
  bounceRate: number;
  sent: number;
  weeklyData: Array<{
    date: string;
    sent: number;
    replied: number;
    converted: number;
  }>;
}

export interface Funnel {
  sourced: number;
  contacted: number;
  replied: number;
  converted: number;
  contactRate: string;
  replyRate: string;
  convertRate: string;
}

export interface SequenceStats {
  id: string;
  name: string;
  openRate: string;
  replyRate: string;
  bounceRate: string;
  leads: number;
}

export interface Recommendation {
  id: string;
  type: string;
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  icon: string;
}

export interface TeamMember {
  id: string;
  email: string;
  name?: string;
  role: 'ADMIN' | 'MEMBER' | 'VIEWER';
  invitedAt: string;
  acceptedAt?: string;
}

export interface ApiKey {
  id: string;
  name: string;
  key: string;
  lastUsedAt?: string;
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  price: number;
  description: string;
  features: string[];
  isPopular: boolean;
}

export interface BillingInfo {
  plan: string;
  subscription?: {
    id: string;
    status: string;
    currentPeriodEnd: string;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
  };
  messagesUsed: number;
  messagesTotal: number;
  invoices: Array<{
    id: string;
    date: string;
    amount: number;
    status: string;
    downloadUrl: string;
  }>;
}
