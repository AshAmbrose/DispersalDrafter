"use client"

/**
 * @file DraftBoard.tsx
 * @description Real-time live draft board component with 2D desktop matrix and mobile feed.
 * 
 * ### Features:
 * - **Snake / Linear Drafting Matrix**: Automatically reverses round column pick assignments on even rounds
 *   when `snake: true` is enabled.
 * - **Faded Position Tile Colors**: Every drafted player's rectangle tile displays a soft pastel tint
 *   corresponding to their position (QB: Sky, RB: Emerald, WR: Amber, TE: Violet, DEF: Rose, PICK: Orange),
 *   allowing instant visual identification of positional runs across the entire board.
 * - **On-the-Clock Visual Indicator**: Highlights the current turn with glowing borders and status tags.
 * - **Dual Layout**:
 *   - Desktop: Sticky header with team columns, fixed left round numbers, and horizontal scroll.
 *   - Mobile: Chronological, round-grouped linear feed optimized for handheld scrolling.
 */

import React from 'react';
import { useDraft } from './DraftProvider';
import { cn } from '@/lib/utils';
import { Position } from '@/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';

const getPositionTileStyle = (pos: Position) => {
  switch (pos) {
    case 'QB': 
      return 'bg-sky-100/60 hover:bg-sky-100/85 border-sky-200/80 text-sky-950';
    case 'RB': 
      return 'bg-emerald-100/60 hover:bg-emerald-100/85 border-emerald-200/80 text-emerald-950';
    case 'WR': 
      return 'bg-amber-100/60 hover:bg-amber-100/85 border-amber-200/80 text-amber-950';
    case 'TE': 
      return 'bg-violet-100/60 hover:bg-violet-100/85 border-violet-200/80 text-violet-950';
    case 'DEF': 
      return 'bg-rose-100/60 hover:bg-rose-100/85 border-rose-200/80 text-rose-950';
    case 'PICK': 
      return 'bg-orange-100/60 hover:bg-orange-100/85 border-orange-200/80 text-orange-950';
    default: 
      return 'bg-slate-100/60 hover:bg-slate-100/85 border-slate-200/80 text-slate-950';
  }
};

const getPositionBadgeStyle = (pos: Position) => {
  switch (pos) {
    case 'QB': return 'text-sky-800 bg-white/80 border-sky-300 shadow-2xs';
    case 'RB': return 'text-emerald-800 bg-white/80 border-emerald-300 shadow-2xs';
    case 'WR': return 'text-amber-900 bg-white/80 border-amber-300 shadow-2xs';
    case 'TE': return 'text-violet-800 bg-white/80 border-violet-300 shadow-2xs';
    case 'DEF': return 'text-rose-800 bg-white/80 border-rose-300 shadow-2xs';
    case 'PICK': return 'text-orange-900 bg-white/80 border-orange-300 shadow-2xs';
    default: return 'text-slate-700 bg-white/80 border-slate-300 shadow-2xs';
  }
};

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

