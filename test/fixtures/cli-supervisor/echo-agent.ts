/**
 * Minimal fixture terminal agent for supervisor shell tests.
 * Reads stdin lines and prints them back with an echo prefix.
 * Not a proof surface and not a product command.
 */
import { createInterface } from "node:readline";

process.stdout.write("echo-agent ready\n");

const rl = createInterface({
  input: process.stdin,
  crlfDelay: Infinity
});

rl.on("line", (line) => {
  process.stdout.write(`echo:${line}\n`);
});

rl.on("close", () => {
  process.stdout.write("echo-agent exit\n");
  process.exit(0);
});
