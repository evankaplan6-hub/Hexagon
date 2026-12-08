#!/bin/bash
# The daily trust routine: eleven questions about the Fly box and the Mac's tapes, one screen, nothing changed on the box.
# Steps 1-7 are about the prediction-market desk and the box; step 8 is the stocks, crypto and options desk;
# steps 9 and 10 are the touchdown and odds tapes, recorded on the box (research, no book); step 11 is whether the
# game bets book bet every game it should have.
#
#   bash ops/daily-check.sh
#
#   1. did the pull run?                  the last line of data/fly/archive/pull.log, and how old it is (hourly at :30
#                                         since 2026-09-24, until the day's pull and backup are both ok)
#   2. does the ledger add up?            tools/ledger-check.js --box --venues: the journal rebuilds the
#                                         state line by line, and every settlement agrees with the venues
#   3. what has each book made?           tools/pnl-report.js, from the pulled journals; and tools/fillcheck.js on the
#                                         newest pulled day: does the maker fill the way its own tape says
#   4. how often was the desk restarted,  tools/restarts.js on the journals step 2 just brought down,
#      and did each have a reason?        yesterday and today (ET): START, STOP (a deploy), WATCHDOG
#                                         and CRASH lines, and every START whose previous lifecycle
#                                         line is none of STOP, WATCHDOG or CRASH -- an OOM kill or a
#                                         heap abort, which run no handler. Before 2026-09-24 this
#                                         counted WATCHDOG lines only, so a crash Fly quietly restarted
#                                         read as a clean day. WATCHDOG: 29 on 2026-09-20, 5 on 09-21;
#                                         a restart is a cancel-and-repost, so a day with many is a day
#                                         the maker's fills (tools/fillcheck.js) cannot be compared with its model
#   5. is the box starved?                /proc/stat since boot: the desk's share of the CPU, and "steal",
#                                         the time Fly held it back for being over its cap (5ms per 80ms per
#                                         shared vCPU). Steal is the number to read: ~50% on shared-cpu-1x on
#                                         2026-09-22, the day of 5 restarts. Then /proc/pressure/cpu, which
#                                         counts that same throttling as waiting, the commit it runs, /data
#                                         free, and the probe files' total (the pull trims them since
#                                         2026-09-24; a total that keeps growing means it has stopped)
#   6. is the option-chain tape alive?    tools/chain-record.js --check on this Mac: the last chains.log
#                                         line, the newest Cboe stamp per symbol, the last finished weekday
#   7. are the secrets backed up?         the newest encrypted image ops/backup-secrets.sh left in iCloud
#                                         Drive/Hexagon-backup/secrets, against the dates of .env and the
#                                         Kalshi key (file dates only: nothing is opened)
#   8. is the stocks, crypto and          tools/desk-check.js --box: its loop recorded a minute lately, each
#      options desk well?                 book did today's check (crypto after midnight UTC, SPY after the
#                                         open, the options book's 12:30 verdict), its journal rebuilds
#                                         state.json to the penny, and each book against simply holding;
#                                         then tools/week-report.js (8b, since 2026-10-20): the weeks page, and
#                                         each finished week kept in data/reports/desk-weeks.json before the
#                                         desk's ~21 days of minutes drop it
#  10. is the odds tape reading?         tools/odds-tape.js --check on the box (since 2026-10-17): the last odds.log line,
#                                         the credits left, and any NFL game that kicked off with no read
#   9. did the touchdown tape miss        tools/td-tape.js --check on the box (since 2026-10-16), read-only: the last td.log line,
#      a game?                            how long ago it was (a day without a run is a PROBLEM), and each NFL
#                                         game that kicked off in the last 48h with no tape line in the 2h
#                                         before kickoff, by name (added 2026-10-15: SEA at DEN was missed
#                                         with the Mac asleep, and nothing said so)
#  11. did the bets book bet every game?  tools/bet-coverage.js (since 2026-10-17), Kalshi's public listing against the
#                                         journals step 2 brought down: each game Kalshi settled yesterday (on a Monday,
#                                         Friday to Sunday) bet, over the 90c cap, or MISSED, named. Added after Kansas v
#                                         Kansas State and then 31 more of Saturday's college games went unbet unnoticed
#
# Nothing on the box is changed. What it writes on the Mac: step 2 copies the box's state.json and
# the journals the archive lacks into data/fly/box-now, replacing the copies from the previous run
# (ledger-check --box), step 3b appends one line to data/fly/archive/fillcheck.jsonl, and step 8
# copies /data/desk (the new desk's state.json and journals) into data/fly/desk-now, replacing the last; step 8b
# writes data/reports/weeks.html and adds the finished weeks to data/reports/desk-weeks.json. Steps 3
# and 4 read data/fly/box-now next to the archive, so "today" is today's journal and not the tail
# of yesterday's. It reads no secret and cannot place an order. The pull itself stays with its own
# job (ops/install-pull.sh); this only says whether that job is alive.
# Every step runs even if an earlier one fails, and the exit code is how many did.
set -uo pipefail
HEXDIR="$(cd "$(dirname "$0")/.." && pwd)"
APP="hexagon-desk"
cd "$HEXDIR"

