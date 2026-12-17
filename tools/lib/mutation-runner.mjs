/**
 * The shared half of every mutate-*.mjs (17 December 2026): each mutation is
 * one exact, unique text replacement in a source file, and the paired
 * verify-*.mjs must FAIL with it in place. Files are restored after each
 * run, and on any exit, so a stopped run leaves nothing planted.
 *
 * A mutation whose anchor is missing or ambiguous is a failure too: a
 * mutation that cannot find its target proves nothing.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const at = (...p) => path.join(ROOT, ...p);

export function runMutations(name, verifyFile, mutations) {
  const verify = at("tools", verifyFile);
  const originals = new Map();
  for (const m of mutations) if (!originals.has(m.file)) originals.set(m.file, fs.readFileSync(m.file, "utf8"));
  const restore = () => { for (const [file, text] of originals) fs.writeFileSync(file, text); };
  process.on("SIGINT", () => { restore(); process.exit(130); });
  process.on("SIGTERM", () => { restore(); process.exit(143); });
  process.on("exit", restore);
  const run = () => {
    try { execFileSync(process.execPath, [verify], { stdio: ["ignore", "pipe", "pipe"], env: process.env }); return true; }
    catch { return false; }
  };
  const results = [];
  try {
    if (!run()) { console.error(`${name}: ${verifyFile} already fails on an unmodified tree.`); process.exitCode = 2; return; }
    for (const m of mutations) {
      const original = originals.get(m.file);
      const n = original.split(m.from).length - 1;
      if (n !== 1) { results.push({ name: m.name, state: n ? `ANCHOR AMBIGUOUS (${n})` : "ANCHOR MISSING" }); continue; }
      fs.writeFileSync(m.file, original.replace(m.from, m.to));
      const survived = run();
      fs.writeFileSync(m.file, original);
      results.push({ name: m.name, state: survived ? "SURVIVED" : "caught" });
    }
  } finally { restore(); }
  const bad = results.filter((r) => r.state !== "caught");
  for (const r of results) console.log(`  ${r.state === "caught" ? "caught  " : r.state.padEnd(8)}  ${r.name}`);
  console.log(bad.length ? `\n${name}: FAILED — ${bad.length} of ${results.length} not caught.` : `\n${name}: OK — all ${results.length} mutations caught, tree restored.`);
  if (bad.length) process.exitCode = 1;
}
