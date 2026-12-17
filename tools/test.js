'use strict';
// Every assertion in the repo, in one command: `npm test`.
//
// Each suite is a standalone script with its own exit code, so they can still be run one at a
// time while working on one file. This just runs them all and refuses to be quiet about a failure.
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SUITES = [
  ['loginguard', 'the login throttle: ten wrong passwords in ten minutes, per address, forgiven by time and a right password'],
  ['session', 'the login cookie (30-day expiry, epoch, no forged expiry), the throttle key, and a stream client that stops reading'],
  ['static', 'static asset serving: content-hashed ETags, 304 revalidation, gzip for text assets, split cache headers, and traversal refusal'],
  ['decide', 'the taker decision core: ranking, vetoes, sizing rails, exits'],
  ['probe', 'the thin-market probe: threshold, in-play exclusion, cooldown, darkness'],
  ['maker', 'the maker core: quoting, queue and fills, and the realised-P&L invariant'],
  ['makerdesk', "the maker's loop: a restart reposts, an empty universe waits, settlement, the dropped tail, reduce-only, the gain lock, cooling"],
  ['broker', 'fills: ladder walking, paper fees, and the live Kalshi order path'],
  ['fees', 'what each venue charges a taker: Polymarket per market, Kalshi per series, nothing assumed free'],
  ['polymarket', "Polymarket's game listing: every game of a league off its tag, moneylines with a start time only, pages until a short one, one league failing does not fail the others"],
  ['matcher', 'cross-venue matching: names, dates, sports, the figure guard and the price guard'],
  ['match-any', 'any-market matching: the same person, party, deadline or threshold, and every near-miss rejected'],
  ['rules', 'the rules gate: pairs whose rules match, look-alikes that do not, and the cached Claude check'],
  ['discovery', 'the any-market crawl: both venues page by page, backoff, partial results kept, the registry'],
  ['anymarket', 'the any-market scanner: discover off the cycle, reprice in it, and only verified pairs trade'],
  ['stream', "the Kalshi trade socket: framing, trade shape, and the tape falling back to the poll; the dashboard's stream gzipped a frame at a time"],
  ['engine', 'the ledger: the operator latch, partial exits, and one close per position'],
  ['watchdog', 'the stall watchdog: a loop with no finished round is restarted, and a healthy desk, a sleep, or a live account never is'],
  ['brain', 'the minds: the proposal clamp, request shaping, cost metering and backoff'],
  ['lab', 'the strategy lab: fees, fills, settlement, and no strategy seeing the answer'],
  ['stock-lab', 'the ETF lab: next-open fills, costs per side, metric arithmetic, no peeking, no test data in the pick'],
  ['option-lab', 'the option lab: which contract a setting sells, a round sold at the bid and settled on the close, no peeking; the DoltHub fetcher'],
  ['chains', 'the chain tape: a 0 bid is not a missing one, adjusted roots, the band edges, an unchanged chain is not news, and a frozen feed is STALE and a PROBLEM'],
  ['chartexchange', 'the ChartExchange client and the option history: the key never leaks, pages by number, the calendar, the strike window, and nothing half-written'],
  ['chainsched', "the chain recorder's schedule on the box: three Eastern slots on weekdays, the DST switch, and the 14-day display copy"],
  ['makertape', "the maker's tape: book on change, prints once, our own quote, and a bad disk never reaches the desk"],
  ['whale', 'whale watch: what counts as a bet, said once across a restart, what copying pays'],
  ['http', "the Kalshi pacer: calls spaced apart, the maker's calls first, nothing else waits"],
  ['env', 'the .env reader: comments, quotes, and a # inside a password is part of the password'],
  ['dockerignore', "what a deploy sends to Fly's builder: exactly what the Dockerfile copies, and never .env, a key or data/"],
  ['ledger', 'the ledger check: the journal rebuilds the state exactly, and every drift is named'],
  ['disk', 'the box disk: pull copies and verifies before any delete, the brake only trims old tapes'],
  ['ask', 'the Ask panel: the tool loop, append-only chats, limits and budget, route locks, no secrets'],
  ['askui', "the Ask drawer's page code: the answer escaped before it is formatted, and when a chat is over"],
  ['volume', "the desk's own trading volume: what counts as a trade, minute buckets, and the rebuild from the journal"],
  ['chart', 'the dashboard chart: combined ledgers, exact time windows, a flat day that looks flat, history on an even clock'],
  ['weather-lab', 'the weather lab: whole-degree settlement maths, the per-city fit, the answer never shown to the strategy'],
  ['favorites-check', 'the favourites check: the rule fixed in advance, Sports excluded, a four-part verdict'],
  ['fillcheck', "the fill check: a round read in the desk's order, the queue, restarts, the warm-up day, and what a missed fill is put down to"],
  ['pnl-report', 'the P&L report: convergence, arbs from every leg, maker realised from the journals, today from box-now'],
  ['settle-lag', "the settlement-lag study: from Polymarket's proposal and close on, what Kalshi offered the winner, for how long, with how much at the touch; and which venue closed each game first"],
  ['restarts', "the desk's lifecycle: START, STOP and CRASH in the journal, a restart nothing explains, and every reader passes them by"],
  ['journal-gaps', "the journal's two disk-full holes (10-15, 10-16): the restored taker lines are the state's difference to the cent, the maker's inventory jumps, and a journal that ends before them is untouched"],
  ['tdsched', "the anytime-touchdown tape on the box's timer: DATA_DIR/td, a minute after boot then every 15, one run at a time, a quiet run unlogged, a throw caught"],
  ['td-tape', "the anytime-touchdown tape: 1+ markets only, kickoff off Kalshi's expected end, the three-hour window, a Sunday night filed under Sunday, the last record before kickoff, voids (a finalized scalar), the fee and its fallback said, the bands, a missed game named and a gap noted"],
  ['themes', 'what a market is about: leagues off the series, the tickers that only look like one, and the page filter built on it'],
  ['desk', 'the stocks, crypto and options desk: the market calendar, the feeds, paper fills, every book\'s rules, and whole rounds of a trading day, a morning of scalps and a morning dip'],
  ['crypto-lab', "the crypto lab: next-open fills, the cost of a trade, the rebalance band, and the desk's own volatility rule"],
  ['headline-lab', 'the headline lab: Eastern post times, one position at a time, no buying before the bot has the post, the fee both ways, a baseline from the same kind of day'],
  ['runner-lab', "the runner lab: 24-hour figures rebuilt from hourly candles, the book's own scan and exits, four slots, the cool-down, the fee"],
  ['spy-lab', "the SPY lab: minutes labelled by their end, the option model, and the scalp and dip books' days through their own code"],
  ['odds-tape', "the odds tape: a read only inside a game's window and a step apart, a game's line from the books and Kalshi's, Pinnacle without its margin, Kalshi's fee, the key cut from errors, the check, the box's timer"],
  ['bet-coverage', "the bets book's coverage: the journal's bets by Kalshi event, each game's day by when it settled (not its ticker's date), and each played game bet, over the cap or missed"],
  ['bet-record', "the game bets' record against their prices: settled bets from the ledger, the wins the prices expected and chance's exact spread, a game's Eastern day and Monday week, and the report's lines"],
  ['labstatus', "the lab on the floor: each tape's last run off the end of its log (a torn line passed over, a long log read from its end), its next read from its games.json, a missing tape as not run, a minute's cache"],
  ['crypto-note', "the crypto note: the book against holding since the start and over seven days, each coin's aim against the band, the day's trades, the next check"],
  ['team-model', 'the team model: ratings from margins and home field, no game rated with its own result, Kalshi games matched to scores (codes, college names, hyphenated codes), the sources parsed'],
  ['pick-lab', "the pick lab: a $100 bet's fee, the bar an hour before kickoff, exhibitions out, Elo from earlier games only, the opponent off the ticker"],
  ['week-report', 'the weekly report: Eastern weeks from Monday that add up to the run, counted from the starting cash, the prediction desk in the same weeks, one page with nothing fetched'],
  ['desk-check', "the desk's daily check: a real day replays to the penny, every drift named, alive and today's checks at any hour of the week"],
  ['pmfloor', "the prediction-market desk on the floor at /: its books add up to its own P&L to the cent, the log in the floor's words and levels, trades from the ledger, a box-sized desk in one frame"],
  ['floor', "the floor at / as five views of the whole Hexagon (Today, Crypto & SPY, Games, Arbs & maker, Activity): a link and a panel each, the old links landing, every element desk.js reads in desk.html, read-only, every tile and line that leads somewhere opening it, and a tab bar on a phone"],
  ['tokens', "the desk's design tokens: every text colour at 4.5:1 or better on every surface in light and in dark, no colour of desk.css's own, no token that is not there, the system font, the app icons, and only they served before the login"],
];

