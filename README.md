# Dispersal Drafter

A modern, real-time Dynasty Fantasy Dispersal Draft Platform built with Next.js 15, React 19, Tailwind CSS, and Firebase Firestore.

## Overview

Dispersal Drafter streamlines the complex process of running dynasty fantasy dispersal drafts, league contractions, and supplemental asset re-allocations. It provides a real-time synchronized live draft board, team roster management, asset pool validation with CSV import, and commissioner webhook alerts for Discord and Slack.

## Key Features

- **Live Draft Board**: Real-time multi-team snake drafting with pick timers, on-the-clock indicators, and automatic turn progression.
- **Asset Pool Management**: High-speed CSV asset ingestion with strict validation for player names, positions (QB, RB, WR, TE, PICKS, etc.), ages, and rankings.
- **Roster & Team View**: Dynamic per-team roster allocations, positional distribution breakdown, and trade reconciliation.
- **Multi-Owner Collaboration**: Seamless multi-user state synchronization powered by Firebase Firestore with offline fallbacks.
- **Webhook Integrations**: Automated real-time notifications for picks, turn alerts, and draft updates dispatched to Discord or Slack.
- **Modern Liquid Glass Aesthetic**: Crisp, flattened liquid-glass UI with translucent elevation, refined typography, and responsive controls.

## Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router)
- **UI Library**: [React 19](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Data & Realtime**: [Firebase Firestore](https://firebase.google.com/)
- **CSV Parsing**: [PapaParse](https://www.papaparse.com/)
- **Components**: Headless Radix UI primitives & custom components

## Getting Started

### Prerequisites

- Node.js 20 or higher
- npm, pnpm, or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/<your-username>/dispersal-drafter.git
   cd dispersal-drafter
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env.local
   ```

4. Run the local development server:
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm run dev`: Starts the Next.js development server on port 3000.
- `npm run build`: Compiles the production build with standalone output.
- `npm run start`: Runs the built production application.
- `npm run lint`: Checks for linting errors across the codebase.
- `npm run typecheck`: Validates TypeScript types across all files.

## License

MIT
