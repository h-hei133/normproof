# Installed Workflow Dogfood

`npm run test:dogfood` builds the product once, creates one inspected archive without rerunning package lifecycle scripts, records its SHA-256 identity, and installs that exact archive once in an isolated consumer. Every product action then uses only the generated `node_modules/.bin/np` executable.

The automated run drives explicit task delivery, an intentionally failed verification, repair preparation and delivery, repair-result intake, reconciliation with successful verification, completion-claim intake, final observation, admission, read-only preview, sealed publication, and controlled exit. Its installed native-terminal acceptance also performs explicit operator handoff: it prepares and confirms task and repair handoffs through the owner-local control endpoint, binds a repair result to the confirmation, and checks that no handoff operation changes PTY bytes. It then proves fresh restart restoration without ordinary child startup, publication recovery after a recognized durability interruption, one invalid residual that stays fail closed, and two bounded clean attach/exit repetitions. The final JSON summary is release-process evidence only; it is not verdict, ledger, or publication authority.

The current automation runs on Node.js 24 and Linux. The child interface is line-oriented and pipe-based, and the recovery interruption uses existing Linux real-process test support. Registry availability, public release readiness, additional platforms, and completed human usability acceptance are not claimed. In particular, human acceptance has not been completed.

## Bounded native Codex smoke

This is an operator-run smoke path, not an automated completion or proof check. Run it only when
the installed `np` executable, `codex`, authentication is already configured, and a real
controlling terminal plus a second terminal are available. Do not record credentials or login
output. If a prerequisite is unavailable, report it and stop.

1. Start the installed native session from the real workspace:

   ```bash
   "$consumer_dir/node_modules/.bin/np" attach --terminal --manifest <manifest-path> -- codex
   ```

2. From the second terminal, run `/np status`, then `/np handoff task`. Open the contained packet
   path shown by the result and manually transfer its contents into Codex. Confirm the exact
   handoff with `/np confirm handoff <handoff-id>`, then query `/np status` again.
3. If the scenario reaches repair work, repeat the explicit preparation and confirmation for
   `/np handoff repair`; use the displayed repair-result binding if an external result is available.
4. Exit through the existing controlled lifecycle and verify the endpoint, terminal, process, and
   lease cleanup that is locally observable.

The smoke must use no keyboard injection, clipboard automation, terminal screen parsing, output
scraping, or authentication automation. Operator confirmation records only the stated transfer;
it does not establish Agent receipt, execution, repair success, or proof truth.

## Human usability checklist

Run this only after `npm run test:dogfood` succeeds:

1. Run `npm run build`, create one local archive with `npm pack --ignore-scripts --pack-destination "$archive_dir"`, and install that archive with `npm install --offline --prefix "$consumer_dir" <archive-path>` into a newly created isolated directory.
2. From a real git workspace with a task manifest, invoke `"$consumer_dir/node_modules/.bin/np" attach --json --manifest <manifest-path> -- <real-agent-command>`.
3. Enter `/np status`, then `/np send task`, and confirm that Supervisor commands are consumed while ordinary child input still reaches the agent.
4. For a native terminal pass, invoke the same installed executable with `attach --terminal` and use a second terminal's `np control` endpoint for `/np status`, `/np handoff task`, and `/np confirm handoff <handoff-id>`. Confirm that preparation and confirmation produce bounded non-proof records and do not write PTY bytes.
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
