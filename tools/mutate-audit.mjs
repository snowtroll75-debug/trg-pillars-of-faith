#!/usr/bin/env node
/**
 * mutate-audit — the mutation half of verify-audit (17 December 2026): the
 * 0.12.0 automation audit's repairs, in the module code it drives and the
 * built documents it reads.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-audit.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const ESHARI = at("packs-source", "pof-races", "Eshari_En9jIT0MWYYqQovQ.json");
const WORN = at("module", "worn-effects.mjs"), LIT = at("module", "liturgy.mjs"), CR = at("module", "core-reactions.mjs");
const SD = at("module", "second-discipline.mjs"), VES = at("module", "vesperyn.mjs"), REL = at("module", "relay.mjs"), LIGHT = at("module", "item-lights.mjs");

runMutations("mutate-audit", "verify-audit.mjs", [
  // A — speeds
  { name: "the Eshari's Speed writes the bare node again", file: ESHARI, from: '"key": "system.combat.movement.land.base",', to: '"key": "system.combat.movement.land",' },
  { name: "the Eshari's Speed is an ADD", file: ESHARI, from: '"key": "system.combat.movement.land.base",\n          "mode": 5,', to: '"key": "system.combat.movement.land.base",\n          "mode": 2,' },
  // F — worn and invested
  { name: "an Invested item gives its effect uninvested", file: WORN, from: "  if (hasInvestedTrait(item) && !item.system?.invested) return true;", to: "" },
  { name: "a worn effect works while carried", file: WORN, from: "  return !item.system?.equipped;\n}", to: "  return false;\n}" },
  { name: "a feat's effect is touched too", file: WORN, from: 'const EQUIPMENT = new Set(["armour", "shield", "weapon", "gear"]);', to: 'const EQUIPMENT = new Set(["armour", "shield", "weapon", "gear", "feat"]);' },
  // H — Vesperyn
  { name: "Vesperyn gives Darkvision to one who has it", file: VES, from: '  if (has("darkvision") || has("perfect darkvision")) return null;', to: "" },
  // K — Second Discipline
  { name: "Second Discipline keeps every level's spells", file: SD, from: "    .filter((entry) => { const m = entry.match(/^(\\d+)\\s*:/); return !m || Number(m[1]) <= 1; })", to: "    .filter(() => true)" },
  { name: "Second Discipline trims any ability", file: SD, from: '  if (String(by?.sourceName ?? "").trim().toLowerCase() !== "second discipline") return null;', to: "" },
  // L — Liturgist
  { name: "a Liturgist may record a spell one PP too high", file: LIT, from: "  if (pp > Math.max(0, Math.floor(Number(casterLevel) || 0)) + 1) return false;", to: "  if (pp > Math.max(0, Math.floor(Number(casterLevel) || 0)) + 2) return false;" },
  { name: "a Liturgist may record a specialist spell", file: LIT, from: "  if (sys.specialist) return false;", to: "" },
  { name: "the Liturgical Book owes three free records", file: LIT, from: "  return Math.max(0, 4 - recordedSpells(book)", to: "  return Math.max(0, 3 - recordedSpells(book)" },
  // M — lights
  { name: "the Lantern of the Veil lights 30 feet", file: LIGHT, from: 'item: "Lantern of the Veil", radiusFeet: 20 }', to: 'item: "Lantern of the Veil", radiusFeet: 30 }' },
  { name: "a lantern lights while not invested", file: LIGHT, from: "  return Boolean(item.system?.equipped) && Boolean(item.system?.invested);", to: "  return Boolean(item.system?.equipped);" },
  // O — cures
  { name: "Fiends & Fables' Mummy Rot has no order", file: REL, from: '  return /mummy rot/i.test(String(item.name ?? "")) ? ["curse", "disease"] : null;', to: "  return null;" },
  { name: "an affliction countered as another kind is missed", file: REL, from: '  const own = [String(item.system?.afflictionType ?? "").trim().toLowerCase(), ...lowerList(item.flags?.["trg-prime"]?.counteredAs)];', to: '  const own = [String(item.system?.afflictionType ?? "").trim().toLowerCase()];' },
  // P — reactions
  { name: "a reroll is offered on a success", file: CR, from: "  if (!check?.failed) return [];", to: "" },
  { name: "an ally out of reach is offered the reroll", file: CR, from: "    if (!self && !(r.allyFeet && level >= r.allyLevel && feet <= r.allyFeet)) return false;", to: "" },
  { name: "the reroll keeps the second roll", file: CR, from: "    reroll: true, keepBetter: true,", to: "    reroll: true, keepBetter: false," },
  { name: "Redundant Anatomy lowers two steps", file: CR, from: "  return { severitySteps: -1, line:", to: "  return { severitySteps: -2, line:" }
]);
