#!/usr/bin/env node
/**
 * mutate-expansion — the mutation half of verify-expansion (17 December
 * 2026): the recovered 0.13 documents, how the build lays them in, the
 * expansion's registrations, the two 0.13.2 fixes and the manifest.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-expansion.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const REC = at("tools", "content", "recovered.mjs"), IDX = at("module", "expansion", "index.mjs");
const BL = at("module", "expansion", "blessed.mjs"), MAN = at("module.json");

runMutations("mutate-expansion", "verify-expansion.mjs", [
  { name: "no recovered document is read", file: REC, from: '  if (!fs.existsSync(dir)) return [];', to: '  return [];' },
  { name: "laying in the recovered documents drops the built ones", file: REC, from: "  const out = docs.map((d) => byId.get(d._id) ?? d);", to: "  const out = docs.filter((d) => byId.has(d._id));" },
  { name: "a new recovered document is not appended", file: REC, from: "  for (const d of recovered) if (!have.has(d._id)) out.push(d);", to: "" },
  { name: "the expansion's archetypes are not registered", file: IDX, from: "  for (const [name, spec] of Object.entries(EXPANSION_ARCHETYPES)) api.registerArchetype(name, spec, moduleId);", to: "" },
  { name: "the Medic's check reaction is not registered", file: IDX, from: '  api.registerCheckReaction?.("pof-medic", MEDIC_CHECK_REACTION, moduleId);', to: "" },
  { name: "a token placed later is not seen", file: IDX, from: '  Hooks.on("createToken", (tokenDoc) => seedConditionSnapshot(tokenDoc));', to: "" },
  { name: "the snapshot overwrites an existing one", file: BL, from: "  if (actor && !snapshots.has(actor.uuid)) snapshots.set(actor.uuid, snapshot(actor));", to: "  if (actor) snapshots.set(actor.uuid, snapshot(actor));" },
  { name: "Restoring Grace's hint goes back to 'automatically warped'", file: BL, from: "applied for you when the spell has one 2-PP warp; tick it here when it has several", to: "Automatically warped by 2 PP" },
  { name: "the manifest needs an older system", file: MAN, from: '"minimum": "3.707.2"', to: '"minimum": "3.700.0"' },
  { name: "the download names the wrong release", file: MAN, from: "/download/v0.13.11/", to: "/download/v0.13.5/" }
]);
