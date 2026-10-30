"use client"

import React from 'react';
import { DraftLayout } from '@/components/DraftLayout';
import { PlayerTable } from '@/components/PlayerTable';
import { Users, Loader2 } from "lucide-react";
import { useDraft } from '@/components/DraftProvider';
import Link from 'next/link';
import { useSearchParams, useParams } from 'next/navigation';

export default function AvailablePoolPage() {
  const { session, isLoading, participantTeamId } = useDraft();
  const searchParams = useSearchParams();
  const params = useParams();
  const draftId = (params?.draftId as string) || session.id;
  const urlCode = searchParams.get('code');
  const participantTeam = session.teams.find(t => t.id === participantTeamId);
  const code = urlCode || participantTeam?.draftCode || '';
  
  if (isLoading && session.id === 'idle') {
    return (
      <DraftLayout>
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
          <p className="text-xs text-slate-500 font-mono uppercase tracking-widest whitespace-nowrap">Loading available pool...</p>
        </div>
      </DraftLayout>
    );
  }

  const availableCount = session.players.filter(p => !p.draftedBy).length;

  return (
    <DraftLayout>
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold text-sky-700 uppercase tracking-wider mb-1 flex items-center gap-1.5 whitespace-nowrap">
              {code ? (
                <Link href={`/draft/${draftId}?code=${code}`} className="hover:text-slate-900 transition-colors">My Picks</Link>
              ) : (
                <Link href="/" className="hover:text-slate-900 transition-colors">Drafts</Link>
              )}
              <span className="text-slate-300">/</span>
              <span>Asset Pool</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-headline font-black text-slate-900 tracking-tight flex items-center gap-3">
              <Users className="w-6 h-6 text-sky-600 shrink-0" />
              <span>Available Asset Pool</span>
            </h1>
            <p className="text-slate-500 text-xs mt-1">Real-time spectator inspection of remaining players and future rookie picks.</p>
          </div>
          
          <div className="liquid-glass px-5 py-3 rounded-xl border border-slate-200/90 text-center min-w-[140px] shadow-sm">
            <div className="text-2xl font-black text-sky-700 font-mono tabular-nums leading-none whitespace-nowrap">{availableCount}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mt-1 whitespace-nowrap">
              Assets Remaining
            </div>
          </div>
        </div>

        {/* Read-Only Asset Table */}
        <div className="liquid-glass rounded-2xl border border-slate-200/90 p-4 md:p-6 shadow-sm">
          <PlayerTable hideDrafted={true} />
        </div>

        <div className="text-center py-4 text-[11px] text-slate-400 font-mono">
          Live real-time spectator view · Changes sync instantly
        </div>
      </div>
    </DraftLayout>
  );
}
