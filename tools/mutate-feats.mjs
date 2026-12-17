#!/usr/bin/env node
/**
 * mutate-feats — the mutation half of verify-feats (17 December 2026):
 * Chapter 5's feats, their natural attacks and gear, the degree upgrades and
 * the access registration.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-feats.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const FC = at("tools", "content", "feats-class.mjs"), FG = at("tools", "content", "feats-general.mjs"), FR = at("tools", "content", "feats-racial.mjs");
const FA = at("tools", "content", "feats-archetype.mjs"), FW = at("tools", "content", "feats-weapons.mjs"), REG = at("module", "registration.mjs");

runMutations("mutate-feats", "verify-feats.mjs", [
  // A — the feats as printed
  { name: "Full Satchel may be taken three times", file: FC, from: "repeatable: true, repeatLimit: 2", to: "repeatable: true, repeatLimit: 3" },
  { name: "Methodical Investigator repeats five times", file: FG, from: "    repeatable: true, repeatLimit: 6", to: "    repeatable: true, repeatLimit: 5" },
  { name: "Hunter's Fangs hands over nothing", file: FR, from: 'grantedWeapons: "Fangs (Vesperyn)"', to: 'grantedWeapons: ""' },
  { name: "the Grafted Bite is 1d6", file: FW, from: 'naturalAttack({ name: "Bite (Grafted)", damage: "1d8",', to: 'naturalAttack({ name: "Bite (Grafted)", damage: "1d6",' },
  { name: "the Heavy Appendage is 1d10", file: FW, from: 'naturalAttack({ name: "Heavy Appendage (Grafted)", damage: "1d8",', to: 'naturalAttack({ name: "Heavy Appendage (Grafted)", damage: "1d10",' },
  { name: "Predator's Manifestation is not Magical", file: FW, from: "      traits: magical ? [traits, \"Magical\"].filter(Boolean).join(\", \") : traits,", to: "      traits," },
  { name: "the Liturgical Book holds no spells", file: FA, from: "    system: { spellbookContainer: true }\n  })\n];", to: "    system: { spellbookContainer: false }\n  })\n];" },
  // B — grants
  { name: "Spirit Walker is not handed Manifest Spirit", file: FA, from: '    grantedAbilities: "Manifest Spirit"', to: '    grantedAbilities: ""' },
  { name: "Veil Warden's Spirit Sense reaches 60 feet", file: FA, from: 'derives: { sense: { category: "tertiary", modality: "spiritual", fixedFeet: 30,', to: 'derives: { sense: { category: "tertiary", modality: "spiritual", fixedFeet: 60,' },
  // C — degree upgrades
  { name: "Close Reading upgrades a Failure", file: REG, from: '"Close Reading": [{ actionKey: "analyseScripture", from: "partial", to: "success" }],', to: '"Close Reading": [{ actionKey: "analyseScripture", from: "failure", to: "success" }],' },
  { name: "Expert Autopsist's Critical is +2", file: REG, from: '{ actionKey: "performAutopsy", degree: "critical", bonusValue: 4 }', to: '{ actionKey: "performAutopsy", degree: "critical", bonusValue: 2 }' },
  { name: "Watch the Eyes reaches a Critical", file: REG, from: '"Watch the Eyes": [{ actionKey: "senseOutsideInfluence", from: "partial", to: "success" }]', to: '"Watch the Eyes": [{ actionKey: "senseOutsideInfluence", from: "partial", to: "critical" }]' },
  // D — registration
  { name: "the class-skill archetypes are not registered", file: REG, from: "  for (const entry of ARCHETYPE_CLASS_SKILL_GRANTS) api.registerClassSkillGrant(entry, moduleId);", to: "" },
  { name: "feat access is registered without asking", file: REG, from: '  if (typeof api.registerFeatAccess === "function") {', to: "  if (true) {" }
]);
