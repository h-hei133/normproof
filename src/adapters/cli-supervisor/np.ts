#!/usr/bin/env node
import { runStableCommand } from "./stable-attach/entry.js";

process.exitCode = await runStableCommand({
  argv: process.argv.slice(2),
  cwd: process.cwd(),
  io: {
    input: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr
  }
});
