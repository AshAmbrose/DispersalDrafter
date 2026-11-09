import Papa from 'papaparse';
import { Player, Team } from '@/lib/types';

interface ExportablePick {
  overall: number;
  round: number;
  teamId: string;
  playerId: string;
}

/** Builds the draft-results CSV and triggers a browser download. Does not mutate its inputs. */
export function downloadResultsCsv(picks: ExportablePick[], players: Player[], teams: Team[], title: string) {
  const playerById = new Map(players.map(p => [p.id, p]));
  const teamById = new Map(teams.map(t => [t.id, t]));

  const picksData = [...picks].sort((a, b) => a.overall - b.overall).map(p => {
    const player = playerById.get(p.playerId);
    const team = teamById.get(p.teamId);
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
}
