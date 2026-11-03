# 2026 Election Command Center

A single-page dashboard for following the **2026 U.S. midterm elections** from the final pre-election polls through election-night returns.

Until the first polls close (**Tuesday, November 3, 2026 at 6:00 PM EST**), it shows published October 2026 polling and a path-to-majority projection for the Senate, House, and governorships. At 6:00 PM EST it switches automatically to live mode and polls [civicAPI](https://civicapi.org) for official returns every 60 seconds.

The guiding rule is **no fake numbers**. Vote tallies stay at 0 until real returns arrive from civicAPI or from a file you import. Nothing is simulated.

![Election Command Center dashboard in pre-election mode](docs/dashboard.png)

## What it does

- **Path to Majority Tracker.** For the Senate, House, and governors, it adds each party's safe and holdover seats to the battleground races where that party leads in polls, then compares the total with the majority threshold. You can view it from the Democratic side, the Republican side, or a balanced split, and edit the baseline seat counts.
- **Battleground polls.** It covers 18 contests: 12 Senate races, 4 House generic-ballot and state benchmarks, and 2 governor races. Each card shows the pollster, sample, margin of error, a flip-target flag, and a link to the source. You can filter by chamber or by poll-closing wave from 6:00 PM to 1:00 AM EST.
- **Manage Polls.** You can edit poll numbers or add new contests in the browser.
- **Automatic election-night cutover.** At first poll close the dashboard starts a 60-second poller against `https://civicapi.org/api/v2/race/{raceId}`. Each poll card also has a **Poll civicAPI** button that targets that race. To test the live flow early, use **Simulate 6:00 PM EST First Poll Close** or **Force Live Polling Now**.
- **Race return monitor and county table.** These show candidate totals split into early/mail and Election Day votes, percent reporting, and a sortable, searchable table of reporting units once the feed includes them.
- **Manual data entry.** The API Inspector lets you paste a JSON payload. The importer accepts `.json` files in civicAPI v2 shape or `.csv` files with `name,party,poll_pct,votes` columns. Use these if the API is unreachable or you have an official return file.
- **Scheduler and sync log.** This lists milestones and operator notes. Click a card to move it through pending, in-progress, and completed.

## Getting started

You need [Node.js](https://nodejs.org) 20.19 or 22.12 or newer, which Vite 8 requires.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with Oxlint |

## Tech stack

- [React 19](https://react.dev) + [Vite](https://vite.dev)
- [Tailwind CSS v4](https://tailwindcss.com) through `@tailwindcss/vite`
- [lucide-react](https://lucide.dev) icons

## How it's organized

The whole dashboard lives in [`src/App.jsx`](src/App.jsx). The data it starts with is defined as constants at the top of that file:

| Constant | Contents |
| --- | --- |
| `INITIAL_BATTLEGROUND_RACES` | Poll numbers, sources, poll-closing wave, and civicAPI race ID for each contest |
| `INITIAL_MAJORITY_BASELINES` | Seat totals, majority targets, and safe/holdover seats per chamber |
| `POLL_CLOSING_WAVES` | Election-night poll-closing schedule (EST) |
| `FIRST_POLLS_CLOSE_TS` | Cutover time for the automatic live mode |

`normalizeCivicApiPayload()` converts API responses and imported files into the dashboard's internal shape. It accepts either a `candidates` or `results` array and either `reporting_units` or `counties`, so it can absorb small differences in the feed format.

## Limitations

- **State is in memory only.** Edits to polls, baselines, imported data, and operator notes are lost when you reload the page.
- **Browser requests to civicAPI.** If civicAPI doesn't allow cross-origin requests (CORS), the status reads "CORS / Offline" and the dashboard keeps showing pre-election data. Paste or import results manually in that case.
- **Poll data is hard-coded.** The figures were collected in October 2026 and are only as accurate as their linked sources.
