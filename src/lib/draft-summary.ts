import { Pick, Player, Team } from '@/lib/types';
import type { DraftSummaryPick } from '@/app/actions/draft-actions';

interface NewEntry {
  overall: number;
  teamName: string;
  playerName: string;
  position: string;
}

/** Builds the pick list sent in notifications using id lookups instead of per-pick array scans. */
export function buildSummaryPicks(
  picks: Pick[],
  playerById: Map<string, Player>,
  teamById: Map<string, Team>,
  newEntry: NewEntry
): DraftSummaryPick[] {
  const rows: DraftSummaryPick[] = picks.map(p => {
    const player = p.isPass ? undefined : playerById.get(p.playerId);
    return {
      overall: p.overall,
      teamName: teamById.get(p.teamId)?.name || p.teamId,
      playerName: p.isPass ? 'PASSED' : (player?.name || p.playerId),
      position: p.isPass ? '-' : (player?.position || 'N/A'),
    };
  });
  rows.push(newEntry);
  return rows.sort((a, b) => a.overall - b.overall);
}