export const DraftBoard: React.FC = () => {
  const { session } = useDraft();
  
  const rounds = Array.from({ length: session.config?.rounds || 10 }, (_, i) => i + 1);
  const teams = [...session.teams].sort((a, b) => a.id.localeCompare(b.id));
  const numTeams = teams.length;

  if (!numTeams) return (
    <div className="p-16 text-center text-slate-400 text-xs font-mono">
      Syncing league roster slots and team order...
    </div>
  );

  return (
    <div className="w-full select-none bg-white/40">
      {/* Desktop Grid View */}
      <div className="hidden md:flex flex-col min-w-full overflow-x-auto">
        {/* Table Header: Teams */}
        <div className="flex bg-slate-100/90 border-b border-slate-200/90 backdrop-blur-md sticky top-0 z-20">
          <div className="w-16 p-3 sticky left-0 z-30 bg-slate-100/95 font-mono text-[11px] font-bold text-slate-500 border-r border-slate-200/90 shrink-0 text-center uppercase tracking-wider whitespace-nowrap">
            RD
          </div>
          {teams.map((team, idx) => {
            const isTeamOnClock = team.id === session.teams[((session.currentPickIndex - 1) % numTeams)]?.id;
            return (
              <div 
                key={team.id} 
                className={cn(
                  "flex-1 min-w-[170px] p-3 border-r border-slate-200/80 text-center text-xs font-bold uppercase tracking-wider truncate",
                  isTeamOnClock ? "text-sky-800 bg-sky-50/80 font-black" : "text-slate-700"
                )}
                title={team.name}
              >
                <div className="truncate whitespace-nowrap">{team.name}</div>
                <div className="text-[10px] text-slate-400 font-mono font-normal whitespace-nowrap">Slot #{idx + 1}</div>
              </div>
            );
          })}
        </div>

        {/* Rounds and Grid Cells */}
        {rounds.map((round) => {
          const isEvenRound = round % 2 === 0;

          return (
            <div key={round} className="flex border-b border-slate-200/60 hover:bg-slate-50/50 transition-colors">
              <div className="w-16 p-3 sticky left-0 z-10 bg-slate-100/90 backdrop-blur-md font-mono text-xs font-bold text-slate-500 border-r border-slate-200/90 text-center shrink-0 flex items-center justify-center whitespace-nowrap">
                {round}
              </div>

              {teams.map((team, colIdx) => {
                let overallPick;
                if (session.config?.snake && isEvenRound) {
                   overallPick = (round - 1) * numTeams + (numTeams - colIdx);
                } else {
                   overallPick = (round - 1) * numTeams + (colIdx + 1);
                }

                const pick = session.picks.find(p => p.overall === overallPick);
                const player = (pick && !pick.isPass) ? session.players.find(p => p.id === pick.playerId) : null;
                const isCurrent = overallPick === session.currentPickIndex;
                const isPass = pick?.isPass;

                return (
                  <div 
                    key={`${round}-${team.id}`} 
                    className={cn(
                      "flex-1 min-w-[170px] p-3 border-r border-slate-200/60 relative group transition-all min-h-[76px] flex flex-col justify-center",
                      isCurrent && "bg-sky-50/90 border-2 border-sky-500 shadow-sm z-0",
                      isPass && "bg-rose-50/50",
                      player && !isCurrent && getPositionTileStyle(player.position),
                      !pick && !isCurrent && "bg-white/40"
                    )}
                  >
                    <div className="absolute top-1.5 right-2 text-[10px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      #{overallPick}
                    </div>
                    
                    {isPass ? (
                      <div className="flex flex-col items-center justify-center text-center">
                        <span className="text-[10px] font-bold text-rose-600 tracking-wider whitespace-nowrap">PASSED</span>
                        <span className="text-[9px] text-slate-400 whitespace-nowrap">Cap Reached</span>
                      </div>
                    ) : player ? (
                      <div className="flex flex-col gap-1 pr-4">
                        <div className="flex items-center gap-1.5">
                          <span className={cn("text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0", getPositionBadgeStyle(player.position))}>
                            {player.position}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap">Rank #{player.rank}</span>
                        </div>
                        <div className="font-semibold text-xs text-slate-900 line-clamp-1 leading-tight group-hover:text-slate-950 transition-colors whitespace-nowrap truncate" title={player.name}>
                          {player.name}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        {isCurrent ? (
                          <span className="text-sky-700 font-bold flex items-center gap-1 whitespace-nowrap">
                            Drafting...
                          </span>
                        ) : (
                          <span className="whitespace-nowrap">Pending</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Mobile Linear Pick Feed */}
      <div className="md:hidden flex flex-col bg-slate-50">
        <ScrollArea className="h-[75vh]">
          {rounds.map((round) => {
            const isEvenRound = round % 2 === 0;
            const picksInRound = Array.from({ length: numTeams }, (_, i) => i + 1);

            return (
              <div key={`mobile-round-${round}`} className="flex flex-col">
                <div className="liquid-glass p-2.5 font-bold text-xs sticky top-0 z-20 flex justify-between items-center border-y border-slate-200/80 backdrop-blur-xl bg-white/90">
                  <span className="font-mono text-sky-700 text-[11px] tracking-wider uppercase whitespace-nowrap">Round {round}</span>
                  <span className="text-[10px] text-slate-500 uppercase font-mono whitespace-nowrap">
                    {round % 2 === 0 && session.config?.snake ? "Snake Reverse" : "Standard"}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 bg-white">
                  {picksInRound.map((pickSeqNum) => {
                    const overallPick = (round - 1) * numTeams + pickSeqNum;
                    const rel = pickSeqNum - 1;
                    const teamIdx = (session.config?.snake && isEvenRound) ? (numTeams - 1 - rel) : rel;
                    const team = teams[teamIdx];

                    const pick = session.picks.find(p => p.overall === overallPick);
                    const player = (pick && !pick.isPass) ? session.players.find(p => p.id === pick.playerId) : null;
                    const isCurrent = overallPick === session.currentPickIndex;
                    const isPass = pick?.isPass;

                    if (!team) return null;

                    return (
                      <div 
                        key={`mobile-pick-${overallPick}`} 
                        className={cn(
                          "p-3.5 flex items-center justify-between gap-3 transition-colors",
                          isCurrent && "bg-sky-50 border-y border-sky-300",
                          isPass && "bg-rose-50/50",
                          player && !isCurrent && getPositionTileStyle(player.position),
                          !pick && !isCurrent && "bg-white"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={cn(
                            "w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-mono tabular-nums font-bold shrink-0 border whitespace-nowrap",
                            isCurrent 
                              ? "bg-sky-100 text-sky-800 border-sky-300" 
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          )}>
                            #{overallPick}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-[10px] font-semibold text-slate-500 uppercase truncate whitespace-nowrap">
                              {team.name}
                            </div>
                            {isPass ? (
                              <div className="text-xs font-bold text-rose-600 uppercase whitespace-nowrap">Passed (Cap Reached)</div>
                            ) : player ? (
                              <div className="font-semibold text-xs text-slate-900 truncate whitespace-nowrap">{player.name}</div>
                            ) : (
                              <div className="text-xs font-mono text-slate-400 whitespace-nowrap">
                                {isCurrent ? "On the clock" : "Awaiting turn"}
                              </div>
                            )}
                          </div>
                        </div>

                        {player && (
                          <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 whitespace-nowrap", getPositionBadgeStyle(player.position))}>
                            {player.position}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </ScrollArea>
      </div>
    </div>
  );
};
