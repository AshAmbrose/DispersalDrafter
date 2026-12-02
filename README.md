# Dispersal Drafter

A web app for running live dispersal drafts in dynasty fantasy football leagues.

![The live draft board partway through a four-team draft](docs/images/live-board.png)

## Why I built this

I run dynasty fantasy football leagues. Every so often a manager leaves, or the league shrinks, and the orphaned rosters and future picks need to go back out to the remaining teams through a "dispersal draft".

Doing that over group chat and spreadsheets was slow and messy. People lost track of whose turn it was, picks got missed, and someone (usually me) had to keep a master list up to date by hand. So I built something to handle it.

The leagues I run now use it for our drafts. I built it with AI coding tools: it started life in Google AI Studio, and I've since moved it into VS Code and kept developing it with Claude Code. It's also been a good way for me to learn how to take an idea from a prototype to something real people use.

## What it does

- **Live draft board.** Everyone sees the same board, updated as picks happen. It shows whose turn it is, how long they've been on the clock, and colors each pick by position so you can spot runs on a position at a glance.
- **Private links for each team.** The commissioner sends each manager their own link. Managers can only pick for their own team, and they don't see the commissioner's tools.
- **Spectator view.** Anyone else in the league can follow along with a read-only link.
- **Load players from a screenshot.** Upload screenshots of the orphaned rosters from Sleeper, MFL, ESPN or Yahoo, and the app uses Google Gemini to read the players and picks off the image. You check the list before anything is saved, and picks that have already been traded away are separated out.
- **Or load them from a CSV.** If you'd rather type the pool up yourself, upload a simple spreadsheet instead.
- **Roster rules.** Set starting lineup slots and caps per position. Teams that are full get skipped automatically.
- **Undo and export.** The commissioner can roll back to an earlier pick, and download the results as a CSV when it's done.

Here's the screenshot import in action. Gemini has read the rosters, filled in missing ages, and set aside two picks that had already been traded away:

![Reviewing players and picks pulled from roster screenshots](docs/images/screenshot-import.png)

## Pages

| Page | Who it's for | What's on it |
| :--- | :--- | :--- |
| `/` | Commissioner | Your drafts, setting up a new draft, and the admin controls |
| `/draft/[draftId]?code=...` | Each manager | Their private draft room, where they make their picks |
| `/draft/[draftId]/board` | Everyone | The live draft board |
| `/draft/[draftId]/pool` | Everyone | Players and picks still available |
| `/draft/[draftId]/roster` | Everyone | What each team has drafted so far |

There's more detail on how it fits together in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Built with

- [Next.js](https://nextjs.org/) and [React](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/) for styling
- [Firebase Firestore](https://firebase.google.com/) to store drafts and keep everyone's screen in sync
- [Google Gemini](https://ai.google.dev/) to read roster screenshots
- [PapaParse](https://www.papaparse.com/) for CSV uploads

## A note on security

This was built for a league of friends, so it trusts the people using it. The database rules are wide open (`allow ... if true` in `firestore.rules`), which means anyone with the app and its Firebase config can read, change or delete draft data. The commissioner, manager and spectator roles, and the team links, only control what each person sees in the app. The database itself doesn't check any of it.

That's fine for a friendly league sharing private links. Don't use it for anything sensitive, and don't point it at a Firebase project that holds other data. The proper fix would be Firebase anonymous sign-in plus rules that check who owns what.

## Running it yourself

You'll need Node.js 20 or newer and npm. A Google Gemini API key is only needed if you want screenshot import, since CSV import works without one.

1. **Get the code**

   ```bash
   git clone https://github.com/AshAmbrose/DispersalDrafter.git
   cd DispersalDrafter
   npm install
   ```

2. **Set up Firebase** (the free plan is fine)
   1. Create a project in the [Firebase console](https://console.firebase.google.com/).
   2. Add a web app (the `</>` icon) and keep the config values it gives you.
   3. Go to **Build > Firestore Database** and create a database. Its ID will be `(default)` unless you gave it a name.
   4. Open the database's **Rules** tab, paste in [firestore.rules](firestore.rules), and publish. Read the security note above first.

3. **Add your settings**

   ```bash
   cp .env.example .env.local
   ```

   Fill in the `NEXT_PUBLIC_FIREBASE_*` values from step 2. The project ID, app ID and API key are required. Leave the database ID empty if you're using `(default)`.

   Do this before you run the app. If those values are missing, it falls back to `firebase-applet-config.json`, which points at my own project, not yours. The values are read when the app builds, so restart `npm run dev` after changing them.

   For screenshot import, add `GEMINI_API_KEY` too (`GOOGLE_GENAI_API_KEY` also works). It's only used on the server and never sent to the browser. Each screenshot is one Gemini call. The app uses the cheapest models that can read images, but it's worth checking [Google's pricing](https://ai.google.dev/gemini-api/docs/pricing).

4. **Start it**

   ```bash
   npm run dev
   ```

   Then open [http://localhost:3000](http://localhost:3000).

## Running a draft

1. **Set it up.** On the home page, choose *New Draft*, then pick a name, the number of teams and rounds, and your roster rules.
2. **Add the players.** Either upload a CSV or upload roster screenshots.
   - A CSV needs the header `Rank,Name,Position,Age`. Position is one of `QB, RB, WR, TE, DEF, PICK`. Age can be a number or `N/A`, and for picks use the year (e.g. `2027`). There's an example in [docs/sample-pool.csv](docs/sample-pool.csv).
   - With screenshots, check the list the app pulls out before you save it.
3. **Send the links.** The commissioner view has a private link for each team. Send each manager theirs, and share the spectator link with everyone else.
4. **Draft.** Managers pick when they're on the clock. You can roll back a pick if someone makes a mistake.
5. **Export.** Download the results as a CSV when you're finished.

## Handy commands

- `npm run dev` runs it locally on port 3000
- `npm run build` and `npm run start` build and run the production version
- `npm run lint` checks the code style
- `npm run typecheck` checks the TypeScript types

## License

MIT. Use it for your own league if it's useful.