function runNode(file) {
  return new Promise((resolve) => {
    execFile(process.execPath, [file], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      const out = `${stdout || ''}${stderr || ''}`;
      const code = !err ? 0 : typeof err.code === 'number' ? err.code : 1;
      resolve({ out, code });
    });
  });
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  const n = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await worker(items[idx], idx);
    }
  }));
  return results;
}

(async () => {
  let failed = 0, totalPassed = 0;
  // This is a list, not a glob, so each suite carries a line saying what it covers. The price is that
  // a new tools/<name>-test.js nobody adds here would never run and nothing would say so (2026-09-24:
  // the docs named 24 of the 36 suites and no one could tell from npm test). So a file with no entry
  // fails the run, and so does an entry with no file.
  const onDisk = fs.readdirSync(__dirname).filter((f) => /-test\.js$/.test(f)).map((f) => f.slice(0, -'-test.js'.length));
  const listed = new Set(SUITES.map(([name]) => name));
  for (const name of onDisk.filter((n) => !listed.has(n)).sort()) { failed++; console.log(`FAIL  ${name.padEnd(9)} tools/${name}-test.js exists but is not in SUITES in tools/test.js, so it never ran`); }

  const envJobs = Number(process.env.TEST_JOBS);
  const jobs = Number.isInteger(envJobs) && envJobs > 0 ? envJobs : Math.max(1, Math.min(8, (os.cpus() || []).length || 4));
  const tasks = [...SUITES.map(([name]) => path.join(__dirname, `${name}-test.js`)), path.join(__dirname, 'golden.js')];
  const outputs = await runPool(tasks, jobs, runNode);

  for (let i = 0; i < SUITES.length; i++) {
    const [name, what] = SUITES[i];
    let { out, code } = outputs[i];
    const tail = out.trim().split('\n').filter(Boolean).pop() || '(no output)';
    const m = tail.match(/^(\d+) passed, (\d+) failed$/);
    if (m) totalPassed += +m[1];
    // a suite that exits 0 without its summary line stopped early (a promise nobody resolved) and
    // asserted less than it claims: that is a failure, not a pass
    if (code === 0 && !m) code = 1;
    if (code !== 0) {
      failed++;
      console.log(`FAIL  ${name.padEnd(9)} ${tail}`);
      console.log(out.split('\n').filter((l) => /^\s+FAIL/.test(l) || /^\s+got:/.test(l)).join('\n'));
    } else {
      console.log(`ok    ${name.padEnd(9)} ${String(m ? m[1] : '?').padStart(3)} assertions  ${what}`);
    }
  }

  // golden is a diff harness, not an assertion suite: it must merely run clean.
  const golden = outputs[SUITES.length];
  if (golden.code === 0) console.log('ok    golden      fixed-fixture output (diff it by hand after a refactor)');
  else { failed++; console.log(`FAIL  golden      ${golden.out.trim().split('\n').pop() || '(no output)'}`); }

  console.log(`\n${totalPassed} assertions across ${SUITES.length} suites · ${failed ? `${failed} SUITE(S) FAILED` : 'all green'}`);
  process.exit(failed ? 1 : 0);
})();
