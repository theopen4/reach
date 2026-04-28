'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Play, Pause, Trash2, Settings, ChevronDown, ChevronUp,
  Zap, GitBranch, Clock, ArrowDown, X, MessageSquare, Save,
  Users, UserPlus, CheckCircle2, ArrowRight, ArrowLeft, AlertTriangle,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { getStatusColor, getNodeColor, cn } from '@/lib/utils';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import type { Campaign } from '@/types';

const NODE_ICONS: Record<string, React.ElementType> = {
  TRIGGER: Zap,
  CONDITION: GitBranch,
  ACTION: MessageSquare,
  DELAY: Clock,
};
const NODE_TYPES = ['TRIGGER', 'ACTION', 'DELAY', 'CONDITION'] as const;
type NodeType = typeof NODE_TYPES[number];

interface WorkflowNode {
  id?: string;
  type: NodeType;
  label: string;
  config: Record<string, any>;
  order: number;
}

const DEFAULT_LABELS: Record<NodeType, string> = {
  TRIGGER: 'LinkedIn Search',
  ACTION: 'Send Message',
  DELAY: 'Wait',
  CONDITION: 'Replied?',
};

const DEFAULT_WORKFLOW: WorkflowNode[] = [
  { type: 'TRIGGER', label: 'LinkedIn Search', config: {}, order: 1 },
  { type: 'ACTION', label: 'Connection Request', config: { message: 'Hi {{name}}, I came across your profile at {{company}} and would love to connect!' }, order: 2 },
  { type: 'DELAY', label: 'Wait 3 Days', config: { days: 3 }, order: 3 },
  { type: 'CONDITION', label: 'Replied?', config: { check: 'REPLIED' }, order: 4 },
  { type: 'ACTION', label: 'Follow-up Message', config: { message: 'Hi {{name}}, just following up! Would love to chat about {{company}}.' }, order: 5 },
];

