import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  const d = new Date(date);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRelativeTime(date: string | Date): string {
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(date);
}

export function getScoreColor(score: number): string {
  if (score >= 90) return 'text-emerald-600 bg-emerald-50';
  if (score >= 80) return 'text-primary-600 bg-primary-50';
  if (score >= 70) return 'text-amber-600 bg-amber-50';
  return 'text-slate-600 bg-slate-100';
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    NEW: 'text-slate-600 bg-slate-100',
    CONTACTED: 'text-blue-600 bg-blue-50',
    IN_DISCUSSION: 'text-primary-600 bg-primary-50',
    CONVERTED: 'text-emerald-600 bg-emerald-50',
    ACTIVE: 'text-emerald-600 bg-emerald-50',
    PAUSED: 'text-amber-600 bg-amber-50',
    DRAFT: 'text-slate-600 bg-slate-100',
    REPLIED: 'text-emerald-600 bg-emerald-50',
    FOLLOW_UP: 'text-amber-600 bg-amber-50',
    READ: 'text-blue-600 bg-blue-50',
    NONE: 'text-slate-600 bg-slate-100',
  };
  return colors[status] || 'text-slate-600 bg-slate-100';
}

export function getNodeColor(type: string): string {
  const colors: Record<string, string> = {
    TRIGGER: 'border-primary-500 bg-primary-50 text-primary-700',
    CONDITION: 'border-amber-500 bg-amber-50 text-amber-700',
    ACTION: 'border-emerald-500 bg-emerald-50 text-emerald-700',
    DELAY: 'border-slate-400 bg-slate-50 text-slate-700',
  };
  return colors[type] || 'border-slate-300 bg-white text-slate-700';
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen) + '...';
}
