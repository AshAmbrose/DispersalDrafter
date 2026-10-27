import { Player, Team, Position } from './types';

export const MOCK_PLAYERS: Player[] = [
  { id: '1', name: 'Christian McCaffrey', position: 'RB', age: 27 },
  { id: '2', name: 'Justin Jefferson', position: 'WR', age: 24 },
  { id: '3', name: 'Patrick Mahomes', position: 'QB', age: 28 },
  { id: '4', name: 'Tyreek Hill', position: 'WR', age: 30 },
  { id: '5', name: 'Travis Kelce', position: 'TE', age: 34 },
  { id: '6', name: 'Austin Ekeler', position: 'RB', age: 28 },
  { id: '7', name: 'Josh Allen', position: 'QB', age: 27 },
  { id: '8', name: 'Ja\'Marr Chase', position: 'WR', age: 23 },
  { id: '9', name: 'Saquon Barkley', position: 'RB', age: 27 },
  { id: '10', name: 'Stefon Diggs', position: 'WR', age: 30 },
  { id: '11', name: 'A.J. Brown', position: 'WR', age: 26 },
  { id: '12', name: 'Nick Chubb', position: 'RB', age: 28 },
  { id: '13', name: 'CeeDee Lamb', position: 'WR', age: 24 },
  { id: '14', name: 'Davante Adams', position: 'WR', age: 31 },
  { id: '15', name: 'Jalen Hurts', position: 'QB', age: 25 },
  { id: '16', name: 'Garrett Wilson', position: 'WR', age: 23 },
  { id: '17', name: 'Bijan Robinson', position: 'RB', age: 22 },
  { id: '18', name: 'Tony Pollard', position: 'RB', age: 26 },
  { id: '19', name: 'Cooper Kupp', position: 'WR', age: 30 },
  { id: '20', name: 'Jonathan Taylor', position: 'RB', age: 25 },
];

export const MOCK_TEAMS: Team[] = [
  { id: 't1', name: 'Indigo Invaders', owner: 'Alice', color: '#4B0082' },
  { id: 't2', name: 'Orange Crushers', owner: 'Bob', color: '#FFA500' },
  { id: 't3', name: 'Grey Ghosts', owner: 'Charlie', color: '#808080' },
  { id: 't4', name: 'Draft Demons', owner: 'Diana', color: '#FF0000' },
];
