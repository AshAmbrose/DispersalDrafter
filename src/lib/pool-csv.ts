import { Player, Position, VALID_POSITIONS } from '@/lib/types';

const REQUIRED_COLUMNS = ['rank', 'name', 'position', 'age'];

export type PoolParseResult =
  | { kind: 'empty' }
  | { kind: 'missing-columns'; missing: string[] }
  | { kind: 'parsed'; players: Player[]; errors: string[] };

/**
 * Validates rows parsed from a pool CSV (headers already trimmed and lower-cased).
 * Row numbers in error messages are spreadsheet rows (header = row 1).
 */
export function parsePoolRows(rawData: any[]): PoolParseResult {
  if (rawData.length === 0) return { kind: 'empty' };

  const headers = Object.keys(rawData[0]);
  const missing = REQUIRED_COLUMNS.filter(h => !headers.includes(h));
  if (missing.length > 0) return { kind: 'missing-columns', missing };

  const validPlayers: Player[] = [];
  const validationErrors: string[] = [];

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

  return { kind: 'parsed', players: validPlayers, errors: validationErrors };
}
