#!/usr/bin/env node
/**
 * mutate-pass — the mutation half of verify-pass (17 December 2026): the
 * Undead Lords option, the pure rules of the pass automations, the herbs and
 * spells they declare, and their wiring.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-pass.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const CO = at("module", "campaign-options.mjs"), PA = at("module", "pass-automations.mjs"), REG = at("module", "registration.mjs");
const CA = at("module", "class-automations.mjs"), MI = at("module", "magic-items.mjs");
const CN = at("tools", "content", "consumables.mjs"), SP = at("tools", "content", "spells.mjs");

runMutations("mutate-pass", "verify-pass.mjs", [
  // A — Undead Lords
  { name: "Undead Lords from 1st level", file: CO, from: "  if (level < 2) return null;", to: "  if (level < 1) return null;" },
  { name: "Undead Lords for NPCs too", file: CO, from: '  if (actor?.type !== "character") return null;', to: "" },
  { name: "Undead Lords grants two picks", file: CO, from: "archetype: 1, archetypeProgressionWaivers: 1 };", to: "archetype: 2, archetypeProgressionWaivers: 1 };" },
  { name: "the option is on by default", file: CO, from: "      default: false,", to: "      default: true," },
  { name: "the option is per client", file: CO, from: '      scope: "world",', to: '      scope: "client",' },
  // B — the pure rules
  { name: "Martyr's Aegis can drop the wearer to 0", file: PA, from: "Math.max(0, (Number(wearerHp) || 0) - 1)));", to: "Math.max(0, Number(wearerHp) || 0)));" },
  { name: "Soul Mirror: a Success frightens 2", file: PA, from: '  if (key === "success") return { frightened: 1, text: "Frightened 1', to: '  if (key === "success") return { frightened: 2, text: "Frightened 1' },
  { name: "Soul Mirror: a Partial counts as a Fumble", file: PA, from: '  if (key === "partial" || key === "failure") return { frightened: 2,', to: '  if (key === "failure") return { frightened: 2,' },
  { name: "any save is a possession save", file: PA, from: '  return list.map(lower).includes("possession");', to: "  return list.length > 0;" },
  { name: "Anchored Soul aware on a failure too", file: PA, from: '["success", "critical", "heroic"].includes(lower(degree));', to: '["success", "critical", "heroic", "failure"].includes(lower(degree));' },
  { name: "Anchored Soul never asked", file: PA, from: "  await soulMirror(ctx);\n  await anchoredSoul(ctx);", to: "  await soulMirror(ctx);" },
  { name: "Grace beyond Need's warp adds 10", file: PA, from: "+ 5 * Math.max(0, Math.trunc(Number(warps) || 0));", to: "+ 10 * Math.max(0, Math.trunc(Number(warps) || 0));" },
  { name: "Elemental Overflow adds the whole level", file: PA, from: "Math.floor(Math.max(0, Number(shamanLevel) || 0) / 2));", to: "Math.max(0, Number(shamanLevel) || 0));" },
  { name: "a guided rite on a Critical lasts 7 days", file: PA, from: '    if (key === "critical" || key === "heroic") return 30 * DAY;', to: '    if (key === "critical" || key === "heroic") return 7 * DAY;' },
  // C — content
  { name: "Phoenix Root works twice", file: CN, from: 'trigger: "death", heal: "1", once: true } }', to: 'trigger: "death", heal: "1", once: false } }' },
  { name: "Worldroot Fragments stack", file: CN, from: 'declare("Worldroot Fragment", { deathState: 1, noStack: true,', to: 'declare("Worldroot Fragment", { deathState: 1, noStack: false,' },
  { name: "Rose of Thorns is Bleeding 1", file: CN, from: 'label: "Rose of Thorns", condition: "bleeding", conditionValue: 2,', to: 'label: "Rose of Thorns", condition: "bleeding", conditionValue: 1,' },
  { name: "Tangleweed is a Fortitude save", file: CN, from: 'conditionSave: { save: "reflex", dcLevel: 2 }', to: 'conditionSave: { save: "fortitude", dcLevel: 2 }' },
  { name: "Writ of Restraint's re-save warp is −1", file: SP, from: "resaveModifier: -2", to: "resaveModifier: -1" },
  { name: "Sporeglow is two steps from CL 5", file: SP, from: "byCasterLevel: [{ cl: 5, radiusFeet: 20 }, { cl: 10, steps: 2 }]", to: "byCasterLevel: [{ cl: 5, radiusFeet: 20, steps: 2 }, { cl: 10, steps: 2 }]" },
  { name: "Communal Litany forgets Soul", file: SP, from: 'saves: ["fortitude", "reflex", "will"], traits: ["curse", "fear", "mental", "soul"]', to: 'saves: ["fortitude", "reflex", "will"], traits: ["curse", "fear", "mental"]' },
  // D — wiring
  { name: "the Undead Lords pick is not handed over", file: REG, from: 'registerFeatPickBonus?.("Undead Lords",', to: 'registerFeatPickBonusX?.("Undead Lords",' },
  { name: "Martyr's Aegis's share is not handed over", file: REG, from: 'registerDamageShare?.("Martyr\'s Aegis", martyrsAegisShare, moduleId);', to: "" },
  { name: "Veil Tracker opens Track to Survival", file: REG, from: '"Veil Tracker": { action: "track", skill: "specialist:spiritLore" }', to: '"Veil Tracker": { action: "track", skill: "survival" }' },
  { name: "Elemental Mantle's rider every time", file: CA, from: "traditions: [\"verdant\"] }, oncePerRoundAny: true }", to: "traditions: [\"verdant\"] } }" },
  { name: "the share rune's radius is 5 feet", file: MI, from: 'declares: { damageShare: { radius: 10, frequency: "1/minute" } }', to: 'declares: { damageShare: { radius: 5, frequency: "1/minute" } }' }
]);
