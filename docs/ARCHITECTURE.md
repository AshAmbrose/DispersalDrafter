# Dispersal Drafter: Technical Architecture & System Documentation

This document provides a comprehensive technical overview of **Dispersal Drafter**, detailing its architectural design, component hierarchy, role-based security isolation, data model, and runtime workflows.

---

## 1. Executive Summary & Purpose

In Dynasty Fantasy Football leagues, when multiple franchises lose their managers or undergo contraction, their combined rosters and future draft picks are pooled together into a **Dispersal Draft**. New or remaining managers participate in a snake draft to select players and rookie draft capital to build their new rosters.

Dispersal Drafter provides a dedicated, real-time platform that handles:
1. **Asset Ingestion**: Ingesting rosters and draft capital via CSV upload or AI-powered screenshot vision extraction (Sleeper, MFL, ESPN, Yahoo).
2. **Turn-Based Drafting**: Real-time snake draft progression with pick clocks, turn locks, and multi-device synchronization.
3. **Role-Based Access**: Strict boundary separation between the **Draft Commissioner** (managing the league), **Drafting Players** (restricted to their individual team), and **Spectators** (read-only observers).
4. **Live Board Visualization**: Color-coded position grid giving visual transparency into draft runs across Quarterbacks, Running Backs, Wide Receivers, Tight Ends, Defenses, and Rookie Picks.

---

## 2. Directory Structure & Key Modules

```
├── docs/
│   ├── ARCHITECTURE.md          # Comprehensive architectural and system documentation
│   └── blueprint.md             # Original product blueprint and core specifications
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── extract-roster/  # Gemini vision route for screenshot roster extraction
│   │   ├── draft/
│   │   │   └── [draftId]/
│   │   │       ├── page.tsx     # Player drafting room ("My Picks")
│   │   │       ├── board/       # Live draft board view
│   │   │       ├── pool/        # Public / spectator available asset pool view
│   │   │       └── roster/      # Team roster breakdown view (Starters, Bench, Picks)
│   │   ├── layout.tsx           # Next.js root layout with ambient glass theme & providers
│   │   ├── page.tsx             # Commissioner home, draft library, setup & controls
│   │   └── globals.css          # Tailwind CSS global stylesheet
│   ├── components/
│   │   ├── DraftBoard.tsx       # Live draft board matrix with faded position colors
│   │   ├── DraftLayout.tsx      # Role-isolated navigation header and layout wrapper
│   │   ├── DraftProvider.tsx    # Context provider, Firestore sync, and turn progression
│   │   ├── PlayerTable.tsx      # Searchable, filterable player table with turn locks
│   │   ├── ScreenshotRosterImporter.tsx # Multi-image screenshot uploader and staging review
│   │   └── ui/                  # Headless Radix UI components (Dialog, Alert, Table, etc.)
│   ├── firebase/
│   │   ├── client-provider.tsx  # Client-side Firebase initialization wrapper
│   │   ├── provider.tsx         # Firebase React context & auth state listener
│   │   └── firestore/           # React hooks for Firestore documents and collections
│   └── lib/
│       ├── image-compression.ts # Client-side image resizing prior to AI transmission
│       ├── types.ts             # Domain models (Player, Team, Pick, DraftSession, Position)
│       └── utils.ts             # Tailwind class-merging helper (cn)
├── README.md                    # Project overview, setup, and run instructions
└── package.json                 # Dependency manifests and run scripts
```

---

## 3. Role-Based Access Control & Navigation Security

