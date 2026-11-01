# Dispersal Drafter

A professional, real-time Dynasty Fantasy Dispersal Draft Platform built with **Next.js 15**, **React 19**, **Tailwind CSS**, and **Firebase Firestore**.

Dispersal Drafter coordinates complex multi-team dynasty fantasy football dispersal drafts, league contractions, and supplemental asset re-allocations with live synchronized boards, automated turn tracking, and role-scoped permissions.

---

## Key Highlights

- **Live Draft Board with Positional Color Tinting**: 
  - Real-time multi-team snake drafting with pick timers, on-the-clock indicators, and automatic turn progression.
  - Full-tile faded position color backgrounds (Quarterback: Sky Blue, Running Back: Emerald Green, Wide Receiver: Amber Gold, Tight End: Violet Purple, Defense: Rose Red, Rookie Draft Picks: Orange) for immediate visual identification of positional runs across rounds.
- **Role-Scoped Access Control**:
  - **Commissioner View**: Full administrative control, CSV and AI screenshot roster pool ingestion, team slot configuration, pick rollbacks, turn skips, and export capabilities.
  - **Drafting Player View**: Individual managers access their assigned team via secure private links (`/draft/{id}?code={code}`). Navigation is scoped exclusively to **My Picks**, **Live Board**, **Asset Pool**, and **Roster**. The Drafts Library and commissioner tools are completely hidden and protected.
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

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router, Server Components & Server Actions)
- **UI & Styling**: [React 19](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Persistence & Realtime**: [Firebase Firestore](https://firebase.google.com/)
- **AI Extraction**: [Google GenAI SDK](https://github.com/google-gemini/generative-ai-js) (Gemini Vision)
- **Data Ingestion**: [PapaParse](https://www.papaparse.com/)

---

## Getting Started

### Prerequisites

- Node.js 20 or higher
- npm, pnpm, or yarn

### Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/example/dispersal-drafter.git
   cd dispersal-drafter
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Add your server-side API keys (`GEMINI_API_KEY` for AI roster extraction, and optional `RESEND_API_KEY` for email notifications).

4. **Launch development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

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
