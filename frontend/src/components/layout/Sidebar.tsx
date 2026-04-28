'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Shield,
  LayoutDashboard,
  Users,
  CalendarCheck,
  MessageSquare,
  BarChart2,
  Settings,
  HelpCircle,
  LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/leads', label: 'Prospects', icon: Users },
  { href: '/routine', label: 'Routine du jour', icon: CalendarCheck },
  { href: '/inbox', label: 'Messages', icon: MessageSquare },
  { href: '/analytics', label: 'Analytics', icon: BarChart2 },
  { href: '/settings', label: 'Paramètres', icon: Settings },
];

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const messagesUsed = 8500;
  const messagesTotal = 10000;
  const usagePct = Math.round((messagesUsed / messagesTotal) * 100);

  return (
    <aside
      className={cn(
        'w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-full',
        className
      )}
    >
      {/* Logo */}
      <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold text-slate-900 dark:text-white text-sm leading-none">Reach</div>
            <div className="text-[10px] text-slate-400 mt-0.5">DevSecOps Prospecting</div>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded text-sm font-medium transition-all',
                active
                  ? 'bg-primary-50 text-primary-600 dark:bg-slate-800 dark:text-primary-400'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
              )}
            >
              <Icon className={cn('w-4 h-4 flex-shrink-0', active && 'text-primary-500')} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom section */}
      <div className="px-3 pb-4 border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1">
        <Link
          href="/help"
          className="flex items-center gap-3 px-3 py-2 rounded text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:hover:bg-slate-800 dark:text-slate-400 transition"
        >
          <HelpCircle className="w-4 h-4" />
          Help Center
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:hover:bg-slate-800 dark:text-slate-400 transition"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>

        {/* Usage meter */}
        <div className="mt-3 px-1">
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {user?.plan || 'PRO'} Plan
              </span>
              <span className="text-[10px] text-slate-400">{usagePct}%</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 mb-1.5">
              <div
                className="bg-primary-500 h-1.5 rounded-full transition-all"
                style={{ width: `${usagePct}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400">
              {messagesUsed.toLocaleString()} / {messagesTotal.toLocaleString()} messages
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
