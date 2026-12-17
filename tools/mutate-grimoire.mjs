#!/usr/bin/env node
/**
 * mutate-grimoire — the mutation half of verify-grimoire (17 December 2026):
 * the divine aspects as the builder reads them, and the Grimoire's spells
 * and the two borrowed ones as the content declares them.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-grimoire.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const S = at("tools", "content", "spells.mjs"), A = at("tools", "content", "aspects.mjs");

runMutations("mutate-grimoire", "verify-grimoire.mjs", [
  // A — aspects
  { name: "a (0) bonus spell is read as level 0", file: A, from: "    return `${Math.max(1, Number(m[2]))}: ${m[1].trim()}`;", to: "    return `${Number(m[2])}: ${m[1].trim()}`;" },
  { name: "the specialist list keeps its (1)/(7) markers", file: A, from: '  return printed.split(",").map((s) => s.replace(/\\s*\\(\\d+\\)\\s*$/, "").trim()).filter(Boolean);', to: '  return printed.split(",").map((s) => s.trim()).filter(Boolean);' },
  // A — spells, as printed or flagged
  { name: "Spirit Rebuke ships the stat line's 1d6", file: S, from: 'system: { baseDamage: "2d6", damage: { formula: "2d6", type: "essence", persistent: "" } } }),', to: 'system: { baseDamage: "1d6", damage: { formula: "1d6", type: "essence", persistent: "" } } }),' },
  { name: "Touch of Healing heals 1d6", file: S, from: '      { kind: "heal", target: "targets", formula: "2d6" },\n      { kind: "note", text: "Cast with a somatic OR', to: '      { kind: "heal", target: "targets", formula: "1d6" },\n      { kind: "note", text: "Cast with a somatic OR' },
  { name: "Touch of Healing demands a somatic component", file: S, from: "    components: { somatic: false, verbal: false, material: false, focus: false },", to: "    components: { somatic: true, verbal: false, material: false, focus: false }," },
  { name: "Symbol of Pain's Failure is Injured 1", file: S, from: '{ kind: "condition", target: "targets", condition: "injured", value: 2, onSave: ["failure"] },', to: '{ kind: "condition", target: "targets", condition: "injured", value: 1, onSave: ["failure"] },' },
  { name: "Symbol of Pain costs 10 PP", file: S, from: "    ppCost: 12,\n    castAP: \"10 minutes\",", to: "    ppCost: 10,\n    castAP: \"10 minutes\"," },
  { name: "a borrowed spell forgets its source", file: S, from: 'borrowedFrom: "Eldritch Arts", bookChapter: 10 };', to: "bookChapter: 10 };" },
  // B — the declarations
  { name: "Word of Censure: a Success is Frightened 2", file: S, from: 'condition("frightened", 1, ["success"]), condition("frightened", 2, ["failure"])', to: 'condition("frightened", 2, ["success"]), condition("frightened", 2, ["failure"])' },
  { name: "Word of Censure: no Dazed on a Fumble", file: S, from: 'condition("dazed", 1, ["fumble", "blunder"]), note("On a Failure or worse', to: 'note("On a Failure or worse' },
  { name: "Binding Cord's Failure slows land Speed only", file: S, from: '{ kind: "bonus", target: "targets", slot: "allSpeeds", bonusType: "status", value: -10,', to: '{ kind: "bonus", target: "targets", slot: "speed", bonusType: "status", value: -10,' },
  { name: "Exemplar's Grace offers no choice", file: S, from: '{ kind: "bonus", target: "targets", chooseFrom: "savesOrRankedSkills", label: "Exemplar\'s Grace",', to: '{ kind: "bonus", target: "targets", slot: "will", label: "Exemplar\'s Grace",' },
  { name: "Saintly Intercession rerolls only a Failure", file: S, from: '{ kind: "saveReroll", target: "targets", degrees: ["partial", "failure"], immunity: "10 minutes" }', to: '{ kind: "saveReroll", target: "targets", degrees: ["failure"], immunity: "10 minutes" }' },
  { name: "Share Burden's caster takes nothing on", file: S, from: "casterGains: true", to: "casterGains: false" },
  { name: "Bloom of Renewal heals 2d8", file: S, from: '{ kind: "heal", target: "allies", formula: "3d8" }, { kind: "conditionRelief", label: "Bloom of Renewal"', to: '{ kind: "heal", target: "allies", formula: "2d8" }, { kind: "conditionRelief", label: "Bloom of Renewal"' }
]);
