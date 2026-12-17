#!/usr/bin/env node
/**
 * mutate-unliving — the mutation half of verify-unliving (17 December 2026):
 * Chapter 9's Unliving archetypes, their declarations as the core reads
 * them, the diseases and the vessel, the two Uses and the registration.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-unliving.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const U = at("tools", "content", "unliving.mjs"), UA = at("module", "unliving-automations.mjs"), REG = at("module", "registration.mjs");

runMutations("mutate-unliving", "verify-unliving.mjs", [
  // D — declarations
  { name: "Unliving Fortitude answers essence too", file: U, from: 'const DEATH_GUARD = { label: "Unliving Fortitude", save: "fortitude", exceptDamageTypes: ["essence"], exceptWeakness: true };', to: 'const DEATH_GUARD = { label: "Unliving Fortitude", save: "fortitude", exceptDamageTypes: [], exceptWeakness: true };' },
  { name: "Gaseous Escape any number of times", file: U, from: 'offer: true, frequency: "daily", spell: "Gaseous Form"', to: 'offer: true, spell: "Gaseous Form"' },
  { name: "Plague Carrier on any hit", file: U, from: 'weaponNames: ["Bite (Unliving Zombie)", "Slam (Unliving Zombie)"], onCriticalInjury: true,', to: 'weaponNames: ["Bite (Unliving Zombie)", "Slam (Unliving Zombie)"],' },
  { name: "Ghoulish Venom forgets the Claws", file: U, from: 'weaponNames: ["Bite (Unliving Ghoul)", "Claws (Unliving Ghoul)"], onCriticalInjury: true, save: "fortitude",', to: 'weaponNames: ["Bite (Unliving Ghoul)"], onCriticalInjury: true, save: "fortitude",' },
  { name: "Ghoul Fever exposes more than once a day", file: U, from: 'expose: { affliction: "Ghoul Fever (Disease)", level: "actorLevel", oncePerDay: true }', to: 'expose: { affliction: "Ghoul Fever (Disease)", level: "actorLevel" }' },
  { name: "Mummy Rot at a fixed level", file: U, from: 'expose: { affliction: "Mummy Rot (Disease)", level: "actorLevel", oncePerDay: true }', to: 'expose: { affliction: "Mummy Rot (Disease)", level: 1, oncePerDay: true }' },
  { name: "Paralytic Touch +3 Deadly", file: U, from: "dcBySeverity: { serious: 2, deadly: 5 },", to: "dcBySeverity: { serious: 2, deadly: 3 }," },
  { name: "Essence Attacks not on unarmed strikes", file: U, from: 'scope: ["natural", "unarmed"]', to: 'scope: ["natural"]' },
  { name: "Faultless Casting at +2", file: U, from: 'defensiveCasting: { label: "Faultless Casting", always: true, dcAdd: 0 }', to: 'defensiveCasting: { label: "Faultless Casting", always: true, dcAdd: 2 }' },
  { name: "Corpse Leaper is no Natural Leaper", file: U, from: "{ naturalLeaper: true }", to: "{ naturalLeaper: false }" },
  { name: "Blood Renewal never grows", file: U, from: 'drinkBloodBonus: { label: "Blood Renewal", value: 5, atLevel: { 12: 10 } }', to: 'drinkBloodBonus: { label: "Blood Renewal", value: 5 }' },
  { name: "Ghast Stench reaches 15 feet", file: U, from: 'name: "Ghast Stench", radius: 10,', to: 'name: "Ghast Stench", radius: 15,' },
  { name: "Ghast Stench immune whatever the result", file: U, from: 'traits: ["aura"], immunitySeconds: 60, immunityOn: "success",', to: 'traits: ["aura"], immunitySeconds: 60, immunityOn: "always",' },
  { name: "Dead Weight forgets the Trip", file: U, from: 'when: { actions: ["shoveAttack", "tripAttack", "reposition"] }', to: 'when: { actions: ["shoveAttack", "reposition"] }' },
  { name: "Hurling once a day", file: U, from: 'grantedSpellUses: { Hurling: "unlimited" }', to: 'grantedSpellUses: { Hurling: 1 }' },
  // E — abilities, diseases, vessel
  { name: "Fast Healing 2", file: U, from: "{ fastHealing: 1, suppressedInSunlight: true }", to: "{ fastHealing: 2, suppressedInSunlight: true }" },
  { name: "Fast Healing works in sunlight", file: U, from: "{ fastHealing: 1, suppressedInSunlight: true }", to: "{ fastHealing: 1 }" },
  { name: "Ghoul Fever's stage 3 deals 2d6", file: U, from: '{ effect: "2d8 essence damage; all healing fails.", damage: "2d8", damageType: "essence" },', to: '{ effect: "2d8 essence damage; all healing fails.", damage: "2d6", damageType: "essence" },' },
  { name: "the vessel has Hardness 10", file: U, from: "hp: { value: 200, max: 200 }, hardness: 20,", to: "hp: { value: 200, max: 200 }, hardness: 10," },
  // F — the Uses
  { name: "Carrion Feast feeds on the living", file: UA, from: '  if (!dead) return "the creature is not dead";', to: "" },
  { name: "Carrion Feast reaches 10 feet", file: UA, from: "if (Number.isFinite(feet) && feet > 5) return", to: "if (Number.isFinite(feet) && feet > 10) return" },
  { name: "Carrion Feast twice on one body", file: UA, from: '  if (fedOn.includes(body)) return "you have already fed on this body";', to: "" },
  { name: "the phylactery's siphon does not double", file: UA, from: "  const steps = (eternalResurgence ? 2 : 1) * (siphoned ? 2 : 1);", to: "  const steps = (eternalResurgence ? 2 : 1);" },
  // B — registration
  { name: "two Unliving archetypes may be held", file: REG, from: '    api.registerExclusiveFeats("Unliving Archetype", UNLIVING_ARCHETYPES, moduleId);', to: "" }
]);
