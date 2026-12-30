#!/usr/bin/env node
/** verify-containers — every container named in module/containers.mjs is an item of this book, under that name. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONTAINERS, registerContainers } from "../module/containers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const names = new Set();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", "packs", "assets"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".json")) { try { const j = JSON.parse(fs.readFileSync(p, "utf8")); for (const x of Array.isArray(j) ? j : [j]) if (x?.system && ["gear", "shield"].includes(x.type)) names.add(x.name); } catch { /* not an entry */ } }
  }
})(ROOT);
const bad = Object.keys(CONTAINERS).filter((n) => !names.has(n));
const told = []; registerContainers({ registerContainer: (n) => told.push(n) }); registerContainers({});
if (told.length !== Object.keys(CONTAINERS).length) bad.push("not all registered");
if (!/registerContainers\(api, moduleId\)/.test(fs.readFileSync(path.join(ROOT, "module", "registration.mjs"), "utf8"))) bad.push("registration.mjs does not call it");
if (bad.length) { console.log(`verify-containers: FAILED: ${bad.join(", ")}`); process.exit(1); }
console.log(`verify-containers: ${told.length} containers — all green.`);
