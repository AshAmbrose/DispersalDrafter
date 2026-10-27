"use client"

import { useState, useRef, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  FileSpreadsheet, 
  Users, 
  LayoutDashboard, 
  Link as LinkIcon, 
  Trophy, 
  AlertCircle, 
  ShieldCheck, 
  ClipboardCheck,
  UserCheck,
  Loader2,
  Upload,
  FileCheck,
  Edit2,
  Copy,
  Clock,
  Download,
  RotateCcw,
  History,
  ChevronRight,
  Library,
  Plus,
  MoreVertical,
  Trash2,
  Monitor,
  ExternalLink,
  ArrowRight
} from "lucide-react";
import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useDraft } from '@/components/DraftProvider';
import { Player, Position, VALID_POSITIONS, Team } from '@/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from "@/hooks/use-toast";
import { cn } from '@/lib/utils';
import Papa from 'papaparse';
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { collection, getDocs, query } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import { DraftLayout } from '@/components/DraftLayout';

function formatDateSafe(val: any): string {
  if (!val) return 'Recent';
  try {
    const timeMs = val?.seconds ? val.seconds * 1000 : (typeof val === 'string' ? new Date(val).getTime() : Number(val));
    if (isNaN(timeMs)) return 'Recent';
    const d = new Date(timeMs);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return 'Recent';
  }
}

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

function EditableTeamName({ team }: { team: Team }) {
  const { updateTeamName } = useDraft();
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(team.name);

  useEffect(() => {
    setValue(team.name);
  }, [team.name]);

  const handleBlur = () => {
    setIsEditing(false);
    if (value !== team.name && value.trim() !== '') {
      updateTeamName(team.id, value);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleBlur();
    }
  };

  if (isEditing) {
    return (
      <Input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="h-8 font-semibold liquid-glass-input text-slate-900 text-xs max-w-[220px]"
      />
    );
  }

  return (
    <div 
      className="flex items-center gap-2 group cursor-pointer hover:bg-slate-100/80 px-2 py-1 rounded-lg transition-colors inline-flex"
      onClick={() => setIsEditing(true)}
      title="Click to rename team"
    >
      <span className="font-semibold text-slate-900 text-xs">{team.name}</span>
      <Edit2 className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
    </div>
  );
}

function PageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const db = useFirestore();
  const { user } = useUser();
  const { initializeDraft, resetSession, deleteDraft, rollbackToPick, session, myDrafts, isLoading, getCurrentDraftingTeamId } = useDraft();
  
  const [mounted, setMounted] = useState(false);
  const [draftName, setDraftName] = useState('2024 Dynasty Dispersal');
  const [commEmail, setCommEmail] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [teamCount, setTeamCount] = useState(12);
  const [rounds, setRounds] = useState(15);
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState<{ id: string; name: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size === 0) {
      setError("The selected file is empty. Please try again.");
      return;
    }

    setError(null);
    setIsImporting(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.trim().toLowerCase(),
      complete: async (results) => {
        const rawData = results.data as any[];
        const validPlayers: Player[] = [];
        const validationErrors: string[] = [];

        if (rawData.length === 0) {
          setError("The file appears to be empty or in an invalid format.");
          setIsImporting(false);
          return;
        }

        const headers = Object.keys(rawData[0]);
        const required = ['rank', 'name', 'position', 'age'];
        const missing = required.filter(h => !headers.includes(h));

        if (missing.length > 0) {
          setError(`Missing required columns: ${missing.join(', ')}. Please check your file headers.`);
          setIsImporting(false);
          return;
        }

        rawData.forEach((row, index) => {
          const rowNum = index + 2;
          const rank = parseInt(row.rank);
          const name = row.name?.toString().trim();
          const pos = row.position?.toString().trim().toUpperCase() as Position;
          const rawAge = row.age?.toString().trim();
          
          if (!name && !pos && !rawAge && isNaN(rank)) return; 

          const isNA = rawAge?.toLowerCase() === 'n/a' || rawAge?.toLowerCase() === 'na';
          let age = parseInt(rawAge);
          if (isNA || rawAge === '0' || !rawAge) {
            age = 0;
          }

          if (isNaN(rank)) {
            validationErrors.push(`Row ${rowNum}: Rank is missing or invalid.`);
          }
          if (!name) {
            validationErrors.push(`Row ${rowNum}: Name is missing.`);
          }
          if (!VALID_POSITIONS.includes(pos)) {
            validationErrors.push(`Row ${rowNum}: Invalid position '${pos}'. Allowed: ${VALID_POSITIONS.join(', ')}`);
          }
          
          const isAgeNumericValid = isNA || (!isNaN(age) && age >= 0 && age <= 2100);
          if (!isAgeNumericValid) {
            validationErrors.push(`Row ${rowNum}: Age/Year must be a number or 'N/A'.`);
          }

          if (!isNaN(rank) && name && VALID_POSITIONS.includes(pos) && isAgeNumericValid) {
            validPlayers.push({
              id: `p-temp-${index}`,
              rank,
              name,
              position: pos,
              age
            });
          }
        });

        if (validationErrors.length > 0) {
          setError(`Validation failed:\n${validationErrors.slice(0, 10).join('\n')}${validationErrors.length > 10 ? `\n...and ${validationErrors.length - 10} more errors.` : ''}`);
          setIsImporting(false);
          return;
        }

        try {
          const draftId = await initializeDraft(validPlayers, teamCount, rounds, draftName, commEmail, webhookUrl);
          setIsImporting(false);
          setShowSetup(false);
          router.push(`/?draftId=${draftId}`);
        } catch (err: any) {
          console.error("Draft initialization failed:", err);
          setError(`Initialization failed: ${err.message}`);
          setIsImporting(false);
        }
      },
      error: (err) => {
        console.error("CSV parsing error:", err);
        setError(`Parsing error: ${err.message}`);
        setIsImporting(false);
      }
    });
  };

  const handleCopyLink = (team: Team) => {
    const url = `${window.location.origin}/draft/${session.id}?code=${team.draftCode}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        toast({ title: "Draft Link Copied", description: `Private access link for ${team.name} copied.` });
      }).catch((err) => {
        console.error("Failed to copy team link:", err);
      });
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = url;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        toast({ title: "Draft Link Copied", description: `Private access link for ${team.name} copied.` });
      } catch (err) {
        console.error('Fallback copy failed', err);
      }
      document.body.removeChild(textArea);
    }
  };

  const handleExportCSV = () => {
    if (!session.id || session.id === 'idle') return;
    triggerCsvDownload(session.picks, session.players, session.teams, session.title);
  };

  const handleExportDraftById = async (dId: string, dName: string) => {
    setIsExporting(dId);
    try {
      const picksSnap = await getDocs(query(collection(db, 'drafts', dId, 'draftPicks')));
      const playersSnap = await getDocs(query(collection(db, 'drafts', dId, 'players')));
      const teamsSnap = await getDocs(query(collection(db, 'drafts', dId, 'teams')));

      const picks = picksSnap.docs.map(d => d.data() as any);
      const players = playersSnap.docs.map(d => d.data() as Player);
      const teams = teamsSnap.docs.map(d => d.data() as Team);

      triggerCsvDownload(picks, players, teams, dName);
      toast({ title: "Export Complete", description: `CSV exported for ${dName}.` });
    } catch (err) {
      console.error("Export draft error:", err);
      toast({ variant: "destructive", title: "Export Failed", description: "Could not retrieve draft records." });
    } finally {
      setIsExporting(null);
    }
  };

  const triggerCsvDownload = (picks: any[], players: Player[], teams: Team[], title: string) => {
    const picksData = picks.sort((a,b) => a.overall - b.overall).map(p => {
      const player = players.find(pl => pl.id === p.playerId);
      const team = teams.find(tl => tl.id === p.teamId);
      return {
        Overall: p.overall,
        Round: p.round,
        Team: team?.name || p.teamId,
        Asset: player?.name || p.playerId,
        Position: player?.position || 'N/A',
        Rank: player?.rank || 'N/A',
        Age_Year: player?.age || 'N/A'
      };
    });

    const csv = Papa.unparse(picksData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${title.replace(/\s+/g, '_')}_Results.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const isSessionActive = session.id !== 'idle';
  const draftingNowId = getCurrentDraftingTeamId();

  const handleDeleteConfirmed = async () => {
    if (draftToDelete) {
      const dId = draftToDelete.id;
      setDraftToDelete(null);
      setTimeout(async () => {
        await deleteDraft(dId);
      }, 100);
    }
  };

  return (
    <DraftLayout>
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8">
        {/* Top Hero & Control Strip */}
        <div className="liquid-glass rounded-2xl p-6 md:p-8 border border-slate-200/90 relative overflow-hidden shadow-sm">
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-sky-200/30 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold tracking-wider text-sky-700 uppercase flex items-center gap-2">
                <span>Dynasty Fantasy Dispersal Platform</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-headline font-black text-slate-900 tracking-tight">
                {isSessionActive ? session.title : "Dispersal Draft Control"}
              </h1>
              <p className="text-slate-600 text-xs md:text-sm font-normal max-w-2xl leading-relaxed">
                {isSessionActive 
                  ? "Multi-owner turn-based drafting with automated commissioner alerts and real-time board sync."
                  : "Organize dynasty dispersal drafts, re-allocations, and supplemental asset selection with live links and auto-clock tracking."}
              </p>
            </div>

            {/* Quick Metrics / Actions Bar */}
            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              {isSessionActive ? (
                <>
                  <div className="flex items-center gap-3 liquid-glass px-4 py-2 rounded-xl border border-slate-200/90 shadow-sm shrink-0">
                    <div className="text-center">
                      <div className="text-base font-black text-sky-700 font-mono tabular-nums leading-tight">{session.teams.length}</div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold whitespace-nowrap">Teams</div>
                    </div>
                    <div className="w-px h-6 bg-slate-200 shrink-0" />
                    <div className="text-center">
                      <div className="text-base font-black text-slate-900 font-mono tabular-nums leading-tight">{session.players.length}</div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold whitespace-nowrap">Assets</div>
                    </div>
                    <div className="w-px h-6 bg-slate-200 shrink-0" />
                    <div className="text-center">
                      <div className="text-base font-black text-sky-700 font-mono tabular-nums leading-tight">#{session.currentPickIndex || 1}</div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold whitespace-nowrap">On Pick</div>
                    </div>
                  </div>

                  <Button
                    asChild
                    size="sm"
                    className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs h-9 px-4 rounded-xl shadow-[0_2px_10px_rgba(2,132,199,0.25)] whitespace-nowrap shrink-0 transition-all gap-1.5"
                  >
                    <Link href={`/draft/${session.id}/board`} className="whitespace-nowrap shrink-0 flex items-center gap-1.5">
                      <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                      <span className="whitespace-nowrap">Open Live Board</span>
                    </Link>
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => setShowSetup(true)}
                  size="sm"
                  className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs h-9 px-4 rounded-xl shadow-[0_2px_10px_rgba(2,132,199,0.25)] whitespace-nowrap shrink-0 transition-all gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Configure New Draft</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        {isLoading ? (
          <div className="liquid-glass rounded-2xl p-16 flex flex-col items-center justify-center gap-4 border border-slate-200/90 shadow-sm">
            <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Synchronizing draft session state...</p>
          </div>
        ) : !isSessionActive ? (
          <div className="space-y-8">
            {/* Active Drafts Library Grid */}
            {myDrafts && myDrafts.length > 0 && !showSetup && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
                      <Library className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>Your Active Drafts</span>
                    </h2>
                    <p className="text-xs text-slate-500">Select an existing dispersal draft or launch a new one.</p>
                  </div>
                  <Button 
                    onClick={() => setShowSetup(true)} 
                    size="sm"
                    variant="outline" 
                    className="liquid-glass hover:bg-white text-slate-800 border-slate-200/90 gap-1.5 text-xs h-8 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="whitespace-nowrap">New Draft</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myDrafts.map((draft) => {
                    const isOwner = draft.creatorId === user?.uid || draft.members?.[user?.uid || ''] === 'owner';
                    return (
                      <div 
                        key={draft.id} 
                        className="liquid-glass-interactive rounded-2xl p-5 border border-slate-200/90 relative group flex flex-col justify-between gap-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div 
                            className="cursor-pointer flex-1 space-y-1"
                            onClick={() => router.push(`/?draftId=${draft.id}`)}
                          >
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-700 transition-colors line-clamp-1">
                              {draft.name}
                            </h3>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
                              <span>Updated {formatDateSafe(draft.updatedAt)}</span>
                              <span className="text-slate-300">·</span>
                              <span className="text-sky-700 font-mono tabular-nums font-semibold">Pick #{draft.currentPickIndex || 1}</span>
                            </div>
                          </div>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0">
                                <MoreVertical className="w-4 h-4 shrink-0" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="liquid-glass border-slate-200 text-slate-900 min-w-[160px] bg-white">
                              <DropdownMenuItem 
                                onClick={() => handleExportDraftById(draft.id, draft.name)} 
                                disabled={isExporting === draft.id}
                                className="text-xs cursor-pointer focus:bg-slate-100 whitespace-nowrap"
                              >
                                {isExporting === draft.id ? <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin shrink-0" /> : <Download className="w-3.5 h-3.5 mr-2 text-sky-600 shrink-0" />}
                                Export CSV
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => router.push(`/draft/${draft.id}/board`)} 
                                className="text-xs cursor-pointer focus:bg-slate-100 whitespace-nowrap"
                              >
                                <LayoutDashboard className="w-3.5 h-3.5 mr-2 text-sky-600 shrink-0" />
                                Live Board
                              </DropdownMenuItem>
                              {isOwner && (
                                <>
                                  <DropdownMenuSeparator className="bg-slate-100" />
                                  <DropdownMenuItem 
                                    onSelect={(e) => {
                                      e.preventDefault();
                                      setDraftToDelete({ id: draft.id, name: draft.name });
                                    }} 
                                    className="text-xs text-rose-600 focus:text-rose-700 focus:bg-rose-50 cursor-pointer whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 mr-2 shrink-0" />
                                    Delete Draft
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>

                        <div 
                          className="flex items-center justify-between pt-3 border-t border-slate-100 cursor-pointer"
                          onClick={() => router.push(`/?draftId=${draft.id}`)}
                        >
                          <span className="text-xs font-semibold text-slate-700 group-hover:text-sky-700 flex items-center gap-1 whitespace-nowrap">
                            Enter Session <ChevronRight className="w-3.5 h-3.5 text-sky-600 group-hover:translate-x-0.5 transition-transform shrink-0" />
                          </span>
                          <span className="text-[10px] uppercase font-bold text-slate-400 font-mono whitespace-nowrap">
                            {draft.rounds || 10} Rounds
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Setup & Import Panel */}
            {(!myDrafts || myDrafts.length === 0 || showSetup) && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 liquid-glass rounded-2xl p-6 md:p-8 border border-slate-200/90 space-y-6 shadow-sm">
                  <div className="border-b border-slate-200/80 pb-4 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold text-sky-700 uppercase tracking-wider mb-1">01. League Parameters</div>
                      <h2 className="text-lg font-bold text-slate-900">Create New Dispersal Draft</h2>
                      <p className="text-xs text-slate-500">Configure team count, rounds, and upload your CSV player pool.</p>
                    </div>
                    {myDrafts && myDrafts.length > 0 && (
                      <Button variant="ghost" size="sm" onClick={() => setShowSetup(false)} className="text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0">
                        Cancel
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Draft Name</Label>
                      <Input 
                        placeholder="e.g. 2024 Dynasty Dispersal" 
                        value={draftName} 
                        onChange={(e) => setDraftName(e.target.value)} 
                        className="liquid-glass-input text-slate-900 text-xs h-9 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Webhook URL (Discord / Slack)</Label>
                      <Input 
                        placeholder="https://discord.com/api/webhooks/..." 
                        value={webhookUrl} 
                        onChange={(e) => setWebhookUrl(e.target.value)} 
                        className="liquid-glass-input text-slate-900 text-xs h-9 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Number of Teams</Label>
                      <Input 
                        type="number" 
                        min={1} 
                        value={teamCount} 
                        onChange={(e) => setTeamCount(parseInt(e.target.value) || 1)} 
                        className="liquid-glass-input text-slate-900 text-xs h-9 rounded-xl font-mono tabular-nums" 
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Rounds per Team</Label>
                      <Input 
                        type="number" 
                        min={1} 
                        value={rounds} 
                        onChange={(e) => setRounds(parseInt(e.target.value) || 1)} 
                        className="liquid-glass-input text-slate-900 text-xs h-9 rounded-xl font-mono tabular-nums" 
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <Label className="text-xs font-semibold text-slate-700">02. Asset Pool (CSV File)</Label>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="liquid-glass border-2 border-dashed border-slate-300 hover:border-sky-500/60 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all hover:bg-slate-50/80 group"
                    >
                      <input 
                        type="file" 
                        accept=".csv" 
                        className="hidden" 
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                        disabled={isImporting}
                      />
                      {isImporting ? (
                        <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 group-hover:scale-105 transition-transform shrink-0">
                          <Upload className="w-5 h-5 shrink-0" />
                        </div>
                      )}
                      <div className="text-center space-y-0.5">
                        <p className="font-bold text-sm text-slate-900">Click to Select CSV File</p>
                        <p className="text-xs text-slate-500">Upload players and rookie draft picks to generate league pool</p>
                      </div>
                    </div>
                  </div>

                  {error && (
                    <Alert variant="destructive" className="liquid-glass border-rose-300 text-rose-800 bg-rose-50/80">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <AlertTitle className="text-xs font-bold">Import Notice</AlertTitle>
                      <AlertDescription className="text-xs whitespace-pre-line mt-1">{error}</AlertDescription>
                    </Alert>
                  )}

                  <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-200/80">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>Automatic snake draft order generation & webhook broadcast</span>
                    </div>
                  </div>
                </div>

                {/* CSV Format Reference Guide */}
                <div className="liquid-glass rounded-2xl p-6 border border-slate-200/90 space-y-4 shadow-sm">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                    <ClipboardCheck className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>CSV Specification</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Ensure your spreadsheet header matches the exact format below. Empty rows are skipped automatically.
                  </p>

                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <span className="font-mono text-sky-700 font-semibold">Rank</span>
                      <span className="text-slate-500">Numeric sort order</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <span className="font-mono text-sky-700 font-semibold">Name</span>
                      <span className="text-slate-500">Player or Pick title</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <span className="font-mono text-sky-700 font-semibold">Position</span>
                      <span className="text-slate-500">QB, RB, WR, TE, DEF, PICK</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <span className="font-mono text-sky-700 font-semibold">Age</span>
                      <span className="text-slate-500">Age or Rookie Year (e.g. 2026)</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-slate-700 space-y-1">
                    <div className="font-semibold text-sky-800">Tip for Draft Picks:</div>
                    <div>Set Position to <code className="text-sky-700 font-bold">PICK</code> and Age to the draft year (e.g. 2026).</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Active Session View */
          <div className="space-y-6">
            {/* Draft Session Navigation & Status Toolbar */}
            <div className="liquid-glass rounded-2xl p-4 md:p-5 border border-slate-200/90 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => router.push('/')} 
                  className="h-8 w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl shrink-0"
                  title="Return to Drafts Library"
                >
                  <Library className="w-4 h-4 text-sky-600 shrink-0" />
                </Button>
                <div>
                  <div className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                    <span className="whitespace-nowrap">{session.title}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500 font-mono text-[11px] whitespace-nowrap">
                      {session.webhookUrl ? "Webhook Connected" : "No Webhook"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2 whitespace-nowrap">
                    <span>{session.teams.length} Teams</span>
                    <span className="text-slate-300">·</span>
                    <span>{session.config?.rounds || 10} Rounds ({session.config?.snake ? "Snake" : "Standard"})</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleExportCSV} 
                  className="liquid-glass hover:bg-white text-slate-800 border-slate-200 text-xs h-8 gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span className="whitespace-nowrap">Export CSV</span>
                </Button>

                <Button 
                  asChild
                  size="sm" 
                  className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs h-8 px-3.5 rounded-lg shadow-[0_2px_8px_rgba(2,132,199,0.25)] gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Link href={`/draft/${session.id}/board`} className="whitespace-nowrap shrink-0 flex items-center gap-1.5">
                    <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-nowrap">Live Board</span>
                  </Link>
                </Button>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 h-8 gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span className="whitespace-nowrap">Delete</span>
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="liquid-glass border-slate-200 text-slate-900 bg-white">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="text-slate-900">Delete Draft Session?</AlertDialogTitle>
                      <AlertDialogDescription className="text-slate-500 text-xs">
                        This will permanently erase all data, roster allocations, and picks for "{session.title}". This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="border-slate-200 hover:bg-slate-100 whitespace-nowrap shrink-0">Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={resetSession} className="bg-rose-600 hover:bg-rose-500 text-white font-semibold whitespace-nowrap shrink-0">
                        Confirm Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>

            {/* Two-Column Grid: Left (Owners + Admin Tools) / Right (Remaining Pool) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {/* League Owners Private Access Table */}
                <div className="liquid-glass rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
                  <div className="p-4 md:p-5 border-b border-slate-200/80 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Users className="w-4 h-4 text-sky-600 shrink-0" />
                        <span>Owner Private Access & Links</span>
                      </h3>
                      <p className="text-xs text-slate-500">Share unique links with each team owner to claim their roster.</p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider bg-slate-50/80">
                          <th className="py-2.5 px-4 w-28 whitespace-nowrap">Slot</th>
                          <th className="py-2.5 px-4">Team Name</th>
                          <th className="py-2.5 px-4 text-right pr-6 whitespace-nowrap">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {[...session.teams].sort((a,b) => a.id.localeCompare(b.id)).map((team, idx) => {
                          const isOnClock = team.id === draftingNowId;
                          return (
                            <tr 
                              key={team.id} 
                              className={cn(
                                "hover:bg-slate-50/60 transition-colors text-xs",
                                isOnClock && "bg-sky-50/80"
                              )}
                            >
                              <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap">
                                {isOnClock ? (
                                  <span className="inline-flex items-center justify-center whitespace-nowrap text-sky-800 bg-sky-100/90 border border-sky-300 font-bold px-2.5 py-0.5 rounded-md text-[10px] uppercase tracking-wide shrink-0 shadow-sm">
                                    On Clock
                                  </span>
                                ) : (
                                  <span className="text-slate-500 pl-1 whitespace-nowrap">#{idx + 1}</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <EditableTeamName team={team} />
                              </td>
                              <td className="py-3 px-4 text-right pr-6 whitespace-nowrap">
                                <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="liquid-glass hover:bg-white text-slate-700 border-slate-200 text-xs h-7 px-2.5 gap-1 whitespace-nowrap shrink-0"
                                    onClick={() => handleCopyLink(team)}
                                  >
                                    <Copy className="w-3 h-3 text-sky-600 shrink-0" />
                                    <span className="whitespace-nowrap">Copy Link</span>
                                  </Button>
                                  <Button 
                                    asChild 
                                    size="sm" 
                                    variant="outline" 
                                    className="liquid-glass hover:bg-white text-slate-700 border-slate-200 text-xs h-7 px-2.5 gap-1 whitespace-nowrap shrink-0"
                                  >
                                    <Link href={`/draft/${session.id}?code=${team.draftCode}`} target="_blank" className="whitespace-nowrap shrink-0 flex items-center gap-1">
                                      <ExternalLink className="w-3 h-3 text-sky-600 shrink-0" />
                                      <span className="whitespace-nowrap">Open</span>
                                    </Link>
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Spectator Share Card */}
                <div className="liquid-glass rounded-2xl p-4 md:p-5 border border-slate-200/90 flex items-center justify-between gap-4 shadow-sm">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                      <Monitor className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>Public Spectator Board Link</span>
                    </div>
                    <p className="text-xs text-slate-500">Anyone with this link can observe the draft live in read-only mode.</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="liquid-glass hover:bg-white text-slate-700 border-slate-200 text-xs h-8 gap-1.5 whitespace-nowrap shrink-0"
                      onClick={() => {
                        const url = `${window.location.origin}/draft/${session.id}/board`;
                        navigator.clipboard.writeText(url).then(() => {
                          toast({ title: "Spectator Link Copied", description: "Public board URL copied to clipboard." });
                        }).catch((err) => {
                          console.error("Failed to copy spectator link:", err);
                        });
                      }}
                    >
                      <Copy className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span className="whitespace-nowrap">Copy Link</span>
                    </Button>
                    <Button asChild size="sm" className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs h-8 whitespace-nowrap shrink-0">
                      <Link href={`/draft/${session.id}/board`} className="whitespace-nowrap shrink-0">
                        <span className="whitespace-nowrap">View</span>
                      </Link>
                    </Button>
                  </div>
                </div>

                {/* Admin Undo & Rollback Tool */}
                <div className="liquid-glass rounded-2xl p-4 md:p-5 border border-slate-200/90 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                      <History className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Commissioner Pick Rollback</span>
                    </div>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">Reverts draft to selected pick</span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {session.picks.length > 0 ? (
                      [...session.picks].sort((a,b) => b.overall - a.overall).slice(0, 8).map((pick) => {
                        const player = session.players.find(p => p.id === pick.playerId);
                        return (
                          <AlertDialog key={pick.id}>
                            <AlertDialogTrigger asChild>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="liquid-glass border-slate-200 text-slate-700 hover:text-slate-900 hover:border-rose-400 text-xs h-7 px-2.5 font-mono whitespace-nowrap shrink-0"
                              >
                                Undo Pick #{pick.overall}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="liquid-glass border-slate-200 text-slate-900 bg-white">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="text-slate-900">Rollback to Pick #{pick.overall}?</AlertDialogTitle>
                                <AlertDialogDescription asChild>
                                  <div className="space-y-2 text-xs text-slate-600">
                                    <p>
                                      This will undo <strong>{session.currentPickIndex - pick.overall}</strong> pick(s) and release <strong>{player?.name}</strong> back into the available asset pool.
                                    </p>
                                    <p className="text-rose-600 font-semibold">This action cannot be undone.</p>
                                  </div>
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="border-slate-200 hover:bg-slate-100 whitespace-nowrap shrink-0">Cancel</AlertDialogCancel>
                                <AlertDialogAction 
                                  onClick={() => rollbackToPick(pick.overall)} 
                                  className="bg-rose-600 hover:bg-rose-500 text-white font-semibold whitespace-nowrap shrink-0"
                                >
                                  Confirm Rollback
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        );
                      })
                    ) : (
                      <p className="text-xs text-slate-500 italic">No selections made yet in this draft session.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Asset Pool Quick Glance */}
              <div className="liquid-glass rounded-2xl border border-slate-200/90 overflow-hidden h-fit shadow-sm">
                <div className="p-4 border-b border-slate-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                    <UserCheck className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>Asset Pool ({session.players.length})</span>
                  </div>
                  <Link href={`/draft/${session.id}/pool`} className="text-[11px] text-sky-700 hover:text-sky-800 font-semibold flex items-center gap-1 whitespace-nowrap">
                    Full Pool <ArrowRight className="w-3 h-3 shrink-0" />
                  </Link>
                </div>

                <ScrollArea className="h-[520px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {session.players.sort((a,b) => a.rank - b.rank).map((player) => (
                        <tr key={player.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2 px-3 font-mono text-slate-400 w-10 text-[11px] tabular-nums whitespace-nowrap">
                            #{player.rank}
                          </td>
                          <td className="py-2 px-3 font-medium text-slate-800">
                            <span className={player.draftedBy ? "line-through opacity-50 text-slate-400" : ""}>{player.name}</span>
                          </td>
                          <td className="py-2 px-3 text-right pr-4 whitespace-nowrap">
                            <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0", getPositionStyle(player.position))}>
                              {player.position}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollArea>
              </div>
            </div>
          </div>
        )}
      </div>

      <AlertDialog 
        open={!!draftToDelete} 
        onOpenChange={(open) => !open && setDraftToDelete(null)}
      >
        <AlertDialogContent className="liquid-glass border-slate-200 text-slate-900 bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-900">Permanently Delete Draft?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-500 text-xs">
              This will permanently remove "{draftToDelete?.name}" and all historical picks. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-200 hover:bg-slate-100 whitespace-nowrap shrink-0">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirmed} className="bg-rose-600 hover:bg-rose-500 text-white font-semibold whitespace-nowrap shrink-0">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DraftLayout>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <PageContent />
    </Suspense>
  );
}
