#!/usr/bin/env node
/**
 * mutate-foundation — the mutation half of verify-foundation (17 December
 * 2026): Chapter 2's races and their abilities, Sacred Toll, the
 * backgrounds, and the Chapter 4 actions and their registration.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-foundation.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const F = at("tools", "content", "foundation.mjs"), SA = at("module", "skill-actions.mjs"), REG = at("module", "registration.mjs");

runMutations("mutate-foundation", "verify-foundation.mjs", [
  // A — the racial abilities
  { name: "Soul Warden is +2", file: F, from: 'conditional({ kind: "modifier", value: 1, type: "race", label: "Soul Warden", scope: "Saving throws against effects with the Soul trait", auto: true,', to: 'conditional({ kind: "modifier", value: 2, type: "race", label: "Soul Warden", scope: "Saving throws against effects with the Soul trait", auto: true,' },
  { name: "Soul Warden on any save", file: F, from: 'label: "Soul Warden", scope: "Saving throws against effects with the Soul trait", auto: true, when: { checkTypes: ["save"], traits: ["soul"] } }),', to: 'label: "Soul Warden", scope: "Saving throws against effects with the Soul trait", auto: true, when: { checkTypes: ["save"] } }),' },
  { name: "the Velari's Spirit Sense reaches 30 feet", file: F, from: 'modality: "spiritual", fixedFeet: 60, finds:', to: 'modality: "spiritual", fixedFeet: 30, finds:' },
  { name: "Fungal Physiology forgets poison", file: F, from: 'label: "Fungal Physiology", scope: "Saving throws against disease and poison", auto: true, when: { checkTypes: ["save"], traits: ["disease", "poison"] } }),', to: 'label: "Fungal Physiology", scope: "Saving throws against disease and poison", auto: true, when: { checkTypes: ["save"], traits: ["disease"] } }),' },
  { name: "Fungal Physiology is +1", file: F, from: 'conditional({ kind: "modifier", value: 2, type: "race", label: "Fungal Physiology", scope: "Saving throws against disease and poison", auto: true,', to: 'conditional({ kind: "modifier", value: 1, type: "race", label: "Fungal Physiology", scope: "Saving throws against disease and poison", auto: true,' },
  // A — Sacred Toll
  { name: "Sacred Toll costs 1 PP", file: F, from: '    category: "save",\n    ppCost: 0,\n    castAP: 1,\n    range: "30 feet",', to: '    category: "save",\n    ppCost: 1,\n    castAP: 1,\n    range: "30 feet",' },
  { name: "Sacred Toll reaches 60 feet", file: F, from: '    castAP: 1,\n    range: "30 feet",\n    targets: "1 Undead or Unliving creature that can hear you",', to: '    castAP: 1,\n    range: "60 feet",\n    targets: "1 Undead or Unliving creature that can hear you",' },
  { name: "Sacred Toll is a Fortitude save", file: F, from: '    duration: "until the end of its next turn",\n    defence: "Will",', to: '    duration: "until the end of its next turn",\n    defence: "Fortitude",' },
  { name: "Sacred Toll is untracked again", file: F, from: '    usesPerDay: "1",\n    components: { somatic: false, verbal: true,', to: '    usesPerDay: "",\n    components: { somatic: false, verbal: true,' },
  { name: "Sacred Toll loses the Focus trait", file: F, from: '    traits: "Auditory, Focus",', to: '    traits: "Auditory",' },
  { name: "Sacred Toll: a Partial frightens 2", file: F, from: '{ kind: "condition", target: "targets", condition: "frightened", value: 1, onSave: ["partial"] },', to: '{ kind: "condition", target: "targets", condition: "frightened", value: 2, onSave: ["partial"] },' },
  { name: "Sacred Toll: a Blunder frightens 2", file: F, from: '{ kind: "condition", target: "targets", condition: "frightened", value: 3, onSave: ["blunder"] },', to: '{ kind: "condition", target: "targets", condition: "frightened", value: 2, onSave: ["blunder"] },' },
  { name: "a background's wealth is a number, not the table's string", file: F, from: "    wealth: String(BACKGROUND_WEALTH[name])", to: "    wealth: BACKGROUND_WEALTH[name]" },
  // E — the actions
  { name: "Preserve Remains is DC 15", file: SA, from: "    fixedDC: 20,", to: "    fixedDC: 15," },
  { name: "Keeper of Records upgrades a Failure", file: REG, from: '"Keeper of Records": [{ actionKey: "compareTestaments", from: "partial", to: "success" }],', to: '"Keeper of Records": [{ actionKey: "compareTestaments", from: "failure", to: "success" }],' },
  { name: "Bloom-Tender's Spores no longer opens Preserve Remains to Nature", file: REG, from: '  "Bloom-Tender\'s Spores": { action: "preserveRemains", skill: "nature" },', to: "" }
]);
