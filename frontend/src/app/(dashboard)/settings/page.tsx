'use client';

import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  User,
  Users,
  CreditCard,
  Key,
  Check,
  Trash2,
  Plus,
  Copy,
  Download,
  Upload,
  ExternalLink,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { useAuthStore } from '@/store/authStore';
import { cn, formatDate } from '@/lib/utils';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import type { Plan, BillingInfo, TeamMember, ApiKey } from '@/types';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'api', label: 'API Keys', icon: Key },
];

export default function SettingsPage() {
  const { user, setUser } = useAuthStore();
  const qc = useQueryClient();
  const [tab, setTab] = useState('profile');
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', email: user?.email || '' });
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [newKeyName, setNewKeyName] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [linkedinConnecting, setLinkedinConnecting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateProfile = useMutation({
    mutationFn: (data: any) => api.patch('/settings/profile', data),
    onSuccess: (res) => {
      setUser(res.data);
      toast.success('Profile updated');
    },
    onError: () => toast.error('Failed to update profile'),
  });

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setAvatarUploading(true);
    try {
      const res = await api.post('/upload/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const updatedUser = { ...user!, avatar: res.data.url };
      setUser(updatedUser);
      toast.success('Avatar updated');
    } catch {
      toast.error('Failed to upload avatar');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleStripeCheckout = async (planId: string) => {
    if (planId === 'free') return;
    setCheckoutLoading(planId);
    try {
      const res = await api.post('/stripe/checkout', { plan: planId });
      window.location.href = res.data.url;
    } catch {
      toast.error('Failed to open checkout');
      setCheckoutLoading(null);
    }
  };

  const handleBillingPortal = async () => {
    try {
      const res = await api.post('/stripe/portal');
      window.location.href = res.data.url;
    } catch {
      toast.error('No active subscription found');
    }
  };

  const handleConnectLinkedIn = async () => {
    setLinkedinConnecting(true);
    try {
      const res = await api.post('/unipile/connect');
      if (res.data.url) {
        window.location.href = res.data.url;
      } else {
        toast.error(res.data.message || 'Unipile not configured on the server');
      }
    } catch {
      toast.error('Failed to connect LinkedIn');
    } finally {
      setLinkedinConnecting(false);
    }
  };

  const { data: team = [] } = useQuery<TeamMember[]>({
    queryKey: ['team'],
    queryFn: () => api.get('/settings/team').then((r) => r.data),
    enabled: tab === 'team',
  });

  const inviteMember = useMutation({
    mutationFn: (data: any) => api.post('/settings/team', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team'] });
      setInviteEmail('');
      toast.success('Invitation sent');
    },
    onError: () => toast.error('Failed to invite member'),
  });

  const removeMember = useMutation({
    mutationFn: (id: string) => api.delete(`/settings/team/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team'] });
      toast.success('Member removed');
    },
  });

  const { data: billing } = useQuery<BillingInfo>({
    queryKey: ['billing'],
    queryFn: () => api.get('/settings/billing').then((r) => r.data),
    enabled: tab === 'billing',
  });

  const { data: plans = [] } = useQuery<Plan[]>({
    queryKey: ['plans'],
    queryFn: () => api.get('/settings/plans').then((r) => r.data),
    enabled: tab === 'billing',
  });

  const { data: apiKeys = [] } = useQuery<ApiKey[]>({
    queryKey: ['api-keys'],
    queryFn: () => api.get('/settings/api-keys').then((r) => r.data),
    enabled: tab === 'api',
  });

  const createApiKey = useMutation({
    mutationFn: (name: string) => api.post('/settings/api-keys', { name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api-keys'] });
      setNewKeyName('');
      toast.success('API key created');
    },
    onError: () => toast.error('Failed to create key'),
  });

  const deleteApiKey = useMutation({
    mutationFn: (id: string) => api.delete(`/settings/api-keys/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api-keys'] });
      toast.success('API key deleted');
    },
  });

  const usagePct = billing ? Math.round((billing.messagesUsed / billing.messagesTotal) * 100) : 0;

  const avatarUrl = user?.avatar?.startsWith('/api/')
    ? `http://localhost:3001${user.avatar}`
    : user?.avatar;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Header title="Settings" subtitle="Manage your account and preferences" />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto">
          {/* Tabs */}
          <div className="flex gap-1 mb-6 border-b border-slate-200 dark:border-slate-800">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition -mb-px',
                  tab === id
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
                )}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {/* Profile Tab */}
          {tab === 'profile' && (
            <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-5">Profile Settings</h3>
              <div className="flex items-center gap-4 mb-6">
                <div className="relative">
                  {avatarUrl && !avatarUrl.includes('dicebear') ? (
                    <img
                      src={avatarUrl}
                      alt={user?.name}
                      className="w-16 h-16 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-primary-500 flex items-center justify-center text-white text-xl font-bold">
                      {user?.name?.split(' ').map((n) => n[0]).join('').slice(0, 2) || 'U'}
                    </div>
                  )}
                  {avatarUploading && (
                    <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{user?.name}</p>
                  <p className="text-xs text-slate-400">{user?.plan} Plan · {user?.role}</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1 text-xs text-primary-500 hover:underline mt-1"
                    disabled={avatarUploading}
                  >
                    <Upload className="w-3 h-3" />
                    {avatarUploading ? 'Uploading...' : 'Change avatar'}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={profileForm.email}
                    disabled
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => updateProfile.mutate({ name: profileForm.name })}
                  disabled={updateProfile.isPending}
                  className="bg-primary-500 hover:bg-primary-600 text-white px-4 py-2 rounded text-sm font-medium transition disabled:opacity-60"
                >
                  {updateProfile.isPending ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  onClick={handleConnectLinkedIn}
                  disabled={linkedinConnecting}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 rounded text-sm font-medium border transition disabled:opacity-60',
                    user?.linkedinConnected
                      ? 'border-green-500 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20'
                      : 'border-[#0A66C2] text-[#0A66C2] hover:bg-[#0A66C2] hover:text-white'
                  )}
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                  </svg>
                  {linkedinConnecting ? 'Redirecting...' : user?.linkedinConnected ? 'LinkedIn Connected' : 'Connect LinkedIn via Unipile'}
                </button>
              </div>
            </div>
          )}

          {/* Team Tab */}
          {tab === 'team' && (
            <div className="space-y-4">
              {/* Invite */}
              <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
                <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-4">Invite Team Member</h3>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@company.com"
                    className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="MEMBER">Member</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <button
                    onClick={() => inviteMember.mutate({ email: inviteEmail, role: inviteRole })}
                    disabled={!inviteEmail || inviteMember.isPending}
                    className="flex items-center gap-1.5 bg-primary-500 hover:bg-primary-600 text-white px-3 py-2 rounded text-sm font-medium transition disabled:opacity-60"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Invite
                  </button>
                </div>
              </div>

              {/* Members List */}
              <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-700">
                  <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Team Members ({team.length})</h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  <div className="px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary-500 flex items-center justify-center text-white text-xs font-bold">
                        {user?.name?.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{user?.name} <span className="text-[10px] text-slate-400">(you)</span></p>
                        <p className="text-xs text-slate-400">{user?.email}</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-primary-600 bg-primary-50 px-2 py-0.5 rounded-full">Owner</span>
                  </div>
                  {team.map((member) => (
                    <div key={member.id} className="px-5 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-500 text-xs font-bold">
                          {member.name ? member.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2) : member.email.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">{member.name || member.email}</p>
                          <p className="text-xs text-slate-400">{member.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          'text-[10px] font-semibold px-2 py-0.5 rounded-full',
                          member.acceptedAt ? 'text-emerald-600 bg-emerald-50' : 'text-amber-600 bg-amber-50'
                        )}>
                          {member.acceptedAt ? member.role : 'Pending'}
                        </span>
                        <button
                          onClick={() => removeMember.mutate(member.id)}
                          className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-500 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Billing Tab */}
          {tab === 'billing' && (
            <div className="space-y-5">
              {/* Current plan */}
              {billing && (
                <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Current Plan</h3>
                    {billing.subscription?.stripeCustomerId && (
                      <button
                        onClick={handleBillingPortal}
                        className="flex items-center gap-1 text-xs text-primary-500 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Manage Billing
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <span className="text-lg font-bold text-primary-500">{billing.plan}</span>
                      <span className="text-slate-400 text-sm ml-2">Plan</span>
                    </div>
                    {billing.subscription && (
                      <span className="text-xs text-slate-500">
                        Renews {formatDate(billing.subscription.currentPeriodEnd)}
                      </span>
                    )}
                  </div>
                  <div className="mb-1 flex justify-between text-xs text-slate-500">
                    <span>Messages used</span>
                    <span>{billing.messagesUsed.toLocaleString()} / {billing.messagesTotal.toLocaleString()}</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2">
                    <div
                      className={cn('h-2 rounded-full', usagePct > 80 ? 'bg-amber-500' : 'bg-primary-500')}
                      style={{ width: `${Math.min(usagePct, 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Plan cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {plans.map((plan) => {
                  const isCurrent = billing?.plan === plan.name.toUpperCase() || billing?.plan === plan.id.toUpperCase();
                  const isLoading = checkoutLoading === plan.id;
                  return (
                    <div
                      key={plan.id}
                      className={cn(
                        'relative bg-white dark:bg-slate-800 rounded-lg border p-5',
                        plan.isPopular ? 'border-primary-500 shadow-md' : 'border-slate-200 dark:border-slate-700'
                      )}
                    >
                      {plan.isPopular && (
                        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-primary-500 text-white text-[10px] font-bold px-3 py-0.5 rounded-full uppercase tracking-wide">
                          Popular
                        </div>
                      )}
                      <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        ${plan.price}
                        <span className="text-sm font-normal text-slate-400">/mo</span>
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white mt-1 mb-1">{plan.name}</div>
                      <div className="text-xs text-slate-400 mb-4">{plan.description}</div>
                      <ul className="space-y-1.5 mb-5">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                            <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                            {f}
                          </li>
                        ))}
                      </ul>
                      <button
                        disabled={isCurrent || isLoading || plan.price === 0}
                        onClick={() => handleStripeCheckout(plan.id)}
                        className={cn(
                          'w-full py-2 rounded text-sm font-medium transition',
                          isCurrent
                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-default'
                            : plan.price === 0
                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-default'
                            : plan.isPopular
                            ? 'bg-primary-500 hover:bg-primary-600 text-white disabled:opacity-60'
                            : 'border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60'
                        )}
                      >
                        {isCurrent ? 'Current Plan' : isLoading ? 'Loading...' : plan.price === 0 ? 'Free Plan' : `Upgrade to ${plan.name} →`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {billing?.invoices && billing.invoices.length > 0 && (
                <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-700">
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Invoices</h3>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-700">
                    {billing.invoices.map((inv) => (
                      <div key={inv.id} className="px-5 py-3 flex items-center justify-between">
                        <div>
                          <p className="text-sm text-slate-900 dark:text-white font-medium">{formatDate(inv.date)}</p>
                          <p className="text-xs text-slate-400">{inv.id}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">${inv.amount}</span>
                          <span className="text-[10px] bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full font-semibold uppercase">
                            {inv.status}
                          </span>
                          <button className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-slate-600 transition">
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* API Keys Tab */}
          {tab === 'api' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-5">
                <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-4">Create API Key</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="e.g. Production Key"
                    className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-600 rounded text-sm bg-slate-50 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <button
                    onClick={() => createApiKey.mutate(newKeyName)}
                    disabled={!newKeyName || createApiKey.isPending}
                    className="flex items-center gap-1.5 bg-primary-500 hover:bg-primary-600 text-white px-3 py-2 rounded text-sm font-medium transition disabled:opacity-60"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-700">
                  <h3 className="font-semibold text-slate-900 dark:text-white text-sm">API Keys ({apiKeys.length})</h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {apiKeys.map((key) => (
                    <div key={key.id} className="px-5 py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{key.name}</p>
                        <code className="text-xs text-slate-500 font-mono">{key.key}</code>
                        {key.lastUsedAt && (
                          <p className="text-[10px] text-slate-400 mt-0.5">Last used: {formatDate(key.lastUsedAt)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { navigator.clipboard.writeText(key.key); toast.success('Copied!'); }}
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-slate-600 transition"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => { if (confirm('Delete this API key?')) deleteApiKey.mutate(key.id); }}
                          className="p-1.5 hover:bg-red-50 rounded text-slate-400 hover:text-red-500 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {apiKeys.length === 0 && (
                    <div className="text-center py-8 text-xs text-slate-400">
                      No API keys yet. Generate one above.
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Base URL</p>
                <code className="text-xs text-primary-600 font-mono">
                  {process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api
                </code>
                <p className="text-xs text-slate-400 mt-2">
                  Use Bearer token: <code className="bg-slate-200 dark:bg-slate-700 px-1 rounded">Authorization: Bearer sk-salesai-...</code>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
