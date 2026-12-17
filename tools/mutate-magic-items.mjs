#!/usr/bin/env node
/**
 * mutate-magic-items — the mutation half of verify-magic-items (17 December
 * 2026): Chapter 11's runes as the module declares them, and the specific
 * items, wondrous items, rods and consumables as the content builds them.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-magic-items.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const MI = at("module", "magic-items.mjs"), C = at("tools", "content", "magic-items.mjs");

runMutations("mutate-magic-items", "verify-magic-items.mjs", [
  // B — the runes
  { name: "the save-reroll rune forgets Soul", file: MI, from: 'traits: ["fear", "possession", "soul"], radius: 10, ally: true, frequency: "daily"', to: 'traits: ["fear", "possession"], radius: 10, ally: true, frequency: "daily"' },
  { name: "the share rune reaches 5 feet", file: MI, from: 'declares: { damageShare: { radius: 10, frequency: "1/minute" } }', to: 'declares: { damageShare: { radius: 5, frequency: "1/minute" } }' },
  { name: "Soul Ward reduces Soul Drain by 3", file: MI, from: "soulDrainReduce: { amount: 5, potencyIII: 10,", to: "soulDrainReduce: { amount: 3, potencyIII: 10," },
  { name: "Veilwatch reaches 60 feet", file: MI, from: 'modality: "spiritual", fixedFeet: 30, name: "Spirit Sense (Veilwatch)"', to: 'modality: "spiritual", fixedFeet: 60, name: "Spirit Sense (Veilwatch)"' },
  { name: "Exorcist is no ghost touch", file: MI, from: "declares: { ghostTouch: true }", to: "declares: { ghostTouch: false }" },
  { name: "Requiem's rider hits the living too", file: MI, from: 'strikeRider: { damageType: "essence", targetTraits: ["undead", "unliving"], oncePerRound: true }', to: 'strikeRider: { damageType: "essence", oncePerRound: true }' },
  { name: "Banishing's after-strike is a Fortitude save", file: MI, from: 'declares: { afterStrike: { save: "will", oncePerRound: true,', to: 'declares: { afterStrike: { save: "fortitude", oncePerRound: true,' },
  { name: "the onHealed rune clears Injured at 4 PP", file: MI, from: '{ minPP: 6, conditions: ["injured"] }', to: '{ minPP: 4, conditions: ["injured"] }' },
  // D — specific items
  { name: "the Vestment's Light is once a day", file: C, from: '{ kind: "spell", spell: "Light", frequency: "atWill",', to: '{ kind: "spell", spell: "Light", frequency: "daily",' },
  { name: "the Vestment's Cure is once a day", file: C, from: '{ kind: "spell", spell: "Cure", frequency: "thrice",', to: '{ kind: "spell", spell: "Cure", frequency: "daily",' },
  { name: "the Hook loses its cold iron", file: C, from: 'const MATERIAL = { "Cold Iron": "coldIron" };', to: "const MATERIAL = {};" },
  // E — wondrous
  { name: "Steady Gift maximises two dice without Lifebinder", file: C, from: 'healingRider: { label: "Steady Gift", maximiseDice: 1, frequency: "daily",', to: 'healingRider: { label: "Steady Gift", maximiseDice: 2, frequency: "daily",' },
  { name: "Steady Gift's two dice need no Lifebinder", file: C, from: 'maximiseDiceWith: { feat: "Lifebinder", dice: 2 }', to: 'maximiseDiceWith: { feat: "Lifebinder", dice: 1 }' },
  { name: "the Stoles carry no removal penalty", file: C, from: "stat, target: `system.attributes.${stat}`, label, removalPenalty: true });", to: "stat, target: `system.attributes.${stat}`, label });" },
  { name: "the Stoles are +2 to +5", file: C, from: 'abilities: [statBonus("wisdom", i + 1, "Stole of Divine Insight")],', to: 'abilities: [statBonus("wisdom", i + 2, "Stole of Divine Insight")],' },
  { name: "Perfect Reference needs no Recite", file: C, from: '{ ...use("perfectReference", "Perfect Reference", "Free (0 AP)"), requiresFeat: "Recite from the Text" }', to: '{ ...use("perfectReference", "Perfect Reference", "Free (0 AP)") }' },
  { name: "the Shroud is for anyone", file: C, from: '{ kind: "note", value: 0, reported: true, requiresTrait: "unliving", label: "Shroud of Borrowed Warmth",', to: '{ kind: "note", value: 0, reported: true, label: "Shroud of Borrowed Warmth",' },
  { name: "Open the Lantern lasts 1 minute", file: C, from: 'spellGrant("Veil Sight", "Open the Lantern", "focus", { castAP: 1, duration: "10 minutes",', to: 'spellGrant("Veil Sight", "Open the Lantern", "focus", { castAP: 1, duration: "1 minute",' },
  // F — rods
  { name: "Merciful Channeling adds 1d6", file: C, from: 'healingRider: { label: "Rod of Merciful Channeling", extraDice: "1d8", oneTarget: true, ppCost: 1 }', to: 'healingRider: { label: "Rod of Merciful Channeling", extraDice: "1d6", oneTarget: true, ppCost: 1 }' },
  // G — consumables
  { name: "the Resin heals anyone", file: C, from: 'magicConsumable("EMBALMER\'S BLACK RESIN", { effect: { requiresTrait: "unliving", effects:', to: 'magicConsumable("EMBALMER\'S BLACK RESIN", { effect: { effects:' },
  { name: "the Resin heals 2d8", file: C, from: '{ kind: "heal", target: "self", formula: "3d8" }', to: '{ kind: "heal", target: "self", formula: "2d8" }' }
]);
