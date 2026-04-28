'use client';

import { useState } from 'react';
import React from 'react';
import { Search, Bell, Menu, Moon, Sun, ChevronDown } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function Header({ title, subtitle, actions }: HeaderProps) {
  const { user } = useAuthStore();
  const { darkMode, toggleDarkMode, toggleSidebar } = useUiStore();
  const [notifOpen, setNotifOpen] = useState(false);

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center px-6 gap-4 flex-shrink-0">
      {/* Mobile menu toggle */}
      <button
        onClick={toggleSidebar}
        className="lg:hidden p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition"
      >
        <Menu className="w-5 h-5 text-slate-600 dark:text-slate-400" />
      </button>

      {/* Title */}
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-white truncate">{title}</h1>
        {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
      </div>

      {/* Actions slot */}
      {actions && <div className="flex items-center gap-2">{actions}</div>}

      {/* Search */}
      <div className="hidden md:flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-3 py-2 w-56">
        <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
        <input
          type="text"
          placeholder="Search..."
          className="bg-transparent text-sm text-slate-600 dark:text-slate-300 placeholder-slate-400 focus:outline-none w-full"
        />
      </div>

      {/* Dark mode toggle */}
      <button
        onClick={toggleDarkMode}
        className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition"
      >
        {darkMode ? (
          <Sun className="w-4 h-4 text-slate-400" />
        ) : (
          <Moon className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {/* Notifications */}
      <div className="relative">
        <button
          onClick={() => setNotifOpen(!notifOpen)}
          className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition relative"
        >
          <Bell className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
        </button>
        {notifOpen && (
          <div className="absolute right-0 top-full mt-1 w-72 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 z-50 py-2">
            <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</p>
            </div>
            <div className="px-4 py-3 space-y-3">
              {[
                { text: 'Sarah Chen replied to your message', time: '2m ago', dot: true },
                { text: 'Agent Alpha scored 3 new leads', time: '15m ago', dot: true },
                { text: 'Campaign "SaaS CEOs Q1" hit 75% usage', time: '1h ago', dot: false },
              ].map((n, i) => (
                <div key={i} className="flex items-start gap-3">
                  {n.dot && <span className="w-2 h-2 bg-primary-500 rounded-full mt-1.5 flex-shrink-0" />}
                  {!n.dot && <span className="w-2 h-2 flex-shrink-0" />}
                  <div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">{n.text}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{n.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* User */}
      <div className="flex items-center gap-2 cursor-pointer">
        <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center flex-shrink-0">
          {user?.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <span className="text-white text-xs font-bold">{initials}</span>
          )}
        </div>
        <div className="hidden md:block min-w-0">
          <p className="text-sm font-medium text-slate-900 dark:text-white truncate max-w-[100px]">
            {user?.name || 'User'}
          </p>
          <p className="text-[10px] text-slate-400 truncate">{user?.plan || 'PRO'} Plan</p>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block flex-shrink-0" />
      </div>
    </header>
  );
}
