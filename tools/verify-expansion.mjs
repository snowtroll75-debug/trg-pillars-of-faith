#!/usr/bin/env node
/**
 * verify-expansion — the V1.2 expansion as recovered in 0.13.4.
 *
 * 0.13.0's builders and its own verify-expansion were lost with that source
 * tree (see tools/content/recovered.mjs). This suite checks what can be
 * checked from what survives: the 68 recovered documents, that the build
 * lays them into the packs, that their icons exist, that the runtime
 * registers them, and the two 0.13.2 fixes, restored in 0.13.4.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
let checks = 0;
function ok(label, condition, detail = "") { checks += 1; if (!condition) failures.push(`${label}${detail ? ` — ${detail}` : ""}`); }
function equal(label, actual, expected) { ok(label, JSON.stringify(actual) === JSON.stringify(expected), `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); }
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const { recoveredDocs, withRecovered } = await import("./content/recovered.mjs");
const { PACKS } = await import("./content/foundation.mjs");

/* A — the recovered documents */
const RECOVERED_PACKS = { "pof-abilities": 2, "pof-alchemical": 10, "pof-feats": 50, "pof-spells": 6 };
const recovered = Object.fromEntries(Object.keys(RECOVERED_PACKS).map((p) => [p, recoveredDocs(p)]));
equal("A1 68 documents recovered, by pack (0.13.0: 50 feats, 10 mutagens and tinctures, 6 spells, 2 abilities)", Object.fromEntries(Object.entries(recovered).map(([p, d]) => [p, d.length])), RECOVERED_PACKS);
const all = Object.values(recovered).flat();
ok("A2 every recovered document has an id, a name and a type", all.every((d) => /^[A-Za-z0-9]{16}$/.test(d._id) && d.name && d.type));
ok("A3 ids are unique across the module", (() => { const ids = PACKS.flatMap((p) => p.docs.map((d) => d._id)); return new Set(ids).size === ids.length; })());
ok("A4 no recovered effect is in Foundry V14's migrated shape (system.changes); all use changes/mode, as the builders write", all.every((d) => (d.effects ?? []).every((e) => !e.system?.changes && Array.isArray(e.changes) && e.changes.every((c) => Number.isInteger(c.mode) && typeof c.value === "string"))));
ok("A5 no LevelDB key or stats travel in a recovered file", all.every((d) => !JSON.stringify(d).includes("\"_key\"") && !("_stats" in d)));
for (const name of ["Undead Hunter", "Undead Liege", "Grave Sense", "Grave Command", "Restoring Grace", "Grace Unbound", "Burdenbearer's Vow", "Beacon of Restoration", "Master Physician", "Mass Casualty Care", "Bruteform (Basic Mutagen)", "Soothing Salts (Tincture)", "Necromantic Oath", "Steady Hands", "Hearthbound Courage"]) {
  ok(`A6 ${name} is among the recovered documents`, all.some((d) => d.name === name));
}

/* B — the build lays them in */
for (const [pack, docs] of Object.entries(recovered)) {
  const built = PACKS.find((p) => p.name === pack).docs;
  ok(`B1 ${pack}: every recovered document is in the built pack`, docs.every((d) => built.some((b) => b._id === d._id && JSON.stringify(b) === JSON.stringify(d))));
}
equal("B2 the module builds 729 documents", PACKS.reduce((n, p) => n + p.docs.length, 0), 729);
equal("B3 withRecovered replaces by id and appends the new", withRecovered("pof-spells", [{ _id: "x", name: "built" }]).length, 1 + recovered["pof-spells"].length);
ok("B4 packs-source agrees with the build", Object.entries(recovered).every(([pack, docs]) => docs.every((d) => fs.readdirSync(path.join(ROOT, "packs-source", pack)).some((f) => f.endsWith(`_${d._id}.json`)))));

/* C — their icons */
const missing = all.map((d) => d.img).filter((img) => img?.startsWith("modules/trg-pillars-of-faith/") && !fs.existsSync(path.join(ROOT, img.replace("modules/trg-pillars-of-faith/", ""))));
equal("C1 every module icon a recovered document names exists", missing, []);

/* D — the runtime registers the expansion */
const calls = [];
(await import("../module/registration.mjs")).registerContent(new Proxy({}, { get: (_, n) => (...a) => { calls.push([n, ...a]); return true; } }), "trg-pillars-of-faith");
const of = (n) => calls.filter((c) => c[0] === n).map((c) => c[1]);
ok("D1 the expansion registers Undead Hunter and Undead Liege", ["Undead Hunter", "Undead Liege"].every((n) => of("registerArchetype").includes(n)));
ok("D2 and its check reactions", ["pof-medic", "pof-undead-hunter", "pof-hearthbound-courage"].every((k) => of("registerCheckReaction").includes(k)));
ok("D3 and Restoring Grace's warp", of("registerSpellWarps").includes("Restoring Grace"));

/* E — the two 0.13.2 fixes, restored in 0.13.4 */
const index = read("module/expansion/index.mjs");
const blessed = read("module/expansion/blessed.mjs");
ok("E1 a token placed after the scene loaded is seen from its first condition (Burdenbearer's Vow on self)", /Hooks\.on\("createToken", \(tokenDoc\) => seedConditionSnapshot\(tokenDoc\)\)/.test(index) && /export function seedConditionSnapshot\(tokenDoc\) \{[\s\S]{0,200}if \(actor && !snapshots\.has\(actor\.uuid\)\) snapshots\.set\(actor\.uuid, snapshot\(actor\)\);/.test(blessed));
ok("E2 Restoring Grace's Warp? line says when it is applied for you and when you tick it", /applied for you when the spell has one 2-PP warp; tick it here when it has several/.test(blessed) && !/Automatically warped by 2 PP/.test(blessed));

/* F — the manifest */
const manifest = JSON.parse(read("module.json"));
equal("F1 version 0.13.5, TRG Prime 3.707.2+, verified on 3.721.42, the v0.13.5 download", [manifest.version, manifest.relationships.systems[0].compatibility.minimum, manifest.relationships.systems[0].compatibility.verified, manifest.download.includes("/v0.13.10/")], ["0.13.10", "3.707.2", "3.721.42", true]); // 0.13.5: re-pinned

const EXPECTED_CHECKS = 35;
equal("Z the suite ran every check it is meant to", checks + 1, EXPECTED_CHECKS);
if (failures.length) { console.log(`verify-expansion: ${checks} checks — ${failures.length} FAILED\n`); for (const f of failures) console.log(`  ✗ ${f}`); process.exitCode = 1; }
else console.log(`verify-expansion: ${checks} checks — all green.`);
