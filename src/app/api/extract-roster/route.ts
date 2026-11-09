import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

export interface ExtractedItem {
  name: string;
  position: "QB" | "RB" | "WR" | "TE" | "DEF" | "PICK";
  age: number;
  isPick: boolean;
  isTradedAway?: boolean;
  tradedTo?: string;
  discountReason?: string;
  inferredFields?: string[];
  notes?: string;
}

/**
 * Detects if a pick or player row indicates it was traded away to another player/manager.
 * Traded-away picks must be discounted from the active draft pool because the departing team no longer owns them.
 */
function detectTradedAway(rawName: string, rawNotes?: string, rawTradedTo?: string, flag?: boolean): { isTradedAway: boolean; cleanName: string; tradedTo?: string } {
  const combined = `${rawName} ${rawNotes || ""} ${rawTradedTo || ""}`;

  // Check for traded-away patterns (e.g. "Traded to @Dave", "to Team B", "Traded away")
  const tradedToPattern = /(?:traded\s+to|sent\s+to|sold\s+to|out\s+to|to)\s+(@[\w-]+|[A-Z][\w\s.-]{1,25})/i;
  const match = combined.match(tradedToPattern);

  let isTradedAway = !!flag;
  let tradedTo: string | undefined = rawTradedTo?.trim() || undefined;

  // Make sure we do NOT misinterpret "from @user" or "via Team X" as traded away
  const isAcquiredFromOther = /\b(from|via)\s+(@?[\w\s.-]+)/i.test(rawName);

  if (!isAcquiredFromOther && match) {
    isTradedAway = true;
    tradedTo = match[1].trim();
  } else if (/traded\s+away/i.test(combined)) {
    isTradedAway = true;
    tradedTo = tradedTo || "Another manager";
  }

  // Clean out the "Traded to..." substring from the display name
  let cleanName = rawName
    .replace(/\s*[-·(]?\s*(?:traded\s+to|sent\s+to|sold\s+to|out\s+to)\s*[^)\n\r]*/gi, "")
    .replace(/\s*\(\s*\)/g, "")
    .trim();

  return { isTradedAway, cleanName, tradedTo };
}

/**
 * Normalizes an extracted asset. Ensures all draft picks — regardless of whether
 * they appear in Taxi Squad, IR, Bench, Starters, or Draft Capital — are treated
 * identically as standard draft pick assets with position 'PICK' and year as age.
 * Also flags traded-away assets so they can be discounted.
 */
