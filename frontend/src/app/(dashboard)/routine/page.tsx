'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Copy, Linkedin, CheckCircle, Clock, UserCheck,
  Send, RefreshCw, UserPlus, MessageSquare,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';

export default function RoutinePage() {
  const qc = useQueryClient();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedMsg, setExpandedMsg] = useState<string | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery<{
    toConnect: { lead: any; note: string }[];
    toMessage: { lead: any; message: string; conversationId: string | null }[];
  }>({
    queryKey: ['routine'],
    queryFn: () => api.get('/leads/routine').then((r) => r.data),
    staleTime: 120_000,
  });

  const connectionSent = useMutation({
    mutationFn: (leadId: string) => api.post(`/leads/${leadId}/connection-sent`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['routine'] });
      toast.success('Demande marquée comme envoyée');
    },
  });

  const markAccepted = useMutation({
    mutationFn: ({ leadId, message }: { leadId: string; message: string }) =>
      api.post(`/leads/${leadId}/accepted`, { message }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['routine'] });
      qc.invalidateQueries({ queryKey: ['user-stats'] });
      toast.success('Message envoyé — lead contacté !');
    },
  });

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copié !');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toConnect = data?.toConnect ?? [];
  const toMessage = data?.toMessage ?? [];

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Routine du jour"
        subtitle="Envoyez vos demandes de connexion, puis vos messages aux personnes qui ont accepté"
        actions={
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition"
          >
            <RefreshCw className={cn('w-4 h-4', isFetching && 'animate-spin')} />
            Actualiser
          </button>
        }
      />

      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64 text-slate-400 text-sm">
            Génération des messages en cours…
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* COLONNE GAUCHE — Demandes à envoyer */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900 text-sm">Demandes à envoyer</h2>
                  <p className="text-xs text-slate-400">{toConnect.length} lead{toConnect.length !== 1 ? 's' : ''} en attente</p>
                </div>
              </div>

              {toConnect.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-slate-400 text-sm">
                  <UserPlus className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Aucun nouveau lead à contacter.<br />
                  <a href="/leads" className="text-primary-500 hover:underline mt-1 inline-block">Importer des leads →</a>
                </div>
              ) : (
                <div className="space-y-3">
                  {toConnect.map(({ lead, note }) => (
                    <div key={lead.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                      {/* Lead header */}
                      <div className="flex items-start gap-3 mb-3">
                        <img src={lead.avatar} alt={lead.name} className="w-9 h-9 rounded-full flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-slate-900 text-sm truncate">{lead.name}</div>
                          <div className="text-xs text-slate-500 truncate">{lead.title} · {lead.company}</div>
                        </div>
                        <span className="text-xs font-medium bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full flex-shrink-0">
                          Score {lead.aiScore}
                        </span>
                      </div>

                      {/* Note de connexion */}
                      <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-700 leading-relaxed mb-3">
                        {note}
                        <div className="text-[10px] text-slate-400 mt-1">
                          {note.length} / 300 caractères
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2">
                        <button
                          onClick={() => copyText(`note-${lead.id}`, note)}
                          className={cn(
                            'flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition',
                            copiedId === `note-${lead.id}`
                              ? 'bg-green-50 text-green-600 border border-green-200'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          )}
                        >
                          {copiedId === `note-${lead.id}` ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          Copier la note
                        </button>

                        {lead.linkedinUrl && (
                          <a
                            href={lead.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0A66C2] text-white hover:bg-[#0958A8] transition"
                          >
                            <Linkedin className="w-3.5 h-3.5" />
                            Ouvrir
                          </a>
                        )}

                        <button
                          onClick={() => connectionSent.mutate(lead.id)}
                          disabled={connectionSent.isPending}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-primary-500 text-white hover:bg-primary-600 transition disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Envoyée
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* COLONNE DROITE — Ont accepté */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <UserCheck className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900 text-sm">Ont accepté — envoyer le message</h2>
                  <p className="text-xs text-slate-400">{toMessage.length} connexion{toMessage.length !== 1 ? 's' : ''} acceptée{toMessage.length !== 1 ? 's' : ''}</p>
                </div>
              </div>

              {toMessage.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-slate-400 text-sm">
                  <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  En attente d'acceptations.<br />
                  <span className="text-xs">Les leads qui acceptent votre demande apparaîtront ici.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {toMessage.map(({ lead, message }) => {
                    const isExpanded = expandedMsg === lead.id;
                    return (
                      <div key={lead.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                        {/* Lead header */}
                        <div className="flex items-start gap-3 mb-3">
                          <img src={lead.avatar} alt={lead.name} className="w-9 h-9 rounded-full flex-shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-slate-900 text-sm truncate">{lead.name}</div>
                            <div className="text-xs text-slate-500 truncate">{lead.title} · {lead.company}</div>
                          </div>
                          <span className="text-xs font-medium bg-green-50 text-green-600 px-2 py-0.5 rounded-full flex-shrink-0">
                            A accepté
                          </span>
                        </div>

                        {/* Message complet */}
                        <div
                          className="bg-slate-50 rounded-lg p-3 text-xs text-slate-700 leading-relaxed mb-3 cursor-pointer"
                          onClick={() => setExpandedMsg(isExpanded ? null : lead.id)}
                        >
                          <div className={cn('whitespace-pre-wrap', !isExpanded && 'line-clamp-3')}>
                            {message}
                          </div>
                          <button className="text-primary-500 mt-1 text-[10px] hover:underline">
                            {isExpanded ? 'Réduire' : 'Voir tout'}
                          </button>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2">
                          <button
                            onClick={() => copyText(`msg-${lead.id}`, message)}
                            className={cn(
                              'flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition',
                              copiedId === `msg-${lead.id}`
                                ? 'bg-green-50 text-green-600 border border-green-200'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            )}
                          >
                            {copiedId === `msg-${lead.id}` ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            Copier
                          </button>

                          {lead.linkedinUrl && (
                            <a
                              href={lead.linkedinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0A66C2] text-white hover:bg-[#0958A8] transition"
                            >
                              <Linkedin className="w-3.5 h-3.5" />
                              Ouvrir
                            </a>
                          )}

                          <button
                            onClick={() => markAccepted.mutate({ leadId: lead.id, message })}
                            disabled={markAccepted.isPending}
                            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-green-500 text-white hover:bg-green-600 transition disabled:opacity-50"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Envoyé
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
