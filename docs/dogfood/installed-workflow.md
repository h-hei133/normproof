# Installed Workflow Dogfood

`npm run test:dogfood` builds the product once, creates one inspected archive without rerunning package lifecycle scripts, records its SHA-256 identity, and installs that exact archive once in an isolated consumer. Every product action then uses only the generated `node_modules/.bin/np` executable.

The automated run drives explicit task delivery, an intentionally failed verification, repair preparation and delivery, repair-result intake, reconciliation with successful verification, completion-claim intake, final observation, admission, read-only preview, sealed publication, and controlled exit. It then proves fresh restart restoration without ordinary child startup, publication recovery after a recognized durability interruption, one invalid residual that stays fail closed, and two bounded clean attach/exit repetitions. The final JSON summary is release-process evidence only; it is not verdict, ledger, or publication authority.

The current automation runs on Node.js 24 and Linux. The child interface is line-oriented and pipe-based, and the recovery interruption uses existing Linux real-process test support. Registry availability, public release readiness, additional platforms, and completed human usability acceptance are not claimed. In particular, human acceptance has not been completed.

## Human usability checklist

Run this only after `npm run test:dogfood` succeeds:

1. Run `npm run build`, create one local archive with `npm pack --ignore-scripts --pack-destination "$archive_dir"`, and install that archive with `npm install --offline --prefix "$consumer_dir" <archive-path>` into a newly created isolated directory.
2. From a real git workspace with a task manifest, invoke `"$consumer_dir/node_modules/.bin/np" attach --json --manifest <manifest-path> -- <real-agent-command>`.
3. Enter `/np status`, then `/np send task`, and confirm that Supervisor commands are consumed while ordinary child input still reaches the agent.
4. Use the reported next actions for bounded advancement through checkpoint, verification, Gate, repair preparation, repair delivery, repair-result intake, reconciliation, and completion-claim intake. The current prerequisite order requires completion-claim intake before `/np observe final`.
5. Run `/np observe final`, `/np admit`, `/np preview`, and `/np publish`. Treat the displayed operator guidance as authoritative guidance; do not decide publication authority from filesystem presence.
6. Run `/np exit`, invoke the same installed executable again against the same workspace and manifest, use `/np status`, and then exit the fresh reattach.
7. Remove the isolated archive and consumer directories.

Record whether the hands-on pass reveals:

- confusing command names;
- unclear next actions;
- excessive or missing output;
- ambiguity between child input and Supervisor commands;
- uncertainty about publication authority;
- unexpected shutdown behavior;
- restart state that conflicts with user expectations.

Do not inspect hashes, edit durable records, or infer proof authority from artifact presence during the human pass.
