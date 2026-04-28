'use client';

import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Plus,
  ExternalLink,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  X,
  Linkedin,
  Mail,
  Calendar,
  Download,
  Upload,
  Globe,
  Sparkles,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { getScoreColor, getStatusColor, formatDate, formatRelativeTime, cn } from '@/lib/utils';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import type { Lead, LeadsResponse } from '@/types';

const INDUSTRIES = ['All', 'SaaS', 'Marketing Agency', 'Fintech', 'Healthcare'];
const SCORE_FILTERS = [
  { label: 'All', min: 0, max: 100 },
  { label: '90+', min: 90, max: 100 },
  { label: '80+', min: 80, max: 100 },
  { label: '70+', min: 70, max: 100 },
];

const statusLabels: Record<string, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  IN_DISCUSSION: 'In Discussion',
  CONVERTED: 'Converted',
};

const engagementLabels: Record<string, string> = {
  REPLIED: 'Replied',
  FOLLOW_UP: 'Follow-up',
  READ: 'Read',
  ACTIVE: 'Active',
  NONE: '—',
};

export default function LeadsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [industry, setIndustry] = useState('All');
  const [scoreFilter, setScoreFilter] = useState(SCORE_FILTERS[0]);
  const [page, setPage] = useState(1);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', title: '', company: '', industry: 'SaaS', companySize: '11-50', email: '' });
  const [googleParams, setGoogleParams] = useState({ role: '', city: '', industry: '', maxResults: 10 });
  const csvInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery<LeadsResponse>({
    queryKey: ['leads', search, industry, scoreFilter, page],
    queryFn: () =>
      api
        .get('/leads', {
          params: {
            search: search || undefined,
            industry: industry !== 'All' ? industry : undefined,
            minScore: scoreFilter.min > 0 ? scoreFilter.min : undefined,
            page,
            limit: 8,
          },
        })
        .then((r) => r.data),
  });

  const createLead = useMutation({
    mutationFn: (data: any) => api.post('/leads', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      toast.success('Lead added successfully');
      setShowAddModal(false);
      setNewLead({ name: '', title: '', company: '', industry: 'SaaS', companySize: '11-50', email: '' });
    },
    onError: () => toast.error('Failed to add lead'),
  });

  const deleteLead = useMutation({
    mutationFn: (id: string) => api.delete(`/leads/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      setSelectedLead(null);
      toast.success('Lead removed');
    },
  });

  const googleSearch = useMutation({
    mutationFn: (params: typeof googleParams) => api.post('/leads/google-search', params).then((r) => r.data),
    onSuccess: (result: { imported: number; skipped: number }) => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      toast.success(`${result.imported} lead(s) imported, ${result.skipped} skipped`);
      setShowGoogleModal(false);
      setGoogleParams({ role: '', city: '', industry: '', maxResults: 10 });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Google search failed'),
  });

  const enrichLead = useMutation({
    mutationFn: (id: string) => api.post(`/leads/${id}/enrich`).then((r) => r.data),
    onSuccess: (updated: Lead) => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      setSelectedLead(updated);
      toast.success('Lead enriched from LinkedIn');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Enrichment failed'),
  });

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/leads/export/csv', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `leads-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Leads exported');
    } catch {
      toast.error('Failed to export leads');
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/leads/import/csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      qc.invalidateQueries({ queryKey: ['leads'] });
      toast.success(`${res.data.imported} lead(s) imported, ${res.data.skipped} skipped`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'CSV import failed');
    }
    // Reset input so the same file can be re-uploaded
    if (csvInputRef.current) csvInputRef.current.value = '';
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Header title="Intelligent Leads CRM" subtitle="AI-scored prospects ready for outreach" />

      <div className="flex-1 flex overflow-hidden">
        {/* Main content */}
        <div className={`flex-1 flex flex-col overflow-hidden transition-all ${selectedLead ? 'mr-0' : ''}`}>
          {/* Toolbar */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
            <div className="flex items-center gap-3 flex-wrap">
              {/* Search */}
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search leads..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Industry filters */}
              <div className="flex gap-1">
                {INDUSTRIES.map((ind) => (
                  <button
                    key={ind}
                    onClick={() => { setIndustry(ind); setPage(1); }}
                    className={cn(
                      'px-3 py-1.5 rounded text-xs font-medium transition',
                      industry === ind
                        ? 'bg-primary-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    )}
                  >
                    {ind}
                  </button>
                ))}
              </div>

              {/* Score filters */}
              <div className="flex gap-1">
                {SCORE_FILTERS.map((sf) => (
                  <button
                    key={sf.label}
                    onClick={() => { setScoreFilter(sf); setPage(1); }}
                    className={cn(
                      'px-3 py-1.5 rounded text-xs font-medium transition',
                      scoreFilter.label === sf.label
                        ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    )}
                  >
                    {sf.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 ml-auto flex-wrap">
                <button
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 rounded text-xs font-medium transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>

                {/* CSV Import */}
                <input ref={csvInputRef} type="file" accept=".csv" className="hidden" onChange={handleCsvImport} />
                <button
                  onClick={() => csvInputRef.current?.click()}
                  className="flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 rounded text-xs font-medium transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import CSV
                </button>

                {/* Google Search */}
                <button
                  onClick={() => setShowGoogleModal(true)}
                  className="flex items-center gap-1.5 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 px-3 py-1.5 rounded text-xs font-medium transition"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Google Search
                </button>

                <button
                  onClick={() => setShowAddModal(true)}
                  className="flex items-center gap-1.5 bg-primary-500 hover:bg-primary-600 text-white px-3 py-1.5 rounded text-xs font-medium transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Lead
                </button>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-auto">
            <table className="w-full min-w-[700px]">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 sticky top-0">
                <tr>
                  {['Prospect', 'Score', 'Status', 'Last Contact', 'Engagement', 'Actions'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-sm text-slate-400">
                      <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto" />
                    </td>
                  </tr>
                )}
                {!isLoading && data?.data.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-sm text-slate-400">
                      No leads found. Try adjusting your filters or use Google Search to import.
                    </td>
                  </tr>
                )}
                {data?.data.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setSelectedLead(selectedLead?.id === lead.id ? null : lead)}
                    className={cn(
                      'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition',
                      selectedLead?.id === lead.id && 'bg-primary-50 dark:bg-slate-800'
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {lead.avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={lead.avatar} alt={lead.name} className="w-9 h-9 object-cover" />
                          ) : (
                            <span className="text-primary-600 text-xs font-bold">
                              {lead.name.split(' ').map((n) => n[0]).join('')}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{lead.name}</div>
                          <div className="text-xs text-slate-400 truncate">{lead.title} · {lead.company}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('px-2 py-1 rounded-full text-xs font-bold', getScoreColor(lead.aiScore))}>
                        {lead.aiScore}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase', getStatusColor(lead.status))}>
                        {statusLabels[lead.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {lead.lastContactDate ? formatDate(lead.lastContactDate) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {lead.engagementStatus !== 'NONE' ? (
                        <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase', getStatusColor(lead.engagementStatus))}>
                          {engagementLabels[lead.engagementStatus]}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <button className="px-2.5 py-1 bg-primary-500 hover:bg-primary-600 text-white text-[10px] font-medium rounded transition">
                          {lead.status === 'NEW' ? 'Send Intro' : 'Follow Up'}
                        </button>
                        <button
                          onClick={() => deleteLead.mutate(lead.id)}
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition"
                        >
                          <MoreVertical className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {data && data.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between flex-shrink-0">
              <p className="text-xs text-slate-500">
                Showing {(page - 1) * 8 + 1}–{Math.min(page * 8, data.total)} of {data.total}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => p - 1)}
                  disabled={page === 1}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-500" />
                </button>
                {Array.from({ length: Math.min(5, data.totalPages) }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={cn(
                      'w-7 h-7 rounded text-xs font-medium transition',
                      page === p
                        ? 'bg-primary-500 text-white'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {p}
                  </button>
                ))}
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= data.totalPages}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition"
                >
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Lead Detail Panel */}
        {selectedLead && (
          <div className="w-72 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto flex-shrink-0">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Lead Details</h3>
              <button onClick={() => setSelectedLead(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="p-4">
              {/* Avatar + Name */}
              <div className="text-center mb-4">
                <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center mx-auto mb-2 overflow-hidden">
                  {selectedLead.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={selectedLead.avatar} alt={selectedLead.name} className="w-16 h-16 object-cover" />
                  ) : (
                    <span className="text-primary-600 font-bold text-xl">
                      {selectedLead.name.split(' ').map((n) => n[0]).join('')}
                    </span>
                  )}
                </div>
                <h4 className="font-semibold text-slate-900 dark:text-white">{selectedLead.name}</h4>
                <p className="text-xs text-slate-400">{selectedLead.title} · {selectedLead.company}</p>
              </div>

              {/* AI Score */}
              <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">AI Score</span>
                  <span className={cn('text-sm font-bold px-2 py-0.5 rounded-full', getScoreColor(selectedLead.aiScore))}>
                    {selectedLead.aiScore}/100
                  </span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
                  <div
                    className="bg-primary-500 h-1.5 rounded-full"
                    style={{ width: `${selectedLead.aiScore}%` }}
                  />
                </div>
              </div>

              {/* Info */}
              <div className="space-y-2 mb-4">
                {[
                  { label: 'Industry', value: selectedLead.industry },
                  { label: 'Company Size', value: selectedLead.companySize },
                  { label: 'Status', value: statusLabels[selectedLead.status] },
                ].map(({ label, value }) => (
                  <div key={label} className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">{label}</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{value}</span>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="space-y-2 mb-4">
                {selectedLead.email && (
                  <a
                    href={`mailto:${selectedLead.email}`}
                    className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 hover:text-primary-500 transition"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    {selectedLead.email}
                  </a>
                )}
                {selectedLead.linkedinUrl && (
                  <a
                    href={selectedLead.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-xs text-[#0077b5] hover:underline"
                  >
                    <Linkedin className="w-3.5 h-3.5" />
                    LinkedIn Profile
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {selectedLead.lastContactDate && (
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Calendar className="w-3.5 h-3.5" />
                    Last contact: {formatDate(selectedLead.lastContactDate)}
                  </div>
                )}
              </div>

              {/* Enrich button — only shown if LinkedIn URL is present */}
              {selectedLead.linkedinUrl && (
                <button
                  onClick={() => enrichLead.mutate(selectedLead.id)}
                  disabled={enrichLead.isPending}
                  className="w-full flex items-center justify-center gap-1.5 mb-2 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-xs font-medium py-2 rounded transition disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {enrichLead.isPending ? 'Enriching...' : 'Enrich from LinkedIn'}
                </button>
              )}

              <button className="w-full bg-primary-500 hover:bg-primary-600 text-white text-xs font-medium py-2 rounded transition">
                {selectedLead.status === 'NEW' ? 'Send Introduction' : 'Send Follow-up'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-slate-900 dark:text-white">Add New Lead</h3>
              <button onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3">
              {[
                { key: 'name', label: 'Full Name', placeholder: 'John Smith' },
                { key: 'title', label: 'Job Title', placeholder: 'CEO' },
                { key: 'company', label: 'Company', placeholder: 'Acme Corp' },
                { key: 'email', label: 'Email (optional)', placeholder: 'john@acme.com' },
              ].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{label}</label>
                  <input
                    type="text"
                    value={(newLead as any)[key]}
                    onChange={(e) => setNewLead({ ...newLead, [key]: e.target.value })}
                    placeholder={placeholder}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Industry</label>
                <select
                  value={newLead.industry}
                  onChange={(e) => setNewLead({ ...newLead, industry: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  {['SaaS', 'Marketing Agency', 'Fintech', 'Healthcare', 'E-commerce'].map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => createLead.mutate({ ...newLead, aiScore: Math.floor(60 + Math.random() * 30) })}
                disabled={!newLead.name || !newLead.company || createLead.isPending}
                className="flex-1 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded text-sm font-medium transition disabled:opacity-60"
              >
                {createLead.isPending ? 'Adding...' : 'Add Lead'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Google Search Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-500" />
                <h3 className="font-semibold text-slate-900 dark:text-white">Google → LinkedIn Search</h3>
              </div>
              <button onClick={() => setShowGoogleModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Recherche automatique via{' '}
              <code className="bg-slate-100 dark:bg-slate-700 px-1 rounded">
                site:linkedin.com/in &quot;{googleParams.role || 'CTO'}&quot; &quot;{googleParams.city || 'Yaoundé'}&quot;
              </code>
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Rôle / Titre <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={googleParams.role}
                  onChange={(e) => setGoogleParams({ ...googleParams, role: e.target.value })}
                  placeholder="ex: CTO, CISO, VP Engineering"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ville / Pays <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={googleParams.city}
                  onChange={(e) => setGoogleParams({ ...googleParams, city: e.target.value })}
                  placeholder="ex: Yaoundé, Douala, Dakar"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Secteur (optionnel)
                </label>
                <input
                  type="text"
                  value={googleParams.industry}
                  onChange={(e) => setGoogleParams({ ...googleParams, industry: e.target.value })}
                  placeholder="ex: Fintech, Banque, SaaS"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de résultats (max 10)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={googleParams.maxResults}
                  onChange={(e) => setGoogleParams({ ...googleParams, maxResults: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowGoogleModal(false)}
                className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => googleSearch.mutate(googleParams)}
                disabled={!googleParams.role.trim() || !googleParams.city.trim() || googleSearch.isPending}
                className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded text-sm font-medium transition disabled:opacity-60 flex items-center justify-center gap-1.5"
              >
                {googleSearch.isPending ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" />
                    Search & Import
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
