'use client';

import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Send, Zap, RefreshCw, User, Linkedin, ExternalLink, Copy } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { formatRelativeTime, getScoreColor, cn } from '@/lib/utils';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import type { Conversation, Message } from '@/types';

export default function InboxPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [aiEnabled, setAiEnabled] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: conversations = [] } = useQuery<Conversation[]>({
    queryKey: ['conversations', search],
    queryFn: () => api.get('/conversations', { params: { search: search || undefined } }).then((r) => r.data),
  });

  const { data: activeConv } = useQuery<Conversation>({
    queryKey: ['conversation', selectedId],
    queryFn: () => api.get(`/conversations/${selectedId}`).then((r) => r.data),
    enabled: !!selectedId,
  });

  const sendMessage = useMutation({
    mutationFn: ({ content, isAiGenerated }: { content: string; isAiGenerated: boolean }) =>
      api.post(`/conversations/${selectedId}/messages`, { content, isAiGenerated }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['conversation', selectedId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      setMessageText('');
    },
    onError: () => toast.error('Failed to send message'),
  });

  const generateAi = useMutation({
    mutationFn: () => api.get(`/conversations/${selectedId}/ai-response`),
    onSuccess: (res) => {
      setMessageText(res.data.content);
    },
    onError: () => toast.error('Failed to generate AI response'),
  });

  const toggleAi = useMutation({
    mutationFn: () => api.patch(`/conversations/${selectedId}/ai-toggle`),
    onSuccess: (res) => {
      setAiEnabled(res.data.aiEnabled);
      qc.invalidateQueries({ queryKey: ['conversation', selectedId] });
    },
  });

  useEffect(() => {
    if (conversations.length > 0 && !selectedId) {
      setSelectedId(conversations[0].id);
    }
  }, [conversations, selectedId]);

  useEffect(() => {
    if (activeConv) {
      setAiEnabled(activeConv.aiEnabled);
    }
  }, [activeConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages]);

  const handleSend = () => {
    if (!messageText.trim() || !selectedId) return;
    sendMessage.mutate({ content: messageText, isAiGenerated: aiEnabled });
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Header title="Conversation Inbox" subtitle="AI-powered messaging" />

      <div className="flex-1 flex overflow-hidden">
        {/* Conversation List */}
        <div className="w-72 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => setSelectedId(conv.id)}
                className={cn(
                  'w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition',
                  selectedId === conv.id && 'bg-primary-50 dark:bg-slate-800'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {conv.lead.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={conv.lead.avatar} alt={conv.lead.name} className="w-9 h-9 object-cover" />
                    ) : (
                      <span className="text-primary-600 text-xs font-bold">
                        {conv.lead.name.split(' ').map((n) => n[0]).join('')}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {conv.lead.name}
                      </span>
                      <span className="text-[10px] text-slate-400 flex-shrink-0 ml-1">
                        {formatRelativeTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">{conv.lead.company}</p>
                    {conv.lastMessage && (
                      <p className="text-[10px] text-slate-500 truncate mt-0.5">{conv.lastMessage}</p>
                    )}
                    {conv.aiEnabled && (
                      <div className="flex items-center gap-1 mt-1">
                        <Zap className="w-2.5 h-2.5 text-primary-500" />
                        <span className="text-[9px] text-primary-500 font-medium">AI Active</span>
                      </div>
                    )}
                  </div>
                </div>
              </button>
            ))}
            {conversations.length === 0 && (
              <div className="text-center py-12">
                <p className="text-xs text-slate-400">No conversations yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Chat Window */}
        {activeConv ? (
          <div className="flex-1 flex flex-col min-w-0">
            {/* Chat Header */}
            <div className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center px-4 gap-3 flex-shrink-0">
              <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden">
                {activeConv.lead.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={activeConv.lead.avatar} alt="" className="w-8 h-8 object-cover" />
                ) : (
                  <User className="w-4 h-4 text-primary-500" />
                )}
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{activeConv.lead.name}</div>
                <div className="text-[10px] text-slate-400">{activeConv.lead.title} · {activeConv.lead.company}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">AI</span>
                <button
                  onClick={() => toggleAi.mutate()}
                  className={cn('w-9 h-5 rounded-full relative transition-colors', aiEnabled ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600')}
                >
                  <span className={cn('absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform', aiEnabled ? 'translate-x-4' : 'translate-x-0')} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-950">
              {(activeConv.messages || []).map((msg: Message) => (
                <div
                  key={msg.id}
                  className={cn('flex', msg.direction === 'SENT' ? 'justify-end' : 'justify-start')}
                >
                  <div className={cn('max-w-[70%]', msg.direction === 'RECEIVED' && 'flex items-end gap-2')}>
                    {msg.direction === 'RECEIVED' && (
                      <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 overflow-hidden mb-1">
                        {activeConv.lead.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={activeConv.lead.avatar} alt="" className="w-7 h-7 object-cover" />
                        ) : (
                          <User className="w-3.5 h-3.5 text-primary-500" />
                        )}
                      </div>
                    )}
                    <div>
                      <div
                        className={cn(
                          'px-4 py-2.5 rounded-2xl text-sm leading-relaxed',
                          msg.direction === 'SENT'
                            ? 'bg-primary-500 text-white rounded-tr-sm'
                            : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-tl-sm'
                        )}
                      >
                        {msg.content}
                      </div>
                      <div className={cn('flex items-center gap-1 mt-1', msg.direction === 'SENT' ? 'justify-end' : 'justify-start')}>
                        {msg.isAiGenerated && (
                          <div className="flex items-center gap-0.5">
                            <Zap className="w-2.5 h-2.5 text-primary-400" />
                            <span className="text-[9px] text-primary-400">AI</span>
                          </div>
                        )}
                        <span className="text-[9px] text-slate-400">{formatRelativeTime(msg.createdAt)}</span>
                        {msg.direction === 'SENT' && (
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(msg.content);
                              toast.success('Copié !');
                            }}
                            className="p-0.5 text-slate-300 hover:text-slate-500 transition"
                            title="Copier le message"
                          >
                            <Copy className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Compose */}
            <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex-shrink-0">
              {aiEnabled && (
                <div className="flex items-center gap-2 mb-2 px-1">
                  <Zap className="w-3 h-3 text-primary-500" />
                  <span className="text-[10px] text-primary-600 font-medium">AI Copilot Active</span>
                  <button
                    onClick={() => generateAi.mutate()}
                    disabled={generateAi.isPending}
                    className="ml-auto flex items-center gap-1 text-[10px] text-slate-500 hover:text-primary-500 transition"
                  >
                    <RefreshCw className={cn('w-3 h-3', generateAi.isPending && 'animate-spin')} />
                    Suggest response
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a message... (Enter to send)"
                  rows={2}
                  className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
                <button
                  onClick={handleSend}
                  disabled={!messageText.trim() || sendMessage.isPending}
                  className="p-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded transition disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-slate-50 dark:bg-slate-950">
            <div className="text-center">
              <div className="w-12 h-12 bg-slate-200 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3">
                <Send className="w-6 h-6 text-slate-400" />
              </div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Select a conversation</p>
              <p className="text-xs text-slate-400 mt-1">Choose from the list to start messaging</p>
            </div>
          </div>
        )}

        {/* Lead Info Panel */}
        {activeConv && (
          <div className="w-64 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto flex-shrink-0">
            <div className="p-4">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">
                Lead Profile
              </h3>

              <div className="text-center mb-4">
                <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center mx-auto mb-2 overflow-hidden">
                  {activeConv.lead.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={activeConv.lead.avatar} alt="" className="w-14 h-14 object-cover" />
                  ) : (
                    <User className="w-6 h-6 text-primary-500" />
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{activeConv.lead.name}</div>
                <div className="text-[10px] text-slate-400">{activeConv.lead.title}</div>
                <div className="text-[10px] text-slate-400">{activeConv.lead.company}</div>
              </div>

              {/* Score */}
              <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 mb-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] text-slate-500">AI Score</span>
                  <span className={cn('text-xs font-bold px-1.5 py-0.5 rounded-full', getScoreColor(activeConv.lead.aiScore))}>
                    {activeConv.lead.aiScore}
                  </span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1">
                  <div className="bg-primary-500 h-1 rounded-full" style={{ width: `${activeConv.lead.aiScore}%` }} />
                </div>
              </div>

              {/* Details */}
              <div className="space-y-2 mb-4">
                {[
                  { label: 'Industry', value: activeConv.lead.industry },
                  { label: 'Company Size', value: activeConv.lead.companySize },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between text-xs">
                    <span className="text-slate-400">{label}</span>
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{value}</span>
                  </div>
                ))}
              </div>

              {/* Links */}
              {activeConv.lead.linkedinUrl && (
                <a
                  href={activeConv.lead.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-[#0077b5] hover:underline mb-2"
                >
                  <Linkedin className="w-3.5 h-3.5" />
                  LinkedIn Profile
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}

              {/* AI Context */}
              <div className="mt-3 bg-primary-50 dark:bg-slate-800 rounded-lg p-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <Zap className="w-3 h-3 text-primary-500" />
                  <span className="text-[10px] font-semibold text-primary-700 dark:text-primary-400">AI Context</span>
                </div>
                <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activeConv.lead.name.split(' ')[0]} is a {activeConv.lead.title} at {activeConv.lead.company}
                  in the {activeConv.lead.industry} space. AI score of {activeConv.lead.aiScore} indicates high
                  conversion potential.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
