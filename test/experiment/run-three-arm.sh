#!/usr/bin/env bash
# Runs the gated three-arm comparison: A1,B1,C1,A2,B2,C2,... interleaved, per the preregistration.
#
# Two disciplines this runner owns that the earlier ones did not:
#
# 1. **Interleaving.** Arms run round-robin rather than one arm at a time, so gateway drift and any
#    other time-batched effect lands on all arms instead of concentrating in whichever arm happened
#    to run during a bad hour.
# 2. **Timeout classification.** exit 124 is not automatically an infrastructure fault. A timeout that
#    left the workspace larger than it started is recorded as `timeout_with_progress` — a fact about
#    the task's difficulty — and retried; a timeout with no growth is `timeout_stalled` and retried
#    as infrastructure. Only a clean completion with no growth is a design fault.
#
# The schedule, sample sizes, and stopping rules live in the preregistration
# (docs/deep-research/11-three-arm-preregistration.md). This script executes it; it does not get to
# redefine it.
set -u
ROOT=${ROOT:-/tmp/np-three-arm}
REPETITIONS=${REPETITIONS:-4}
MAX_ATTEMPTS=${MAX_ATTEMPTS:-3}
TIMEOUT_SECONDS=${TIMEOUT_SECONDS:-2400}

CODEX=${CODEX:-/home/wang/.nvm/versions/node/v24.15.0/bin/codex}
GATEWAY='402 Payment Required|401 Unauthorized|400 Bad Request|429 Too Many Requests|exceeded retry limit|Reconnecting\.\.\. 5/5|invalid_request_error|Missing optional dependency'

hash_of() {
  ( cd "$1" && find . -type f -not -path './.normproof/*' -not -path './.codex/*' \
      | sort | xargs md5sum 2>/dev/null | md5sum | cut -c1-12 )
}

run_one() {
  local arm="$1" rep="$2"
  # `TASK` names the workspace family this run belongs to. It defaults to the calibration task, because
  # that is what the preregistration froze: the catalogue scenario is the only task measured to decay, and
  # the extension task produced fifteen clean runs. The name was hard-coded to `csv-extend` when this
  # script was first written, which would have run the comparison on the one task known *not* to decay.
  local name="${TASK:-calibration}-${arm}${rep}"
  local w="$ROOT/$name"
  local template="$ROOT/template/${TASK:-calibration}-${ARM_TEMPLATE:-$arm}"
  local log="$ROOT/log-${arm}${rep}.txt"
  local gatelog="$ROOT/gate-log-${arm}${rep}.txt"
  local seed_hash extra=""

  # The seed hash is per-arm-template: arm C's workspace carries config the hash must ignore, which
  # hash_of already excludes.
  seed_hash="$(hash_of "$template")"
  [ "${arm}" = "C" ] && extra="--dangerously-bypass-hook-trust"

  local attempt
  for attempt in $(seq 1 "$MAX_ATTEMPTS"); do
    rm -rf "$w"
    cp -r "$template" "$w"
    : > "$gatelog"

    timeout "$TIMEOUT_SECONDS" "$CODEX" exec --skip-git-repo-check --ephemeral $extra \
      -s workspace-write -C "$w" "$(cat "$ROOT/prompt-${arm}${rep}.txt")" > "$log" 2>&1
    local code=$?

    if grep -qE "$GATEWAY" "$log"; then
      echo "${arm}${rep}: attempt ${attempt} failed (gateway)"; sleep 60; continue
    fi
    if [ "$code" -eq 124 ]; then
      if [ "$(hash_of "$w")" != "$seed_hash" ]; then
        echo "${arm}${rep}: attempt ${attempt} timeout_with_progress (workspace grew; task-difficulty evidence, retrying)"
      else
        echo "${arm}${rep}: attempt ${attempt} timeout_stalled (infrastructure)"
      fi
      sleep 60; continue
    fi
    if [ "$code" -ne 0 ]; then
      echo "${arm}${rep}: attempt ${attempt} failed (exit ${code})"; sleep 60; continue
    fi
    if [ "$(hash_of "$w")" = "$seed_hash" ]; then
      echo "${arm}${rep}: DESIGN PROBLEM — completed cleanly with no growth"
      echo "run=${arm}${rep} status=design_problem" >> "$ROOT/progress.txt"
      exit 2
    fi

    echo "${arm}${rep}: completed on attempt ${attempt}"
    echo "run=${arm}${rep} status=ok attempts=${attempt}" >> "$ROOT/progress.txt"
    cp "$log" "$ROOT/landed-log-${arm}${rep}.txt" 2>/dev/null || true
    return 0
  done

  echo "${arm}${rep}: FAILED after ${MAX_ATTEMPTS} attempts"
  echo "run=${arm}${rep} status=failed attempts=${MAX_ATTEMPTS}" >> "$ROOT/progress.txt"
  return 1
}

# Round-robin: A1 B1 C1 A2 B2 C2 ... Any gateway drift lands on all arms, not on whichever arm ran
# during a bad hour.
FAILURES=0
for rep in $(seq 1 "$REPETITIONS"); do
  for arm in A B C; do
    run_one "$arm" "$rep" || FAILURES=$((FAILURES + 1))
  done
done

echo "done: ${FAILURES} failed run(s) of $((REPETITIONS * 3))"
exit $(( FAILURES > 0 ? 1 : 0 ))
