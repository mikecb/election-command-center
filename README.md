# 2026 Election Command Center

A single-page dashboard for following the **2026 U.S. midterm elections** from the final pre-election polls through election-night returns.

Until the first polls close (**Tuesday, November 3, 2026 at 6:00 PM EST**), it rates each battleground race as settled or close from published October 2026 polling and shows what each party needs for a majority. At 6:00 PM EST it switches automatically to live mode and checks [civicAPI](https://civicapi.org) every 60 seconds, so races move to "called" as results come in.

The guiding rule is **no fake numbers**. Vote tallies stay at 0 until real returns arrive from civicAPI or from a file you import. Nothing is simulated.

![Election Command Center dashboard in pre-election mode](docs/dashboard.png)

## What it does

- **Path to majority.** Each chamber opens with a plain sentence saying where each party stands and what it still needs, for example "Democrats are at 49 if leaning races hold and need 2 of 5 toss-ups for 51." Below it, a single seat bar splits seats into safe or called, likely, lean, and toss-up for each side, with the majority line marked.
- **Settled versus close.** Every tracked race is rated by comparing its poll lead with the poll's margin of error (MoE):

  | Rating | Poll lead |
  | --- | --- |
  | Toss-up | Within 1× MoE |
  | Lean | Within 2× MoE |
  | Likely | More than 2× MoE |
  | Called | civicAPI reports a winner |

  You can change both multipliers in **Manage polls**. Toss-ups are listed by poll-closing time, with a strip showing the lead and its MoE. Settled races are condensed into chips.
- **Chamber cards.** The Senate card is the main projection. The Governors card works the same way, but only 2 of 36 governor races have polls entered so far. The House card shows the current balance, the generic ballot, and, on election night, a running count of called seats across all 435 districts. A House seat projection needs district polls, which you can add.
- **All tracked races.** A compact table, closest races first, filterable by chamber and poll-closing time, with poll, lead, close time, live returns and a link to each poll's source.
- **Automatic election-night cutover.** The dashboard syncs with [civicAPI](https://civicapi.org) once on load, then at 6:00 PM EST starts checking every 60 seconds. Each check reads civicAPI's national Senate, Governor and House summaries and updates every tracked race's percent reporting, two-party vote and call. The status line under the title shows when it last checked and how many tracked races are reporting. To start live mode early, use **Data source → Simulate 6:00 PM poll close**. It only starts polling sooner; it never invents votes.
- **Live returns panel.** This appears once the active race has votes. It shows candidate totals and a searchable table of reporting units.
- **Manual data entry.** **Data source** lets you paste a JSON payload, or import a `.json` file in civicAPI v2 shape or a `.csv` file with `name,party,poll_pct,votes` columns.
- **Operator log.** A collapsible list of milestones and notes. Click an entry to move it through pending, in-progress and completed.

## civicAPI

civicAPI race IDs are numeric. An ID it doesn't recognize returns some other election, not an error, so the dashboard checks that every payload is the November 2026 U.S. election before using it.

| Race ID | Contents |
| --- | --- |
| `87528` | 2026 U.S. Senate summary, with a `region_results` entry per state (`oh`, `nc`, ...) |
| `87535` | 2026 governors summary, one entry per state |
| `87524` | 2026 U.S. House summary, one entry per district (`pa-07`, `ak-al`, ...) |
| `87527` | Ohio U.S. Senate special, the default active race |

Tracked races are matched to `region_results` by the state code at the start of their label (`OH Senate Special` → `oh`), or by an explicit `regionKey`. When you add a race in **Manage polls**, start the label with the state or district code (`AZ Governor`, `PA-07`) or fill in the code field, and live returns will find it.

civicAPI requires no API key and asks for attribution, which the footer provides.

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

| Path | Contents |
| --- | --- |
| [`src/App.jsx`](src/App.jsx) | State, the civicAPI poller, page layout and modals |
| [`src/data/elections.js`](src/data/elections.js) | Starting data: poll numbers and sources, safe-seat baselines, the poll-closing schedule, and the cutover time |
| [`src/lib/ratings.js`](src/lib/ratings.js) | Race ratings, chamber summaries, and the headline sentences |
| [`src/lib/civicApi.js`](src/lib/civicApi.js) | civicAPI race IDs, payload checks, and parsing |
| [`src/components/`](src/components/) | Chamber cards, House card, race table, seat bar and rating chips |

Generic-ballot entries are marked `kind: 'generic'`, so they show as benchmarks and aren't counted as seats. Each chamber's safe baseline plus its tracked races should add up to the chamber's total seats; the card warns you if it doesn't.

## Limitations

- **State is in memory only.** Edits to polls, baselines, imported data, and operator notes are lost when you reload the page.
- **Poll data is hard-coded.** The figures were collected in October 2026 and are only as accurate as their linked sources.
- **Projections only cover polled races.** Races without polls are counted in the safe baseline. Governors are the weak spot: only New York and California are entered.
- **Ratings use the reported MoE as is.** The error on a poll's lead is roughly twice the reported MoE, so 1× is a tight definition of a toss-up. Adjust the multipliers if you want a looser one.
- **If civicAPI is unreachable**, the status line reports it and the dashboard keeps its last data. Paste or import results under **Data source**.