Dispersal Drafter separates three user profiles in the UI. **These boundaries are enforced by the client only.** The shipped `firestore.rules` is intentionally open (`allow ... if true`) and the app identifies users by a browser-local ID when Firebase anonymous sign-in is unavailable, so the database itself does not distinguish commissioners, players and spectators. Treat the app as suitable for trusted leagues:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        ROLE BOUNDARY MATRIX                            │
├──────────────────────┬───────────────┬─────────────────┬───────────────┤
│ Feature / Route      │ Commissioner  │ Drafting Player │ Spectator     │
├──────────────────────┼───────────────┼─────────────────┼───────────────┤
│ Drafts Library (/)   │ Full Access   │ Hidden / Blocked│ View-only list│
│ Configure New Draft  │ Full Access   │ Hidden / Blocked│ Hidden        │
│ Owner Private Links  │ Full View/Copy│ Hidden          │ Hidden        │
│ Rollback / Delete    │ Full Access   │ Hidden          │ Hidden        │
│ Make Draft Pick      │ Only if owner │ When on clock   │ Disabled      │
│ Live Board (/board)  │ Full View     │ Full View       │ Full View     │
│ Asset Pool (/pool)   │ Full View     │ Full View       │ Full View     │
│ Team Roster (/roster)│ Full View     │ Full View       │ Full View     │
│ Wordmark Link        │ Navigates /   │ Scoped to Picks │ Scoped to Board
└──────────────────────┴───────────────┴─────────────────┴───────────────┘
```

### Why Drafting Players Cannot Access the Drafts Library:
When the commissioner generates private links for league members, each link contains a unique draft code (e.g., `/draft/xyz?code=A9F2C1`). 
- **Route Isolation**: On any route where a draft code is active or where the user is an authenticated participant rather than the owner, `isPlayerDrafting` evaluates to `true`.
- **Top Header**: The "Drafts Library" tab is removed from both desktop and mobile navigation strips.
- **Logo Wordmark**: Clicking the branding wordmark directs the player back to their team's private draft room (`/draft/{draftId}?code={code}`), completely preventing access to the commissioner's administrative control panel or other teams' private links.
- **Route Guard on `/`**: If a non-commissioner participant manually accesses `/?draftId=...`, an automated route guard redirects them to `/draft/{draftId}/board`.

---

## 4. Live Board Architecture & Positional Color Tinting

The `DraftBoard` component renders a 2D matrix matching the exact structure of real-world fantasy football draft boards:

### 1. Snake Reversal Logic
On even rounds ($2, 4, 6, \dots$), when `session.config.snake === true`, pick numbers reverse:
$$\text{Overall Pick} = (\text{Round} - 1) \times N_{\text{teams}} + (N_{\text{teams}} - \text{Column Index})$$
On odd rounds ($1, 3, 5, \dots$), pick numbers follow linear progression:
$$\text{Overall Pick} = (\text{Round} - 1) \times N_{\text{teams}} + (\text{Column Index} + 1)$$

### 2. Positional Color Scheme (Faded Full-Tile Backgrounds)
Each cell corresponding to an executed draft pick is tinted with a soft, faded background color corresponding to the drafted asset's position:
- **Quarterback (`QB`)**: `bg-sky-100/60`, border `sky-200/80`, text `sky-950`
- **Running Back (`RB`)**: `bg-emerald-100/60`, border `emerald-200/80`, text `emerald-950`
- **Wide Receiver (`WR`)**: `bg-amber-100/60`, border `amber-200/80`, text `amber-950`
- **Tight End (`TE`)**: `bg-violet-100/60`, border `violet-200/80`, text `violet-950`
- **Team Defense (`DEF`)**: `bg-rose-100/60`, border `rose-200/80`, text `rose-950`
- **Rookie Draft Pick (`PICK`)**: `bg-orange-100/60`, border `orange-200/80`, text `orange-950`
- **Unpicked / Active Turn**: `bg-sky-50/90` with glowing `border-sky-500` ring.
- **Passed / Cap Reached**: `bg-rose-50/50` with uppercase indicator.

---

## 5. Firestore Data Model & Schema

All draft operations are persisted in Firebase Firestore under a scalable hierarchical structure:

### Root Document: `/drafts/{draftId}`
- `name`: String — Display title of the dispersal draft.
- `creatorId`: String — Firebase Auth UID of the draft commissioner.
- `status`: String — `'in_progress'` | `'completed'`.
- `currentPickIndex`: Number — Current overall pick number on the clock (1-indexed).
- `rounds`: Number — Total rounds scheduled for the dispersal draft.
- `snake`: Boolean — Whether rounds alternate picking direction.
- `createdAt` / `updatedAt`: Firestore ServerTimestamp.
- `members`: Map — `{ [uid]: 'owner' | 'participant' }`.

### Subcollections:
1. **`/drafts/{draftId}/players/{playerId}`**:
   - `name`: String (e.g. `'Justin Jefferson'`)
   - `position`: `'QB' | 'RB' | 'WR' | 'TE' | 'DEF' | 'PICK'`
   - `age`: Number (Player age or 4-digit draft pick year)
   - `rank`: Number (Consensus ranking)
   - `draftedBy`: String | null (Assigned team ID)
   - `pickNumber`: Number | null (Overall pick number)

2. **`/drafts/{draftId}/teams/{teamId}`**:
   - `name`: String (e.g. `'Team 1'`)
   - `draftCode`: String (Unique 6-character secret claim code)
   - `color`: String (Assigned theme color)

3. **`/drafts/{draftId}/draftPicks/{pickId}`**:
   - `overall`: Number (1-based overall pick index)
   - `round`: Number (1-based round index)
   - `playerId`: String (Drafted asset ID or `'PASSED'`)
   - `teamId`: String (Selecting team ID)
   - `pickedAt`: ISO string timestamp
   - `isPass`: Boolean (True if turn was skipped/passed)

4. **`/drafts/{draftId}/participants/{userId}`**:
   - `teamId`: String (Claimed team identifier)
   - `assignedAt`: ISO string timestamp

---

## 6. AI Vision Roster Parsing Pipeline

1. **Upload**: Commissioners upload multi-page screenshots from their fantasy platform.
2. **Client Compression** (`image-compression.ts`): Large images (such as high-res iPhone Retina screenshots) are resized client-side to ensure fast transmission and avoid payload timeouts.
3. **Extraction Route** (`/api/extract-roster`):
   - Invokes Google Gemini Vision (`gemini-2.5-flash` / `gemini-3.8-flash`).
   - Uses strict JSON structured output schemas (`Type.ARRAY` of `ExtractedItem`).
   - Standardizes rookie pick naming conventions (`2025 Round 1 (1.02)`).
   - Identifies traded-away capital and separates it into a discounted pool.
   - Preserves generic multi-team picks (e.g. if two orphan teams each have a 2nd round pick, both are retained).
4. **Staging & Validation**: The commissioner reviews the parsed list in `ScreenshotRosterImporter`, adjusts rankings or positions if needed, and commits the finalized assets into Firestore.

---

## 7. Developer & Maintenance Workflows

- **Local Development**: `npm run dev` (starts on port 3000).
- **TypeScript Typecheck**: `npm run typecheck` (`tsc --noEmit`).
- **Code Linting**: `npm run lint` (`eslint .`).
- **Production Build**: `npm run build` (`next build`).
