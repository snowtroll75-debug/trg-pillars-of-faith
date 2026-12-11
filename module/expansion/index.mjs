/**
 * The V1.2 expansion's registrations and hooks, in one place (0.13.0).
 * `registerExpansion` is called from registration.mjs inside TRG Prime's
 * `trgPrime.registerContent`; `registerExpansionHooks` from the entry script.
 */
import { ALCHEMIST_AUTOMATIONS, onMutagenEffectDeleted } from "./alchemist.mjs";
import { BLESSED_AUTOMATIONS, registerBlessed, onSpellHealed, onStrikeResolved as zealotSpent, onConditionsChanged, registerBlessedButtons, seedConditionSnapshots, seedConditionSnapshot } from "./blessed.mjs";
import { MEDIC_AUTOMATIONS, MEDIC_DEGREE_UPGRADES, MEDIC_CHECK_REACTION, onMedicineResolved } from "./medic.mjs";
import { UNDEAD_HUNTER_AUTOMATIONS, registerUndeadHunter, onRecallKnowledge, onStrikeResolved as hunterStrike, onTurnEnded, onSaltAndIronEnded, registerUndeadHunterButtons } from "./undead-hunter.mjs";
import { UNDEAD_LIEGE_AUTOMATIONS, queueUndeadRefresh, queueBulwarks, onGraveCommandEffectDeleted, onDamageApplied, onDailyPreparation } from "./undead-liege.mjs";
import { HALFLING_AUTOMATIONS, registerHalflingAndSpells, onSpellSettled, deathEaterOnStrike, onTableEffectDeleted } from "./halfling-spells.mjs";
import { sweepPrepared } from "./prepared.mjs";
import { registerExpansionSocket, isRelayGM, SYSTEM_ID, EXP } from "./common.mjs";

/** The two new archetypes. Neither opens a class list or a tier. */
export const EXPANSION_ARCHETYPES = {
  "Undead Hunter": { classGrants: [], tierGrants: [] },
  "Undead Liege": { classGrants: [], tierGrants: [] }
};

/** "Prepared" joins Pillars of Faith's traits (Chapter 1, V1.2). */
export const EXPANSION_TRAITS = ["prepared"];

export const EXPANSION_AUTOMATIONS = {
  ...ALCHEMIST_AUTOMATIONS,
  ...BLESSED_AUTOMATIONS,
  ...MEDIC_AUTOMATIONS,
  ...UNDEAD_HUNTER_AUTOMATIONS,
  ...UNDEAD_LIEGE_AUTOMATIONS,
  ...HALFLING_AUTOMATIONS
};

export const EXPANSION_DEGREE_UPGRADES = { ...MEDIC_DEGREE_UPGRADES };

export function registerExpansion(api, moduleId) {
  api.registerTraits(EXPANSION_TRAITS, moduleId);
  for (const [name, spec] of Object.entries(EXPANSION_ARCHETYPES)) api.registerArchetype(name, spec, moduleId);
  for (const [name, entry] of Object.entries(EXPANSION_AUTOMATIONS)) {
    if (typeof entry.use === "function") api.registerFeatAutomation(name, entry, moduleId);
    else api.registerPassiveAutomation(name, entry.passive, moduleId);
  }
  for (const [name, entries] of Object.entries(EXPANSION_DEGREE_UPGRADES)) api.registerDegreeUpgrades(name, entries, moduleId);
  api.registerCheckReaction?.("pof-medic", MEDIC_CHECK_REACTION, moduleId);
  registerBlessed(api, moduleId);
  registerUndeadHunter(api, moduleId);
  registerHalflingAndSpells(api, moduleId);
}

const warn = (label) => (err) => console.warn(`Pillars of Faith | ${label}`, err);

export function registerExpansionHooks() {
  Hooks.on("trgPrimeSpellHealed", (ctx) => { onSpellHealed(ctx).catch(warn("Lay On Hands riders")); });
  Hooks.on("trgPrimeSpellSettled", (ctx) => { onSpellSettled(ctx).catch(warn("Undead Hunter spells")); });
  Hooks.on("trgPrimeStrikeResolved", (ctx) => {
    zealotSpent(ctx).catch(warn("Zealot's Gift"));
    hunterStrike(ctx).catch(warn("Undead Hunter strike"));
    deathEaterOnStrike(ctx).catch(warn("Death Eater"));
  });
  Hooks.on("trgPrimeActionResolved", (ctx) => {
    onMedicineResolved(ctx).catch(warn("Medic"));
    onRecallKnowledge(ctx).catch(warn("Death-Pattern Reader"));
  });
  Hooks.on("trgPrimeTurnEnded", (ctx) => { onTurnEnded(ctx).catch(warn("No Escape from Dawn")); queueBulwarks(); });
  Hooks.on("trgPrimeDamageApplied", (ctx) => { onDamageApplied(ctx).catch(warn("Grave Command release")); });
  Hooks.on("trgPrimeDailyPreparation", (ctx) => { onDailyPreparation(ctx).catch(warn("Absolute Dominion")); });

  // Conditions rising (Intercessor's Hand, Grace Unbound), on the GM.
  const conditionWatch = (effect) => { const actor = effect?.parent; if (actor?.documentName === "Actor") onConditionsChanged(actor).catch(warn("condition watch")); };
  Hooks.on("createActiveEffect", conditionWatch);
  Hooks.on("updateActiveEffect", conditionWatch);
  Hooks.on("deleteActiveEffect", conditionWatch);

  Hooks.on("deleteActiveEffect", (effect) => {
    const mark = effect?.flags?.[SYSTEM_ID]?.[EXP] ?? {};
    if (mark.mutagen) onMutagenEffectDeleted(effect).catch(warn("mutagen"));
    if (mark.graveCommand) onGraveCommandEffectDeleted(effect).catch(warn("Grave Command"));
    if (mark.saltIron) onSaltAndIronEnded(effect).catch(warn("Salt and Iron"));
    if (mark.tableTempHp) onTableEffectDeleted(effect).catch(warn("A Place at the Table"));
  });

  // The control register or the Religion ranks changed: the Undead Liege's declared bonus follows.
  Hooks.on("updateActor", (actor, changes) => {
    if (!actor.isOwner) return;
    if (foundry.utils.hasProperty(changes, `flags.${SYSTEM_ID}.controlled`) || foundry.utils.hasProperty(changes, "system.skills.religion")) queueUndeadRefresh(actor);
  });
  Hooks.on("createItem", (item) => { if (item.parent?.documentName === "Actor" && /^(undead liege|grave retinue)$/i.test(item.name ?? "")) queueUndeadRefresh(item.parent); });
  Hooks.on("trgPrimeControlReleased", ({ controller }) => queueUndeadRefresh(controller));

  // Gravebound Bulwark follows the tokens.
  Hooks.on("updateToken", () => queueBulwarks());
  Hooks.on("updateActor", () => queueBulwarks());

  // The Prepared trait's ten minutes, on the GM.
  Hooks.on("updateWorldTime", (worldTime) => { if (isRelayGM()) sweepPrepared(worldTime).catch(warn("Prepared recharge")); });

  registerBlessedButtons();
  registerUndeadHunterButtons();
  Hooks.once("ready", () => registerExpansionSocket());
  Hooks.on("canvasReady", () => seedConditionSnapshots());
  Hooks.on("createToken", (tokenDoc) => seedConditionSnapshot(tokenDoc));
}
