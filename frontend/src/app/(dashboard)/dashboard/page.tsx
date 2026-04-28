'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  MessageSquare,
  TrendingUp,
  CheckCircle,
  Zap,
  Activity,
  Copy,
  Linkedin,
  Send,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { formatRelativeTime } from '@/lib/utils';
import api from '@/lib/api';
import toast from 'react-hot-toast';

const AGENT_COLORS: Record<string, string> = {
  ALPHA: 'bg-primary-500',
  BETA: 'bg-emerald-500',
  GAMMA: 'bg-amber-500',
  DELTA: 'bg-rose-500',
};

export default function DashboardPage() {
  const qc = useQueryClient();
  const [expandedMsg, setExpandedMsg] = useState<string | null>(null);

  const { data: stats } = useQuery({
    queryKey: ['user-stats'],
    queryFn: () => api.get('/users/stats').then((r) => r.data),
  });

  const { data: sendQueue = [], isLoading: queueLoading } = useQuery<any[]>({
    queryKey: ['send-queue'],
    queryFn: () => api.get('/leads/send-queue').then((r) => r.data),
    staleTime: 60_000,
  });

  const markSent = useMutation({
    mutationFn: ({ leadId, message }: { leadId: string; message: string }) =>
      api.post(`/leads/${leadId}/mark-sent`, { message }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['send-queue'] });
      qc.invalidateQueries({ queryKey: ['leads-stats'] });
      toast.success('Lead marqué comme contacté !');
    },
    onError: () => toast.error('Erreur lors du marquage'),
  });

  const { data: agents } = useQuery({
    queryKey: ['agents'],
    queryFn: () => api.get('/agents').then((r) => r.data),
  });

  const { data: activity } = useQuery({
    queryKey: ['agent-activity'],
    queryFn: () => api.get('/agents/activity').then((r) => r.data),
  });

  const { data: leadsStats } = useQuery({
    queryKey: ['leads-stats'],
    queryFn: () => api.get('/leads/stats').then((r) => r.data),
  });

  const toggleAgent = useMutation({
    mutationFn: (id: string) => api.patch(`/agents/${id}/toggle`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      toast.success('Agent status updated');
    },
  });

  const metricCards = [
    {
      label: 'Prospects actifs',
      value: leadsStats?.total?.toLocaleString() ?? '—',
      change: null,
      positive: true,
      icon: Users,
      color: 'text-primary-500 bg-primary-50',
    },
    {
      label: 'Messages envoyés',
      value: stats?.sent?.toLocaleString() ?? '—',
      change: null,
      positive: true,
      icon: MessageSquare,
      color: 'text-emerald-500 bg-emerald-50',
    },
    {
      label: 'Taux de réponse',
      value: stats?.replyRate != null ? `${stats.replyRate.toFixed(1)}%` : '—',
      change: null,
      positive: true,
      icon: TrendingUp,
      color: 'text-amber-500 bg-amber-50',
    },
    {
      label: 'Missions signées',
      value: leadsStats?.converted?.toString() ?? '—',
      change: null,
      positive: true,
      icon: CheckCircle,
      color: 'text-blue-500 bg-blue-50',
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Header
        title="Tableau de Bord"
        subtitle="Prospection DevSecOps — vue d'ensemble en temps réel"
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto">

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {metricCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      {card.label}
                    </span>
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${card.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white mb-1">
                    {card.value}
                  </div>
                  {card.change && (
                    <div className={`text-xs font-medium ${card.positive ? 'text-emerald-600' : 'text-red-500'}`}>
                      {card.change} <span className="text-slate-400 font-normal">cette semaine</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* AI Agents */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5" id="agents-panel">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-semibold text-slate-900 dark:text-white text-sm">AI Agents</h2>
                  <p className="text-xs text-slate-400 mt-0.5">Multi-agent automation system</p>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                  Live
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(agents || []).map((agent: any) => (
                  <div
                    key={agent.id}
                    className="border border-slate-200 dark:border-slate-700 rounded-lg p-3"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                            AGENT_COLORS[agent.name] || 'bg-slate-400'
                          }`}
                        >
                          {agent.name[0]}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            Agent {agent.name}
                          </div>
                          <div
                            className={`text-[10px] font-medium ${
                              agent.status === 'ACTIVE' ? 'text-emerald-500' : 'text-slate-400'
                            }`}
                          >
                            {agent.status === 'ACTIVE' ? '● Active' : '○ Inactive'}
                          </div>
                        </div>
                      </div>
                      {/* Toggle */}
                      <button
                        onClick={() => toggleAgent.mutate(agent.id)}
                        className={`w-9 h-5 rounded-full relative transition-colors ${
                          agent.status === 'ACTIVE' ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                            agent.status === 'ACTIVE' ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    {agent.lastAction && (
                      <p className="text-[10px] text-slate-400 truncate">{agent.lastAction}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4 text-slate-400" />
                <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Recent Activity</h2>
              </div>
              <div className="space-y-3">
                {(activity || []).slice(0, 6).map((log: any) => (
                  <div key={log.id} className="flex items-start gap-2.5">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0 ${
                        AGENT_COLORS[log.agentName] || 'bg-slate-400'
                      }`}
                    >
                      {log.agentName?.[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-tight">
                        <span className="font-medium">{log.action}</span> — {log.target}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatRelativeTime(log.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
                {(!activity || activity.length === 0) && (
                  <p className="text-xs text-slate-400 text-center py-4">No activity yet</p>
                )}
              </div>
            </div>
          </div>

          {/* À envoyer aujourd'hui */}
          <div className="mt-6 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-primary-500" />
                <h2 className="font-semibold text-slate-900 dark:text-white text-sm">À envoyer aujourd&apos;hui</h2>
                {sendQueue.length > 0 && (
                  <span className="text-xs font-medium bg-primary-100 text-primary-700 px-1.5 py-0.5 rounded-full">
                    {sendQueue.length}
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-400">Triés par score IA · {sendQueue.length} prospect{sendQueue.length !== 1 ? 's' : ''}</span>
            </div>

            {queueLoading ? (
              <div className="p-6 text-center text-xs text-slate-400">Chargement…</div>
            ) : sendQueue.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Tout est envoyé !</p>
                <p className="text-xs text-slate-400 mt-1">Inscrivez des leads dans une campagne active pour voir la queue.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {sendQueue.map(({ lead, message }: any) => {
                  const isExpanded = expandedMsg === lead.id;
                  const preview = message?.slice(0, 120);
                  return (
                    <div key={lead.id} className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        {/* Avatar */}
                        <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {lead.avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={lead.avatar} alt={lead.name} className="w-9 h-9 object-cover" />
                          ) : (
                            <span className="text-primary-600 text-xs font-bold">
                              {lead.name.split(' ').map((n: string) => n[0]).join('')}
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">{lead.name}</span>
                            <span className="text-[10px] text-slate-400">·</span>
                            <span className="text-xs text-slate-500 truncate">{lead.title} @ {lead.company}</span>
                            <span className="ml-auto text-[10px] font-semibold text-primary-600 bg-primary-50 px-1.5 py-0.5 rounded-full">
                              {lead.aiScore}
                            </span>
                          </div>

                          {/* Message preview */}
                          <div className="bg-slate-50 dark:bg-slate-900 rounded p-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-2">
                            <div className={isExpanded ? '' : 'line-clamp-2'}>
                              {message}
                            </div>
                            {message && message.length > 120 && (
                              <button
                                onClick={() => setExpandedMsg(isExpanded ? null : lead.id)}
                                className="flex items-center gap-0.5 text-[10px] text-primary-500 mt-1 hover:underline"
                              >
                                {isExpanded ? <><ChevronUp className="w-3 h-3" /> Réduire</> : <><ChevronDown className="w-3 h-3" /> Lire tout ({message.length} car.)</>}
                              </button>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(message || '');
                                toast.success('Message copié !');
                              }}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded transition"
                            >
                              <Copy className="w-3 h-3" />
                              Copier
                            </button>

                            {lead.linkedinUrl && (
                              <a
                                href={lead.linkedinUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#0077b5] bg-blue-50 hover:bg-blue-100 rounded transition"
                              >
                                <Linkedin className="w-3 h-3" />
                                Ouvrir LinkedIn
                              </a>
                            )}

                            <button
                              onClick={() => markSent.mutate({ leadId: lead.id, message })}
                              disabled={markSent.isPending}
                              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-white bg-emerald-500 hover:bg-emerald-600 rounded transition disabled:opacity-60"
                            >
                              <CheckCircle className="w-3 h-3" />
                              Marquer envoyé
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Usage & Quick Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            <div className="bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg p-5 text-white">
              <div className="flex items-center gap-2 mb-3">
                <Zap className="w-4 h-4" />
                <span className="text-sm font-medium">Messages This Month</span>
              </div>
              <div className="text-3xl font-bold mb-1">8,500</div>
              <div className="text-primary-200 text-xs mb-3">of 10,000 messages</div>
              <div className="w-full bg-white/20 rounded-full h-1.5">
                <div className="bg-white h-1.5 rounded-full" style={{ width: '85%' }} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 uppercase tracking-wide">Active Campaigns</p>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">
                {stats?.activeCampaigns ?? '—'}
              </div>
              <p className="text-xs text-slate-400">Running sequences</p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 uppercase tracking-wide">Open Conversations</p>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">
                {stats?.activeConversations ?? '—'}
              </div>
              <p className="text-xs text-slate-400">Awaiting response</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
