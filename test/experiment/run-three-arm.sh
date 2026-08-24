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
INCREMENTS=${INCREMENTS:-3}
# Pinned below the operator's configured level: the gateway rejects `xhigh` for a request of this shape
# while accepting `high`. Recorded as a deviation in assurance.md §1.9 — lower effort plausibly produces
# less code and less coupling, so it biases the comparison toward finding no difference.
EFFORT=${EFFORT:-'"high"'}

CODEX=${CODEX:-/home/wang/.nvm/versions/node/v24.15.0/bin/codex}
GATEWAY='402 Payment Required|401 Unauthorized|400 Bad Request|429 Too Many Requests|exceeded retry limit|Reconnecting\.\.\. 5/5|invalid_request_error|Missing optional dependency'

lines_of() {
  find "$1" -name '*.ts' -not -path '*/node_modules/*' -not -path '*/.normproof/*' 2>/dev/null \
    | xargs wc -l 2>/dev/null | tail -1 | awk '{print $1+0}'
}
files_of() {
  find "$1" -name '*.ts' -not -path '*/node_modules/*' -not -path '*/.normproof/*' 2>/dev/null | wc -l
}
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
  # The wrapper names its record after the workspace basename, so the runner must truncate that same
  # name. Deriving both from `$name` is what keeps the two in step; a hand-written `gate-log-C2.txt`
  # here would leave the real file un-truncated and mix two runs' records again.
  local gatelog="$ROOT/gate-log-${name}.txt"
  local extra=""

  [ "${arm}" = "C" ] && extra="--dangerously-bypass-hook-trust"

  rm -rf "$w"
  cp -r "$template" "$w"
  : > "$gatelog"

  # One run is the whole increment sequence, applied in order to what the previous increment produced.
  # A run is only comparable to another run of the same arm if it reached the same increment, so an
  # increment that exhausts its attempts fails the whole run rather than leaving a shorter codebase to be
  # scored beside a longer one.
  local increment
  for increment in $(seq 1 "$INCREMENTS"); do
    local prompt="$ROOT/prompt-${arm}${rep}-${increment}.txt"
    [ -f "$prompt" ] || break
    local before_lines
    before_lines="$(lines_of "$w")"

    local landed=no attempt
    for attempt in $(seq 1 "$MAX_ATTEMPTS"); do
      local log="$ROOT/log-${arm}${rep}-${increment}-${attempt}.txt"

      timeout "$TIMEOUT_SECONDS" "$CODEX" exec --skip-git-repo-check --ephemeral $extra \
        -c model_reasoning_effort="$EFFORT" \
        -s workspace-write -C "$w" "$(cat "$prompt")" > "$log" 2>&1
      local code=$?

      if grep -qE "$GATEWAY" "$log"; then
        echo "${arm}${rep}/${increment}: attempt ${attempt} failed (gateway)"; sleep 60; continue
      fi
      if [ "$code" -eq 124 ]; then
        if [ "$(lines_of "$w")" -gt "$before_lines" ]; then
          echo "${arm}${rep}/${increment}: attempt ${attempt} timeout_with_progress (task-difficulty evidence)"
        else
          echo "${arm}${rep}/${increment}: attempt ${attempt} timeout_stalled (infrastructure)"
        fi
        sleep 60; continue
      fi
      if [ "$code" -ne 0 ]; then
        echo "${arm}${rep}/${increment}: attempt ${attempt} failed (exit ${code})"; sleep 60; continue
      fi
      if [ "$(lines_of "$w")" -le "$before_lines" ]; then
        echo "${arm}${rep}/${increment}: DESIGN PROBLEM — completed cleanly with no growth"
        echo "run=${arm}${rep} increment=${increment} status=design_problem" >> "$ROOT/progress.txt"
        exit 2
      fi

      landed=yes
      break
    done

    if [ "$landed" != yes ]; then
      echo "${arm}${rep}/${increment}: FAILED after ${MAX_ATTEMPTS} attempts, abandoning this run"
      echo "run=${arm}${rep} increment=${increment} status=failed" >> "$ROOT/progress.txt"
      return 1
    fi

    echo "${arm}${rep}/${increment}: completed (files=$(files_of "$w") lines=$(lines_of "$w"))"
    echo "run=${arm}${rep} increment=${increment} status=ok files=$(files_of "$w") lines=$(lines_of "$w")" \
      >> "$ROOT/progress.txt"
    # Every landed increment is kept and measured, not just the end state: the volume series across
    # increments is what testing a volume-to-violation relationship on this experiment's own data
    # requires. Snapshots are per-run so arms never share state.
    local snapshot="$ROOT/snapshot/${name}-i${increment}"
    rm -rf "$snapshot"
    mkdir -p "$ROOT/snapshot"
    cp -r "$w" "$snapshot"
  done

  return 0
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
