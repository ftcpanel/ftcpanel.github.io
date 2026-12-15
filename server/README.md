# Stats backend

Precomputed season statistics for the Global Breakdown tab, served from `https://ftc.hunterdorrill.xyz/api/v1/`.
The site itself stays on GitHub Pages; only this API runs on the home server.

```
FTC Scout GraphQL ──(ingest: only live/changed events)──▶ SQLite ──▶ JSON files ──▶ nginx /api/v1/
FTC Scout push ──(new match at a live event)──▶ query proxy ──▶ event ingest + cache refresh
FTC Scout GraphQL ◀──(cache misses)── query proxy (shared cache) ◀── nginx /api/v1/q/ ◀── site
```

- `src/ingest.ts`: one run of the job. `--mode=quick` (every 5 min) refreshes current-season events that are live,
  changed, or finished in the last 2 days; `--mode=full` (nightly) checks every season FTC Scout has (2019 on),
  current season first, then newest to oldest. Past-season events are fetched once and again only if FTC Scout's
  `updatedAt` for them moves. Remote events (2020, 2021) are skipped: they have no head-to-head matches and no stat
  uses them. `--season=2025` (or `2025,2024`) limits a run; `--all` refetches every event; `--export-only` rebuilds
  every season's JSON from the DB without calling FTC Scout.
- `src/ftcscout.ts`: polite client. Quick runs: 2 requests in flight, 500 ms apart, 60 requests max.
  Full runs: 1 at a time, 1 s apart, at most 5000 requests and 100 minutes of fetching (so the export still runs
  inside the unit's 2 h timeout). A 429 pauses every request for Retry-After (or 15 s, 30 s, 60 s ... up to 5 min
  when absent), doubles the spacing for the rest of the run, and retries; 8 in a row (1 in quick runs) stop the run.
  Each event is committed as it's stored, so a stopped or killed run resumes with the next one: the "to refresh"
  log line counts only what's left, with the reason for each (new, rp-backfill, changed, ongoing, recent).
- Exports are per season (`{season}/...`); a run rewrites a season only when it got new data or has no files yet,
  so the site loads only the season someone picked.
- `src/stats/`: the statistics, pure functions over rows loaded from SQLite.
- Reuses `../src/lib` (season adapters, types, GraphQL documents) so the site and the backend agree on
  every number. esbuild bundles it into `dist/ingest.js`.

## API

