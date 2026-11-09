# Dispersal Drafter

A professional, real-time Dynasty Fantasy Dispersal Draft Platform built with **Next.js 15**, **React 19**, **Tailwind CSS**, and **Firebase Firestore**.

Dispersal Drafter coordinates complex multi-team dynasty fantasy football dispersal drafts, league contractions, and supplemental asset re-allocations with live synchronized boards, automated turn tracking, and role-scoped permissions.

---

## Key Highlights

- **Live Draft Board with Positional Color Tinting**: 
  - Real-time multi-team snake drafting with pick timers, on-the-clock indicators, and automatic turn progression.
  - Full-tile faded position color backgrounds (Quarterback: Sky Blue, Running Back: Emerald Green, Wide Receiver: Amber Gold, Tight End: Violet Purple, Defense: Rose Red, Rookie Draft Picks: Orange) for immediate visual identification of positional runs across rounds.
- **Role-Scoped Access Control**:
  - **Commissioner View**: Full administrative control, CSV and AI screenshot roster pool ingestion, team slot configuration, pick rollbacks, and export capabilities.
  - **Drafting Player View**: Individual managers access their assigned team via secure private links (`/draft/{id}?code={code}`). Navigation is scoped to **My Picks**, **Live Board**, **Asset Pool**, and **Roster**, and the Drafts Library and commissioner tools are hidden from players in the UI. Note that these roles are enforced by the app's interface, not by the database; see the security note under *Getting Started*.
  - **Public Spectator View**: Read-only live board and asset pool for league observers.
- **AI-Powered Screenshot Ingestion**:
  - Ingests Sleeper, MFL, ESPN, and Yahoo roster screenshots via Google Gemini Vision (`/api/extract-roster`).
  - Automatically identifies rookie draft picks, handles multi-team generic capital, discounts traded-away assets, and provides an interactive pre-commit review table.
- **CSV & Manual Pool Ingestion**:
  - Drag-and-drop CSV parser with automatic column mapping for Name, Position, Age, and Consensus Rank.
- **Instant Cloud Sync**:
  - Zero-latency multi-client state synchronization powered by Firebase Firestore with optimistic client updates.

---

## Application Structure & Routes

| Route | Target Audience | Purpose |
| :--- | :--- | :--- |
| `/` | Commissioner | Drafts library, new draft creator, and administrative controls (when managing an active draft). |
| `/draft/[draftId]?code=...` | Drafting Player | Private team draft room (**My Picks**). Shows current turn, available pool, pick buttons, and recent selections. |
| `/draft/[draftId]/board` | League / Public | **Live Draft Board**. 2D snake matrix with round stats, timers, and faded position color tiles. |
| `/draft/[draftId]/pool` | League / Public | **Asset Pool**. Filterable, read-only list of all unselected players and rookie picks. |
| `/draft/[draftId]/roster` | Team Owners | **Roster Overview**. Detailed breakdown of acquired assets across Starters, Bench, and Future Picks. |

For an in-depth architectural breakdown, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router and API routes)
- **UI & Styling**: [React 19](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Persistence & Realtime**: [Firebase Firestore](https://firebase.google.com/)
- **AI Extraction**: [Google GenAI SDK](https://github.com/google-gemini/generative-ai-js) (Gemini Vision)
- **Data Ingestion**: [PapaParse](https://www.papaparse.com/)

---

## Getting Started

### Prerequisites

- Node.js 20 or higher
- npm (the repo ships a `package-lock.json`; other package managers are untested)
- A Google Gemini API key, only if you want AI screenshot import (CSV import works without one)

### Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/AshAmbrose/DispersalDrafter.git
   cd DispersalDrafter
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Create a Firebase project** (free Spark plan is enough):
   1. In the [Firebase console](https://console.firebase.google.com/), create a project.
   2. Add a **Web app** (the `</>` icon) and keep its config values handy.
   3. Go to **Build > Firestore Database** and create a database. Note its ID: `(default)` unless you
      created a named database.
   4. Open the database's **Rules** tab, paste in the contents of [firestore.rules](firestore.rules),
      and publish. The repo has no `firebase.json`, so deploying through the console is the simplest route.

   > **Security note:** the bundled `firestore.rules` is deliberately open: anyone who has the app and
   > the Firebase config can read, write and delete draft data (`allow ... if true`). Commissioner,
   > player and spectator roles, and team access codes, are enforced by the UI only, not by the
   > database. This suits a trusted league where drafts are shared by private link. Do not rely on it
   > for anything sensitive, and do not reuse a Firebase project that holds other data. Real
   > enforcement would need Firebase Anonymous Authentication plus rules that check ownership.

4. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in the `NEXT_PUBLIC_FIREBASE_*` values from step 3 (project ID, app ID and API key are
   required; leave the database ID empty to use `(default)`). If any required value is missing, the
   app falls back to the committed `firebase-applet-config.json`, which is the author's own Google AI
   Studio project, so **set these before running the app** or you will be using someone else's database.
   These values are baked in at build time: restart `npm run dev` or rebuild after changing them.

   Set `GEMINI_API_KEY` in `.env.local` to enable AI screenshot import. The server also accepts
   `GOOGLE_GENAI_API_KEY` as an alternative name, so you only need one of the two. The key is read
   server-side only and is never sent to the browser. Without it, screenshot import returns an error
   and CSV import still works.

   > **Cost note:** each screenshot import makes a Gemini API call. The app uses Gemini Flash-Lite
   > models to keep this cheap, but check [Google's current pricing](https://ai.google.dev/gemini-api/docs/pricing).

5. **Launch development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Running a Draft

1. **Create the draft** (commissioner, on `/`): choose *New Draft*, then set the name, number of teams,
   rounds, and roster requirements (starting lineup slots and per-position caps). The last step
   reviews the setup and launches the draft.
2. **Load the asset pool**: either upload a CSV or import roster screenshots.
   - **CSV**: the header row must be `Rank,Name,Position,Age`. `Position` must be one of
     `QB, RB, WR, TE, DEF, PICK`. `Age` may be a number or `N/A`; for picks use the 4-digit year.
     Empty rows are skipped and invalid rows are reported with their row number.
     See [docs/sample-pool.csv](docs/sample-pool.csv).
   - **Screenshots**: upload roster screenshots (Sleeper, MFL, ESPN, Yahoo) and review the extracted
     table before committing. Traded-away picks are separated out and discounted.
3. **Share links**: the commissioner view lists a private link per team (`/draft/{id}?code={code}`).
   Send each manager their own link. There is also a read-only spectator link for the live board.
4. **Draft**: teams pick when on the clock. Teams that are full or capped on every remaining asset are
   skipped automatically. The commissioner can roll back to an earlier pick.
5. **Export**: download the results as CSV from the drafts library or the active draft.

---

## Available Scripts

- `npm run dev`: Starts the Next.js development server on port 3000.
- `npm run build`: Compiles production build.
- `npm run start`: Starts the compiled production server.
- `npm run lint`: Validates code quality and runs ESLint.
- `npm run typecheck`: Validates TypeScript types across the entire project (`tsc --noEmit`).

---

## License

MIT License. Built for dynasty fantasy football commissioners and leagues.
