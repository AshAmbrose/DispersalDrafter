"use client"

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useParams, useSearchParams } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Trophy, LayoutDashboard, Settings, User, ClipboardList, Users, ArrowLeft, Plus, Library } from "lucide-react";
import { useDraft } from './DraftProvider';
import { cn } from '@/lib/utils';

interface DraftLayoutProps {
  children: React.ReactNode;
}

function NavContent({ children }: { children: React.ReactNode }) {
  const { session, isConfiguringDraft, closeConfigureDraft, openConfigureDraft } = useDraft();
  const pathname = usePathname();
  const params = useParams();
  const searchParams = useSearchParams();
  
  // Standardized draft ID retrieval
  const draftId = (params?.draftId as string) || searchParams.get('draftId') || (session.id !== 'idle' ? session.id : 'active');
  const hasDraftCode = searchParams.has('code');
  const code = searchParams.get('code');
  const isBoardView = pathname.includes('/board');
  const isRosterView = pathname.includes('/roster');
  const isPoolView = pathname.includes('/pool');
  const isDraftView = pathname === `/draft/${draftId}` && hasDraftCode;
  const isHomePage = pathname === '/' && !searchParams.has('draftId');

  // Calculate active team name based on pick logic to stay in sync with board
  const totalTeams = session.teams.length;
  const pickIndex = session.currentPickIndex || 1;
  const totalPicks = (session.config?.rounds || 10) * totalTeams;
  const isDraftFinished = totalTeams > 0 && pickIndex > totalPicks;
  
  let activeTeamName = isDraftFinished ? 'Completed' : 'Draft In Progress';
  
  if (totalTeams > 0 && pickIndex <= totalPicks) {
    const round = Math.ceil(pickIndex / totalTeams);
    const isEvenRound = round % 2 === 0;
    const relativePick = (pickIndex - 1) % totalTeams;
    const teamIndex = (session.config?.snake && isEvenRound) 
      ? totalTeams - 1 - relativePick 
      : relativePick;
    activeTeamName = session.teams[teamIndex]?.name || 'Syncing...';
  } else if (totalTeams === 0) {
    activeTeamName = 'Dispersal Draft';
  }

  const handleReturnToDrafts = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    closeConfigureDraft();
  };

  return (
    <div className="min-h-screen bg-slate-50/80 flex flex-col selection:bg-sky-500/20 selection:text-sky-950">
      {/* Top Bar Contract: Zone 1 (Brand) - Zone 2 (Nav Links) - Zone 3 (Primary Action / State) */}
      <header className="sticky top-0 z-50 h-16 px-4 md:px-8 flex items-center justify-between gap-8 liquid-glass border-b border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        {/* Zone 1: Single text wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <Link 
            href="/" 
            onClick={handleReturnToDrafts}
            className="flex items-center gap-2.5 group whitespace-nowrap shrink-0"
            title="Return to Drafts Library"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 border border-sky-400/40 flex items-center justify-center text-white shadow-[0_2px_10px_rgba(2,132,199,0.25)] group-hover:scale-105 transition-transform shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <span className="font-headline font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
              Dispersal<span className="text-sky-600 font-semibold">Drafter</span>
            </span>
          </Link>
        </div>

        {/* Zone 2: 4-5 single-line nav links */}
        <nav className="hidden md:flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/80 border border-slate-200/80 backdrop-blur-md shrink-0">
          <Link
            href="/"
            onClick={handleReturnToDrafts}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5",
              isHomePage && !isConfiguringDraft
                ? "bg-white text-slate-900 shadow-sm border border-slate-200/60"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
            )}
            title="Home page listing all drafts"
          >
            <Library className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="whitespace-nowrap">Drafts Library</span>
          </Link>

          {isConfiguringDraft && (
            <div className="flex items-center gap-1.5 pl-2 pr-2.5 py-1 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-lg shadow-2xs">
              <Plus className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="whitespace-nowrap">Configure Draft</span>
            </div>
          )}

          {draftId && draftId !== 'active' && !isConfiguringDraft && (
            <Link
              href={`/draft/${draftId}/board${hasDraftCode ? `?code=${code}` : ''}`}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5",
                isBoardView
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200/60"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              )}
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="whitespace-nowrap">Live Board</span>
            </Link>
          )}

          {draftId && draftId !== 'active' && !isConfiguringDraft && (
            <Link
              href={`/draft/${draftId}/pool${hasDraftCode ? `?code=${code}` : ''}`}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5",
                isPoolView
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200/60"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              )}
            >
              <Users className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="whitespace-nowrap">Asset Pool</span>
            </Link>
          )}

          {hasDraftCode && !isConfiguringDraft && (
            <>
              <Link
                href={`/draft/${draftId}?code=${code}`}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5",
                  isDraftView
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200/60"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                )}
              >
                <User className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span className="whitespace-nowrap">My Picks</span>
              </Link>
              <Link
                href={`/draft/${draftId}/roster?code=${code}`}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5",
                  isRosterView
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200/60"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                )}
              >
                <ClipboardList className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span className="whitespace-nowrap">Roster</span>
              </Link>
            </>
          )}
        </nav>

        {/* Zone 3: 1 primary action or status widget */}
        <div className="flex items-center gap-3 shrink-0">
          {isConfiguringDraft ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => closeConfigureDraft()}
              className="liquid-glass hover:bg-white text-slate-800 border-slate-300 font-bold text-xs h-8 px-3.5 rounded-lg shadow-xs whitespace-nowrap shrink-0 transition-all gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="whitespace-nowrap">Back to Drafts</span>
            </Button>
          ) : totalTeams > 0 ? (
            <div className="flex items-center gap-3 bg-white/80 border border-slate-200/90 px-3 py-1.5 rounded-xl shadow-sm shrink-0">
              <div className="text-right hidden sm:block">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 whitespace-nowrap">
                  {isDraftFinished ? "Status" : "On the Clock"}
                </div>
                <div className="font-semibold text-xs text-slate-900 truncate max-w-[130px] leading-tight whitespace-nowrap">
                  {activeTeamName}
                </div>
              </div>
              <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />
              <div className="text-xs font-mono font-bold tabular-nums text-sky-700 px-2.5 py-0.5 rounded-md bg-sky-50 border border-sky-200 whitespace-nowrap shrink-0">
                Pick #{Math.min(pickIndex, totalPicks || 1)}
              </div>
            </div>
          ) : (
            <Button
              size="sm"
              onClick={() => openConfigureDraft()}
              className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs h-8 px-3.5 rounded-lg shadow-[0_2px_8px_rgba(2,132,199,0.25)] whitespace-nowrap shrink-0 transition-all gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">New Draft</span>
            </Button>
          )}
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}

export const DraftLayout: React.FC<DraftLayoutProps> = ({ children }) => {
  return (
    <Suspense fallback={<div className="h-16 liquid-glass border-b border-slate-200/80" />}>
      <NavContent>{children}</NavContent>
    </Suspense>
  );
};
export default DraftLayout;
