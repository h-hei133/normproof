# Installed Workflow Dogfood

`npm run test:dogfood` builds the product once, creates one inspected archive without rerunning package lifecycle scripts, records its SHA-256 identity, and installs that exact archive once in an isolated consumer. Every product action then uses only the generated `node_modules/.bin/np` executable.

The automated run drives explicit task delivery, an intentionally failed verification, repair preparation and delivery, repair-result intake, reconciliation with successful verification, completion-claim intake, final observation, admission, read-only preview, sealed publication, and controlled exit. Its installed native-terminal acceptance also performs explicit operator handoff: it prepares and confirms task and repair handoffs through the owner-local control endpoint, binds a repair result to the confirmation, checks that no handoff operation changes PTY bytes, and verifies that grown human and JSON status remain complete. It then proves fresh restart restoration without ordinary child startup, publication recovery after a recognized durability interruption, one invalid residual that stays fail closed, endpoint cleanup, shell survival after controlled exit, and two bounded clean attach/exit repetitions. The final JSON summary is release-process evidence only; it is not verdict, ledger, or publication authority. This automated installed native workflow acceptance is implemented; it is separate from hands-on usability acceptance, which has not been performed.

The current automation runs on Node.js 24 and Linux. The child interface is line-oriented and pipe-based, and the recovery interruption uses existing Linux real-process test support. Registry availability, public release readiness, additional platforms, and completed human usability acceptance are not claimed. In particular, human acceptance has not been completed.

## Bounded native Codex smoke

This is a documented operator-run smoke follow-up, not an automated completion or proof check.
Manual packet transfer is the intended workflow and does not prevent the smoke from being run.
Before starting, set these variables to the absolute paths for the isolated installed consumer and
the task manifest used by the session:

```bash
consumer_dir="/absolute/path/to/consumer"
manifest_path="/absolute/path/to/manifest.json"
```

Run the smoke only when the installed `np` executable and `codex` are available, authentication is already configured,
and a real controlling terminal plus a second terminal are available. Do not record credentials or login
output. If any prerequisite is unavailable, report the specific missing prerequisite and stop.

1. Start the installed native session from the real workspace:

   ```bash
   "$consumer_dir/node_modules/.bin/np" attach --terminal --manifest "$manifest_path" -- codex
   ```

2. From the second terminal, run the complete installed control commands:

   ```bash
   "$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np status
   "$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np handoff task
   ```

   In terminal mode, `/np send task` and `/np send repair` intentionally report
   `handoff_required` and exit with status `70`; use the explicit handoff flow above. Do not put
   these expected nonzero commands under an unguarded `set -e` or `errexit` shell. Capture and
   inspect their status explicitly before continuing the smoke.

   Open the contained packet path shown by the handoff result and manually transfer its contents
   into Codex. Confirm the exact handoff, then query status again:

   ```bash
   "$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np confirm handoff <handoff-id>
   "$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np status
   ```
3. If the scenario reaches repair work, repeat the explicit preparation and confirmation through
   the installed control endpoint:

   ```bash
   "$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np handoff repair
   "$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np confirm handoff <handoff-id>
   ```

   Use the displayed repair-result binding if an external result is available.
4. Exit through the existing controlled lifecycle and verify the endpoint, terminal, process, and
   lease cleanup that is locally observable. The complete control form is:

   ```bash
   "$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np exit
   ```

   Successful controlled exit returns status `0` from both the control command and the attach
   wrapper, restores the outer terminal, and returns control to the invoking shell. A wrapper can
   make that boundary explicit with `attach_status=$?` followed by a shell sentinel. Genuine child
   signals, delivery failures, and cleanup uncertainty retain their own statuses.

The smoke must use no keyboard injection, clipboard automation, terminal screen parsing, output
scraping, or authentication automation. Operator confirmation records only the stated transfer;
it does not establish Agent receipt, execution, repair success, or proof truth. This section is a
procedure, not a record that the smoke has been executed.

## Human usability checklist

Run this only after `npm run test:dogfood` succeeds. This is the hands-on installed native
workflow acceptance pass; it remains incomplete until an operator performs it. Set the following
variables to newly created isolated paths and the real task manifest before running the commands:

```bash
archive_dir="/absolute/path/to/archive"
archive_path="/absolute/path/to/archive/normproof-<version>.tgz"
consumer_dir="/absolute/path/to/consumer"
manifest_path="/absolute/path/to/manifest.json"
```

1. Run `npm run build`, create one local archive with `npm pack --ignore-scripts --pack-destination "$archive_dir"`, set `archive_path` to the exact archive produced, and install it with `npm install --offline --prefix "$consumer_dir" "$archive_path"` into a newly created isolated directory.
2. From a real git workspace with a task manifest, invoke `"$consumer_dir/node_modules/.bin/np" attach --json --manifest "$manifest_path" -- <real-agent-command>`.
3. Enter `/np status`, then `/np send task`, and confirm that Supervisor commands are consumed while ordinary child input still reaches the agent.
4. For a native terminal pass, invoke the same installed executable with `attach --terminal` and use a second terminal's complete installed commands, `"$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np status`, `"$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np handoff task`, and `"$consumer_dir/node_modules/.bin/np" control --manifest "$manifest_path" -- /np confirm handoff <handoff-id>`. Confirm that preparation and confirmation produce bounded non-proof records and do not write PTY bytes.
5. Use the reported next actions for bounded advancement through checkpoint, verification, Gate, repair preparation, repair handoff, repair-result intake, reconciliation, and completion-claim intake. The current prerequisite order requires completion-claim intake before `/np observe final`.
6. Run `/np observe final`, `/np admit`, `/np preview`, and `/np publish`. Treat the displayed operator guidance as authoritative guidance; do not decide publication authority from filesystem presence.
7. Run `/np exit`, invoke the same installed executable again against the same workspace and manifest, use `/np status`, and then exit the fresh reattach.
8. Remove the isolated archive and consumer directories.

Record whether the hands-on pass reveals:

- confusing command names;
- unclear next actions;
- excessive or missing output;
- ambiguity between child input and Supervisor commands;
- uncertainty about publication authority;
- unexpected shutdown behavior;
- restart state that conflicts with user expectations.

Do not inspect hashes, edit durable records, or infer proof authority from artifact presence during the human pass.
