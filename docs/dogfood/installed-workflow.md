# Installed Workflow Dogfood

`npm run test:dogfood` builds the product once, creates one inspected archive without rerunning package
lifecycle scripts, and installs that exact archive in an isolated consumer. Every product action then
uses only the generated `node_modules/.bin/normproof` executable.

## What it proves

The package acceptance harness proves the archive holds the right files and that each tier responds.
This proves what an archive cannot: that the **installed** command, resolving the norm packs the archive
ships, reaches the same verdict over this repository as source execution does.

That agreement is the claim worth dogfooding. A shipped binary whose answer depended on how it was
invoked would be a proof surface with two truths, and a judgement must be reachable from a single
stateless invocation over a workspace.

The automated run:

1. judges this repository through the installed command, resolving `norm-packs/<id>/profile.json` from
   the installed package rather than from the working tree;
2. judges it again through source execution, and requires the same verdict status, the same exit code,
   and the same evaluated obligation identities;
3. checks that the installed judgement wrote `verdict.json`, `ledger.json`, and
   `open-obligations-summary.json`, and emitted no deprecation or listener warning under
   `--trace-deprecation`;
4. drives the per-write gate against this repository's own declared rules, requiring a denial that names
   the offending path and no denial for an ordinary write;
5. drives the completion gate and requires its decision to agree with the verdict — a proven workspace is
   never blocked, and an unproven one is blocked with a reason naming what is open;
6. checks that a re-entrant `Stop` yields, so an agent that cannot close the remaining gap is not
   trapped;
7. confirms this repository's tracked state is unchanged by the whole run.

The final JSON summary is release-process evidence only. It is not verdict, ledger,
or publication authority.

## What it does not claim

The current automation runs on Node.js 24 and Linux. Registry availability, public release readiness,
additional platforms, and hands-on usability acceptance are not claimed.
In particular, human acceptance has not been completed.

## Bounded operator smoke

This is a documented operator-run follow-up, not an automated completion or proof check. Run it only
when the installed executable is available and a real workspace can be judged. Do not record credentials
or login output. If any prerequisite is unavailable, report the specific missing prerequisite and stop.

Set the absolute path of the isolated installed consumer, and of a workspace that is not this repository:

```bash
archive_dir="/absolute/path/to/archive"
consumer_dir="/absolute/path/to/consumer"
workspace_dir="/absolute/path/to/some/other/project"
```

Build and install the archive the same way the automated run does:

```bash
npm run build
npm pack --ignore-scripts --pack-destination "$archive_dir"
npm install --omit=dev --prefix "$consumer_dir" "$archive_dir"/normproof-*.tgz
```

1. Ask the command what it does, and confirm every tier is advertised:

   ```bash
   "$consumer_dir/node_modules/.bin/normproof" --help
   ```

2. Generate a configuration for a workspace that has never been configured, and read the notes it
   prints. Each note names something detected, or something deliberately omitted:

   ```bash
   cd "$workspace_dir" && "$consumer_dir/node_modules/.bin/normproof" init
   ```

3. Judge it, and confirm the exit code matches the verdict — `0` proven or advisory-only, `2` judged and
   not proven, `1` could not judge:

   ```bash
   "$consumer_dir/node_modules/.bin/normproof" judge; echo "exit=$?"
   ```

4. Confirm that re-running `init` changes nothing and never replaces a file:

   ```bash
   "$consumer_dir/node_modules/.bin/normproof" init
   ```

5. Remove the isolated archive and consumer directories.

Record whether the hands-on pass reveals confusing command names, unclear next actions,
excessive or missing output, or any obligation whose failure did not name a path in the workspace. An
obligation that fails for a reason the operator cannot act on is the defect this smoke exists to find.

Do not inspect hashes, edit durable records, or infer proof authority from artifact presence during the
human pass. This section is a procedure, not a record that the smoke has been executed.

## Boundaries

The gates are invoked by an agent host, not by hand; `normproof init` prints the hook configuration to
paste. A host's configuration file belongs to the host, may be shared across projects, and is never
written by this product.

The terminal supervisor is retained as a role and retired as a transport. It remains reachable through
source execution and is not a command this package ships, so no part of this dogfood drives it.
