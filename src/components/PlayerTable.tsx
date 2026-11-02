"use client"

/**
 * @file PlayerTable.tsx
 * @description Interactive asset pool table supporting searching, positional filtering,
 * ranking sorts, and turn-authenticated pick execution with double-confirmation dialogs.
 * 
 * ### Key Behaviors:
 * - **Turn Validation**: Drafting actions are strictly locked (`Lock` icon) unless the viewing team
 *   matches `getCurrentDraftingTeamId()`.
 * - **Safety Confirmations**: Prompts an alert dialog before committing a selection to prevent accidental clicks.
 * - **Positional Filtering**: Fast toggles between QB, RB, WR, TE, DEF, PICKS, and ALL.
 * - **Availability Mode (`hideDrafted`)**: Allows spectator views (such as the `/pool` page)
 *   to suppress drafted players and display only unselected assets.
 */

import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, ArrowUpDown, PlusCircle, CheckCircle2, Lock, AlertCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { useDraft } from './DraftProvider';
import { Player, Position, DEFAULT_ROSTER_REQUIREMENTS } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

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

export const PlayerTable: React.FC<{ teamId?: string; hideDrafted?: boolean }> = ({ teamId, hideDrafted = false }) => {
  const { session, draftPlayer, getCurrentDraftingTeamId } = useDraft();
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<keyof Player>('rank');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [filterPos, setFilterPos] = useState<Position | 'ALL'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const draftingNowId = getCurrentDraftingTeamId();
  const isMyTurn = teamId === draftingNowId;

  const rosterReqs = session.config.rosterRequirements || DEFAULT_ROSTER_REQUIREMENTS;
  const starterSlotsCount = useMemo(() => {
    return Object.values(rosterReqs.starters || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
  }, [rosterReqs.starters]);
  const rosterPlayerLimit = (starterSlotsCount > 0 ? starterSlotsCount : 10) + 18;

  const currentTeamPlayersCount = useMemo(() => {
    if (!teamId) return 0;
    return session.players.filter(p => p.draftedBy === teamId && p.position !== 'PICK').length;
  }, [session.players, teamId]);

  const teamPositionCounts = useMemo(() => {
    if (!teamId) return {} as Record<string, number>;
    const counts: Record<string, number> = {};
    session.players.forEach(p => {
      if (p.draftedBy === teamId) {
        counts[p.position] = (counts[p.position] || 0) + 1;
      }
    });
    return counts;
  }, [session.players, teamId]);

  const isRosterFull = currentTeamPlayersCount >= rosterPlayerLimit;

  const filteredPlayers = useMemo(() => {
    return (session.players || [])
      .filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
      .filter(p => filterPos === 'ALL' || p.position === filterPos)
      .filter(p => !hideDrafted || !p.draftedBy)
      .sort((a, b) => {
        const aVal = (a[sortKey] as string | number) || 0;
        const bVal = (b[sortKey] as string | number) || 0;
        if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  }, [session.players, search, sortKey, sortOrder, filterPos, hideDrafted]);

  const totalItems = filteredPlayers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedPlayers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredPlayers.slice(start, start + pageSize);
  }, [filteredPlayers, safePage, pageSize]);

  const handleSort = (key: keyof Player) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
    setCurrentPage(1);
  };

  const handleDraftConfirm = async (playerId: string) => {
    if (!teamId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await draftPlayer(playerId, teamId);
    } catch (err) {
      console.error("Failed to draft player:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const positions: (Position | 'ALL')[] = ['ALL', 'QB', 'RB', 'WR', 'TE', 'DEF', 'PICK'];

  return (
    <div className="space-y-4">
      {isMyTurn && isRosterFull && (
        <Alert variant="destructive" className="liquid-glass border-rose-300 text-rose-800 bg-rose-50/80 shadow-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <AlertTitle className="text-xs font-bold uppercase tracking-tight whitespace-nowrap">Roster Capacity Reached</AlertTitle>
          <AlertDescription className="text-xs mt-1 text-slate-600">
            You have reached the {rosterPlayerLimit}-player limit. You can only select Future Picks. If no picks are available, your turn will be passed.
          </AlertDescription>
        </Alert>
      )}

      {/* Search and Filter Strip */}
      <div className="flex flex-col md:flex-row gap-3 justify-between items-start md:items-center">
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <Input 
            placeholder="Filter assets by name..." 
            className="pl-9 h-9 text-xs liquid-glass-input text-slate-900 rounded-xl"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto overflow-hidden flex-wrap md:flex-nowrap">
          {teamId && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 liquid-glass rounded-xl border border-slate-200/90 shrink-0 text-xs shadow-sm">
              <span className="text-slate-500 font-medium whitespace-nowrap">Roster:</span>
              <span className={cn("font-mono font-bold tabular-nums whitespace-nowrap", isRosterFull ? "text-rose-600" : "text-sky-700")}>
                {currentTeamPlayersCount}/{rosterPlayerLimit}
              </span>
            </div>
          )}

          {/* Interactive Filter Controls - Segmented Glass Tabs */}
          <div className="flex items-center gap-1 p-1 liquid-glass rounded-xl border border-slate-200/90 overflow-x-auto w-full md:w-auto shadow-sm">
            {positions.map(pos => (
              <button
                key={pos}
                type="button"
                className={cn(
                  "px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0",
                  filterPos === pos 
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200/80" 
                    : "text-slate-500 hover:text-slate-900 hover:bg-white/60"
                )}
                onClick={() => {
                  setFilterPos(pos);
                  setCurrentPage(1);
                }}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Positional Caps Information Bar */}
      {teamId && (
        <div className="flex items-center gap-2 px-3 py-2 liquid-glass rounded-xl border border-slate-200/90 text-[11px] overflow-x-auto shadow-sm">
          <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px] shrink-0">Position Limits:</span>
          <div className="flex items-center gap-2.5 shrink-0">
            {(['QB', 'RB', 'WR', 'TE', 'DEF', 'PICK'] as Position[]).map((pos) => {
              const posKey = pos.toLowerCase() as keyof typeof rosterReqs.maxPerPosition;
              const maxVal = rosterReqs.maxPerPosition?.[posKey];
              const count = teamPositionCounts[pos] || 0;
              const isMaxed = maxVal !== null && maxVal !== undefined && maxVal > 0 && count >= maxVal;
              return (
                <div 
                  key={pos} 
                  className={cn(
                    "flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono",
                    isMaxed 
                      ? "bg-rose-50 border-rose-200 text-rose-700 font-bold" 
                      : "bg-white/80 border-slate-200 text-slate-700"
                  )}
                  title={maxVal ? `Max ${maxVal} ${pos}s allowed per team` : `Unlimited ${pos}s`}
                >
                  <span className="font-semibold">{pos}:</span>
                  <span>{count}/{maxVal ?? '∞'}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="liquid-glass rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider bg-slate-50/80">
                <th className="py-2.5 px-4 cursor-pointer w-20 whitespace-nowrap" onClick={() => handleSort('rank')}>
                  Rank <ArrowUpDown className="w-3 h-3 inline ml-1 opacity-70" />
                </th>
                <th className="py-2.5 px-4 cursor-pointer whitespace-nowrap" onClick={() => handleSort('name')}>
                  Asset <ArrowUpDown className="w-3 h-3 inline ml-1 opacity-70" />
                </th>
                <th className="py-2.5 px-4 cursor-pointer whitespace-nowrap" onClick={() => handleSort('position')}>
                  Type <ArrowUpDown className="w-3 h-3 inline ml-1 opacity-70" />
                </th>
                <th className="py-2.5 px-4 cursor-pointer hidden sm:table-cell whitespace-nowrap" onClick={() => handleSort('age')}>
                  Age / Year <ArrowUpDown className="w-3 h-3 inline ml-1 opacity-70" />
                </th>
                <th className="py-2.5 px-4 hidden md:table-cell whitespace-nowrap">Status</th>
                <th className="py-2.5 px-4 text-right pr-6 whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedPlayers.map((player) => {
                const isDrafted = !!player.draftedBy;
                const posKey = player.position.toLowerCase() as keyof typeof rosterReqs.maxPerPosition;
                const maxForPos = rosterReqs.maxPerPosition?.[posKey];
                const isPosMaxed = maxForPos !== null && maxForPos !== undefined && maxForPos > 0 && (teamPositionCounts[player.position] || 0) >= maxForPos;
                const canDraftNow = isMyTurn && !isSubmitting && (!isRosterFull || player.position === 'PICK') && !isPosMaxed;

                return (
                  <tr 
                    key={player.id} 
                    className={cn(
                      "hover:bg-slate-50/70 transition-colors",
                      isDrafted && "opacity-50 bg-slate-50/40"
                    )}
                  >
                    <td className="py-2.5 px-4 font-mono font-bold text-sky-700 tabular-nums whitespace-nowrap">
                      #{player.rank}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {player.name}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded border inline-block whitespace-nowrap shrink-0", getPositionStyle(player.position))}>
                        {player.position}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 hidden sm:table-cell font-mono text-slate-500 whitespace-nowrap">
                      {player.age === 0 ? 'N/A' : player.age}
                    </td>
                    <td className="py-2.5 px-4 hidden md:table-cell whitespace-nowrap">
                      {isDrafted ? (
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1 whitespace-nowrap">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>{session.teams.find(t => t.id === player.draftedBy)?.name || 'Drafted'}</span>
                        </span>
                      ) : isPosMaxed ? (
                        <span className="text-[11px] text-rose-600 font-mono font-semibold whitespace-nowrap">
                          Limit Reached ({maxForPos})
                        </span>
                      ) : (
                        <span className="text-[11px] text-sky-700 font-mono font-semibold whitespace-nowrap">Available</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right pr-6 whitespace-nowrap">
                      {!isDrafted && teamId && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button 
                              size="sm" 
                              disabled={!canDraftNow}
                              title={
                                isPosMaxed 
                                  ? `Position limit reached: maximum ${maxForPos} ${player.position}s allowed.` 
                                  : undefined
                              }
                              className={cn(
                                "h-7 px-3 text-xs font-bold rounded-lg transition-all gap-1.5 whitespace-nowrap shrink-0",
                                isMyTurn && canDraftNow 
                                  ? "bg-sky-600 hover:bg-sky-500 text-white shadow-[0_2px_8px_rgba(2,132,199,0.25)]" 
                                  : isPosMaxed
                                    ? "bg-rose-50 border border-rose-200 text-rose-500 opacity-80"
                                    : "bg-slate-100 border border-slate-200 text-slate-400 opacity-60"
                              )}
                            >
                              {isPosMaxed ? (
                                <Lock className="w-3 h-3 shrink-0" />
                              ) : isRosterFull && player.position !== 'PICK' ? (
                                <Lock className="w-3 h-3 shrink-0" />
                              ) : isMyTurn ? (
                                <PlusCircle className="w-3 h-3 shrink-0" />
                              ) : (
                                <Lock className="w-3 h-3 shrink-0" />
                              )}
                              <span className="whitespace-nowrap">
                                {isPosMaxed 
                                  ? "Max Reached" 
                                  : isRosterFull && player.position !== 'PICK' 
                                    ? "Cap Full" 
                                    : isMyTurn 
                                      ? "Draft" 
                                      : "Locked"}
                              </span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="liquid-glass border-slate-200 text-slate-900 bg-white">
                            <AlertDialogHeader>
                              <AlertDialogTitle className="text-slate-900 flex items-center gap-2">
                                <AlertCircle className="w-5 h-5 text-sky-600 shrink-0" />
                                <span>Confirm Draft Selection</span>
                              </AlertDialogTitle>
                              <AlertDialogDescription asChild>
                                <div className="space-y-3 text-xs text-slate-600 pt-2">
                                  <p>
                                    Are you sure you want to draft <strong className="text-slate-900">{player.name}</strong> ({player.position}) to your team?
                                  </p>
                                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] flex justify-between">
                                    <span className="text-slate-600">Rank: #{player.rank}</span>
                                    <span className="text-slate-600">Position: {player.position}</span>
                                    <span className="text-slate-600">Age: {player.age || 'N/A'}</span>
                                  </div>
                                </div>
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="border-slate-200 hover:bg-slate-100 whitespace-nowrap shrink-0">Cancel</AlertDialogCancel>
                              <AlertDialogAction 
                                onClick={() => handleDraftConfirm(player.id)}
                                className="bg-sky-600 hover:bg-sky-500 text-white font-bold whitespace-nowrap shrink-0"
                              >
                                Confirm Draft
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredPlayers.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400 text-xs italic">
                    No assets found matching the selected filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls */}
      {totalItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 py-1 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>
              Showing <strong className="text-slate-800 font-semibold">{((safePage - 1) * pageSize) + 1}</strong> to{" "}
              <strong className="text-slate-800 font-semibold">{Math.min(safePage * pageSize, totalItems)}</strong> of{" "}
              <strong className="text-slate-800 font-semibold">{totalItems}</strong> assets
            </span>
            <div className="flex items-center gap-1.5 ml-3">
              <span className="text-[11px] text-slate-400">Per page:</span>
              <select
                aria-label="Assets per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 px-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-sky-500 shadow-sm"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(1)}
              className="h-8 w-8 p-0 text-slate-600 rounded-lg border-slate-200 bg-white hover:bg-slate-50"
              title="First Page"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="h-8 px-2.5 text-xs text-slate-600 rounded-lg border-slate-200 bg-white hover:bg-slate-50 gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </Button>

            <span className="px-3 text-xs font-medium text-slate-700">
              Page {safePage} of {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="h-8 px-2.5 text-xs text-slate-600 rounded-lg border-slate-200 bg-white hover:bg-slate-50 gap-1"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(totalPages)}
              className="h-8 w-8 p-0 text-slate-600 rounded-lg border-slate-200 bg-white hover:bg-slate-50"
              title="Last Page"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
