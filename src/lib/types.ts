/**
 * @file types.ts
 * @description Core TypeScript type definitions and interfaces for the Dispersal Drafter engine.
 * 
 * Defines domain entities:
 * - `Position`: Supported fantasy asset positions (offensive, defensive, and future rookie picks).
 * - `Player`: Draftable asset record, containing rankings, eligibility, and assignment metadata.
 * - `Team`: Participating fantasy team in a dispersal draft with unique private owner claim codes.
 * - `Pick`: Immutable record of an executed selection or pass in the draft ledger.
 * - `DraftSession`: Aggregated state of an active or historical dispersal draft session.
 */

/**
 * Valid asset positions recognized by the dispersal draft platform.
 * Includes traditional football positions (QB, RB, WR, TE, DEF) as well
 * as dynasty future rookie draft picks (PICK).
 */
export type Position = 'QB' | 'RB' | 'WR' | 'TE' | 'DEF' | 'PICK';

/**
 * Array of all supported position identifiers for runtime schema validation.
 */
export const VALID_POSITIONS: Position[] = ['QB', 'RB', 'WR', 'TE', 'DEF', 'PICK'];

/**
 * Represents a single asset (player or draft pick) in the dispersal pool.
 */
export interface Player {
  /** Unique Firestore document identifier for the asset */
  id: string;
  /** Overall consensus ranking (1-based index) */
  rank: number;
  /** Full player or pick name (e.g., 'Patrick Mahomes', '2025 Early 1st') */
  name: string;
  /** Standard fantasy position code */
  position: Position;
  /** Player age in years (or 0 for rookie picks) */
  age: number;
  /** Identifier of the team that drafted this player, or null if still available */
  draftedBy?: string | null;
  /** Deprecated legacy alias for draftedBy */
  teamId?: string | null;
  /** Overall selection number when drafted (e.g., 14) */
  pickNumber?: number | null;
  /** Firestore owner UID who initialized the draft */
  creatorId?: string;
  /** Security membership map for multi-role security rules */
  members?: Record<string, string>;
}

/**
 * Represents a fantasy franchise participating in the dispersal draft.
 */
export interface Team {
  /** Unique team identifier (e.g., 'team_1') */
  id: string;
  /** Display team name (editable by commissioner or owner) */
  name: string;
  /** Name or handle of the team owner */
  owner: string;
  /** Color theme assigned to the team */
  color: string;
  /** Unique 6-character private access code used to generate the owner's private drafting link */
  draftCode: string;
  /** Parent draft session identifier */
  draftId?: string;
  /** Firestore owner UID who initialized the draft */
  creatorId?: string;
  /** Security membership map for multi-role security rules */
  members?: Record<string, string>;
}

/**
 * Immutable historical record of a single draft pick or pass event.
 */
export interface Pick {
  /** Round number in which this pick took place (1-based) */
  round: number;
  /** Overall draft pick number across all rounds (1-based) */
  overall: number;
  /** ID of the drafted player, or 'PASSED' if the team passed on this turn */
  playerId: string;
  /** ID of the team making the pick */
  teamId: string;
  /** Unique Firestore pick document identifier */
  id: string;
  /** Parent draft session identifier */
  draftId: string;
  /** ISO-8601 timestamp string when the pick was registered */
  pickedAt: string;
  /** Firestore owner UID who initialized the draft */
  creatorId?: string;
  /** Security membership map for multi-role security rules */
  members?: Record<string, string>;
  /** Flag indicating if the pick was an intentional or auto-skip pass */
  isPass?: boolean;
}

/**
 * Aggregated representation of a draft session combining root config, teams, assets, and pick ledger.
 */
export interface DraftSession {
  /** Unique draft session identifier */
  id: string;
  /** User-facing draft title (e.g., 'Apex Dynasty Dispersal Draft') */
  title: string;
  /** Optional commissioner contact email for summary alerts */
  commissionerEmail?: string;
  /** Optional webhook endpoint (Discord/Slack) for real-time pick notifications */
  webhookUrl?: string;
  /** All assets in the draft pool (available and drafted) */
  players: Player[];
  /** Participating teams in order of slot assignment */
  teams: Team[];
  /** Ordered ledger of all completed picks and passes */
  picks: Pick[];
  /** Overall pick index currently on the clock (1-based) */
  currentPickIndex: number;
  /** ISO timestamp of the most recent pick event, used for clock timers */
  lastPickAt: string | null;
  /** Configuration settings governing round count and draft format */
  config: {
    /** Total number of rounds to execute */
    rounds: number;
    /** Whether the draft alternates order every round (snake) or remains linear */
    snake: boolean;
    /** Custom roster requirements specifying starters and positional maximums */
    rosterRequirements?: RosterRequirements;
  };
}

/**
 * Custom roster requirements defined by the commissioner.
 */
export interface RosterRequirements {
  /** Required number of starters per designated slot */
  starters: {
    qb: number;
    rb: number;
    wr: number;
    te: number;
    flex: number;
    superflex: number;
    def: number;
  };
  /** Maximum number of players a team is allowed to draft per position (null or 0 = unlimited) */
  maxPerPosition: {
    qb?: number | null;
    rb?: number | null;
    wr?: number | null;
    te?: number | null;
    def?: number | null;
    pick?: number | null;
  };
}

/**
 * Standard default fantasy football roster requirements (10 starters, standard dynasty caps).
 */
export const DEFAULT_ROSTER_REQUIREMENTS: RosterRequirements = {
  starters: {
    qb: 1,
    rb: 2,
    wr: 2,
    te: 1,
    flex: 2,
    superflex: 1,
    def: 1,
  },
  maxPerPosition: {
    qb: 4,
    rb: 8,
    wr: 10,
    te: 4,
    def: 2,
    pick: null,
  },
};