FLY="$HOME/.fly/bin/fly"
[ -x "$FLY" ] || FLY="$(command -v fly || true)"
if [ -z "$FLY" ] || [ ! -x "$FLY" ]; then echo "fly is not installed (looked in ~/.fly/bin and on PATH)" >&2; exit 1; fi

bad=0
say() { printf '\n== %s\n' "$1"; }
# One call to the box, given two minutes and then stopped (audit 2026-10-20: a hung `fly ssh console` had nothing to
# stop it and would hold the whole routine). macOS has no timeout(1); perl's alarm does the same, and the exit status
# of a call that ran out of time is not 0, so the step counts it as a problem.
boxcall() { perl -e 'alarm shift; exec @ARGV or die "exec: $!"' 120 "$FLY" "$@"; }

say "1. the pull"
LOG="$HEXDIR/data/fly/archive/pull.log"
if [ -f "$LOG" ]; then
  tail -1 "$LOG"
  age=$(( ( $(date +%s) - $(stat -f %m "$LOG") ) / 3600 ))
  if [ "$age" -ge 26 ]; then echo "PROBLEM: pull.log was last written ${age}h ago; the job runs every hour at :30 until the day is done (launchctl list | grep hexagon)"; bad=$((bad + 1)); fi
  if tail -1 "$LOG" | grep -q PROBLEM; then bad=$((bad + 1)); fi
else
  echo "PROBLEM: no $LOG -- the pull has never run here (bash ops/install-pull.sh)"; bad=$((bad + 1))
fi
# Is each Mac job still loaded? On 2026-10-30 at 16:32 every user LaunchAgent on this Mac was removed, by
# nothing on record; for ten days this step only said the log was old. A missing job is named here, the day it goes.
jobs="$(launchctl list 2>/dev/null)"
# com.hexagon.chains paused 2026-12-08 (Cboe blocked its feed behind Cloudflare 403 on 2026-11-19);
# add chains:install-chains.sh back here once a replacement option-chain source is wired in.
for j in pull:install-pull.sh tdtape:install-td-tape.sh; do
  if ! printf '%s\n' "$jobs" | awk -v l="com.hexagon.${j%%:*}" '$3 == l { f = 1 } END { exit !f }'; then
    echo "PROBLEM: com.hexagon.${j%%:*} is not loaded in launchd (bash ops/${j#*:})"; bad=$((bad + 1))
  fi
done

say "2. the ledger, against the journal and the venues"
node tools/ledger-check.js --box --venues || bad=$((bad + 1))

say "3. realised P&L by book"
node tools/pnl-report.js || bad=$((bad + 1))

say "3b. the maker's fills on the newest pulled day: journal, tape replay, and where the rest went"
node tools/fillcheck.js || bad=$((bad + 1))

say "4. restarts, yesterday and today (ET), and whether each had a reason"
node tools/restarts.js || bad=$((bad + 1))

say "5. the box: CPU pressure, commit, disk, probe files"
# one ssh session for all of it, and nothing heavier than du: the box has one shared CPU.
boxcall ssh console -a "$APP" -C "sh -c 'echo commit \$GIT_SHA; set -- \$(head -1 /proc/stat); t=\$((\$2+\$3+\$4+\$5+\$6+\$7+\$8+\$9)); echo \"cpu since boot: desk \$(((\$2+\$4)*100/t))%, held back by Fly (steal) \$((\$9*100/t))%\"; cat /proc/pressure/cpu; df -m /data | tail -1; echo \"probe files on the box: \$(ls /data/probes-*.jsonl 2>/dev/null | wc -l) files, \$(du -cm /data/probes-*.jsonl 2>/dev/null | tail -1 | cut -f1) MB\"'" 2>&1 | grep -v '^Connecting to' || bad=$((bad + 1))

say "6. the option-chain tape on this Mac: paused until a replacement source is chosen"
# Cboe blocked its delayed feed behind Cloudflare 403 on 2026-11-19; CHAINS=0 on the box and
# com.hexagon.chains unloaded on the Mac (2026-12-08). Run `node tools/chain-record.js --check`
# once a new source is wired in.
echo "paused: Cboe blocked its feed on 2026-11-19 (last recorded file in data/chains/ left intact)"

