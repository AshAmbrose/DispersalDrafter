export type Position = 'QB' | 'RB' | 'WR' | 'TE' | 'DEF' | 'PICK';

export const VALID_POSITIONS: Position[] = ['QB', 'RB', 'WR', 'TE', 'DEF', 'PICK'];

export interface Player {
  id: string;
  rank: number;
  name: string;
  position: Position;
  age: number;
  draftedBy?: string | null;
  teamId?: string | null;
  pickNumber?: number | null;
  creatorId?: string;
  members?: Record<string, string>;
}

export interface Team {
  id: string;
  name: string;
  owner: string;
  color: string;
  draftCode: string;
  draftId?: string;
  creatorId?: string;
  members?: Record<string, string>;
}

export interface Pick {
  round: number;
  overall: number;
  playerId: string;
  teamId: string;
  id: string;
  draftId: string;
  pickedAt: string;
  creatorId?: string;
  members?: Record<string, string>;
  isPass?: boolean;
}

export interface DraftSession {
  id: string;
  title: string;
  commissionerEmail?: string;
  webhookUrl?: string;
  players: Player[];
  teams: Team[];
  picks: Pick[];
  currentPickIndex: number;
  lastPickAt: string | null;
  config: {
    rounds: number;
    snake: boolean;
  };
}
