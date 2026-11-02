"use client"

import React, { Suspense, useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDraft } from '@/components/DraftProvider';
import { DraftLayout } from '@/components/DraftLayout';
import { PlayerTable } from '@/components/PlayerTable';
import { User, ListChecks, History, Lock, Unlock, Loader2 } from "lucide-react";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

function DraftContent() {
  const searchParams = useSearchParams();
  const draftCode = searchParams.get('code') || '';
  const { session, getCurrentDraftingTeamId, isLoading, participantTeamId, claimTeam } = useDraft();
  
  const [mounted, setMounted] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);

  const claimedCodeRef = useRef<string>('');

  const normalizedCode = (draftCode || '').trim().toUpperCase();

  // Sync the participant record once if the URL code implies a different team than currently stored
  useEffect(() => {
    if (!mounted || !normalizedCode || isLoading || session.teams.length === 0) return;
    if (claimedCodeRef.current === normalizedCode) return;

    const urlTeam = session.teams.find(t => (t.draftCode || '').trim().toUpperCase() === normalizedCode);
    if (urlTeam && participantTeamId !== urlTeam.id) {
      claimedCodeRef.current = normalizedCode;
      setIsClaiming(true);
      claimTeam(normalizedCode)
        .catch((err) => {
          console.error("Failed to claim team from draft code:", err);
          claimedCodeRef.current = '';
        })
        .finally(() => {
          setIsClaiming(false);
        });
    }
  }, [mounted, normalizedCode, participantTeamId, isLoading, claimTeam, session.teams]);

  // Determine which team to show. Priority: URL Code > Stored Participant ID
  const urlTeam = session.teams.find(t => (t.draftCode || '').trim().toUpperCase() === normalizedCode);
  const activeTeamId = urlTeam ? urlTeam.id : participantTeamId;
  const currentTeam = session.teams.find(t => t.id === activeTeamId);
  
  const myPicks = session.players.filter(p => p.draftedBy === currentTeam?.id);
  const draftingNowId = getCurrentDraftingTeamId();
  const isMyTurn = currentTeam?.id === draftingNowId;

  if (!mounted || isLoading || session.teams.length === 0 || (isClaiming && !currentTeam)) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
        <p className="font-semibold text-xs text-slate-500 uppercase tracking-widest whitespace-nowrap">
          {!mounted ? "Preparing draft board..." : isClaiming ? "Claiming your team slot..." : "Syncing draft session..."}
        </p>
      </div>
    );
  }

  if (!currentTeam && normalizedCode) {
    return (
      <div className="p-12 text-center">
        <Alert variant="destructive" className="max-w-md mx-auto liquid-glass border-rose-300 text-rose-800 bg-rose-50/80 shadow-sm">
          <AlertTitle className="whitespace-nowrap">Invalid Draft Link</AlertTitle>
          <AlertDescription>The code you provided does not match any team in this draft.</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Team Status Card */}
      <div className="liquid-glass rounded-2xl p-6 border border-slate-200/90 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6 overflow-hidden relative">
        <div className="flex items-center gap-5 z-10">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 border border-sky-400/40 flex items-center justify-center text-white shadow-md shrink-0">
            <User className="w-8 h-8 shrink-0" />
          </div>
          <div>
            <div className="text-[10px] font-bold text-sky-700 uppercase tracking-widest mb-0.5 whitespace-nowrap">
              {participantTeamId === currentTeam?.id ? "AUTHORIZED OWNER" : "VIEWING ROSTER"}
            </div>
            <h1 className="text-2xl md:text-3xl font-headline font-black text-slate-900 uppercase leading-none whitespace-nowrap">
              {currentTeam ? currentTeam.name : "SPECTATOR"}
            </h1>
            <p className="text-xs font-medium mt-1">
              {isMyTurn ? (
                <span className="flex items-center gap-1.5 text-emerald-600 font-bold whitespace-nowrap">
                  <Unlock className="w-3.5 h-3.5 shrink-0" /> YOUR TURN TO PICK
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-slate-500 whitespace-nowrap">
                  <Lock className="w-3.5 h-3.5 shrink-0" /> {currentTeam ? "WAITING FOR PREVIOUS PICKS" : "OBSERVING DRAFT"}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 z-10 liquid-glass p-3 rounded-xl border border-slate-200/90 shadow-sm">
          <div className="text-center px-3">
            <div className="text-xl font-black text-slate-900 font-mono tabular-nums whitespace-nowrap">{myPicks.length}</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Selections</div>
          </div>
          <div className="w-px h-8 bg-slate-200 shrink-0" />
          <div className="text-center px-3">
            <div className="text-xl font-black text-sky-700 font-mono tabular-nums whitespace-nowrap">
              {Math.max(0, (session.config?.rounds || 10) - myPicks.length)}
            </div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Remaining</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 whitespace-nowrap">
              <ListChecks className="w-5 h-5 text-sky-600 shrink-0" />
              <span>Available Asset Pool</span>
            </h2>
          </div>
          <div className="liquid-glass rounded-2xl p-4 md:p-6 border border-slate-200/90 shadow-sm">
            <PlayerTable teamId={currentTeam?.id} />
          </div>
        </div>

        {/* Latest Selections Feed */}
        <div className="space-y-4">
          <div className="liquid-glass rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-xs whitespace-nowrap border-b border-slate-100 pb-2">
              <History className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Recent Picks</span>
            </div>
            <ScrollArea className="h-[460px] pr-2">
              <div className="space-y-2">
                {session.picks.slice().reverse().map((pick, idx) => {
                  const player = session.players.find(p => p.id === pick.playerId);
                  const team = session.teams.find(t => t.id === pick.teamId);
                  return (
                    <div key={idx} className="flex items-center gap-2.5 py-2 border-b border-slate-100 text-xs">
                      <div className="bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-mono font-bold w-6 h-6 rounded-md flex items-center justify-center shrink-0 whitespace-nowrap">
                        {pick.overall}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-xs text-slate-900 truncate whitespace-nowrap">{player?.name}</div>
                        <div className="text-[10px] text-slate-500 truncate whitespace-nowrap">
                          {team?.name} · {player?.position}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {session.picks.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-12 italic whitespace-nowrap">Waiting for first pick...</p>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DraftPage() {
  return (
    <DraftLayout>
      <Suspense fallback={<div className="p-12 text-center text-slate-400">Syncing draft session...</div>}>
        <DraftContent />
      </Suspense>
    </DraftLayout>
  );
}