say "7. the secrets backup: the newest encrypted image of .env and the Kalshi key, against both files"
# ops/backup-secrets.sh, run by hand (it needs a passphrase typed at a prompt, so nothing schedules
# it). Nothing is opened: the image is dated by its own name (hexagon-secrets-YYYY-MM-DD-HHMMSS.dmg,
# given only once its check passed), which still works when iCloud has moved it off the Mac and left
# a .hexagon-secrets-….dmg.icloud placeholder; the secrets are compared by file date only. The key is
# found the way backup-secrets.sh finds it: KALSHI_PRIVATE_KEY_PATH in .env, path only.
SECRETS="$HOME/Library/Mobile Documents/com~apple~CloudDocs/Hexagon-backup/secrets"
newest="$( { ls -A "$SECRETS" 2>/dev/null || true; } | sed -n 's/^\.\{0,1\}hexagon-secrets-\([0-9-]\{17\}\)\.dmg\(\.icloud\)\{0,1\}$/\1/p' | sort | tail -1)"
if [ -z "$newest" ]; then
  echo "PROBLEM: no checked secrets image in $SECRETS -- run: bash ops/backup-secrets.sh"; bad=$((bad + 1))
else
  made="$(date -j -f '%Y-%m-%d-%H%M%S' "$newest" +%s 2>/dev/null || echo 0)"
  echo "newest image: hexagon-secrets-$newest.dmg, $(( ( $(date +%s) - made ) / 86400 )) day(s) old"
  key="$( { grep -E '^[[:space:]]*(export[[:space:]]+)?KALSHI_PRIVATE_KEY_PATH[[:space:]]*=' "$HEXDIR/.env" 2>/dev/null || true; } | tail -1 | cut -d= -f2- |
    sed -e 's/[[:space:]]#.*$//' -e 's/^[[:space:]"'"'"']*//' -e 's/[[:space:]"'"'"']*$//' -e "s#^~#$HOME#")"
  key="${key:-kalshi-private-key.pem}"
  case "$key" in /*) ;; *) key="$HEXDIR/$key" ;; esac
  stale=""
  for f in "$HEXDIR/.env" "$key"; do
    [ -f "$f" ] && [ "$(stat -f %m "$f")" -gt "$made" ] && stale="$stale $(basename "$f")"
  done
  if [ -n "$stale" ]; then echo "PROBLEM: changed since that image:$stale -- run: bash ops/backup-secrets.sh"; bad=$((bad + 1)); fi
fi

say "8. the stocks, crypto and options desk: alive, today's checks, the ledger against its journal, each book against holding"
# Read-only on the box (tools/desk-check.js --box): lists /data/desk and copies it down, nothing else.
node tools/desk-check.js --box || bad=$((bad + 1))
# 8b. the weeks, from the copy step 8 just made: data/reports/weeks.html, and each finished week kept before the
# desk's history drops its minutes (tools/week-report.js measuredWeeks). Only its last lines here: the page has the rest.
node tools/week-report.js | tail -n 8 || bad=$((bad + 1))

say "9. the anytime-touchdown tape on the box: the last run, and every game whose window passed with no tape"
# Read-only (tools/td-tape.js --check, run on the box against /data/td): td.log, games.json (the games each
# --record run has seen listed, with kickoffs) and the day files. Added 2026-10-15, after the Thursday game
# went unrecorded with the Mac asleep; on the box since 2026-10-16 (src/tdsched.js, TD_TAPE=1), which never
# sleeps. The Mac's launchd job, while it is installed, keeps a spare tape in data/td: shown, not counted.
td="$(boxcall ssh console -q -a "$APP" -C "node /app/tools/td-tape.js --check --dir /data/td" 2>&1)" || bad=$((bad + 1))
printf '%s\n' "$td" | grep -v '^Connecting to'
if [ -f "$HEXDIR/data/td/td.log" ]; then
  printf 'the Mac'"'"'s spare tape (not counted): %s\n' "$(node tools/td-tape.js --check 2>&1 | head -1)"
fi

say "10. the odds tape on the box: the last run, the credits left, and every NFL game that kicked off with no read"
# Read-only (tools/odds-tape.js --check, on the box against /data/odds): odds.log, games.json (The Odds API's free
# /events listing) and the day files. Since 2026-10-17 (src/oddssched.js, ODDS_TAPE=1, the ODDS_API_KEY secret).
odds="$(boxcall ssh console -q -a "$APP" -C "node /app/tools/odds-tape.js --check --dir /data/odds" 2>&1)" || bad=$((bad + 1))
printf '%s\n' "$odds" | grep -v '^Connecting to'

say "11. the game bets: every game Kalshi settled yesterday (Friday to Sunday on a Monday), bet, over the cap, or missed"
# Read-only: Kalshi's public API and the journals step 2 copied (data/fly/archive + data/fly/box-now). A miss is a game
# with its favourite under BET_MAX_PX and no bet: Polymarket did not list it, the matcher did not pair it, or a veto.
node tools/bet-coverage.js --days "$([ "$(date +%u)" = 1 ] && echo 3 || echo 1)" || bad=$((bad + 1))

printf '\n%s\n' "$([ "$bad" = 0 ] && echo 'every step answered, nothing flagged' || echo "$bad step(s) flagged a problem: read up")"
exit "$bad"
