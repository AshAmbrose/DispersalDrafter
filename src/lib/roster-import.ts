import { Position } from '@/lib/types';

export interface QueuedScreenshot {
  id: string;
  name: string;
  dataUrl: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  width: number;
  height: number;
  uploadedAt: number;
}

export interface ExtractedAsset {
  tempId: string;
  rank: number;
  name: string;
  position: Position;
  age: number;
  isPick: boolean;
  inferredFields?: string[];
  notes?: string;
}

export interface DiscountedAsset {
  tempId: string;
  name: string;
  position: Position;
  age: number;
  isPick: boolean;
  tradedTo?: string;
  discountReason?: string;
  notes?: string;
}

/**
 * Removes duplicate assets from a merged multi-screenshot extraction and renumbers ranks.
 * Players are deduplicated by name; specific pick slots (e.g. 1.01) by year+slot; generic round
 * picks are preserved and numbered, since several departing teams can own the same round.
 */
export function deduplicateAssets(extractedAssets: ExtractedAsset[]): { assets: ExtractedAsset[]; preservedPickDuplicates: number } {
    const seenPlayers = new Set<string>();
    const seenSpecificSlots = new Set<string>();
    const genericPickCounts: Record<string, number> = {};
    const deduplicated: ExtractedAsset[] = [];
    let preservedPickDuplicates = 0;

    extractedAssets.forEach((item) => {
      if (!item.isPick && item.position !== "PICK") {
        // NFL Player: deduplicate identical names across scrolling screenshots
        const pKey = item.name.trim().toLowerCase();
        if (!seenPlayers.has(pKey)) {
          seenPlayers.add(pKey);
          deduplicated.push(item);
        }
      } else {
        // Draft Pick:
        // Check if pick has an explicit slot like (1.01) or (2.04)
        const slotMatch = item.name.match(/\((\d\.\d\d)\)/);
        if (slotMatch) {
          // Specific pick slot: only one overall pick per slot
          const slotKey = `${item.age}:::${slotMatch[1]}`;
          if (!seenSpecificSlots.has(slotKey)) {
            seenSpecificSlots.add(slotKey);
            deduplicated.push(item);
          }
        } else {
          // Generic round pick (e.g. "2025 Round 2"):
          // Multi-team protection: PRESERVE multiple round picks belonging to different departing teams!
          const baseName = item.name.replace(/\s*\(Pick\s*#\d+\)/i, "").trim();
          genericPickCounts[baseName] = (genericPickCounts[baseName] || 0) + 1;
          const count = genericPickCounts[baseName];

          if (count > 1) {
            preservedPickDuplicates++;
          }

          deduplicated.push({
            ...item,
            name: count > 1 ? `${baseName} (Pick #${count})` : baseName,
            notes: count > 1 ? `Multi-team pick #${count}` : item.notes,
          });
        }
      }
    });

  const assets = deduplicated.map((item, idx) => ({ ...item, rank: idx + 1 }));
  return { assets, preservedPickDuplicates };
}
