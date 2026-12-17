#!/usr/bin/env node
/**
 * mutate-haunts — the mutation half of verify-haunts (17 December 2026): the
 * nine haunts as the builder makes them, their two automations, Interpret
 * Haunt, the two haunt spells and the registration.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-haunts.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const HB = at("tools", "content", "haunts.mjs"), HA = at("module", "haunt-automations.mjs");
const SP = at("tools", "content", "spells.mjs"), REG = at("module", "registration.mjs");

runMutations("mutate-haunts", "verify-haunts.mjs", [
  // A — as printed
  { name: "the Unfinished Farewell is suppressed for an hour", file: HB, from: '"THE UNFINISHED FAREWELL": { suppressFor: "24 hours" },', to: '"THE UNFINISHED FAREWELL": { suppressFor: "1 hour" },' },
  { name: "the False Confession loses its situational bonus", file: HB, from: '"THE FALSE CONFESSION": { suppressFor: "1 hour", bonuses: "+2 circumstance: Examined the ledger through appropriate historical or investigative means" },', to: '"THE FALSE CONFESSION": { suppressFor: "1 hour" },' },
  { name: "the Initiative line drops its bonus", file: HB, from: "  return { level: Number(m?.[1] ?? 1), initiative: Number(m?.[2] ?? 0) };", to: "  return { level: Number(m?.[1] ?? 1), initiative: 0 };" },
  { name: "Disable destroys rather than suppresses", file: HB, from: '          onDisable: "suppressed",', to: '          onDisable: "disabled",' },
  { name: "a haunt has a body", file: HB, from: "          noBody: true,", to: "          noBody: false," },
  { name: "Spirit Sense cannot find it", file: HB, from: "          spiritPresence: true,\n          noBody: true,", to: "          spiritPresence: false,\n          noBody: true," },
  { name: "every haunt reacts", file: HB, from: '          actionType: complex ? "complex" : "reaction",', to: '          actionType: "reaction",' },
  { name: "the Reliquary's Effect is not the module's automation", file: HB, from: '"THE HUNGRY RELIQUARY": { complex: true, automation: "hungry reliquary",', to: '"THE HUNGRY RELIQUARY": { complex: true,' },
  // C — automations
  { name: "the Reliquary's drain can kill", file: HA, from: "      const capped = Math.max(0, Math.min(amount, hp - 1));", to: "      const capped = Math.max(0, Math.min(amount, hp));" },
  { name: "Redistribute Suffering is a plain save", file: HA, from: 'save: "will", basic: true, dc: 29,', to: 'save: "will", basic: false, dc: 29,' },
  { name: "Interpret Haunt answers any action", file: HA, from: '  if (action?.key !== "interpretHaunt" || !isPerilActor(targetActor)) return;', to: "  if (!isPerilActor(targetActor)) return;" },
  { name: "the Anchor is told on a Success too", file: HA, from: "    + (critical ? row(\"Sustained by (Anchor)\", p.anchor)", to: "    + (true ? row(\"Sustained by (Anchor)\", p.anchor)" },
  { name: "Interpret Haunt is told to the table", file: HA, from: "speaker: ChatMessage.getSpeaker({ actor }), whisper: gm, content });\n}", to: "speaker: ChatMessage.getSpeaker({ actor }), content });\n}" },
  // E — the haunt spells
  { name: "Still the Haunt's Success lasts 10 minutes", file: SP, from: 'suppress: { critical: "24 hours", success: "1 hour", failure: "until the beginning of your next turn" }', to: 'suppress: { critical: "24 hours", success: "10 minutes", failure: "until the beginning of your next turn" }' },
  { name: "Still the Haunt's warp no longer doubles", file: SP, from: 'perilSuppress: { critical: "48 hours", success: "2 hours" }', to: 'perilSuppress: { critical: "24 hours", success: "1 hour" }' },
  { name: "Quarantine Working's warp gives 10 minutes", file: SP, from: 'perilSuppress: { critical: "1 hour" }', to: 'perilSuppress: { critical: "10 minutes" }' },
  // F — registration
  { name: "the peril automations are not registered", file: REG, from: "  for (const [name, spec] of Object.entries(PERIL_AUTOMATIONS)) api.registerPerilAutomation?.(name, spec, moduleId);", to: "" }
]);
