#!/usr/bin/env node
/**
 * mutate-classes — the mutation half of verify-classes (17 December 2026):
 * Chapter 3's five classes, their abilities, skill actions and registration.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-classes.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const CL = at("tools", "content", "classes.mjs"), REG = at("module", "registration.mjs"), SA = at("module", "skill-actions.mjs");

runMutations("mutate-classes", "verify-classes.mjs", [
  // A — the classes
  { name: "the Grimward picks from 3rd level", file: CL, from: "    repertoire: { pickStep: 1, pickFrom: 2 },", to: "    repertoire: { pickStep: 1, pickFrom: 3 }," },
  { name: "the Healer swaps from 4th level", file: CL, from: "5th level, whenever you gain a Healer level\" — one swap a level.\n    repertoire: { pickStep: 1, pickFrom: 2, swapStep: 1, swapFrom: 5 },", to: "5th level, whenever you gain a Healer level\" — one swap a level.\n    repertoire: { pickStep: 1, pickFrom: 2, swapStep: 1, swapFrom: 4 }," },
  { name: "the Healer is not handed Stabilise", file: CL, from: 'grantedSpells: "1: Cure, 1: Restoration, 1: Stabilise, 1: Touch of Healing",', to: 'grantedSpells: "1: Cure, 1: Restoration, 1: Touch of Healing",' },
  { name: "the Veil Spirit's Spirit Sense reaches 60 feet", file: CL, from: 'derives: { sense: { category: "tertiary", modality: "spiritual", fixedFeet: 30,', to: 'derives: { sense: { category: "tertiary", modality: "spiritual", fixedFeet: 60,' },
  { name: "Memory of the Land is +1", file: CL, from: 'conditional({ kind: "modifier", value: 2, type: "class", label: "Memory of the Land",', to: 'conditional({ kind: "modifier", value: 1, type: "class", label: "Memory of the Land",' },
  // C — skill actions
  { name: "Lay to Rest forgets Nature", file: SA, from: '    key: "layToRest",\n    name: "Lay to Rest",\n    skills: ["medicine", "nature", "religion"],', to: '    key: "layToRest",\n    name: "Lay to Rest",\n    skills: ["medicine", "religion"],' },
  { name: "Lay to Rest has no DC", file: SA, from: '    requiresFeat: "Lay to Rest",\n    checkType: "skill",\n    against: "levelDC",', to: '    requiresFeat: "Lay to Rest",\n    checkType: "skill",\n    against: "none",' },
  { name: "Read the Signs is Survival only", file: SA, from: '    name: "Read the Signs",\n    skills: ["nature", "survival"],', to: '    name: "Read the Signs",\n    skills: ["survival"],' },
  { name: "Seasoned Hands forgets Treat Wounds", file: REG, from: '"Seasoned Hands": ["readTheSigns", "layToRest", "treatDisease", "treatToxin", "treatWounds"]', to: '"Seasoned Hands": ["readTheSigns", "layToRest", "treatDisease", "treatToxin"]' },
  // D — registration: proficiency and wealth
  { name: "the Archivist may use a mace", file: REG, from: 'weaponCategories: [], weaponNames: ["Club", "Dagger", "Staff"], weaponRules: [],', to: 'weaponCategories: [], weaponNames: ["Club", "Dagger", "Staff", "Mace"], weaponRules: [],' },
  { name: "the Healer may use shields", file: REG, from: '      label: "Healer",\n      armourCategories: ["Light"], armourNames: [], otherTiers: ["light"], armourExclude: [],\n      shieldCategories: [],', to: '      label: "Healer",\n      armourCategories: ["Light"], armourNames: [], otherTiers: ["light"], armourExclude: [],\n      shieldCategories: ["buckler"],' },
  { name: "the Grimward may use heavy armour", file: REG, from: 'armourCategories: ["Light", "Medium"], armourNames: [], otherTiers: ["light", "medium"],', to: 'armourCategories: ["Light", "Medium", "Heavy"], armourNames: [], otherTiers: ["light", "medium", "heavy"],' },
  { name: "the Grimward's deity weapon does not count", file: REG, from: '      weaponCategories: ["Simple", "Martial"], weaponNames: [], weaponRules: [],\n      deityWeapons: true', to: '      weaponCategories: ["Simple", "Martial"], weaponNames: [], weaponRules: [],\n      deityWeapons: false' },
  { name: "the Shaman's wealth is 0", file: REG, from: "  Shaman: {\n    wealth: -1,", to: "  Shaman: {\n    wealth: 0," },
  { name: "the Folkwarden may use a tower shield", file: REG, from: '      label: "Folkwarden",\n      armourCategories: ["Light"], armourNames: [], otherTiers: ["light"], armourExclude: [],\n      shieldCategories: ["buckler", "light", "heavy"],', to: '      label: "Folkwarden",\n      armourCategories: ["Light"], armourNames: [], otherTiers: ["light"], armourExclude: [],\n      shieldCategories: ["buckler", "light", "heavy", "tower"],' }
]);
