"use client"

import React, { useState, useEffect } from 'react';
import { DraftLayout } from '@/components/DraftLayout';
import { DraftBoard } from '@/components/DraftBoard';
import { LayoutDashboard, TrendingUp, Clock, Loader2 } from "lucide-react";
import { useDraft } from '@/components/DraftProvider';
import Link from 'next/link';
import { useSearchParams, useParams } from 'next/navigation';

function PickTimer({ startTime }: { startTime: string | null }) {
  const [elapsed, setElapsed] = useState<string>("00:00");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!startTime) {
      setElapsed("00:00");
      return;
    }

    const update = () => {
      const start = new Date(startTime).getTime();
      const now = new Date().getTime();
      
      if (isNaN(start)) {
        setElapsed("--:--");
        return;
      }

      const diff = Math.max(0, Math.floor((now - start) / 1000));
      const minutes = Math.floor(diff / 60);
      const seconds = diff % 60;
      
      setElapsed(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  return (
    <div className="text-xl md:text-2xl font-black text-sky-700 font-mono tabular-nums leading-none whitespace-nowrap">
      {mounted ? elapsed : "00:00"}
    </div>
  );
}

export default function DraftBoardPage() {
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
          <p className="text-xs text-slate-500 font-mono uppercase tracking-widest whitespace-nowrap">Connecting to live draft board...</p>
        </div>
      </DraftLayout>
    );
  }

  const totalTeams = session.teams.length || 1;
  const currentPickIndex = session.currentPickIndex || 1;
  const totalRounds = session.config?.rounds || 10;
  const currentRound = Math.min(Math.ceil(currentPickIndex / totalTeams), totalRounds);
  const totalPicks = totalRounds * totalTeams;
  const isFinished = currentPickIndex > totalPicks;

  return (
    <DraftLayout>
      <div className="p-4 md:p-8 max-w-[1600px] mx-auto space-y-6">
        {/* Top Control & Metric Strip */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold text-sky-700 uppercase tracking-wider mb-1 flex items-center gap-1.5 whitespace-nowrap">
              {code ? (
                <Link href={`/draft/${draftId}?code=${code}`} className="hover:text-slate-900 transition-colors">My Picks</Link>
              ) : (
                <Link href="/" className="hover:text-slate-900 transition-colors">Drafts</Link>
              )}
              <span className="text-slate-300">/</span>
              <span>Live League Board</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-headline font-black text-slate-900 tracking-tight flex items-center gap-3">
              <LayoutDashboard className="w-6 h-6 text-sky-600 shrink-0" />
              <span>{session.title || "Live Draft Board"}</span>
            </h1>
            <p className="text-slate-500 text-xs mt-1">Real-time selection broadcast across all league owners.</p>
          </div>
          
          <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
            {/* Round Stat */}
            <div className="liquid-glass flex-1 md:min-w-[130px] p-3 rounded-xl border border-slate-200/90 text-center shadow-sm">
              <div className="text-lg md:text-xl font-black text-slate-900 font-mono tabular-nums leading-tight whitespace-nowrap">
                Round {currentRound} <span className="text-xs text-slate-400 font-normal">/ {totalRounds}</span>
              </div>
              <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mt-0.5 whitespace-nowrap">
                {isFinished ? "Completed" : "In Progress"}
              </div>
            </div>

            {/* Pick Timer */}
            {!isFinished && (
              <div className="liquid-glass flex-1 md:min-w-[130px] p-3 rounded-xl border border-slate-200/90 text-center shadow-sm">
                <PickTimer startTime={session.lastPickAt} />
                <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mt-0.5 flex items-center justify-center gap-1 whitespace-nowrap">
                  <Clock className="w-3 h-3 text-sky-600 shrink-0" />
                  <span>On Clock</span>
                </div>
              </div>
            )}

            {/* Format Info */}
            <div className="liquid-glass hidden sm:block md:min-w-[120px] p-3 rounded-xl border border-slate-200/90 text-center shadow-sm">
              <div className="text-lg md:text-xl font-black text-sky-700 leading-tight whitespace-nowrap">
                {session.config?.snake ? "Snake" : "Standard"}
              </div>
              <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mt-0.5 whitespace-nowrap">
                Ordering
              </div>
            </div>
          </div>
        </div>

        {/* The Flattened Liquid Glass Board */}
        <div className="liquid-glass rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
          <div className="p-3.5 md:p-4 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/70">
            <div className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
              <TrendingUp className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Full League Grid</span>
            </div>
            <div className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
              Pick {Math.min(currentPickIndex, totalPicks)} of {totalPicks}
            </div>
          </div>
          <DraftBoard />
        </div>
      </div>
    </DraftLayout>
  );
}
