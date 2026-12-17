#!/usr/bin/env node
/**
 * mutate-equipment — the mutation half of verify-equipment (17 December
 * 2026): Chapter 6's armour, shields, tools, herbs and consumables as the
 * content builds them.
 *
 *   TRG_PRIME_ROOT=<core> node tools/mutate-equipment.mjs
 */
import { at, runMutations } from "./lib/mutation-runner.mjs";

const E = at("tools", "content", "equipment.mjs"), C = at("tools", "content", "consumables.mjs");

runMutations("mutate-equipment", "verify-equipment.mjs", [
  // A — armour, shields, tools
  { name: "the Hospice Jack is no First Aid tool", file: E, from: '    flags: { toolFor: ["firstAid"] } }),', to: "    flags: {} })," },
  { name: "the Autopsy Roll is no Perform Autopsy tool", file: E, from: 'flags: { toolFor: ["performAutopsy"] } }),', to: "flags: {} })," },
  { name: "the Gravewarden Coat's save bonus is +2", file: E, from: '{ kind: "modifier", value: 1, type: "item", label: "Gravewarden Coat",', to: '{ kind: "modifier", value: 2, type: "item", label: "Gravewarden Coat",' },
  { name: "the Sepulchral Plate's bonus is circumstance", file: E, from: '{ kind: "modifier", value: 1, type: "item", label: "Sepulchral Plate",', to: '{ kind: "modifier", value: 1, type: "circumstance", label: "Sepulchral Plate",' },
  { name: "the Censer Buckler bashes for 1d4", file: E, from: 'name: "Censer Buckler", category: "buckler", level: 1, price: 70, db: 1, acp: 0, weight: 4, dr: 0, hp: 10, metal: true, bash: "", bashFumble: 0,', to: 'name: "Censer Buckler", category: "buckler", level: 1, price: 70, db: 1, acp: 0, weight: 4, dr: 0, hp: 10, metal: true, bash: "1d4", bashFumble: 6,' },
  { name: "the Reliquary Shield bashes for 1d6", file: E, from: 'name: "Reliquary Shield", category: "light", level: 1, price: 100, db: 2, acp: -1, weight: 8, dr: 1, hp: 15, metal: true, bash: "1d4", bashFumble: 6,', to: 'name: "Reliquary Shield", category: "light", level: 1, price: 100, db: 2, acp: -1, weight: 8, dr: 1, hp: 15, metal: true, bash: "1d6", bashFumble: 6,' },
  { name: "the Processional Aegis is a light shield", file: E, from: 'shield({ name: "Processional Aegis", category: "heavy",', to: 'shield({ name: "Processional Aegis", category: "light",' },
  { name: "a shield bash is slashing", file: E, from: 'shieldBashDamageType: "bludgeoning",', to: 'shieldBashDamageType: "slashing",' },
  // A — herbs and consumables
  { name: "Crystal Bark is DR 2", file: C, from: '"CRYSTAL BARK": { duration: "1 hour", effects: [slotBonus("dr", 1)],', to: '"CRYSTAL BARK": { duration: "1 hour", effects: [slotBonus("dr", 2)],' },
  { name: "Kingshield Moss gives no Defence", file: C, from: 'effects: [slotBonus("dr", 2), slotBonus("defence", 1)],', to: 'effects: [slotBonus("dr", 2)],' },
  { name: "Swiftfern is +10 Speed", file: C, from: 'effects: [slotBonus("speed", 5)]', to: 'effects: [slotBonus("speed", 10)]' },
  { name: "Mindlace is +2 Spellcraft", file: C, from: 'effects: [slotBonus("spellcraft", 1)]', to: 'effects: [slotBonus("spellcraft", 2)]' },
  { name: "Deepmire Lily relieves Fatigued 2", file: C, from: 'relief("Deepmire Lily", "fatigued", 1)', to: 'relief("Deepmire Lily", "fatigued", 2)' },
  { name: "Root of Stone relieves Sickened", file: C, from: 'relief("Root of Stone", "weakened", 1)', to: 'relief("Root of Stone", "sickened", 1)' },
  { name: "Godsblood Moss heals 6d6", file: C, from: 'heal("6d6+15")', to: 'heal("6d6")' },
  { name: "Godsblood Moss relieves Injured 1", file: C, from: 'relief("Godsblood Moss", "injured", 2)', to: 'relief("Godsblood Moss", "injured", 1)' },
  { name: "King's Blood relieves Bleeding 2", file: C, from: 'relief("King\'s Blood", "bleeding", 3)', to: 'relief("King\'s Blood", "bleeding", 2)' },
  { name: "Heart of Ash is cold immunity", file: C, from: '"HEART OF ASH": { duration: "10 minutes", effects: [immunity("fire"),', to: '"HEART OF ASH": { duration: "10 minutes", effects: [immunity("cold"),' },
  { name: "Mistwraith Bloom lasts 10 minutes", file: C, from: '"MISTWRAITH BLOOM": { duration: "1 minute", effects: [condition("invisible"),', to: '"MISTWRAITH BLOOM": { duration: "10 minutes", effects: [condition("invisible"),' },
  { name: "Dreamthorn's immunity lasts a day", file: C, from: 'selfImmunity("Dreamthorn", "7 days")', to: 'selfImmunity("Dreamthorn", "24 hours")' },
  { name: "Void Lily restores no Conviction", file: C, from: 'effects: [selfImmunity("Void Lily", "7 days"), restore("conviction", 1)]', to: 'effects: [selfImmunity("Void Lily", "7 days")]' },
  { name: "Divine Nectar forgets Stunned", file: C, from: 'remove(["bleeding", "fatigued", "frightened", "sickened", "stunned", "weakened"])', to: 'remove(["bleeding", "fatigued", "frightened", "sickened", "weakened"])' },
  { name: "Embalming Salts are +1", file: C, from: 'pending: { value: 2, type: "item", label: "Embalming Salts",', to: 'pending: { value: 1, type: "item", label: "Embalming Salts",' },
  { name: "Vigil Draught suppresses Fatigued 2", file: C, from: 'suppress("Vigil Draught", "fatigued", 1)', to: 'suppress("Vigil Draught", "fatigued", 2)' }
]);
