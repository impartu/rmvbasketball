# AGENTS.md

Orientation for any coding agent working in this repository. Read this first, then
`CLAUDE.md`, which holds the owner's workflow rules and a detailed walkthrough of the
BucketSquad game's internals. If the two ever disagree, `CLAUDE.md` and the owner's
direct instructions win; update this file to match.

Last verified against the code: 2026-12-16 (commit `9f4a0e9`).

## What this repo is

`impartu/rmvbasketball` is a plain static website served by **GitHub Pages** at
**https://rmvbasketball.com**. There is no server, no build step, no package manager,
no test runner, and no CI. Every file in the repo is served publicly as-is.

| Path | URL | What it is |
|---|---|---|
| `index.html`, `styles.css`, `config.js`, `court.js`, `assets/` | `/` | RMV Basketball landing page: a Three.js 3D scene of the Pavilion gym with a "take three shots" mini-game that reveals a Facebook group join CTA after three makes. |
| `bucketsquad/index.html` | `/bucketsquad` | BucketSquad Hoops, a single-file canvas basketball game with several modes and a shared Firestore leaderboard. Documented in depth in `CLAUDE.md`. |
| `bucketsquad/FEATURES.md` | (served, not linked) | Feature backlog for the game: Shipped / Planned / In Consideration / Veto'd. Not used by the game. |
| `genesis/` | `/genesis` | **5onfive Genesis Parent Hub**: a mobile-first link hub for the parents of a 9U (3rd grade) club basketball team, with a live stats strip read from a Google Sheet. |
| `genesis-bot/index.html`, `genesis-bot/privacy/index.html` | `/genesis-bot`, `/genesis-bot/privacy` | Info and privacy-policy pages for "Genesis Bot", a private staff tool that uses the YouTube Data API to edit video descriptions. These pages exist for the Google API consent screen; keep them online and keep their wording accurate. Contact: admin@rmvbasketball.com. |
| `CNAME` | — | Binds the custom domain. **Never rename, move, or delete it** or the site goes down. |
| `.nojekyll` | — | Disables Jekyll so files are served exactly as committed. Keep it. |
| `.claude/launch.json` | — | Local preview server config (see Local development). |
| `README.md` | — | Placeholder only. |

`/genesis` and `/genesis-bot` are separate, unrelated folders despite the similar names.

## Hosting and deployment

- GitHub Pages serves the `main` branch root. The domain is set by `CNAME`.
- **Deploying = pushing to `main`.** The change is live about 1–2 minutes later. There
  is no branch protection, no PR flow, no preview environment.
- Owner's rule (from `CLAUDE.md`): once the owner approves a change, commit it with a
  descriptive message and push to `main` without asking again. One logical change per
  commit; the message explains what changed and why. Commit messages for the hub use
  the prefix `Genesis hub: …`.
- Before editing, run `git pull --ff-only origin main`. Other sessions and agents also
  push to this repo (for example, the GA4 commit `a817d13` came from another session).
- After pushing, confirm the live site rather than assuming. A simple check:
  `curl -s "https://rmvbasketball.com/genesis/?t=$RANDOM" | grep -q '<some new text>'`
  in a loop with a short sleep. Browsers cache icons and pages harder than curl does.

## Local development

Nothing to install. Run the static server defined in `.claude/launch.json`
(`python3 -m http.server 8743`) from the repo root and open
`http://localhost:8743/`, `/bucketsquad/`, or `/genesis/`. Opening files directly
from disk also mostly works, but the Genesis stats fetch and Firestore behave more
like production over http.

Check mobile layout at about 375px wide: no horizontal scrolling (`scrollWidth`
should equal the viewport width), and tap targets stay large.

## Dependencies (all loaded from CDNs or vendored)

- **Google Analytics 4** `gtag.js` on every HTML page (see below).
- **Google Fonts**: BucketSquad uses Bungee + Nunito; Genesis uses Russo One + Nunito.
- **Firebase compat SDK 10.12.5** (`firebase-app-compat`, `firebase-firestore-compat`
  from `gstatic.com`) in BucketSquad only, for the leaderboard.
- **Three.js**, vendored at `assets/three.min.js` (license in `assets/THREE-LICENSE.txt`),
  root landing page only.
- Google Sheets "Publish to web" CSV, Genesis stats strip only.

Do not add a toolchain, framework, bundler, or npm dependency without asking the owner.

## Google Analytics 4

- Measurement ID **`G-855PPNGNJT`**, GA4 property "RMV Basketball"
  (account `356796103`, property `559897410`). The ID is public by design.