| Path | Contents |
| --- | --- |
| `meta.json` | `generatedAt`, current season counts; `seasons` (every exported season: matches, teams, events, export time); `lastRun` (mode, requests, events refreshed, new matches, fetch and compute ms, error); `backend` (matches in DB, DB size, export files and bytes, FTC Scout's own match/team counts); `last24h` (runs, failures, new matches, requests, average run time, last full run) |
| `{season}/summary.json` | That season's matches, teams, events and export time (written last, so it marks a complete export) |
| `{season}/scopes.json` | `"all"` plus every region code with data |
| `{season}/regions.json` | Median and p90 best OPR per region |
| `{season}/{scope}/weekly.json` | Per week: matches, events, teams, np score p25–p90/max, component averages, penalties |
| `{season}/{scope}/opr-distribution.json` | Histogram, percentiles and best team of each team's best np OPR per metric (total, auto, teleop, endgame); field OPR by week |
| `{season}/{scope}/margins.json` | Win margin histogram, red/blue wins |
| `{season}/{scope}/leaders.json` | Top 10 np scores, top 10 OPRs, biggest OPR gains |
| `{season}/{scope}/record-timelines.json` | Season-high progressions for alliance scores and team OPR: total and each component |
| `{season}/{scope}/opr-teams.json`, `margin-matches.json` | Rows behind the histograms (drill-down pages) |
| `{season}/ratings.json` | Every team-event's RS (FTC Scout), RP OPR, DPR, adj DPR and CWM (quals, fitted with `../src/lib/model/powerRatings.ts`), for the site's leaderboards, team cards and compare page |
| `{season}/{scope}/advanced.json` | Per advanced stat: histogram, percentiles and top 10 of each team's best event (lowest DPR / adj DPR) |
| `{season}/{scope}/backtest.json` | The site's match predictor replayed over every played match: accuracy, skew, calibration, upsets |
| `proxy.json` | Query proxy usage, rewritten about once a minute by `ftcpanel-api`: requests in the last 24 h / 7 days / all time split into cache hits, FTC Scout requests, shared, stale, errors and invalid; per site page and per query (7 days); hourly counts (24 h); cache size; live events watched and the last re-ingest. Counts live in the `proxy_requests` table (per hour, page and query; kept forever) |
| `raw/snapshot.json` | Manifest of the database snapshot: time, size, sha256, schema version, matches per season |
| `raw/ftcpanel.sqlite.gz` | Gzipped read-only copy of the whole SQLite database (rewritten when a run adds matches, and nightly) |

RP flags and RS were added to the database in schema version 3. Rows stored before that have them NULL; the nightly
full run refetches those events once (inside its normal budget), and until then their RP OPR and RS are null.

Team OPR only counts from events where the team played at least 5 quals (`MIN_QUALS` in `src/stats/records.ts`).

## Query proxy and live events

`src/api.ts` (`ftcpanel-api.service`) is the one long-running process: a small HTTP server on `127.0.0.1:8787`
that nginx forwards `/api/v1/q/` to. It does two things.

**Shared cache for the site's FTC Scout queries.** The site asks `GET /api/v1/q/<Operation>?h=<hash>&v=<JSON vars>`
(`../src/lib/api/proxyProtocol.ts`). Only the site's own queries are known (`src/api/operations.ts`), by name, so this
is not an open relay; `h` is a hash of the query text, and a mismatch (site and server built from different commits)
answers 409 so the site asks FTC Scout itself. Answers stay fresh for 15 s (live event) to 1 h (team search), 6 h for
past seasons. Identical requests in flight share one upstream request; at most 4 upstream requests run at once,
100 ms apart. When FTC Scout fails or answers 429 (which pauses every upstream request for its Retry-After), the last
good answer up to a day old is served instead. Responses carry `X-Cache: HIT | MISS | STALE`.
`/api/v1/q/_status` shows cache size, hit counts, the events being watched and re-ingest counts since the last
restart. Every request is also counted by hour, site page (`p`, a route pattern such as `/teams/[number]`; anything
else is stored as `other`) and query in the `proxy_requests` table, flushed once a minute, and summarized into
`proxy.json` for the Global Breakdown backend card.

**Live events.** Every minute it reads the events the ingest marked ongoing and keeps one FTC Scout push
subscription (`NewMatches`, the same one the site's live view uses) per event. When a match is posted it marks the
cached answers for that event and its teams stale, then runs `dist/ingest.js --events=<code>` under the ingest lock
(a few seconds: one request, then a current-season export), so the Global Breakdown stats update within seconds
instead of waiting for the 5-minute quick run. Pushes that arrive together share one run; if another run holds the
lock it retries every 15 s for up to 10 minutes. Event runs don't rewrite the database snapshot.

Live event pages in the browser keep their own direct push socket to FTC Scout, so a posted match still shows in
about a second.

## Develop

```sh
cd server
npm install
npm test             # unit tests
npm run check        # TypeScript
npm run build        # dist/ingest.js
FTCPANEL_DB=/tmp/stats.db FTCPANEL_OUT=/tmp/out/v1 npm run ingest -- --mode=quick
```

After editing GraphQL documents in `../src/lib/api/queries.ts`, run `npm run codegen` in the repo root.

## Prediction engine lab

`npm run lab` backtests prediction engines on every stored match and prints them side by side. It reads
the database snapshot from `https://ftc.hunterdorrill.xyz/api/v1/raw/` (cached in `~/.cache/ftcpanel`,
re-downloaded only when the server's copy changes), so experiments never touch FTC Scout.

```sh
npm run lab -- --list                               # engines in src/lab/engines.ts
npm run lab -- --engines v1,v1-best-prior           # all matches this season
npm run lab -- --region USTXNO --level quals --since 2026-11-01 --json /tmp/run.json
npm run lab -- --db /srv/ftcpanel/data/ftcpanel.sqlite   # on the server, straight from the live database
```

Columns: accuracy, Brier score and log loss (lower is better), ECE (calibration error), favorite skew
(positive = overconfident), score bias and MAE (no-penalty points). Every engine predicts each match from
only the matches before it at its event, plus final stats of the team's earlier events.

Results of the 2026-12-15 mutation study (and how `v2` was picked) are in `src/lab/README.md`.

To try an idea, add an `Engine` (`src/lab/engine.ts`) to `ENGINES` in `src/lab/engines.ts`. `v1` is the
site's current model; port a winner to `../src/lib/model/matchup.ts` so the event pages and the
Global Breakdown backtest pick it up.

## Server setup (Ubuntu, nginx facing the internet)

Already done: `A` record for `ftc`, and the `ftcpanel` system user (`sudo adduser --system --group --home /srv/ftcpanel ftcpanel`).

1. **Install Node 24, SQLite and git** (NodeSource apt repository):

   ```sh
   curl -fsSL https://deb.nodesource.com/setup_24.x -o /tmp/nodesource_setup.sh
   sudo bash /tmp/nodesource_setup.sh
   sudo apt-get install -y nodejs sqlite3 git
   ```

2. **Folders and code** (after this PR is merged into `main`):

   ```sh
   sudo -u ftcpanel mkdir -p /srv/ftcpanel/data /srv/ftcpanel/public-api/v1
   # nginx (www-data) must be able to reach public-api; newer adduser makes home folders 0700.
   sudo chmod 755 /srv/ftcpanel /srv/ftcpanel/public-api /srv/ftcpanel/public-api/v1
   sudo -u ftcpanel git clone https://github.com/ftcpanel/ftcpanel.github.io /srv/ftcpanel/app
   cd /srv/ftcpanel/app/server
   sudo -u ftcpanel -H npm ci
   sudo -u ftcpanel -H npm run build
   ```

3. **systemd units**:

   ```sh
   sudo cp /srv/ftcpanel/app/server/deploy/systemd/* /etc/systemd/system/
   sudo systemctl daemon-reload
   ```

4. **First backfill** (about 6,500 events across 2019-2026 at one request per second, roughly 2.5 hours, so it
   takes two runs: the first stops at the 100-minute cap and the nightly run finishes the rest. The current season
   comes first, about 15 minutes):

   ```sh
   sudo systemctl start ftcpanel-ingest-full     # returns when finished
   journalctl -u ftcpanel-ingest-full -n 20
   cat /srv/ftcpanel/public-api/v1/meta.json
   ```

5. **TLS certificate** (certbot's nginx plugin answers the challenge through the running nginx):

   ```sh
   sudo apt-get install -y certbot python3-certbot-nginx
   sudo certbot certonly --nginx -d ftc.hunterdorrill.xyz
   ```

6. **nginx**:

   ```sh
   sudo cp /srv/ftcpanel/app/server/deploy/nginx/ftcpanel-ratelimit.conf /etc/nginx/conf.d/
   sudo cp /srv/ftcpanel/app/server/deploy/nginx/ftc.hunterdorrill.xyz.conf /etc/nginx/sites-available/ftc.hunterdorrill.xyz
   sudo ln -s /etc/nginx/sites-available/ftc.hunterdorrill.xyz /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   curl -s https://ftc.hunterdorrill.xyz/api/v1/meta.json
   ```

7. **Turn on the timers and the query proxy**:

   ```sh
   sudo systemctl enable --now ftcpanel-ingest-quick.timer ftcpanel-ingest-full.timer ftcpanel-update.timer
   sudo systemctl enable --now ftcpanel-api
   systemctl list-timers 'ftcpanel*'
   ```

   **Adding the query proxy to an existing install** (after the PR that adds it is merged):

   ```sh
   sudo systemctl start ftcpanel-update          # pulls main and builds dist/api.js
   sudo cp /srv/ftcpanel/app/server/deploy/systemd/ftcpanel-api.service /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now ftcpanel-api
   sudo cp /srv/ftcpanel/app/server/deploy/nginx/ftcpanel-ratelimit.conf /etc/nginx/conf.d/
   sudo cp /srv/ftcpanel/app/server/deploy/nginx/ftc.hunterdorrill.xyz.conf /etc/nginx/sites-available/ftc.hunterdorrill.xyz
   sudo nginx -t && sudo systemctl reload nginx
   curl -s https://ftc.hunterdorrill.xyz/api/v1/q/_status
   ```

## Locking down the ftcpanel user

The box also holds personal data, so the `ftcpanel` account gets as little as possible:

```sh
sudo usermod -s /usr/sbin/nologin ftcpanel   # no interactive login
sudo passwd -l ftcpanel                      # no password
groups ftcpanel                              # should list only ftcpanel (never sudo, adm, docker, lxd)
sudo chmod 700 /home/*                       # Ubuntu 22.04 creates homes world-readable (755)
```

Also `chmod 700` (or `750`) any personal folder outside `/home`, such as data disks under `/mnt` or `/media`.
That file-permission step is what protects data during the one-time `npm ci` run in setup.

The systemd services are sandboxed on top of that: `ProtectHome=yes` hides `/home`, `/root` and `/run/user`
entirely; `ProtectSystem=strict` makes the whole OS read-only except `/srv/ftcpanel/data` and
`/srv/ftcpanel/public-api` (the update service can also write `/srv/ftcpanel`); no capabilities, no setuid,
no new privileges, no devices, no kernel tunables, network limited to IPv4/IPv6/Unix sockets, 1 GB memory cap
(1.5 GB for the query proxy, whose cache holds up to 200 MB and whose event ingests run inside its unit).
To hide another path (for example a data disk), add `InaccessiblePaths=/mnt/data` to each service.
Check the result with `systemd-analyze security ftcpanel-ingest-quick` (lower is better). The only listening
port is the query proxy's, on localhost only (`127.0.0.1:8787`); nginx is the only way in from outside.

## Updating the code

`ftcpanel-update.timer` runs `deploy/update.sh` at 3:00 AM Central. If `main` moved, it takes the ingest lock,
resets the checkout to `origin/main`, runs `npm ci` and `npm run build`, and re-exports the JSON. Nothing needs
stopping or restarting: the next timer run uses the new build, and the query proxy notices its rebuilt
`dist/api.js` within 30 s, exits, and systemd starts the new build (its cache starts empty).
To deploy right away: `sudo systemctl start ftcpanel-update`.

Pushes to `main` still deploy the website to GitHub Pages as before.

## Operations

- Logs: every service writes to the journal under its own name.
  - `journalctl -u ftcpanel-ingest-quick -f` follows the 5-minute runs (one "listed / to refresh" line and one "done" line each).
  - `journalctl -u ftcpanel-ingest-full -f` follows the backfill / nightly run, with a progress line every 25 events.
  - `journalctl -u ftcpanel-update -n 50` shows the last code update (commits pulled, npm, build).
  - `journalctl -u ftcpanel-api -f` follows the query proxy: events it starts and stops watching, each pushed
    match, and the event ingests it starts (their output lands here too).
  - `journalctl -u 'ftcpanel-*' -p warning --since today` shows only problems: failed events and rate limits are
    warnings, crashes and failed updates are errors. A quick run skipped because another run held the lock logs
    "flock: failed to get lock".
  - `systemctl status ftcpanel-ingest-quick` shows whether the last run failed.
- Run history: `sqlite3 /srv/ftcpanel/data/stats.db 'select * from ingest_runs order by id desc limit 10'`
- Rebuild everything from FTC Scout: `sudo systemctl stop ftcpanel-ingest-quick.timer`,
  `sudo rm /srv/ftcpanel/data/stats.db*`, `sudo systemctl start ftcpanel-ingest-full`, then start the timer again.
- The database can always be rebuilt from FTC Scout, so it needs no backups.
- Size with every season (Dec 2026 estimate): about 210,000 matches, an SQLite file of roughly 90 MB (the
  snapshot gzips to about 25 MB) and roughly 200-300 MB of exported JSON. A past season exports in a few seconds.
