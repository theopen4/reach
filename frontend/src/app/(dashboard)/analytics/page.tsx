'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp, MessageSquare, Zap, Clock, ArrowRight } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import type { Analytics, Funnel, SequenceStats, Recommendation } from '@/types';

export default function AnalyticsPage() {
  const { data: overview } = useQuery<Analytics>({
    queryKey: ['analytics-overview'],
    queryFn: () => api.get('/analytics/overview').then((r) => r.data),
  });

  const { data: funnel } = useQuery<Funnel>({
    queryKey: ['analytics-funnel'],
    queryFn: () => api.get('/analytics/funnel').then((r) => r.data),
  });

  const { data: sequences = [] } = useQuery<SequenceStats[]>({
    queryKey: ['analytics-sequences'],
    queryFn: () => api.get('/analytics/sequences').then((r) => r.data),
  });

  const { data: recommendations = [] } = useQuery<Recommendation[]>({
    queryKey: ['analytics-recommendations'],
    queryFn: () => api.get('/analytics/recommendations').then((r) => r.data),
  });

  const iconMap: Record<string, React.ElementType> = {
    Clock,
    Zap,
    TrendingUp,
    MessageSquare,
  };

  const impactColor: Record<string, string> = {
    high: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    medium: 'text-amber-600 bg-amber-50 border-amber-200',
    low: 'text-slate-600 bg-slate-50 border-slate-200',
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Header title="Analytics & AI Recommendations" subtitle="Performance insights and optimization tips" />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto space-y-6">

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Open Rate', value: `${overview?.openRate?.toFixed(1) ?? '—'}%`, change: '+5.2%', icon: TrendingUp, color: 'text-primary-500 bg-primary-50' },
              { label: 'Reply Rate', value: `${overview?.replyRate?.toFixed(1) ?? '—'}%`, change: '+3.1%', icon: MessageSquare, color: 'text-emerald-500 bg-emerald-50' },
              { label: 'Bounce Rate', value: `${overview?.bounceRate?.toFixed(1) ?? '—'}%`, change: '-1.2%', icon: TrendingUp, color: 'text-red-500 bg-red-50' },
              { label: 'Messages Sent', value: overview?.sent?.toLocaleString() ?? '—', change: '+8.3%', icon: Zap, color: 'text-amber-500 bg-amber-50' },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">{card.label}</span>
                    <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', card.color)}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white mb-1">{card.value}</div>
                  <div className={cn('text-xs font-medium', card.change.startsWith('-') ? 'text-red-500' : 'text-emerald-600')}>
                    {card.change} <span className="text-slate-400 font-normal">this week</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bar Chart */}
            <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-4">Weekly Performance</h3>
              <div className="h-48">
                {overview?.weeklyData && overview.weeklyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.weeklyData} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickFormatter={(v) => new Date(v).toLocaleDateString('en', { weekday: 'short' })}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          background: '#1e293b',
                          border: 'none',
                          borderRadius: '6px',
                          color: '#f1f5f9',
                          fontSize: 11,
                        }}
                      />
                      <Bar dataKey="sent" name="Sent" fill="#5048e5" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="replied" name="Replied" fill="#10b981" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No data available yet
                  </div>
                )}
              </div>
              <div className="flex items-center gap-4 mt-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-1.5 bg-primary-500 rounded" />
                  <span className="text-xs text-slate-500">Sent</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-1.5 bg-emerald-500 rounded" />
                  <span className="text-xs text-slate-500">Replied</span>
                </div>
              </div>
            </div>

            {/* Conversion Funnel */}
            <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-4">Conversion Funnel</h3>
              {funnel ? (
                <div className="space-y-2">
                  {[
                    { label: 'Sourced', value: funnel.sourced, width: '100%', color: 'bg-slate-200 dark:bg-slate-700' },
                    { label: 'Contacted', value: funnel.contacted, width: `${funnel.sourced > 0 ? (funnel.contacted / funnel.sourced) * 100 : 0}%`, color: 'bg-primary-400' },
                    { label: 'Replied', value: funnel.replied, width: `${funnel.sourced > 0 ? (funnel.replied / funnel.sourced) * 100 : 0}%`, color: 'bg-primary-500' },
                    { label: 'Converted', value: funnel.converted, width: `${funnel.sourced > 0 ? (funnel.converted / funnel.sourced) * 100 : 0}%`, color: 'bg-emerald-500' },
                  ].map((step) => (
                    <div key={step.label}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-slate-600 dark:text-slate-400">{step.label}</span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">{step.value}</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-700/50 rounded-full h-6 overflow-hidden">
                        <div
                          className={cn('h-6 rounded-full flex items-center justify-end pr-2 transition-all', step.color)}
                          style={{ width: step.width }}
                        >
                          {parseFloat(step.width) > 15 && (
                            <span className="text-[9px] text-white font-medium">{step.width}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-400 text-center py-8">Loading...</div>
              )}

              {funnel && (
                <div className="flex items-center gap-1 mt-4 text-xs text-slate-500">
                  <ArrowRight className="w-3 h-3" />
                  Contact Rate: {funnel.contactRate} · Reply Rate: {funnel.replyRate} · Convert: {funnel.convertRate}
                </div>
              )}
            </div>
          </div>

          {/* Sequence Performance Table */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Sequence Performance</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50">
                    {['Sequence', 'Leads', 'Open Rate', 'Reply Rate', 'Bounce Rate'].map((h) => (
                      <th key={h} className="text-left px-5 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {sequences.map((seq) => (
                    <tr key={seq.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="px-5 py-3 text-sm font-medium text-slate-900 dark:text-white">{seq.name}</td>
                      <td className="px-5 py-3 text-sm text-slate-600 dark:text-slate-400">{seq.leads}</td>
                      <td className="px-5 py-3">
                        <span className="text-sm font-semibold text-primary-600">{seq.openRate}%</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-sm font-semibold text-emerald-600">{seq.replyRate}%</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-sm font-semibold text-red-500">{seq.bounceRate}%</span>
                      </td>
                    </tr>
                  ))}
                  {sequences.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-xs text-slate-400">
                        No sequences yet. Create a campaign to see performance.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* AI Recommendations */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 bg-primary-50 rounded-lg flex items-center justify-center">
                <Zap className="w-4 h-4 text-primary-500" />
              </div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">AI Recommendations</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recommendations.map((rec) => {
                const Icon = iconMap[rec.icon] || Zap;
                return (
                  <div
                    key={rec.id}
                    className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 hover:border-primary-300 transition"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 bg-primary-50 dark:bg-slate-700 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Icon className="w-4 h-4 text-primary-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                          <span className={cn('text-[9px] px-1.5 py-0.5 rounded border font-semibold uppercase', impactColor[rec.impact])}>
                            {rec.impact}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{rec.description}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
