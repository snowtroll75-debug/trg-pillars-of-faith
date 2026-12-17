#!/usr/bin/env node
/**
 * mutate-automation — the mutation half of verify-automation (17 December
 * 2026). Each mutation breaks one declaration, registration or wire of the
 * automation pass; verify-automation must fail on every one.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-automation.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const CL = at("tools", "content", "classes.mjs"), FC = at("tools", "content", "feats-class.mjs"), FR = at("tools", "content", "feats-racial.mjs");
const CO = at("tools", "content", "consumables.mjs"), REG = at("module", "registration.mjs"), AU = at("module", "automations.mjs");
const FA = at("module", "feat-automations.mjs"), CA = at("module", "class-automations.mjs"), SA = at("module", "skill-actions.mjs");
const SCRIPT = at("scripts", "pillars-of-faith.mjs");

runMutations("mutate-automation", "verify-automation.mjs", [
  // A — declarations
  { name: "No Life Abandoned adds the whole level", file: FR, from: 'healingRider: { label: "No Life Abandoned", lowHalfBonus: "halfLevel" }', to: 'healingRider: { label: "No Life Abandoned", lowHalfBonus: "level" }' },
  { name: "Resurgent Healing does not halve for the Dying", file: FC, from: 'healingRider: { label: "Resurgent Healing", dyingHalf: true }', to: 'healingRider: { label: "Resurgent Healing", dyingHalf: false }' },
  { name: "Vital Surge every time, not once a round", file: CL, from: 'healingRider: { label: "Vital Surge", maximiseOneDie: true, oncePerRound: true }', to: 'healingRider: { label: "Vital Surge", maximiseOneDie: true, oncePerRound: false }' },
  { name: "Spiritual Reserve on a Critical is lost", file: FC, from: 'degrees: ["critical", "heroic"], perCasterLevel: 1', to: 'degrees: ["heroic"], perCasterLevel: 1' },
  { name: "Practical Counsel caps at +5", file: CL, from: 'aidBoost: { label: "Practical Counsel", value: 1, max: 4 }', to: 'aidBoost: { label: "Practical Counsel", value: 1, max: 5 }' },
  { name: "Deepened Bond forgets Spirit Intercession", file: CL, from: 'names: ["Manifest Spirit", "Spirit Intercession"]', to: 'names: ["Manifest Spirit"]' },
  { name: "Scholarly Exegesis is a circumstance bonus", file: CL, from: 'valueFrom: "intelligence-wisdom", type: "untyped", label: "Scholarly Exegesis"', to: 'valueFrom: "intelligence-wisdom", type: "circumstance", label: "Scholarly Exegesis"' },
  // B — registrations
  { name: "the Grimward needs no Divine Aspect", file: REG, from: "    needsDivineAspect: true,", to: "    needsDivineAspect: false," },
  { name: "Swift Mender saves 2 AP", file: REG, from: "mods: { castApDelta: -1, once: true }", to: "mods: { castApDelta: -2, once: true }" },
  { name: "Guiding Luminescence becomes a count", file: REG, from: "mods: { extraTargets: 1, once: true }", to: "mods: { extraTargets: 1 }" },
  { name: "Renewed Restoration costs nothing", file: REG, from: 'warp: { ppCost: 4, text: "Renewed Restoration', to: 'warp: { ppCost: 0, text: "Renewed Restoration' },
  { name: "Waywarden's variant names another feat", file: SA, from: '      feat: "Waywarden",', to: '      feat: "Wayfinder",' },
  { name: "the loader needs an older system", file: SCRIPT, from: 'const REQUIRED_SYSTEM = "3.707.2";', to: 'const REQUIRED_SYSTEM = "3.700.0";' },
  // C — uses and workflow
  { name: "Consecrated Armament's rider every hit", file: FA, from: 'targetTypes: ["undead"], weaponNames: [weapon.name], oncePerRound: true }', to: 'targetTypes: ["undead"], weaponNames: [weapon.name], oncePerRound: false }' },
  { name: "Final Sanction adds 2d6", file: CA, from: 'lowHalfExtraDice: "1d6", onCritical: finalSanctionCritical(actor, item)', to: 'lowHalfExtraDice: "2d6", onCritical: finalSanctionCritical(actor, item)' },
  { name: "Battle Remembered forgets Survival", file: AU, from: '"intimidate", "perception", "survival"]);', to: '"intimidate", "perception"]);' },
  { name: "a spent echo is still offered", file: AU, from: "itemUsesRemaining(echo) <= 0) return false;", to: "itemUsesRemaining(echo) < 0) return false;" },
  { name: "Reflexes of a Hundred Battles' Step is not said", file: AU, from: "Reflexes of a Hundred Battles:</strong> you may immediately Step 5 feet", to: "Reflexes of a Hundred Battles:</strong> you may Stride" },
  { name: "Dragon's Breath Reed spent on a miss", file: CO, from: '{ ...rider("Dragon\'s Breath Reed", "1d6", "fire"), spendOn: "hit" }', to: '{ ...rider("Dragon\'s Breath Reed", "1d6", "fire") }' },
  // D — hints
  { name: "Waywarden is a rule for the table again", file: FA, from: '  "waywarden": "Works automatically: Warding Charm', to: '  "waywarden": "A rule for the table: Warding Charm' }
]);
