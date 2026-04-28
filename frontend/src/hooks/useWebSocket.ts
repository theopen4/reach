'use client';

import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/store/authStore';
import { getSocket, disconnectSocket } from '@/lib/socket';
import toast from 'react-hot-toast';

export function useWebSocket() {
  const { token } = useAuthStore();
  const socketRef = useRef<ReturnType<typeof getSocket> | null>(null);

  useEffect(() => {
    if (!token) return;

    const socket = getSocket(token);
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[WS] Connected');
    });

    socket.on('disconnect', () => {
      console.log('[WS] Disconnected');
    });

    socket.on('new_message', (data: { conversationId: string; leadName: string; preview: string }) => {
      toast(`💬 ${data.leadName} replied: "${data.preview}"`, {
        duration: 5000,
        icon: '💬',
      });
    });

    socket.on('notification', (data: { type: string; title: string; message: string }) => {
      const icons: Record<string, string> = {
        success: '✅',
        info: 'ℹ️',
        warning: '⚠️',
        error: '❌',
      };
      toast(`${icons[data.type] || '🔔'} ${data.title}: ${data.message}`, {
        duration: 4000,
      });
    });

    socket.on('lead_scored', (data: { leadName: string; score: number }) => {
      toast(`🎯 ${data.leadName} scored ${data.score}/100`, { duration: 3000 });
    });

    socket.on('agent_update', (data: { agentName: string; action: string }) => {
      toast(`🤖 Agent ${data.agentName}: ${data.action}`, { duration: 3000 });
    });

    return () => {
      socket.off('new_message');
      socket.off('notification');
      socket.off('lead_scored');
      socket.off('agent_update');
    };
  }, [token]);

  return socketRef.current;
}
