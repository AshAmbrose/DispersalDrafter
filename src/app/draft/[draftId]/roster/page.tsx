"use client"

import React, { Suspense, useEffect, useState, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDraft } from '@/components/DraftProvider';
import { DraftLayout } from '@/components/DraftLayout';
import { ClipboardList, Loader2, Info, Star, Archive, CalendarDays, User, Lock, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { Position, Player, RosterRequirements, DEFAULT_ROSTER_REQUIREMENTS } from '@/lib/types';

const getPositionStyle = (pos: Position) => {
  switch (pos) {
    case 'QB': return 'text-sky-700 bg-sky-50 border-sky-200';
    case 'RB': return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    case 'WR': return 'text-amber-800 bg-amber-50 border-amber-200';
    case 'TE': return 'text-violet-700 bg-violet-50 border-violet-200';
    case 'DEF': return 'text-rose-700 bg-rose-50 border-rose-200';
    case 'PICK': return 'text-orange-800 bg-orange-50 border-orange-200';
    default: return 'text-slate-700 bg-slate-50 border-slate-200';
  }
};

interface RosterSlot {
  id: string;
  label: string;
  allowed: Position[];
  player: Player | null;
}

const generateRosterSlots = (starters: RosterRequirements['starters']): RosterSlot[] => {
  const slots: RosterSlot[] = [];
  
  for (let i = 0; i < (starters.qb || 0); i++) {
    slots.push({ id: `qb-${i + 1}`, label: starters.qb > 1 ? `QB ${i + 1}` : 'QB', allowed: ['QB'], player: null });
  }
  for (let i = 0; i < (starters.rb || 0); i++) {
    slots.push({ id: `rb-${i + 1}`, label: starters.rb > 1 ? `RB ${i + 1}` : 'RB', allowed: ['RB'], player: null });
  }
  for (let i = 0; i < (starters.wr || 0); i++) {
    slots.push({ id: `wr-${i + 1}`, label: starters.wr > 1 ? `WR ${i + 1}` : 'WR', allowed: ['WR'], player: null });
  }
  for (let i = 0; i < (starters.te || 0); i++) {
    slots.push({ id: `te-${i + 1}`, label: starters.te > 1 ? `TE ${i + 1}` : 'TE', allowed: ['TE'], player: null });
  }
  for (let i = 0; i < (starters.flex || 0); i++) {
    slots.push({ 
      id: `flex-${i + 1}`, 
      label: starters.flex > 1 ? `FLEX ${i + 1} (RB/WR/TE)` : 'FLEX (RB/WR/TE)', 
      allowed: ['RB', 'WR', 'TE'], 
      player: null 
    });
  }
  for (let i = 0; i < (starters.superflex || 0); i++) {
    slots.push({ 
      id: `sf-${i + 1}`, 
      label: starters.superflex > 1 ? `SUPERFLEX ${i + 1}` : 'SUPERFLEX (QB/RB/WR/TE)', 
      allowed: ['QB', 'RB', 'WR', 'TE'], 
      player: null 
    });
  }
  for (let i = 0; i < (starters.def || 0); i++) {
    slots.push({ id: `def-${i + 1}`, label: starters.def > 1 ? `DEF ${i + 1}` : 'DEF', allowed: ['DEF'], player: null });
  }

  return slots;
};

function BenchTable({ title, icon: Icon, assets, emptyMessage }: { title: string, icon: any, assets: Player[], emptyMessage: string }) {
  return (
    <div className="liquid-glass rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
      <div className="p-3.5 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/70">
        <div className="text-xs font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide whitespace-nowrap">
          <Icon className="w-4 h-4 text-sky-600 shrink-0" />
          <span>{title}</span>
        </div>
        <span className="font-mono text-xs font-bold text-sky-700 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 tabular-nums whitespace-nowrap shrink-0">
          {assets.length} Assets
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200/70 text-[10px] uppercase font-bold text-slate-500 bg-slate-50/50">
              <th className="py-2 px-3 w-16 whitespace-nowrap">Pos</th>
              <th className="py-2 px-3 whitespace-nowrap">Player</th>
              <th className="py-2 px-3 text-right pr-4 whitespace-nowrap">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {assets.map((player) => (
              <tr key={player.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2 px-3 whitespace-nowrap">
                  <span className={cn("text-[9px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0", getPositionStyle(player.position))}>
                    {player.position}
                  </span>
                </td>
                <td className="py-2 px-3">
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">{player.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap">Pick #{player.pickNumber}</span>
                  </div>
                </td>
                <td className="py-2 px-3 text-right pr-4 whitespace-nowrap">
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-[11px] font-semibold text-slate-700 whitespace-nowrap">Rank #{player.rank}</span>
                    <span className="text-[10px] text-slate-400 whitespace-nowrap">Age {player.age || 'N/A'}</span>
                  </div>
                </td>
              </tr>
            ))}
            {assets.length === 0 && (
              <tr>
                <td colSpan={3} className="text-center py-8 text-slate-400 text-xs italic">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FuturePicksTable({ title, icon: Icon, assets, emptyMessage }: { title: string, icon: any, assets: Player[], emptyMessage: string }) {
  return (
    <div className="liquid-glass rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
      <div className="p-3.5 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/70">
        <div className="text-xs font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide whitespace-nowrap">
          <Icon className="w-4 h-4 text-sky-600 shrink-0" />
          <span>{title}</span>
        </div>
        <span className="font-mono text-xs font-bold text-sky-700 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 tabular-nums whitespace-nowrap shrink-0">
          {assets.length} Picks
        </span>
      </div>
      <div className="divide-y divide-slate-100">
        {assets.map((player) => (
          <div key={player.id} className="p-3 flex items-center justify-between hover:bg-slate-50/70 transition-colors text-xs">
            <span className="font-semibold text-slate-900 uppercase tracking-tight whitespace-nowrap">{player.name}</span>
            <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">Pick #{player.pickNumber || 'N/A'}</span>
          </div>
        ))}
        {assets.length === 0 && (
          <div className="text-center py-8 text-slate-400 text-xs italic">
            {emptyMessage}
          </div>
        )}
      </div>
    </div>
  );
}

function StartersTable({ slots }: { slots: RosterSlot[] }) {
  return (
    <div className="liquid-glass rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
      <div className="p-3.5 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/70">
        <div className="text-xs font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide whitespace-nowrap">
          <Star className="w-4 h-4 text-sky-600 shrink-0" />
          <span>Starting Roster</span>
        </div>
        <span className="font-mono text-xs font-bold text-sky-700 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 tabular-nums whitespace-nowrap shrink-0">
          {slots.filter(s => s.player).length}/{slots.length} Filled
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200/70 text-[10px] uppercase font-bold text-slate-500 bg-slate-50/50">
              <th className="py-2 px-3 w-28 whitespace-nowrap">Slot</th>
              <th className="py-2 px-3 whitespace-nowrap">Player</th>
              <th className="py-2 px-3 text-right pr-4 whitespace-nowrap">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {slots.map((slot, index) => (
              <tr key={`${slot.id}-${index}`} className={cn("hover:bg-slate-50/70 transition-colors", !slot.player && "opacity-50")}>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <div className="flex flex-col">
                    <span className="font-mono font-bold text-xs text-sky-800 uppercase tracking-tight whitespace-nowrap">
                      {slot.label}
                    </span>
                    {!slot.player && (
                      <span className="text-[9px] text-slate-400 font-mono whitespace-nowrap">Empty Slot</span>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-3">
                  {slot.player ? (
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-900 whitespace-nowrap">{slot.player.name}</span>
                      <div className="flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                        <span className={cn("text-[9px] font-mono px-1 py-0.2 rounded border whitespace-nowrap shrink-0", getPositionStyle(slot.player.position))}>
                          {slot.player.position}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap">Pick #{slot.player.pickNumber}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-slate-400 italic text-xs whitespace-nowrap">
                      <User className="w-3 h-3 shrink-0" />
                      <span>Awaiting {slot.label}</span>
                    </div>
                  )}
                </td>
                <td className="py-2.5 px-3 text-right pr-4 whitespace-nowrap">
                  {slot.player ? (
                    <div className="flex flex-col items-end">
                      <span className="font-mono text-[11px] font-semibold text-slate-700 whitespace-nowrap">Rank #{slot.player.rank}</span>
                      <span className="text-[10px] text-slate-400 whitespace-nowrap">Age {slot.player.age || 'N/A'}</span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider whitespace-nowrap">Needed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RosterContent() {
  const searchParams = useSearchParams();
  const draftCode = searchParams.get('code') || '';
  const { session, isLoading, participantTeamId, claimTeam } = useDraft();
  
  const [mounted, setMounted] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const claimRequestedRef = useRef<string | null>(null);
  
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !draftCode || isLoading || isClaiming) return;
    
    const urlTeam = session.teams.find(t => t.draftCode === draftCode);
    if (urlTeam && participantTeamId !== urlTeam.id && claimRequestedRef.current !== draftCode) {
      setIsClaiming(true);
      claimRequestedRef.current = draftCode;
      claimTeam(draftCode)
        .catch((err) => {
          console.error("Failed to claim team from roster code:", err);
        })
        .finally(() => {
          setIsClaiming(false);
        });
    }
  }, [mounted, draftCode, participantTeamId, isLoading, isClaiming, claimTeam, session.teams]);

  const activeTeamId = useMemo(() => {
    return session.teams.find(t => t.draftCode === draftCode)?.id || participantTeamId;
  }, [session.teams, draftCode, participantTeamId]);

  const currentTeam = useMemo(() => {
    return session.teams.find(t => t.id === activeTeamId);
  }, [session.teams, activeTeamId]);
  
  const myAssets = useMemo(() => {
    return (session.players || [])
      .filter(p => p.draftedBy === currentTeam?.id)
      .sort((a, b) => a.rank - b.rank);
  }, [session.players, currentTeam?.id]);

  const rosterLogic = useMemo(() => {
    const players = myAssets.filter(a => a.position !== 'PICK');
    const picks = myAssets.filter(a => a.position === 'PICK');

    const getRoundFromPickName = (name: string) => {
      const match = name.match(/(\d+)(st|nd|rd|th|\.)/i);
      return match ? parseInt(match[1]) : 999;
    };

    const sortFuturePicks = (a: Player, b: Player) => {
      const roundA = getRoundFromPickName(a.name);
      const roundB = getRoundFromPickName(b.name);
      if (roundA !== roundB) return roundA - roundB;
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.name.localeCompare(b.name);
    };

    const rosterReqs = session.config.rosterRequirements || DEFAULT_ROSTER_REQUIREMENTS;
    const initialSlots: RosterSlot[] = generateRosterSlots(rosterReqs.starters);

    const unassigned = [...players];
    const filledSlots = JSON.parse(JSON.stringify(initialSlots));

    unassigned.forEach((player, pIdx) => {
      const bestSlotIndex = filledSlots.findIndex((s: any) => !s.player && s.allowed.includes(player.position) && s.allowed.length === 1);
      if (bestSlotIndex !== -1) {
        filledSlots[bestSlotIndex].player = player;
        unassigned[pIdx] = null as any;
      }
    });

    unassigned.filter(p => p !== null).forEach((player) => {
      const flexSlotIndex = filledSlots.findIndex((s: any) => !s.player && s.allowed.includes(player.position));
      if (flexSlotIndex !== -1) {
        filledSlots[flexSlotIndex].player = player;
        const actualIdx = unassigned.indexOf(player);
        if (actualIdx !== -1) unassigned[actualIdx] = null as any;
      }
    });

    return {
      starters: filledSlots,
      bench: unassigned.filter(p => p !== null).sort((a, b) => (a.pickNumber || 0) - (b.pickNumber || 0)),
      totalPlayers: players.length,
      picks2026: picks.filter(p => p.age === 2026).sort(sortFuturePicks),
      picks2027: picks.filter(p => p.age === 2027).sort(sortFuturePicks),
      picks2028: picks.filter(p => p.age === 2028).sort(sortFuturePicks),
    };
  }, [myAssets, session.config.rosterRequirements]);

  if (!mounted || isLoading || (isClaiming && !currentTeam)) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
        <p className="font-semibold text-xs text-slate-500 uppercase tracking-widest whitespace-nowrap">Syncing your roster...</p>
      </div>
    );
  }

  if (!currentTeam && draftCode) {
    return (
      <div className="p-12 text-center">
        <Alert variant="destructive" className="max-w-md mx-auto liquid-glass border-rose-300 text-rose-800 bg-rose-50/80 shadow-sm">
          <AlertTitle className="whitespace-nowrap">Invalid Roster Link</AlertTitle>
          <AlertDescription>The code provided does not match any team in this draft.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const rosterReqs = session.config.rosterRequirements || DEFAULT_ROSTER_REQUIREMENTS;
  const starterCount = rosterLogic.starters.length;
  const totalRosterCap = starterCount + 18;
  const isFull = rosterLogic.totalPlayers >= totalRosterCap;

  // Position count calculations for this team
  const teamPosCounts: Record<string, number> = {};
  myAssets.forEach(a => {
    teamPosCounts[a.position] = (teamPosCounts[a.position] || 0) + 1;
  });

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div className="liquid-glass rounded-2xl p-6 border border-slate-200/90 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 border border-sky-400/40 flex items-center justify-center text-white shadow-md shrink-0">
            <ClipboardList className="w-8 h-8 shrink-0" />
          </div>
          <div>
            <div className="text-[10px] font-bold text-sky-700 uppercase tracking-widest mb-1 whitespace-nowrap">TEAM ROSTER ALLOCATION</div>
            <h1 className="text-2xl md:text-3xl font-headline font-black text-slate-900 uppercase leading-tight whitespace-nowrap">
              {currentTeam ? currentTeam.name : "SPECTATOR"}
            </h1>
          </div>
        </div>

        <div className="liquid-glass p-3 rounded-xl border border-slate-200/90 flex items-center gap-5 shadow-sm">
          <div className="text-center px-3">
            <div className={cn("text-xl font-black font-mono tabular-nums whitespace-nowrap", isFull ? "text-rose-600" : "text-sky-700")}>
              {rosterLogic.totalPlayers}/{totalRosterCap}
            </div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap">
              Players {isFull && <Lock className="w-2.5 h-2.5 shrink-0" />}
            </div>
          </div>
          <div className="w-px h-8 bg-slate-200 shrink-0" />
          <div className="text-center px-3">
            <div className="text-xl font-black text-slate-900 font-mono tabular-nums whitespace-nowrap">
              {rosterLogic.picks2026.length + rosterLogic.picks2027.length + rosterLogic.picks2028.length}
            </div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Picks</div>
          </div>
        </div>
      </div>

      {/* Positional Requirements & Limits Card */}
      <div className="liquid-glass rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
              Configured Lineup Requirements & Position Limits
            </span>
          </div>
          <span className="text-[11px] font-mono font-semibold text-slate-500">
            {starterCount} Starters Required • Max {totalRosterCap} Players
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {(['QB', 'RB', 'WR', 'TE', 'DEF', 'PICK'] as Position[]).map((pos) => {
            const posKey = pos.toLowerCase() as keyof typeof rosterReqs.maxPerPosition;
            const maxVal = rosterReqs.maxPerPosition?.[posKey];
            const count = teamPosCounts[pos] || 0;
            const isMaxed = maxVal !== null && maxVal !== undefined && maxVal > 0 && count >= maxVal;

            let startersLabel = '';
            if (pos === 'QB') startersLabel = `${rosterReqs.starters.qb} QB`;
            else if (pos === 'RB') startersLabel = `${rosterReqs.starters.rb} RB`;
            else if (pos === 'WR') startersLabel = `${rosterReqs.starters.wr} WR`;
            else if (pos === 'TE') startersLabel = `${rosterReqs.starters.te} TE`;
            else if (pos === 'DEF') startersLabel = `${rosterReqs.starters.def} DEF`;
            else if (pos === 'PICK') startersLabel = 'Future Assets';

            return (
              <div 
                key={pos} 
                className={cn(
                  "p-2.5 rounded-xl border flex flex-col justify-between transition-all shadow-xs",
                  isMaxed 
                    ? "bg-rose-50/80 border-rose-200 text-rose-900" 
                    : "bg-white/80 border-slate-200/90 text-slate-800"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0", getPositionStyle(pos))}>
                    {pos}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {startersLabel}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-xs text-slate-500 font-medium">Drafted:</span>
                  <span className={cn("text-xs font-mono font-bold tabular-nums", isMaxed ? "text-rose-700" : "text-slate-900")}>
                    {count} / {maxVal ?? '∞'}
                  </span>
                </div>
                {isMaxed && (
                  <span className="text-[9px] font-semibold text-rose-600 mt-1 uppercase tracking-tight">
                    Cap Reached
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <StartersTable slots={rosterLogic.starters} />
          <BenchTable 
            title="Bench" 
            icon={Archive} 
            assets={rosterLogic.bench} 
            emptyMessage="No bench assets drafted yet." 
          />
        </div>

        <div className="space-y-6">
          <FuturePicksTable 
            title="2026 Future Picks" 
            icon={CalendarDays} 
            assets={rosterLogic.picks2026} 
            emptyMessage="No 2026 picks acquired." 
          />
          <FuturePicksTable 
            title="2027 Future Picks" 
            icon={CalendarDays} 
            assets={rosterLogic.picks2027} 
            emptyMessage="No 2027 picks acquired." 
          />
          <FuturePicksTable 
            title="2028 Future Picks" 
            icon={CalendarDays} 
            assets={rosterLogic.picks2028} 
            emptyMessage="No 2028 picks acquired." 
          />
        </div>
      </div>

      <div className="flex items-start gap-3 p-4 liquid-glass rounded-2xl border border-slate-200/90 shadow-sm">
        <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 font-medium leading-relaxed">
          Starting lineup is automatically populated based on your highest-ranked eligible players to fill the commissioner&apos;s configured {starterCount} starting slots. Up to 18 bench players are permitted ({totalRosterCap} total roster spots). Future draft picks do not count against this roster cap. Positional maximum caps prevent drafting beyond league limits.
        </p>
      </div>
    </div>
  );
}

export default function RosterPage() {
  return (
    <DraftLayout>
      <Suspense fallback={<div className="p-12 text-center text-slate-400 flex flex-col items-center gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-sky-600" />
        Loading roster...
      </div>}>
        <RosterContent />
      </Suspense>
    </DraftLayout>
  );
}
