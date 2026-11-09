import { Player, RosterRequirements, DEFAULT_ROSTER_REQUIREMENTS } from '@/lib/types';

/** Bench/IR room allowed on top of the starting lineup. */
const EXTRA_ROSTER_SPOTS = 18;

/** Maximum number of non-PICK assets a team may hold. */
export function getRosterLimit(reqs: RosterRequirements = DEFAULT_ROSTER_REQUIREMENTS): number {
  const starterSlots = Object.values(reqs.starters || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
  return (starterSlots > 0 ? starterSlots : 10) + EXTRA_ROSTER_SPOTS;
}

/** Positional cap for a position, or null when uncapped. */
export function getPositionMax(reqs: RosterRequirements, position: string): number | null {
  const max = reqs.maxPerPosition?.[position.toLowerCase() as keyof RosterRequirements['maxPerPosition']];
  return max !== null && max !== undefined && max > 0 ? max : null;
}

export interface TeamCounts {
  /** Drafted assets excluding PICKs (counts toward the roster limit). */
  rosterCount: number;
  /** Drafted assets per position, including PICK. */
  byPosition: Record<string, number>;
}

const EMPTY_COUNTS: TeamCounts = { rosterCount: 0, byPosition: {} };

/** One pass over the player pool producing per-team counts (replaces repeated filter() scans). */
export function buildTeamCounts(players: Player[]): Map<string, TeamCounts> {
  const map = new Map<string, TeamCounts>();
  for (const p of players) {
    if (!p.draftedBy) continue;
    let entry = map.get(p.draftedBy);
    if (!entry) {
      entry = { rosterCount: 0, byPosition: {} };
      map.set(p.draftedBy, entry);
    }
    if (p.position !== 'PICK') entry.rosterCount++;
    entry.byPosition[p.position] = (entry.byPosition[p.position] || 0) + 1;
  }
  return map;
}

export type DraftBlock =
  | { reason: 'position'; limit: number }
  | { reason: 'roster'; limit: number };

/** Returns why a team cannot draft this asset, or null if it can. */
export function getDraftBlock(
  player: Pick<Player, 'position'>,
  counts: TeamCounts = EMPTY_COUNTS,
  reqs: RosterRequirements = DEFAULT_ROSTER_REQUIREMENTS
): DraftBlock | null {
  const posMax = getPositionMax(reqs, player.position);
  if (posMax !== null && (counts.byPosition[player.position] || 0) >= posMax) {
    return { reason: 'position', limit: posMax };
  }
  if (player.position !== 'PICK') {
    const limit = getRosterLimit(reqs);
    if (counts.rosterCount >= limit) return { reason: 'roster', limit };
  }
  return null;
}