- The standard gtag snippet is at the top of `<head>` on `index.html`,
  `bucketsquad/index.html`, `genesis/index.html`, `genesis-bot/index.html` and
  `genesis-bot/privacy/index.html`. Any new page should get the same snippet.
- Enhanced Measurement is on (page views, outbound clicks, etc.).

Custom events:

| Event | Where | Parameters |
|---|---|---|
| `genesis_resource_click` | `genesis/index.html`, one delegated `click` listener on `[data-resource-id]` | `resource_id`, `resource_name`, `destination_url` (query string stripped), `link_type` (`external`/`internal`) |
| `game_start` | `bucketsquad/index.html` via `trackEvent()` | `game_name: "bucketsquad_hoops"`, `game_mode` |
| `game_complete` | same | `game_name`, `game_mode`, `duration_sec`, `final_score` (omitted on a Shuttle DNF; Dodgeball's is the encoded `yours*100+theirs`) |
| `game_replay` | same | `game_name`, `game_mode` |

Rules for analytics code: it must never throw or block navigation. Both helpers
check `window.gtag` first and wrap calls in `try/catch`; the Genesis listener never
calls `preventDefault`/`stopPropagation`.

GA-side configuration (lives in the GA UI, not in this repo):
- Custom dimension **Button** (event scope, parameter `resource_name`), registered
  2026-12-08. GA dimensions are not retroactive, so clicks before that date report
  as `(not set)`.
- Exploration **"Genesis Button Clicks"** (Explore section): tab "Clicks over time"
  (line chart, daily, broken down by Button, filtered to
  `genesis_resource_click`) and tab "Totals by button" (table).

## Genesis Parent Hub (`genesis/`)

Files: `index.html` (everything inline: CSS, markup, two scripts), `logo.png`
(team logo, 900×608, also the og:image), `icon-32.png` and `icon-192.png`
(transparent favicons from the team's red "5"), `apple-touch-icon.png` (180px,
white background, because iOS turns transparency black).

Page structure, top to bottom:
1. Header: logo, "Parent Hub" tag, then the **stats strip** (`#stats`, hidden by default).
2. Link sections, each a list of cards
   `<a class="link" data-resource-id=… data-resource-name=… href=… target="_blank" rel="noopener">`
   with an inline SVG icon, a `<b>` title, a `<small>` subtitle, and a chevron.
   Current order (owner-chosen; don't reorder unasked):
   - **Schedule & Stats**: Tournament Schedule, Player Totals, Player Stats by Game, Game Stats
   - **Video & Highlights**: Highlights by Player, YouTube Playlist, HoopIQ (account required)
   - **Photos & Files**: Parent Media Uploads, Photos, Team Drive Folder
   - **Social Media**: three Instagram cards (@5onfiveGenesis, @laron.harris7, @5onfive), each titled "Instagram" with the handle as subtitle
3. Footer: an "Add to Home Screen" tip.

Style: team red `#d7141a` (lighter `#ff4a4f` on black), black, white; Russo One for
headings, Nunito for body. Mobile-first, single column.

Links point at Google Drive folders, Google Sheets tabs (`…/edit?gid=…`, which open
to a specific tab), a published read-only schedule (`…/pubhtml?gid=1234132806&single=true`),
a YouTube playlist, HoopIQ, and Instagram. The YouTube playlist ID
(`PLYD8C1cKeXj8`) looks shorter than normal but the owner confirmed it works; don't
"fix" it.

`data-resource-id` / `data-resource-name` rules:
- `resource_id` is a stable snake_case key. **Never change an existing one**; GA
  history is keyed on it.
- `resource_name` is what appears as "Button" in GA. Renaming it splits that button's
  history into two rows; only do it if the owner asks.
- Every new card needs both attributes or its clicks won't be tracked by button.
- When moving cards, move the whole `<li>` so the attributes travel with it.

### Stats strip (Google Sheets integration)

The second-to-last `<script>` in `genesis/index.html`:
- Fetches the published CSV of the team stats tab:
  `https://docs.google.com/spreadsheets/d/e/2PACX-1vRu1mfYznYUAy9sA20Zt8zdQ_U7P5Pwsdx9Coiqmq8VKDl9HMzajCp8z4xYgDdsR7TzJ9TImkvv5-pW/pub?gid=862729038&single=true&output=csv`
  with `&t=Date.now()` appended for cache-busting, `cache: "no-store"`, and an 8s
  `AbortSignal.timeout` where supported. Google's redirect target sends
  `Access-Control-Allow-Origin: *`, so a plain browser `fetch` works.
- Parses it with a small RFC 4180-style parser (`parseCSV`: quoted fields with
  commas/newlines, `""` escapes, BOM, CRLF). Do not replace it with `split(",")`.
- Row 1 is headers, row 2 is values, and **columns are read by header name**, not
  position. Expected headers: `Trophies, Wins, Losses, Record, Tournaments Played,
  Last Game, Last Result, Next Tournament, Next Dates, Updated`, plus optional
  `Last Tournament, Last Weekend`.
- Renders: `🏆 {Trophies} · Record {Record}`, then
  `Last: {first 3 words of Last Tournament} {Last Weekend}` (falling back to
  `Last: {Last Game} — {Last Result}` when `Last Tournament` is empty), then
  `Next: {Next Tournament}, {Next Dates}`. `Updated` is not displayed.
- **Fails quietly**: any network error, non-2xx status, timeout, fewer than two rows,
  or both `Trophies` and `Record` empty leaves the strip hidden. An empty Last or
  Next pair hides only that line.
- Text is inserted with `textContent`/`createTextNode`, never `innerHTML`, since the
  sheet is edited by people outside this repo.

The sheet itself is maintained outside this repo (by the owner and a separate
Claude/automation). Renaming or removing those header cells in the sheet breaks the
strip; adding new columns at the end is safe. Published-to-web output can lag about
5 minutes behind edits.

## Root landing page

`index.html` + `styles.css` + `court.js` + `config.js` + `assets/`. `config.js` holds
`window.RMV_CONFIG` (`facebookGroupUrl`, optional `logoUrl`,
`autoRedirectAfterThree`). Asset URLs carry `?v=2` cache-busting query strings; bump
them when changing those files. All paths are relative, Three.js is vendored, and
there is no CDN dependency other than GA. See `CLAUDE.md` for more.

## BucketSquad Hoops

See `CLAUDE.md` for the full architecture (court geometry in feet, cached floor
render, game modes, Web Audio synth, dual input paths, Firestore leaderboard and
its manual security rules). Key constraints: one HTML file, no build step;
Firestore collections are per mode (`scores_<mode>`), and adding a mode requires
the owner to add a security-rules block by hand in the Firebase console. The
`firebaseConfig` in the page is public by design.

## Important decisions and constraints

- **Everything is public.** GitHub Pages serves every committed file, including
  this one, `CLAUDE.md`, and `bucketsquad/FEATURES.md`. Never commit secrets,
  tokens, private emails, or anything that shouldn't be on the open web.
- **Youth privacy.** The Genesis hub is public but carries
  `<meta name="robots" content="noindex">` (link-only, not searchable). Keep kids'
  full names and photos off the page itself; it links out to Drive folders whose
  sharing is controlled in Google Drive, not here. `genesis-bot` pages are also
  `noindex`.
- **Single-file pages, inline everything.** Genesis and BucketSquad each keep their
  CSS and JS inline; icons are inline SVG. Keep it that way unless asked.
- **Owner preference:** restore full prior capability when fixing something; don't
  swap in a cheaper workaround.
- **Don't change site behavior when editing docs.** Doc-only commits should touch
  only `.md` files.

## Known issues and gotchas

- **Agent access to the team's Google Sheets is limited.** The Google Sheets/Drive
  connectors available to Claude have returned "permission denied" for the schedule
  and stats spreadsheets. Read the published CSV/pubhtml URLs over HTTP instead, and
  give sheet changes to the owner as instructions unless they share the sheets with
  the connected account.
- **GA "(not set)" buttons** before 2026-12-08 are expected (see above); not a bug.
- **Icon caching.** Favicon changes need a hard refresh; iOS home-screen icons only
  update if the parent removes and re-adds the shortcut.
- **CSV lag.** A sheet edit can take ~5 minutes to show on the hub. Don't "fix" the
  cache-busting; the delay is on Google's side.
- **Stats strip depends on sheet header names** (see above).
- **`CLAUDE.md` covers the game and landing page only;** it doesn't describe
  `/genesis`, `/genesis-bot`, or analytics. This file fills that gap.
- **Root `index.html` sets `<link rel="icon" href="data:,">`** (deliberately no
  favicon); the Genesis icons apply only under `/genesis/`.
- **BucketSquad's viewport disables zoom** (`user-scalable=no`) on purpose for game
  controls; don't copy that into content pages like the hub.
