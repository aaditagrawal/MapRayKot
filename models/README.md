# Checking game sessions with TLA-ts

Seven safety properties failed on the original game. All eight bounded models now finish with empty queues and no violations. This is not a proof of all TypeScript or all browser executions.

## Replay both versions

Use a checkout of this PR. The first commit adds the models, tests and shared StyleX test transform. Its `src/` is identical to `50a3169` on `main`. Run the commands below in Bash with Node 26.15.1 and Bun 1.4.4. No hosted checker or production requests are needed.

```sh
git worktree add --detach ../mapray-before 93b027648c6b3f95660d9789643f5a1b6341bfa9
git diff --exit-code 50a3169 93b0276 -- src
check_game() {
  bun install --frozen-lockfile || return
  for f in models/*.tla.ts; do
    result=0
    npx --yes tla@0.0.22 "$f" -noTE -frame -strictThrows -continue || result=$?
    echo "$f: exit $result"
  done
  bun run test
}
(cd ../mapray-before && check_game)  # expect test exit 1
check_game                          # expect all exits 0
```

`-continue` prints every failing state, including extensions of earlier failures. There were 98 reports across seven properties, not 98 independent bugs. Each row below shows generated / distinct states, maximum BFS depth and exit code. No model exports were skipped. The regression suite went from 10 failed and 2 passed to 12 passed, without changing the tests.

| Model | Before | After | Bound and check |
| --- | --- | --- | --- |
| [features](features.tla.ts) | 16/16, d4, 0 | 16/16, d4, 0 | All insertion orders of three square polygons, two IDs. Merging preserves mainland and island hits and separates a third country. |
| [history](history.tla.ts) | 85/85, d4, 0 | 85/85, d4, 0 | Up to three writes, either mode, hit or miss/skip, increasing timestamps. Separate histories ordered by score then recency. |
| [locate](locate.tla.ts) | 156/99, d7, 12 | 87/42, d6, 0 | Two turns. Elapsed 4999/5000/5001 ms, release inside or at 500/5001 km, tick, advance. Check expiry, score limits, turn count and saves. |
| [name](name.tla.ts) | 107/72, d6, 12 | 93/46, d5, 0 | Two targets, solve/skip/wrong, render, elapsed 59400/59999/60000/60001 ms, 600 ms reveal. Check expiry, cursor and terminal save. |
| [scoring](scoring.tla.ts) | 145/12, d2, 0 | 145/12, d2, 0 | 12 distances: 0, 1, 500/2000/5000 ± 1 and each boundary, 20000 km. Check tier values, range, inside hit and monotonicity. |
| [search](search.tla.ts) | 26/5, d2, 12 | 26/5, d2, 0 | Four ordered countries, five queries including empty and prefix. Exact matches win. Vitest also checks all 276 names and aliases across 196 countries. |
| [tap](tap.tla.ts) | 83/25, d5, 12 | 81/24, d5, 0 | One mouse pointer, either button class, optional drag. Start (2,260), release x = −1/2/8/9 on a 960×520 map. Six pixels of movement allowed. |
| [world](world.tla.ts) | 12/9, d5, 12 | 5/4, d3, 0 | One cold request, success/failure and repeatable retry. Clock requires a usable map. A visible map must have a working scorer or inset. |

## Counterexamples mapped to the original source

TLA-ts prints generated `ProgramCode` positions. The actions below refer to lines in `src/` at `93b0276`. Times are elapsed milliseconds, not absolute clock readings. [The regression tests](../tests/game.test.tsx) use the default durations (20 s and 10 min) with the same offsets from expiry.

| Invariant (reports) | Shortest examples and cause | Fix |
| --- | --- | --- |
| `exactAnswerWins` (2) | 1. Leave both candidates available. 2. `enter("UK")` submits Ukraine (804) instead of the UK (826); `enter("Congo")` submits DR Congo (180) instead of Congo (178). `lib/match.ts:21–42` puts prefixes and exact aliases together. `components/game/CountryAutocomplete.tsx:60–69` submits the first. | Rank exact names and aliases before prefixes, then substrings. |
| `expiredRoundIsMissed` (57) | 1. `elapse(5000)` before the interval runs. 2. `releasePin(0)` earns 1000. In `routes/play.locate.tsx:302–307` the pin preempts the timeout at 224–238, and 176–210 scores without reading the clock. | Resolve once and convert expired pins to the same null result as a tick. |
| `noLateAnswer` (26) | 1. `elapse(60000)` before the next render. 2. `answer("solve")` adds 4 or `answer("skip")` subtracts 1. `routes/play.name.tsx:188–244` updates the counts before 142–160 saves them. | Check time before changing the cursor or counts. |
| `savedOnceAndTerminal` (2) | 1. `answer("skip")` at 59400. 2. `elapse(60000)` before commit. 3. `render()` saves once, then a second effect restores the playing snapshot. `routes/play.name.tsx:142–174` leaves `endedRef` set, so further ticks cannot finish. | Derive reveal visibility from time without writing the phase. Both completion paths share one guarded save. |
| `onlyMapTapsPin` (6) | 1. `down(false)` then `up(2)` submits a secondary click. Or 1. `down(true)` then 2. `up(-1)` outside or `up(9)` seven pixels away without a move. `components/map/WorldMap.tsx:140–162` records even ignored presses, while `useZoomPan.ts:127–149,182–225` only checks movement during move events. | Require a tracked undragged start, then check final displacement and SVG bounds. The model also tries synthetic secondary releases outside the SVG; real secondary mouse presses do not capture. |
| `usableWhenClockStarts` (4) | 1. `start()` during loading. `components/game/SessionConfig.tsx:152–164` starts `routes/play.locate.tsx:104–115` or `routes/play.name.tsx:65–75` before `components/map/WorldMap.tsx:56–67` can render a map. | Keep Start disabled until the map loads. |
| `visibleMapHasCompanion` (1) | 1. `start()`. 2. `settle(false)`. 3. `retry()`. 4. `settle(true)`. `lib/geo.ts:54–88` stores results per hook. Only `components/map/WorldMap.tsx:36–53` retries. Locate still has no data for pins or expiry (`routes/play.locate.tsx:64,178,224–231`); Name still lacks its inset (`components/map/CountryInset.tsx:51–56,86–92`). | Retry in setup and hand one loaded world to all consumers. |

## What the checker executes

Search, scoring, polygon merging, distance and history call production functions. History supplies an in-memory storage boundary. The game models represent React state, pointer tracking, request completion, and callback ordering explicitly. The fixed actions call the production timer and tap checks; Locate also calls the real scorer. The world model is entirely abstract. Compare `git diff 93b0276 -- models/*.tla.ts` to see the transition changes. The input domains and property bodies are unchanged. Vitest mounts the actual routes and controls fetch, elapsed time, shuffle and SVG bounds independently of the models.

Direct CLI probes of the TSX routes stopped on uncompiled StyleX. Other obstacles included host `performance` and `Intl`, oversized country/geometry domains and a 45-second timeout on the unconstrained matcher. They are not passing checks. These models assume a monotonic clock, unique playable targets, successful single-tab writes and a valid map on success. They do not check liveness or deadlocks, arbitrary scheduling, multitouch, full geography or floating-point accuracy, quota errors, the 20-entry cutoff, build tools, or generated code. No fairness or pruning constraints were used.