function normalizeAsset(raw: any): ExtractedItem | null {
  const rawNameStr = (raw.name || "").trim();
  if (!rawNameStr) return null;

  // Filter out UI section headers that might have been accidentally read as players
  const headerKeywords = [
    "active roster", "taxi squad", "starters", "bench", "injured reserve", 
    "future draft capital", "draft capital", "roster", "lineup", "ir", "taxi",
    "reserve", "practice squad", "taxi squad & traded picks"
  ];
  if (headerKeywords.includes(rawNameStr.toLowerCase())) {
    return null;
  }

  // Detect traded-away status and clean name
  const { isTradedAway, cleanName, tradedTo } = detectTradedAway(
    rawNameStr,
    raw.notes,
    raw.tradedTo,
    !!raw.isTradedAway
  );

  let name = cleanName;

  // Detect pick patterns:
  // e.g., '2025 1.02', '2025 Round 1', '25 1st', 'Round 1 (1.01)', '2026 2nd', etc.
  const isPickPattern = 
    /^(20\d\d|'\d\d|\d\d)?\s*(round\s*\d|\d\.\d\d|\d(st|nd|rd|th)|pick)/i.test(name) ||
    /round\s*\d/i.test(name) ||
    /\b(1\.\d\d|2\.\d\d|3\.\d\d|4\.\d\d|5\.\d\d)\b/.test(name) ||
    raw.position?.toUpperCase() === "PICK" ||
    !!raw.isPick;

  let isPick = isPickPattern;
  let position = (raw.position || "").toUpperCase().trim();
  let age = typeof raw.age === "number" && !isNaN(raw.age) ? raw.age : 0;

  if (isPick) {
    position = "PICK";
    // Extract year from name if available (e.g. 2025, 2026, 2027)
    const yearMatch = name.match(/\b(20\d\d)\b/);
    if (yearMatch) {
      age = parseInt(yearMatch[1], 10);
    } else if (age < 2000) {
      age = 2025; // default draft year
    }

    // Standardize pick name formatting if needed
    // e.g. "2025 1.02" -> "2025 Round 1 (1.02)"
    const slotMatch = name.match(/\b(20\d\d)?\s*(\d)\.(\d\d)\b/);
    if (slotMatch) {
      const year = slotMatch[1] || `${age}`;
      const round = slotMatch[2];
      const slot = `${round}.${slotMatch[3]}`;
      name = `${year} Round ${round} (${slot})`;
    } else {
      // e.g. "2025 1st" or "2025 Rd 1"
      const roundMatch = name.match(/\b(20\d\d)?\s*(?:round|rd)?\s*(\d)(?:st|nd|rd|th)?\b/i);
      if (roundMatch && roundMatch[2]) {
        const year = roundMatch[1] || `${age}`;
        const round = roundMatch[2];
        name = `${year} Round ${round}`;
      }
    }
  } else {
    // Validate position for NFL players
    if (!["QB", "RB", "WR", "TE", "DEF"].includes(position)) {
      position = "WR"; // fallback default
    }
    if (age <= 0 || age > 60) {
      age = 24; // realistic default NFL player age
    }
  }

  return {
    name,
    position: position as any,
    age,
    isPick,
    isTradedAway,
    tradedTo,
    discountReason: isTradedAway ? `Traded away to ${tradedTo || "another manager"}` : undefined,
    inferredFields: raw.inferredFields || [],
    notes: raw.notes || (isPick ? "Draft pick asset" : ""),
  };
}

function getValidGeminiKey(): string | undefined {
  const candidates = [
    process.env.GOOGLE_GENAI_API_KEY,
    process.env.GEMINI_API_KEY,
  ];
  for (const k of candidates) {
    if (k && k !== "MY_GEMINI_API_KEY" && k.startsWith("AIzaSy")) {
      return k;
    }
  }
  return candidates.find(k => k && k !== "MY_GEMINI_API_KEY") || process.env.GEMINI_API_KEY;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = getValidGeminiKey();

    if (!apiKey) {
      console.error("Missing Gemini API Key in server environment (GEMINI_API_KEY).");
      return NextResponse.json(
        { error: "AI extraction is not configured. Missing GEMINI_API_KEY." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { images } = body;

    if (!images || !Array.isArray(images) || images.length === 0) {
      return NextResponse.json(
        { error: "No screenshots provided for extraction." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // Build image parts for Gemini
    const imageParts: Array<{
      inlineData: {
        data: string;
        mimeType: string;
      };
    }> = [];

    for (let i = 0; i < images.length; i++) {
      const imgStr = images[i];
      let mimeType = "image/jpeg";
      let base64Data = imgStr;

      if (imgStr.startsWith("data:")) {
        const matches = imgStr.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          mimeType = matches[1];
          base64Data = matches[2];
        } else {
          const commaIdx = imgStr.indexOf(",");
          if (commaIdx !== -1) {
            base64Data = imgStr.substring(commaIdx + 1);
          }
        }
      }

      imageParts.push({
        inlineData: {
          data: base64Data,
          mimeType: mimeType || "image/jpeg",
        },
      });
    }

    const promptText = `
You are an expert Dynasty Fantasy Football Commissioner and Data Specialist.
Analyze the provided roster screenshots (from fantasy platforms like Sleeper, MyFantasyLeague, ESPN, Yahoo Fantasy, Fleaflicker).

TASK:
Extract every active NFL player and rookie/future draft pick shown across these roster screenshots.

CRITICAL RULES & GUIDELINES:
1. Uniform Pick Treatment & Multi-Team Protection:
   - All draft picks regardless of where they are displayed (Taxi Squad, Bench, Starters, IR, or Future Draft Capital) MUST be treated identically.
   - Any draft pick (e.g. '2025 1.02', '2025 1st', '2026 Round 2', '2025 Round 1 (1.01)') must have position set to 'PICK' and isPick set to true.
   - Set 'age' for all draft picks to the 4-digit draft year (e.g. 2025, 2026, 2027). If year is not mentioned, default to 2025.
   - Standardize pick names:
     * If slot is known: 'YYYY Round R (R.SS)' or 'YYYY R.SS' (e.g. '2025 Round 1 (1.02)')
     * If only round is known: 'YYYY Round R' (e.g. '2025 Round 1', '2026 Round 2')
   - MULTI-TEAM PICK PROTECTION: In dispersal drafts, multiple departing teams may each own their own generic round pick (e.g. Team 1 has a '2025 Round 2', and Team 2 ALSO has a '2025 Round 2'). Do NOT omit or merge generic picks across different teams or screenshots. Extract each pick so every orphan team's draft capital is preserved.

2. TRADED-AWAY PICKS MUST BE DISCOUNTED (CRITICAL):
   - In fantasy platforms (e.g. Sleeper, MFL), a draft pick row often indicates that this team traded the pick away to another player/team (e.g. "Traded to @username", "to Team X", "Sold to @manager").
   - If a pick row says it was TRADED TO another player or traded away, you MUST set:
     * 'isTradedAway': true
     * 'tradedTo': the username, team, or recipient specified (e.g. '@Commish', 'Team B')
   - Contrast with picks acquired from others (e.g. "from @user", "via Team B"): those picks ARE owned by this team and must have 'isTradedAway': false.
   - If a pick is marked 'isTradedAway: true', the system will automatically discount/exclude it from the dispersal pool since this team no longer owns it.

3. NFL Players:
   - Extract player name, position (strictly one of: 'QB', 'RB', 'WR', 'TE', 'DEF'), and current age.
   - If player position or age is not visible on the screenshot, look up and infer their true NFL position and age, and record ['position'] or ['age'] in 'inferredFields'.

4. Clean Data:
   - Do NOT include section headers or labels as players (e.g., skip 'ACTIVE ROSTER', 'TAXI SQUAD', 'BENCH', 'FUTURE DRAFT CAPITAL', 'IR').
   - Deduplicate players only if the exact same player was captured across scrolling screenshots of the same roster.
`;

    const contents = [
      ...imageParts,
      {
        text: promptText,
      },
    ];

    const schemaConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: {
              type: Type.STRING,
              description: "Full player name or standardized draft pick label.",
            },
            position: {
              type: Type.STRING,
              description: "Strictly QB, RB, WR, TE, DEF, or PICK.",
            },
            age: {
              type: Type.INTEGER,
              description: "Player age or 4-digit draft pick year (e.g. 2025).",
            },
            isPick: {
              type: Type.BOOLEAN,
              description: "True if this is a draft pick, false if an NFL player.",
            },
            isTradedAway: {
              type: Type.BOOLEAN,
              description: "True if this pick was traded to another player/team (must be discounted).",
            },
            tradedTo: {
              type: Type.STRING,
              description: "Username or team name the pick was traded to (if applicable).",
            },
            inferredFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of fields inferred or looked up (e.g. 'age', 'position').",
            },
            notes: {
              type: Type.STRING,
              description: "Brief comment or context (e.g. 'Traded to @user').",
            },
          },
          required: ["name", "position", "age", "isPick"],
        },
      },
    };

    let response;
    // Cheapest-first (USD per 1M tokens, input/output, as of Nov 2026). Falls through to the next model
    // on error, e.g. when a key has no access to gemini-2.5-flash-lite (existing users only).
    // Avoid "-latest" aliases: they can silently move to a pricier model.
    const candidateModels = [
      "gemini-2.5-flash-lite", // $0.10 / $0.40
      "gemini-3.1-flash-lite", // $0.25 / $1.50
      "gemini-3.5-flash-lite", // $0.30 / $2.50
    ];
    let lastError = null;

    for (const modelName of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents,
          config: schemaConfig,
        });
        if (response && response.text) {
          break;
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`Extraction attempt with ${modelName} failed (${err?.message}). Trying next candidate...`);
      }
    }

    if (!response || !response.text) {
      throw lastError || new Error("Failed to obtain response from Gemini models.");
    }

    const responseText = response.text || "[]";
    let rawParsed: any[] = [];
    try {
      rawParsed = JSON.parse(responseText);
    } catch (parseError) {
      console.error("Failed to parse Gemini JSON response:", responseText, parseError);
      return NextResponse.json(
        { error: "Failed to parse structured extraction response." },
        { status: 500 }
      );
    }

    // Separate active assets from discounted (traded-away) assets
    const activeAssets: ExtractedItem[] = [];
    const discountedAssets: ExtractedItem[] = [];

    // Duplicate tracking sets:
    // 1. Players: deduplicate identical player names
    const seenActivePlayers = new Set<string>();
    // 2. Specific pick slots: (e.g. 1.01 or 1.02) only one overall pick per slot
    const seenSpecificSlots = new Set<string>();
    // 3. Generic round picks: (e.g. "2025 Round 2") - PRESERVE multiple!
    const genericPickCounts: Record<string, number> = {};

    const seenDiscountedKeys = new Set<string>();

    for (const item of rawParsed) {
      const normalized = normalizeAsset(item);
      if (!normalized) continue;

      if (normalized.isTradedAway) {
        const key = `${normalized.name.toLowerCase()}:::${normalized.position}`;
        if (!seenDiscountedKeys.has(key)) {
          seenDiscountedKeys.add(key);
          discountedAssets.push(normalized);
        }
        continue;
      }

      // Handle active assets with smart pick duplicate protection:
      if (!normalized.isPick && normalized.position !== "PICK") {
        // NFL Player: Deduplicate identical names across scrolling screenshots
        const playerKey = normalized.name.toLowerCase();
        if (!seenActivePlayers.has(playerKey)) {
          seenActivePlayers.add(playerKey);
          activeAssets.push(normalized);
        }
      } else {
        // Draft Pick:
        // Check if pick has an explicit overall slot, e.g. "2025 Round 1 (1.02)"
        const slotMatch = normalized.name.match(/\((\d\.\d\d)\)/);
        if (slotMatch) {
          // Specific pick slot: deduplicate if same slot in same year
          const slotKey = `${normalized.age}:::${slotMatch[1]}`;
          if (!seenSpecificSlots.has(slotKey)) {
            seenSpecificSlots.add(slotKey);
            activeAssets.push(normalized);
          }
        } else {
          // Generic round pick without slot (e.g. "2025 Round 2"):
          // MULTI-TEAM PROTECTION: Do NOT discard! Multiple teams can each own a 2nd round pick.
          const baseName = normalized.name.replace(/\s*\(Pick\s*#\d+\)/i, "").trim();
          genericPickCounts[baseName] = (genericPickCounts[baseName] || 0) + 1;
          const count = genericPickCounts[baseName];

          activeAssets.push({
            ...normalized,
            name: count > 1 ? `${baseName} (Pick #${count})` : baseName,
            notes: count > 1 ? `Multi-team pick #${count}` : normalized.notes,
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      count: activeAssets.length,
      assets: activeAssets,
      discountedCount: discountedAssets.length,
      discountedAssets: discountedAssets,
    });
  } catch (err: any) {
    console.error("Screenshot roster extraction error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to extract roster from screenshots." },
      { status: 500 }
    );
  }
}