export default function CampaignsPage() {
  const qc = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Create wizard state
  const [wizardStep, setWizardStep] = useState<0 | 1 | 2>(0); // 0=closed, 1=info, 2=workflow
  const [newCampaign, setNewCampaign] = useState({ name: '', dailyLimit: 20 });
  const [wizardNodes, setWizardNodes] = useState<WorkflowNode[]>(DEFAULT_WORKFLOW.map(n => ({ ...n, config: { ...n.config } })));

  // Workflow editor state (for existing campaigns)
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [editNodes, setEditNodes] = useState<WorkflowNode[]>([]);

  // Leads enrollment state
  const [enrollingCampaign, setEnrollingCampaign] = useState<Campaign | null>(null);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [showAlreadyContacted, setShowAlreadyContacted] = useState(false);

  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ['campaigns'],
    queryFn: () => api.get('/campaigns').then(r => r.data),
  });

  const { data: allLeads = [] } = useQuery<any[]>({
    queryKey: ['leads-all'],
    queryFn: () => api.get('/leads?limit=100').then(r => r.data.data || []),
  });

  const { data: campaignLeads = [] } = useQuery<any[]>({
    queryKey: ['campaign-leads', enrollingCampaign?.id],
    queryFn: () => enrollingCampaign ? api.get(`/campaigns/${enrollingCampaign.id}/leads`).then(r => r.data) : [],
    enabled: !!enrollingCampaign,
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/campaigns/${id}/status`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaigns'] }); toast.success('Status updated'); },
  });

  const deleteCampaign = useMutation({
    mutationFn: (id: string) => api.delete(`/campaigns/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaigns'] }); toast.success('Campaign deleted'); },
  });

  const createCampaign = useMutation({
    mutationFn: (data: any) => api.post('/campaigns', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Campaign created!');
      setWizardStep(0);
      setNewCampaign({ name: '', dailyLimit: 20 });
      setWizardNodes(DEFAULT_WORKFLOW.map(n => ({ ...n, config: { ...n.config } })));
    },
    onError: () => toast.error('Failed to create campaign'),
  });

  const saveNodes = useMutation({
    mutationFn: ({ id, nodes }: { id: string; nodes: WorkflowNode[] }) =>
      api.put(`/campaigns/${id}/nodes`, { nodes: nodes.map((n, i) => ({ ...n, order: i + 1 })) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Workflow saved');
      setEditingCampaign(null);
    },
    onError: () => toast.error('Failed to save workflow'),
  });

  const enrollLeads = useMutation({
    mutationFn: ({ campaignId, leadIds, force }: { campaignId: string; leadIds: string[]; force?: boolean }) =>
      api.post(`/campaigns/${campaignId}/leads`, { leadIds, force }).then((r) => r.data),
    onSuccess: (result: { enrolled: number; skipped: number; skippedNames: string[] }, vars) => {
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      qc.invalidateQueries({ queryKey: ['campaign-leads', vars.campaignId] });
      if (result.skipped > 0) {
        toast.success(`${result.enrolled} enrolled. ${result.skipped} skipped (already contacted).`);
      } else {
        toast.success(`${result.enrolled} lead(s) enrolled`);
      }
      setEnrollingCampaign(null);
      setSelectedLeadIds([]);
      setShowAlreadyContacted(false);
    },
    onError: () => toast.error('Failed to enroll leads'),
  });

  const removeLead = useMutation({
    mutationFn: ({ campaignId, leadId }: { campaignId: string; leadId: string }) =>
      api.delete(`/campaigns/${campaignId}/leads/${leadId}`),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['campaign-leads', vars.campaignId] });
      toast.success('Lead removed');
    },
  });

  // Node editor helpers (shared between wizard and edit modal)
  const addNode = (nodes: WorkflowNode[], setNodes: (n: WorkflowNode[]) => void, type: NodeType) => {
    setNodes([...nodes, {
      type,
      label: DEFAULT_LABELS[type],
      config: type === 'DELAY' ? { days: 1 } : type === 'ACTION' ? { message: '' } : {},
      order: nodes.length + 1,
    }]);
  };

  const removeNode = (nodes: WorkflowNode[], setNodes: (n: WorkflowNode[]) => void, idx: number) => {
    setNodes(nodes.filter((_, i) => i !== idx));
  };

  const updateNode = (nodes: WorkflowNode[], setNodes: (n: WorkflowNode[]) => void, idx: number, field: string, value: any) => {
    setNodes(nodes.map((n, i) => i === idx ? { ...n, [field]: value } : n));
  };

  const updateNodeConfig = (nodes: WorkflowNode[], setNodes: (n: WorkflowNode[]) => void, idx: number, key: string, value: any) => {
    setNodes(nodes.map((n, i) => i === idx ? { ...n, config: { ...n.config, [key]: value } } : n));
  };

  const openEditor = (campaign: Campaign) => {
    setEditingCampaign(campaign);
    setEditNodes((campaign.nodes || []).map((n: any, i: number) => ({
      id: n.id, type: n.type as NodeType, label: n.label, config: n.config || {}, order: n.order || i + 1,
    })));
  };

  const openEnrollment = (campaign: Campaign) => {
    setEnrollingCampaign(campaign);
    setSelectedLeadIds([]);
    setShowAlreadyContacted(false);
  };

  const ALREADY_CONTACTED_STATUSES = ['CONTACTED', 'IN_DISCUSSION', 'CONVERTED'];
  const enrolledLeadIds = new Set(campaignLeads.map((cl: any) => cl.leadId));
  const notYetInCampaign = allLeads.filter(l => !enrolledLeadIds.has(l.id));
  const freshLeads = notYetInCampaign.filter(l => !ALREADY_CONTACTED_STATUSES.includes(l.status));
  const contactedLeads = notYetInCampaign.filter(l => ALREADY_CONTACTED_STATUSES.includes(l.status));

  const NodeEditor = ({ nodes, setNodes }: { nodes: WorkflowNode[]; setNodes: (n: WorkflowNode[]) => void }) => (
    <div className="space-y-0">
      {nodes.length === 0 && (
        <p className="text-center text-sm text-slate-400 py-6">No steps. Add nodes below.</p>
      )}
      {nodes.map((node, idx) => {
        const Icon = NODE_ICONS[node.type] || Zap;
        const isLast = idx === nodes.length - 1;
        return (
          <div key={idx} className="flex flex-col items-stretch">
            <div className={cn('border rounded-lg p-4', getNodeColor(node.type))}>
              <div className="flex items-center gap-3">
                <div className={cn('p-1.5 rounded', getNodeColor(node.type))}>
                  <Icon className="w-4 h-4 flex-shrink-0" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest opacity-50 w-20 flex-shrink-0">{node.type}</span>
                <input
                  value={node.label}
                  onChange={e => updateNode(nodes, setNodes, idx, 'label', e.target.value)}
                  className="flex-1 text-sm font-medium bg-transparent border-0 border-b border-transparent hover:border-slate-300 focus:border-primary-400 focus:outline-none transition px-1 py-0.5"
                />
                <button onClick={() => removeNode(nodes, setNodes, idx)}
                  className="p-1 hover:bg-red-100 hover:text-red-500 rounded transition text-slate-400">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {node.type === 'ACTION' && (
                <div className="mt-3 ml-10">
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1">Message</label>
                  <textarea
                    value={node.config.message || ''}
                    onChange={e => updateNodeConfig(nodes, setNodes, idx, 'message', e.target.value)}
                    placeholder="Hi {{name}}, I came across your profile at {{company}}..."
                    rows={3}
                    className="w-full text-xs bg-white/60 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-600 rounded p-2 focus:outline-none focus:ring-1 focus:ring-primary-400 resize-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Variables: {'{{name}}'} {'{{company}}'} {'{{title}}'}</p>
                </div>
              )}
              {node.type === 'DELAY' && (
                <div className="mt-3 ml-10 flex items-center gap-3">
                  <label className="text-[10px] font-semibold text-slate-500 uppercase">Wait</label>
                  <input type="number" min={1} max={30} value={node.config.days || 1}
                    onChange={e => {
                      updateNodeConfig(nodes, setNodes, idx, 'days', Number(e.target.value));
                      updateNode(nodes, setNodes, idx, 'label', `Wait ${e.target.value} Day${Number(e.target.value) > 1 ? 's' : ''}`);
                    }}
                    className="w-16 text-sm text-center bg-white/60 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-600 rounded p-1 focus:outline-none" />
                  <label className="text-[10px] font-semibold text-slate-500 uppercase">days before next step</label>
                </div>
              )}
              {node.type === 'CONDITION' && (
                <div className="mt-3 ml-10 flex items-center gap-3">
                  <label className="text-[10px] font-semibold text-slate-500 uppercase">Check if</label>
                  <select value={node.config.check || 'REPLIED'}
                    onChange={e => updateNodeConfig(nodes, setNodes, idx, 'check', e.target.value)}
                    className="text-xs bg-white/60 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-600 rounded p-1.5 focus:outline-none">
                    <option value="REPLIED">Lead replied</option>
                    <option value="OPENED">Message opened</option>
                    <option value="CONNECTED">Connection accepted</option>
                  </select>
                </div>
              )}
            </div>
            {!isLast && (
              <div className="flex flex-col items-center py-1 self-center">
                <div className="w-px h-4 bg-slate-300 dark:bg-slate-600" />
                <ArrowDown className="w-3 h-3 text-slate-400" />
              </div>
            )}
          </div>
        );
      })}

      {/* Add node buttons */}
      <div className="flex items-center gap-2 pt-3">
        <span className="text-xs text-slate-500 font-medium">Add step:</span>
        {NODE_TYPES.map(type => {
          const Icon = NODE_ICONS[type];
          return (
            <button key={type} onClick={() => addNode(nodes, setNodes, type)}
              className={cn('flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] font-medium border transition hover:opacity-80', getNodeColor(type))}>
              <Icon className="w-3 h-3" />{type}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Header title="AI Campaign Manager" subtitle="Automated outreach sequences" />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {campaigns.filter(c => c.status === 'ACTIVE').length} active · {campaigns.length} total
            </p>
            <button onClick={() => setWizardStep(1)}
              className="flex items-center gap-1.5 bg-primary-500 hover:bg-primary-600 text-white px-4 py-2 rounded text-sm font-medium transition">
              <Plus className="w-4 h-4" /> New Campaign
            </button>
          </div>

          {isLoading && <div className="text-center py-12"><div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>}

          <div className="space-y-4">
            {campaigns.map(campaign => {
              const isExpanded = expandedId === campaign.id;
              const usagePct = Math.round((campaign.messagesUsed / campaign.messagesTotal) * 100);
              return (
                <div key={campaign.id} className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{campaign.name}</h3>
                          <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase', getStatusColor(campaign.status))}>
                            {campaign.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          {campaign.dailyLimit} msg/day · {(campaign.nodes || []).length} steps · {campaign.stats?.total ?? 0} leads enrolled
                        </p>
                        <div className="grid grid-cols-4 gap-3 mt-3">
                          {[
                            { label: 'Enrolled', value: campaign.stats?.total ?? 0 },
                            { label: 'Contacted', value: campaign.stats?.contacted ?? 0 },
                            { label: 'Replied', value: campaign.stats?.replied ?? 0 },
                            { label: 'Converted', value: campaign.stats?.converted ?? 0 },
                          ].map(({ label, value }) => (
                            <div key={label} className="text-center">
                              <div className="text-lg font-bold text-slate-900 dark:text-white">{value}</div>
                              <div className="text-[10px] text-slate-400 uppercase">{label}</div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3">
                          <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                            <span>Messages used</span><span>{campaign.messagesUsed}/{campaign.messagesTotal}</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-1.5">
                            <div className={cn('h-1.5 rounded-full transition-all', usagePct > 80 ? 'bg-amber-500' : 'bg-primary-500')} style={{ width: `${usagePct}%` }} />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button onClick={() => updateStatus.mutate({ id: campaign.id, status: campaign.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' })}
                          className={cn('p-2 rounded transition', campaign.status === 'ACTIVE' ? 'bg-amber-50 text-amber-600 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100')}
                          title={campaign.status === 'ACTIVE' ? 'Pause' : 'Activate'}>
                          {campaign.status === 'ACTIVE' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                        <button onClick={() => openEnrollment(campaign)}
                          className="p-2 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20 transition text-slate-500 hover:text-blue-600" title="Manage leads">
                          <UserPlus className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEditor(campaign)}
                          className="p-2 rounded hover:bg-primary-50 dark:hover:bg-primary-900/20 transition text-slate-500 hover:text-primary-600" title="Edit workflow">
                          <Settings className="w-4 h-4" />
                        </button>
                        <button onClick={() => { if (confirm('Delete campaign?')) deleteCampaign.mutate(campaign.id); }}
                          className="p-2 rounded hover:bg-red-50 text-slate-400 hover:text-red-500 transition">
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => setExpandedId(isExpanded ? null : campaign.id)}
                          className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition text-slate-400">
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-100 dark:border-slate-700 p-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Workflow ({(campaign.nodes || []).length} steps)</h4>
                            <button onClick={() => openEditor(campaign)} className="text-[10px] text-primary-500 hover:text-primary-600 font-medium flex items-center gap-1">
                              <Settings className="w-3 h-3" /> Edit
                            </button>
                          </div>
                          <div className="space-y-0">
                            {(campaign.nodes || []).map((node: any, idx: number) => {
                              const Icon = NODE_ICONS[node.type as NodeType] || Zap;
                              const isLast = idx === (campaign.nodes || []).length - 1;
                              return (
                                <div key={node.id} className="flex flex-col items-center">
                                  <div className={cn('w-full border rounded-lg p-3 flex items-center gap-3', getNodeColor(node.type))}>
                                    <Icon className="w-4 h-4 flex-shrink-0" />
                                    <div className="flex-1 min-w-0">
                                      <div className="text-xs font-semibold">{node.label}</div>
                                      {node.config?.message && <div className="text-[10px] opacity-60 truncate mt-0.5">{node.config.message.slice(0, 50)}...</div>}
                                      {node.config?.days && <div className="text-[10px] opacity-60 mt-0.5">{node.config.days} day(s)</div>}
                                    </div>
                                  </div>
                                  {!isLast && <div className="flex flex-col items-center py-1"><div className="w-px h-3 bg-slate-300" /><ArrowDown className="w-3 h-3 text-slate-400" /></div>}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Enrolled Leads</h4>
                            <button onClick={() => openEnrollment(campaign)} className="text-[10px] text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1">
                              <UserPlus className="w-3 h-3" /> Add Leads
                            </button>
                          </div>
                          {campaign.stats?.total === 0 ? (
                            <div className="text-center py-6 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                              <p className="text-xs text-slate-400">No leads enrolled yet</p>
                              <button onClick={() => openEnrollment(campaign)}
                                className="mt-2 text-xs text-primary-500 hover:text-primary-600 font-medium">
                                + Add leads to this campaign
                              </button>
                            </div>
                          ) : (
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                              <span className="font-semibold text-slate-900 dark:text-white">{campaign.stats?.total}</span> leads enrolled
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {!isLoading && campaigns.length === 0 && (
              <div className="text-center py-16 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">No campaigns yet</p>
                <p className="text-xs text-slate-400 mt-1">Create your first campaign to start automating outreach</p>
                <button onClick={() => setWizardStep(1)}
                  className="mt-4 bg-primary-500 hover:bg-primary-600 text-white px-4 py-2 rounded text-sm font-medium transition">
                  Create Campaign
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── WIZARD MODAL ── */}
      {wizardStep > 0 && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            {/* Header with steps */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-slate-900 dark:text-white">New Campaign</h3>
                <button onClick={() => setWizardStep(0)}><X className="w-5 h-5 text-slate-400" /></button>
              </div>
              <div className="flex items-center gap-2">
                {[{ n: 1, label: 'Campaign Info' }, { n: 2, label: 'Build Workflow' }].map(({ n, label }) => (
                  <div key={n} className="flex items-center gap-2">
                    {n > 1 && <div className="w-8 h-px bg-slate-200 dark:bg-slate-600" />}
                    <div className={cn('flex items-center gap-1.5 text-xs font-medium', wizardStep >= n ? 'text-primary-600' : 'text-slate-400')}>
                      <div className={cn('w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold', wizardStep > n ? 'bg-primary-500 text-white' : wizardStep === n ? 'bg-primary-500 text-white' : 'bg-slate-200 dark:bg-slate-600 text-slate-500')}>
                        {wizardStep > n ? <CheckCircle2 className="w-3 h-3" /> : n}
                      </div>
                      {label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Step 1: Campaign Info */}
            {wizardStep === 1 && (
              <div className="flex-1 p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Campaign Name *</label>
                  <input type="text" value={newCampaign.name}
                    onChange={e => setNewCampaign({ ...newCampaign, name: e.target.value })}
                    placeholder="e.g. SaaS CEOs Q2 Outreach"
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Daily message limit</label>
                  <input type="number" value={newCampaign.dailyLimit} min={1} max={100}
                    onChange={e => setNewCampaign({ ...newCampaign, dailyLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                  <p className="text-[11px] text-slate-400 mt-1">LinkedIn recommends max 20-25/day to avoid restrictions</p>
                </div>
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                  <p className="text-xs text-blue-700 dark:text-blue-300">
                    <strong>Next step:</strong> You'll build your message sequence — define what to send, when to wait, and what conditions to check.
                  </p>
                </div>
              </div>
            )}

            {/* Step 2: Workflow Builder */}
            {wizardStep === 2 && (
              <div className="flex-1 overflow-y-auto p-5">
                <p className="text-xs text-slate-500 mb-4">
                  Build your outreach sequence. Each <span className="font-semibold text-violet-600">ACTION</span> step sends a message. Add <span className="font-semibold text-amber-600">DELAY</span> to wait between steps.
                </p>
                <NodeEditor nodes={wizardNodes} setNodes={setWizardNodes} />
              </div>
            )}

            {/* Footer */}
            <div className="border-t border-slate-100 dark:border-slate-700 p-4 flex gap-2">
              {wizardStep === 2 && (
                <button onClick={() => setWizardStep(1)}
                  className="flex items-center gap-1 px-4 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm text-slate-600 hover:bg-slate-50 transition">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
              )}
              <button onClick={() => setWizardStep(0)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm text-slate-600 hover:bg-slate-50 transition">
                Cancel
              </button>
              {wizardStep === 1 && (
                <button disabled={!newCampaign.name} onClick={() => setWizardStep(2)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded text-sm font-medium transition disabled:opacity-60">
                  Next: Build Workflow <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {wizardStep === 2 && (
                <button
                  onClick={() => createCampaign.mutate({ ...newCampaign, nodes: wizardNodes.map((n, i) => ({ ...n, order: i + 1 })) })}
                  disabled={createCampaign.isPending || wizardNodes.filter(n => n.type === 'ACTION').length === 0}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded text-sm font-medium transition disabled:opacity-60">
                  <Save className="w-4 h-4" />
                  {createCampaign.isPending ? 'Creating...' : 'Create Campaign'}
                </button>
              )}
            </div>
            {wizardStep === 2 && wizardNodes.filter(n => n.type === 'ACTION').length === 0 && (
              <p className="text-center text-[11px] text-amber-600 pb-3">Add at least one ACTION step with a message</p>
            )}
          </div>
        </div>
      )}

      {/* ── WORKFLOW EDITOR MODAL (existing campaigns) ── */}
      {editingCampaign && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white">Edit Workflow</h3>
                <p className="text-xs text-slate-400 mt-0.5">{editingCampaign.name}</p>
              </div>
              <button onClick={() => setEditingCampaign(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <NodeEditor nodes={editNodes} setNodes={setEditNodes} />
            </div>
            <div className="border-t border-slate-100 dark:border-slate-700 p-4 flex gap-2">
              <button onClick={() => setEditingCampaign(null)}
                className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm text-slate-600 hover:bg-slate-50 transition">Cancel</button>
              <button onClick={() => saveNodes.mutate({ id: editingCampaign.id, nodes: editNodes })}
                disabled={saveNodes.isPending}
                className="flex-1 flex items-center justify-center gap-2 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded text-sm font-medium transition disabled:opacity-60">
                <Save className="w-4 h-4" />{saveNodes.isPending ? 'Saving...' : 'Save Workflow'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── LEAD ENROLLMENT MODAL ── */}
      {enrollingCampaign && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white">Add Leads to Campaign</h3>
                <p className="text-xs text-slate-400 mt-0.5">{enrollingCampaign.name}</p>
              </div>
              <button onClick={() => setEnrollingCampaign(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            {/* Already enrolled */}
            {campaignLeads.length > 0 && (
              <div className="px-5 pt-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Already enrolled ({campaignLeads.length})</p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {campaignLeads.map((cl: any) => (
                    <div key={cl.id} className="flex items-center justify-between py-1.5 px-3 bg-slate-50 dark:bg-slate-700 rounded text-xs">
                      <div>
                        <span className="font-medium text-slate-900 dark:text-white">{cl.lead?.name}</span>
                        <span className="text-slate-400 ml-2">{cl.lead?.company}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn('px-1.5 py-0.5 rounded text-[10px] font-semibold', cl.status === 'ENROLLED' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700')}>{cl.status}</span>
                        <button onClick={() => removeLead.mutate({ campaignId: enrollingCampaign.id, leadId: cl.leadId })}
                          className="text-slate-300 hover:text-red-500 transition"><X className="w-3 h-3" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Available leads */}
            <div className="flex-1 overflow-y-auto p-5 pt-3 space-y-4">

              {/* Fresh leads (never contacted) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    New leads ({freshLeads.length})
                    {selectedLeadIds.filter(id => freshLeads.some(l => l.id === id)).length > 0 && (
                      <span className="text-primary-500 normal-case ml-1">
                        — {selectedLeadIds.filter(id => freshLeads.some(l => l.id === id)).length} selected
                      </span>
                    )}
                  </p>
                  {freshLeads.length > 0 && (
                    <button
                      onClick={() => {
                        const freshIds = freshLeads.map(l => l.id);
                        const allFreshSelected = freshIds.every(id => selectedLeadIds.includes(id));
                        setSelectedLeadIds(allFreshSelected
                          ? selectedLeadIds.filter(id => !freshIds.includes(id))
                          : Array.from(new Set([...selectedLeadIds, ...freshIds])));
                      }}
                      className="text-[11px] text-primary-500 hover:text-primary-600 font-medium"
                    >
                      {freshLeads.every(l => selectedLeadIds.includes(l.id)) ? 'Deselect all' : 'Select all'}
                    </button>
                  )}
                </div>

                {freshLeads.length === 0 ? (
                  <div className="text-center py-4 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                    <CheckCircle2 className="w-6 h-6 text-slate-300 mx-auto mb-1" />
                    <p className="text-xs text-slate-400">No fresh leads available</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {freshLeads.map(lead => (
                      <label key={lead.id} className="flex items-center gap-3 py-2 px-3 hover:bg-slate-50 dark:hover:bg-slate-700 rounded cursor-pointer">
                        <input type="checkbox" checked={selectedLeadIds.includes(lead.id)}
                          onChange={e => setSelectedLeadIds(e.target.checked ? [...selectedLeadIds, lead.id] : selectedLeadIds.filter(id => id !== lead.id))}
                          className="w-4 h-4 text-primary-500 rounded" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-white">{lead.name}</div>
                          <div className="text-xs text-slate-400">{lead.title} · {lead.company}</div>
                        </div>
                        <div className={cn('w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0',
                          lead.aiScore >= 80 ? 'bg-emerald-500' : lead.aiScore >= 60 ? 'bg-amber-500' : 'bg-slate-400')}>
                          {lead.aiScore}
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Already contacted leads — collapsible warning section */}
              {contactedLeads.length > 0 && (
                <div>
                  <button
                    onClick={() => setShowAlreadyContacted(v => !v)}
                    className="w-full flex items-center gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="flex-1 text-left">
                      {contactedLeads.length} lead(s) already contacted — click to {showAlreadyContacted ? 'hide' : 'show'}
                    </span>
                    {showAlreadyContacted ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {showAlreadyContacted && (
                    <div className="mt-2 space-y-1">
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 px-1 mb-2">
                        Ces leads ont déjà été contactés. Les sélectionner enverra de nouveaux messages.
                      </p>
                      {contactedLeads.map(lead => (
                        <label key={lead.id} className="flex items-center gap-3 py-2 px-3 hover:bg-slate-50 dark:hover:bg-slate-700 rounded cursor-pointer opacity-75">
                          <input type="checkbox" checked={selectedLeadIds.includes(lead.id)}
                            onChange={e => setSelectedLeadIds(e.target.checked ? [...selectedLeadIds, lead.id] : selectedLeadIds.filter(id => id !== lead.id))}
                            className="w-4 h-4 text-amber-500 rounded" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{lead.name}</span>
                              <span className="px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 text-[10px] font-semibold rounded-full uppercase">
                                {lead.status === 'CONVERTED' ? 'Converti' : lead.status === 'IN_DISCUSSION' ? 'En discussion' : 'Contacté'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400">{lead.title} · {lead.company}</div>
                          </div>
                          <div className={cn('w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0',
                            lead.aiScore >= 80 ? 'bg-emerald-500' : lead.aiScore >= 60 ? 'bg-amber-500' : 'bg-slate-400')}>
                            {lead.aiScore}
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 dark:border-slate-700 p-4 flex gap-2">
              <button onClick={() => { setEnrollingCampaign(null); setShowAlreadyContacted(false); }}
                className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm text-slate-600 hover:bg-slate-50 transition">Close</button>
              {selectedLeadIds.length > 0 && (
                <button
                  onClick={() => {
                    const hasContacted = selectedLeadIds.some(id => contactedLeads.some(l => l.id === id));
                    enrollLeads.mutate({
                      campaignId: enrollingCampaign.id,
                      leadIds: selectedLeadIds,
                      force: hasContacted,
                    });
                  }}
                  disabled={enrollLeads.isPending}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-2 py-2 rounded text-sm font-medium transition disabled:opacity-60',
                    selectedLeadIds.some(id => contactedLeads.some(l => l.id === id))
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-primary-500 hover:bg-primary-600 text-white'
                  )}
                >
                  <UserPlus className="w-4 h-4" />
                  {enrollLeads.isPending ? 'Enrolling...' : `Enroll ${selectedLeadIds.length} lead(s)${selectedLeadIds.some(id => contactedLeads.some(l => l.id === id)) ? ' ⚠️' : ''}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Megaphone({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 001.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 010 3.46" />
    </svg>
  );
}
