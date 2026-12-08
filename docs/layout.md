# Hexagon — repository layout

Moved out of `CLAUDE.md` to keep every-turn context lean.

```
                  THE STOCKS, CRYPTO AND OPTIONS DESK (the main scope since 2026-09-25; paper only, no broker)
src/desk/engine.js  the desk: six books' ledgers, the six bots' jobs (HOLT prices, ILSA volatility, TESS risk,
                  RIGO marks, BRAM signals, KETT fills; PRED is the prediction-market desk,
                  trading in paper beside it), data/desk/state.json + journal-YYYY-MM-DD.jsonl, the page's snapshot
src/desk/books.js   the rules, pure: volatility targeting (crypto 40%/30 days, SPY 15%/20 sessions, 10-point band), the
                  live books'; and the RETIRED books' rules (no engine code since 2026-10-17; tools/spy-lab.js and
                  tools/runner-lab.js run them): the SPY same-day options rules ported from the stack's trend_day_check.py
                  on one-minute bars, chainSync;
                  SCALP (2026-09-29): the stack's 0DTE scalp method (options §5) on a 30-minute breakout, one
                  contract near 0.40 delta, out at 1.5x / SPY back in the range / 15 min flat / 30 min / 3:15;
                  its FED list of 2 PM decisions ends 2026 (add 2027's when the stack has them);
                  DIP (2026-09-29), on ONE-MINUTE bars (he trades a 45-second chart; Cboe's finest is one
                  minute): Evan's own hand-traded pattern as rules: a turn up off a morning low
                  0.25 ATR under the open, under VWAP, 10:05-noon; two calls 2-3 pts out; one sells on the VWAP
                  reclaim, the runner on a fade to its SPY price / half its gain back once doubled / 3:15;
                  RUNNER (2026-09-30, Evan's QNT; OFF since 2026-10-08, tools/runner-lab.js: it lost over four years): every 3 min, a coin Robinhood sells (RUNNER_COINS, a dated list)
                  up 8%+ in 24h, $2M+ traded, within 3% of its high and still climbing; 4 at once, a quarter each;
                  out 10% off its best or 48h not above cost; a coin sold waits 12h
src/desk/feeds.js   Coinbase (live) and Yahoo's chart feed (SPY) parsers + fetches; the engine reads only Coinbase's tickers,
                  books and daily candles and Yahoo's SPY quote and daily bars since 2026-11-20 (Cboe's until 2026-11-19,
                  when Cboe blocked its feed; Cboe's minute bars, VWAP, ATR14 and the option chain stay here for
                  tools/spy-lab.js)
tools/odds-tape.js  the odds tape (2026-10-17, The Odds API free tier, Evan's account; ODDS_API_KEY a Fly secret, never logged):
                  Pinnacle + US books' NFL moneylines beside Kalshi's books in the 2h before each kickoff, every 10 min on the
                  box (src/oddssched.js, ODDS_TAPE=1) → /data/odds, pulled to data/fly/archive/odds/; --grade: does Kalshi
                  trail the sharp book by more than its fee? log only; ~60-90 of 500 credits a week; README "The odds tape"
tools/bet-record.js the game bets' record against their prices (2026-10-17): settled bets by week and league, wins vs the
                  prices' expected wins with chance's exact sd, from the journals (the state keeps only 2,000 closed legs;
                  the floor's record is the engine's running tally, state.stats.bets); --flips last week's picks no longer
                  the favourite an hour before the start; --box adds the box's unarchived journals; the Monday check runs it
tools/bet-coverage.js the game bets' coverage (2026-10-17, daily check step 11): every game Kalshi settled in BET_SERIES on a day
                  (dated by its settlement, not its ticker: Kalshi dated Saturday 10-17's college games the Friday) against
                  the journal's bets: bet, over the 90c cap, or MISSED, named; read-only; README "Is every game bet?"
tools/crypto-note.js the crypto note (2026-10-17): the crypto rule against holding, each coin's aim and the next check, in
                  a dozen lines, from the real engine on a copy of the box's state (--box); paper, not advice
src/desk/broker.js  paper fills: crypto walks Coinbase's book + 0.40%, SPY at the touch, options at the touch + $0.03
src/desk/clock.js   NYSE sessions, holidays and 1 PM closes through 2027 (TESS warns when the list runs out)
public/desk.*     the floor at /: since 2026-10-17 (the fifth version, Evan: "u do everything surprise me") views that
                  follow what is happening, not the code; since 2026-11-11 (the structure audit, Evan: "Yes, fix it") five,
                  one per part as Today names them, each a link (#today, #crypto, #games, #arbs, #activity; #crypto/stocks,
                  #arbs/pm-maker for one card; the old #markets, #markets/side, #overview, #desk, #pm, #pm/bets links still land):
                  Today (the date; all the paper in play, both desks together, in three parts that add up: Crypto & SPY,
                  Games, Arbs & maker; today's games as scoreboard tiles; the crypto rule vs holding with a bar
                  per market with a mark where the rule wants it; Next up, one timeline across all of it; the lab, its TESTS
                  list, tapes (src/labstatus.js) and re-test dates; the arbs/maker/snipe), Crypto & SPY (the two books in full: the headline vs holding,
                  the chart, a card each; the retired books one line), Games (the record vs what the
                  prices expected, by league; a tile per game: in progress, up next by start, final by the day played; from
                  src/pmfloor.js gameBoard), Arbs & maker (arbs, maker, snipe, convergence) and Activity (filtered and tagged by
                  the same three parts). Each view's name is the large title on a phone; the desk's health is only the bar's
                  light and its sheet; the chart vs holding is only on Crypto & SPY. Every tile, bar and line that leads somewhere opens a sheet
                  (#sheet: desk = the whole Hexagon, book:<key>, mkt:<sym>, game:<id>, lab, health); a tab bar on a phone; tools/floor-test.js holds
                  the views to the page. Laid out for reading, 12px and up; no pixel room or bots drawn since 2026-09-25 (Evan's
                  call). desk.css is its own sheet on public/tokens.css, colours named by job; tools/tokens-test.js holds
                  every text colour to 4.5:1. desk.js patches boards in place (morph) so focus survives the 2s stream.
                  Since 2026-09-29 drawn as Apple draws its apps (Evan: "making the website iOS and macOS and Apple beautiful"):
                  the system font (no web fonts on the floor; the old /pm page still loads Google Fonts; the lookout page was retired 2026-11-11), Apple's colours as light-dark() pairs, light or dark as the device is set,
                  a translucent bar, a phone's large title, the large chart as a sheet; the retired books' four colours went to the
                  games, the arbs and the maker, and the lab (--part-*) on 2026-10-17; addable to an iPhone's Home Screen
                  or a Mac's Dock (manifest.webmanifest; tools/icons.js draws the icons; server.js OPEN_FILES serves those
                  five files, and only those, before the login). Checked in the iOS Simulator (Xcode 27, iPhone 18 Pro Max)
tools/crypto-lab.js the evidence for the crypto book (Coinbase daily candles → data/crypto/bars/; XRP from its 2023-07-13
                  return to Coinbase, DOGE from 2021-06-03)
tools/runner-lab.js the runner book's rule over years of Coinbase hourly candles (→ data/crypto/hours/), RUNNER_COINS only,
                  through books.runnerScan/runnerExit; out of sample before 2026-08-25, the month it was checked on
tools/spy-lab.js    the scalp, dip and options books' rules on two years of SPY one-minute bars (Massive, MASSIVE_API_KEY in .env, free
                  plan → data/stocks/minutes/SPY.json), options modelled and fitted to the box's real buys
tools/headline-lab.js would the investment stack's X feed trade a coin? (Coinbase one-minute candles → data/crypto/minutes/;
                  reads the feed's log on the Mac in place, copies no post, calls no X server). 2026-09-30, three days: no, so the
                  feed is not wired in; README, "Headlines: tested, not wired in"
tools/desk-check.js step 8 of the daily check: the desk's loop alive, each book's check done today, its journal
                  rebuilding state.json to the penny, each book against holding (--box copies /data/desk first);
tools/week-report.js the weeks (2026-10-15): each Eastern week, crypto and SPY against holding, the off books, the PM books'
                  realised; from the daily check's copies, writes data/reports/weeks.html; read-only, no network
                  tools/fixtures/retired/: three days of the retired books, recorded by the engine as it was, which
                  desk-check-test replays (the box's ledger still carries their fills)
                  tests: tools/desk-test.js, tools/crypto-note-test.js, tools/crypto-lab-test.js, tools/runner-lab-test.js, tools/spy-lab-test.js, tools/headline-lab-test.js, tools/desk-check-test.js (tools/desk-fixture.js
                  is their shared fake market, not a suite)
                  THE PREDICTION-MARKET DESK (paper, not the main focus: arbs, maker and snipe on since 2026-09-27; its books on / since 2026-09-29, old page /pm)
server.js         HTTP + SSE server for both desks, .env loader, live-mode gate; journals START/STOP/CRASH
src/sse.js        the dashboard stream's per-tab gzip, flushed per frame (the frames leave out the P&L histories via engine.snapshot; GET /api/history serves them)
src/static.js     static asset serving for public/: content-hashed ETags, 304 Not Modified, gzip for text assets, split cache policies (open icons, vendored libs, authenticated floor)
src/config.js     all tunables          src/engine.js    state, cash, positions, cycle loop
src/decide.js     pure decision core: gates, ranking, sizing, exits, the settlement snipe (no I/O, no clock)
src/agents.js     the six desks         src/matcher.js   cross-venue matching (Fed + games, every cycle)
src/anymarket.js  any-market scanner: src/discovery.js crawls both venues (sports included since 2026-09-19), src/match-any.js pairs any
                  category, src/rules.js decides which pairs' resolution rules match (only those trade)
src/broker.js     paper broker + live Kalshi adapter
src/makerdesk.js  the maker's loop: universe from MAKER_SERIES (38 listed series; MAKER_WIDEN=1 adds the crawl's
                  fee-free markets, off on the box since 2026-09-23), trade-rate probe, run-over gate, the fair rail
                  (MAKER_FAIR_RAIL), reduce-only quotes that stop at flat, a hold round while halted, the event
                  dates (MAKER_EVENT_DATES: series dates are a catch-all, 2026-11-03, so undated events stay refused;
                  since 2026-11-13 event patterns date the 2028 markets 2028-11-07; a new cycle needs a line) and the
                  event loss limit (MAKER_EVENT_MAX_LOSS); src/maker.js holds the pure decisions
src/venues/       Polymarket (Gamma + CLOB; since 2026-10-11 fetchGames reads every game of NFL/NBA/CFB/MLB, and since 10-14 EPL/MLS/UCL/La Liga, off its league
                  tag beside the top-N listing, PM_GAME_TAGS, after a quiet Sunday game's moneyline fell under the volume
                  line and went unbet) and Kalshi public data; cboe.js (delayed option quotes for the chain tape);
                  chartexchange.js (read-only market data behind CHARTEXCHANGE_API_KEY; the trial key has answered "401 Expired" since the evening
                  of 2026-09-23, so nothing answers until a paid key is set: quotes, short volume, dark pool, max pain, the historical
                  option bars; only the Ask panel and tools/ read it, never the trading loop)
src/watchdog.js   stall watchdog: exits the process when the taker or maker loop, or (since 2026-09-26) the stocks,
                  crypto and options desk's loop, finishes no round (WATCHDOG_SEC); Fly restarts it
src/volume.js     the desk's own trading volume by the minute (fed by the journal, rebuilt from it; /api/volume) for the chart's bars
src/recorder.js   tick tape writer      public/          dashboard (the old /pm page; the floor is desk.*)
                                         public/vendor/   TradingView Lightweight Charts, one vendored file: draws the P&L chart (candles or line)
                                                          (large chart: momentum + maker not-yet-banked panes, describe only)
src/tape.js       maker market data     src/kalshi-ws.js Kalshi trade socket (read-only; needs the key, else the tape polls)
src/makertape.js  records the maker's book, prints and quotes into the ticks-*.jsonl tape (RECORD_MAKER=0 off)
src/whales.js     whale watch: top wallets' big bets on Polymarket's sports/politics/economics/crypto/culture/tech/finance boards (advisory, never trades;
                  WHALE_WATCH=0 off; a bet at WHALE_MAX_PX 0.95+ is recorded but not called)
src/ask.js        the dashboard Ask panel: read-only Claude tool loop (src/ask-tools.js), ASK_DAILY_USD ceiling; needs ANTHROPIC_API_KEY
tools/            edge-scan, replay, maker-replay, maker-rank, pm-maker-scan, maker-report, fillcheck (files only: replays the maker's own tape against its journal, and says what each missed fill was),
                  maker-slice (the same replay cut by market/side/run-over/price/hour, plus a stand-aside rail scored on it; the four-day verdict is in its header),
                  settle-lag (when Polymarket settles a game, what Kalshi still offers the winner at: the study behind the settlement snipe),
                  td-tape (2026-10-11: Kalshi's anytime-touchdown board, "<player>: 1+", recorded every 15 min in the 3 hours before each
                  NFL kickoff → data/td/, graded after: the hold of a one-sided prop board, both ways, net of fee; log-only, no bet;
                  since 2026-10-16 the box records it (src/tdsched.js, TD_TAPE=1, /data/td; the pull copies days to
                  data/fly/archive/td/) after the Mac slept through two Thursday games; ops/install-td-tape.sh's Mac job is a spare; Evan asked "parlays? atd parlay?" and the answer was measure, not bet), ufc-scan (prices a
                  fight card on both venues, cross-venue and within Kalshi, net of fees; read-only),
                  history-scan, golden, api, lab-fetch + lab (strategy tournament on settled markets),
                  whale-fetch + whale-lab (does copying top sports wallets pay? no, out of sample),
                  stock-fetch + stock-lab (ETF strategy tournament on Yahoo daily bars, walk-forward vs SPY;
                  research only, no broker code -- nothing beat buy-and-hold),
                  dolt-fetch + option-lab (covered calls and put-writing on SPY vs owning SPY, sold at the real bid, from
                  DoltHub's free chains 2020-2026; research only -- 0 of 24 settings beat SPY, every one trailed it in 2024-26),
                  chain-record (writes the option-chain tape to data/chains/ from Cboe's free delayed feed;
                  read-only, no broker -- full historical chains are sold, not free (Alpha Vantage premium from $49.99/mo;
                  DoltHub's free set has only SPY and DIA, thinly; checked 2026-09-24), so the history is collected daily;
                  ops/install-chains.sh schedules it on the Mac; on the box src/chainsched.js runs it inside the desk
                  (CHAINS=1 in fly.toml) and keeps only the newest 14 days there -- the Mac's tape is the archive; since
                  2026-10-20 the hourly pull also copies the box's days into data/fly/archive/chains/, for slots the Mac
                  missed while off),
                  option-history (daily bars + open interest of EXPIRED option contracts from ChartExchange, the six chain-tape ETFs, monthly
                  expiries from 2021-07, strikes ±10% of the 70-day close range → data/options/history/<SYM>/; resumable, --repair for
                  contracts the source refused; one SPY expiry on disk, irreplaceable now that the key is gone, backed up with the pull),
                  pick-fetch + pick-lab (2026-10-16, "pick the winner": every settled Kalshi game in BET_SERIES priced an
                  hour and a day before the start → data/lab/picks/; no picker beat the favourite, but betting it an hour out
                  beat a day out in MLB, so BET_AHEAD_HOURS is 1; README "Picking the winner"),
                  score-fetch + team-model (same day, "build a model": teams rated by their scores from open sources,
                  nflverse / cfbfastR-data / MLB's stats API → data/lab/scores/; pick-lab --model: the price beats it in
                  every league out of sample, so nothing is wired in; README "A team model"),
                  weather-fetch + weather-lab (Kalshi daily-high-temperature markets vs the public forecast; no edge, out of sample),
                  favorites-check (one preset rule on older settled markets from lab-fetch --historical; the non-Sports favourite lead did not replicate),
                  pnl-report (one-screen realised P&L per book from data/fly/archive + data/fly/box-now, every arb leg counted;
                  --marks prices held maker inventory), restarts (START/STOP/WATCHDOG/CRASH per ET day, and restarts nothing explains),
                  ledger-check (does the ledger add up: rebuilds both books from the journals and compares them with
                  state.json line by line; --box checks the Fly box, --venues checks every settlement against the venues;
                  journal-gaps.js restores the 10-15/10-16 disk-full holes beside the journal, never into it),
                  fly-pull (copies the box's finished days to data/fly/archive, verifies, then trims old box tapes and probe files;
                  the desk's journals in /data/desk go to data/fly/archive/desk/ and, like every journal, are never trimmed)
                  tests: test.js (npm test) runs the suites in its SUITES list, one tools/<name>-test.js each; a *-test.js
                  file missing from that list fails the run, so add every new suite there
data/fly/         gitignored: journals, state and tick tapes copied down from the Fly box, plus
                  kstrades.jsonl (the trade history maker-replay scores against) and
                  rank-listing.json + rank-trades.jsonl (the 440-market pool maker-rank scores).
                  That snapshot is frozen at 2026-09-12; new copies from the box go in data/fly/archive/
data/fly/box-now/ gitignored: the latest state.json + unarchived journals, copied by ledger-check --box (the daily check);
                  replaced each run, not an archive
data/fly/desk-now/ gitignored: the box's /data/desk (the new desk's state.json + every journal), copied by
                  desk-check --box (daily check step 8); replaced each run, not an archive
ops/              Fly deploy, launchd desk autostart (not installed), the tape pull (ops/install-pull.sh: hourly at :30 since 2026-09-24,
                  skipped once the day's pull and backup are ok; the same job backs up data/chains, data/options and data/fly/archive
                  to iCloud Drive/Hexagon-backup, no --delete, no secrets). .env and the .pem: ops/backup-secrets.sh, by hand (encrypted image, Evan's passphrase).
                  The option-history job was removed from launchd 2026-09-24 (ops/uninstall-history.sh): the key had expired. Its scripts (ops/install-history.sh, run-history.sh, the plist) stay for a paid key; README says how to put it back.
                  ops/daily-check.sh is the daily trust routine (read-only on the box): pull alive, ledger-check --box --venues, pnl-report
                  + fillcheck, restarts (tools/restarts.js), CPU steal/pressure + disk + probe files, the chain tape (chain-record --check),
                  whether the encrypted secrets image is older than .env or the key, (step 8) the stocks, crypto and
                  options desk (tools/desk-check.js --box), and (step 9, since 2026-10-15) the anytime-touchdown tape
                  (tools/td-tape.js --check on the box since 10-16: names each game whose window passed untaped, from games.json),
                  (step 10) the odds tape, and (step 11, since 10-17) the game bets' coverage (tools/bet-coverage.js).
                  The box also has a disk brake (TAPE_MIN_FREE_MB) that trims its oldest tapes if the pull stops
data/             gitignored: state.json, journal-*.jsonl, ticks-*.jsonl, desk.log (the prediction-market desk)
data/desk/        gitignored: the stocks, crypto and options desk's state.json and journal-*.jsonl. From the box's
                  /data/desk the hourly pull copies each finished Eastern day's journal to data/fly/archive/desk/ (since
                  2026-09-25; sha256-verified, never deleted from the box, backed up to iCloud with the archive); its
                  state.json reaches the Mac only in data/fly/desk-now/, desk-check --box's copy, replaced each run
data/crypto/bars/ gitignored: Coinbase daily candles for tools/crypto-lab.js; re-fetchable
data/crypto/minutes/ gitignored: Coinbase one-minute candles for tools/headline-lab.js; re-fetchable
data/crypto/hours/ gitignored: Coinbase hourly candles for tools/runner-lab.js; re-fetchable (about two hours)
data/lab/         gitignored: series-busy.json + universe.json (cached listings) and markets.jsonl (hourly bars)
                  for tools/lab.js; markets-volume-picked.jsonl is the biased first sample, kept as the counterexample
data/lab/whales/  gitignored: pool, fills, conditions, markets for tools/whale-lab.js
data/stocks/bars/ gitignored: one Yahoo daily-bar file per ETF/index (tools/stock-fetch.js) for tools/stock-lab.js
data/stocks/minutes/ gitignored: SPY one-minute bars from Massive for tools/spy-lab.js; re-fetchable with the key
data/chains/      gitignored: the option-chain tape, chains-YYYY-MM-DD.jsonl + .seen.json (tools/chain-record.js).
                  IRREPLACEABLE for free: a lost day can only be bought back, never re-fetched (backed up hourly with the pull).
                  09-23 has no session quotes; the 09-24 09:45 ET lines are copies of 09-22 after-hours prices: filter on qt.
                  Each run leaves an ok/PROBLEM line in data/chains/chains.log and exits 1 on a PROBLEM
data/td/          gitignored: the Mac's spare anytime-touchdown tape, td-YYYY-MM-DD.jsonl + td.log + games.json (tools/td-tape.js); since
                  2026-10-16 the tape of record is the box's /data/td, copied by day to data/fly/archive/td/ (so in the iCloud backup
                  with the archive); a Sunday nobody recorded cannot be re-collected
data/options/history/  gitignored: the ChartExchange option history (tools/option-history.js), one JSON per underlying per expiry
data/options/dolt/     gitignored: DoltHub's free SPY chains, one JSON per weekday (tools/dolt-fetch.js); re-fetchable, 18 MB, rides along in the data/options backup
data/whales-*.jsonl  gitignored: every bet whale watch saw (near-settled ones, WHALE_MAX_PX, are not announced), for scoring once they settle
```

`data/journal-YYYY-MM-DD.jsonl` is the append-only truth; `state.json` trims itself and is only
the fast working copy.

