/**
 * ALCHEMIST — the eleven V1.2 class feats, the Basic Mutagens and the
 * tinctures (Pillars of Faith V1.2, Chapter 5; Alchemist supporting rules).
 *
 * The Alchemist archetype itself is the Core Rulebook's; these feats carry
 * the Alchemist trait, which TRG Prime's class-feat picker already reads as
 * an archetype gate ("ARCHETYPE names … require owning that archetype feat").
 * The Folkwarden's own Alchemist grant (Pillars of Faith, Chapter 3) owns the
 * same feat, so it opens these too, and nothing else about archetype
 * progression changes.
 *
 * WHAT IS REUSED. Bombs are the core's: the vial items in the core
 * alchemical pack, `bombAt` for a vial at a level, `throwBomb` for a thrown
 * vial (attack, MAP, range, critical, recurring damage, riders, splash), the
 * area-effect rail for a basic save, `applyTypedDamage` for damage. A vial an
 * ability creates is a real inventory item, made from the pack entry at the
 * level the feat gives, and removed once thrown.
 *
 * MUTAGENS ARE NEW to the system (nothing in the core crafts or drinks one).
 * They are Active Effects on the drinker, flagged so the simultaneous-mutagen
 * rules can find them: the default DC 18 Fortitude override, Dual Mutagen
 * Synthesis's Easy save to keep two, Mutagen Mastery's double duration and
 * save-free override, and the Signature Mutagen.
 */
import { SYSTEM_ID, EXP, helpers, lower, levelOf, ranksOf, now, ownedNamed, owns, targetedActors, targetedTokens, timed, turnClock, tokenOf, whisperGM, dailyFree } from "./common.mjs";
import { usePrepared, preparedHint } from "./prepared.mjs";
import { spendAP, firstTarget } from "../automations.mjs";

const CORE = "/systems/trg-prime/module";

/* ================================================================== */
/* Mutagens                                                             */
/* ================================================================== */

/** "A Mutagen is a level 4 alchemical item." */
export const MUTAGEN_LEVEL = 4;
/** "Using a Mutagen is a 2 AP action (drink), lasts 1 minute by default." */
export const MUTAGEN_DRINK_AP = 2;
export const MUTAGEN_SECONDS = 60;
/** "Consuming a second mutagen overrides the first but forces a DC 18 Fortitude save." */
export const MUTAGEN_OVERRIDE_DC = 18;
/**
 * Dual Mutagen Synthesis: "make an Easy (DC -2) Fortitude Save". The book
 * names the step but not the DC it lowers; the only mutagen save DC printed
 * is the override's 18, so the Easy save is 18 − 2 = 16 (Outstanding
 * question EQ-4).
 */
export const DUAL_MUTAGEN_DC = MUTAGEN_OVERRIDE_DC - 2;
/** Dual Mutagen Synthesis, Success: "both mutagens remain active for 5 rounds". */
export const DUAL_SUCCESS_SECONDS = 30;

const pool = (key, value) => ({ key, mode: 0, value: String(value), priority: 20 });

/**
 * The five Basic Mutagens — "all bonuses are item unless stated otherwise".
 * Each drawback is untyped (`other`), so no item bonus of another source
 * hides it. `halfDrawback` is what the Signature Mutagen keeps of it
 * ("reduces all drawbacks by half", rounded toward zero — EQ-5).
 */
export const MUTAGENS = Object.freeze({
  bruteform: {
    name: "Bruteform", summary: "+2 Strength; −1 DB; +2 Intimidate",
    changes: [pool("system.attributes.strength.item", 2), pool("system.skills.intimidate.item", 2)],
    drawbacks: [{ change: pool("system.combat.defence.other", -1), text: "−1 DB" }],
    conditionals: []
  },
  cerebralBloom: {
    name: "Cerebral Bloom", summary: "+2 Intelligence; −2 Fortitude saves; advantage on Recall Knowledge",
    changes: [pool("system.attributes.intelligence.item", 2)],
    drawbacks: [{ change: pool("system.combat.saves.fortitude.other", -2), text: "−2 Fortitude saves" }],
    conditionals: [{ kind: "advantage", label: "Cerebral Bloom", scope: "Recall Knowledge checks", auto: true, when: { checkTypes: ["skill"], actions: ["recallKnowledge"] } }]
  },
  nightbaneDraft: {
    name: "Nightbane Draft", summary: "Darkvision; Essence Resistance; −2 Will saves",
    changes: [{ key: "system.combat.resistances", mode: 2, value: ", essence", priority: 20 }],
    drawbacks: [{ change: pool("system.combat.saves.will.other", -2), text: "−2 Will saves" }],
    conditionals: [],
    darkvision: true
  },
  chameleonTonic: {
    name: "Chameleon Tonic", summary: "+4 to Stealth checks; can't speak coherently for the duration",
    changes: [pool("system.skills.stealth.item", 4)],
    drawbacks: [{ change: null, text: "You can't speak coherently for the duration (no verbal components, no speech)." }],
    conditionals: []
  },
  springstepSerum: {
    name: "Springstep Serum", summary: "Speed +10 ft.; +2 Acrobatics; −1 DR",
    changes: [pool("system.combat.movement.land.item", 10), pool("system.skills.acrobatics.item", 2)],
    drawbacks: [{ change: pool("system.combat.dr.other", -1), text: "−1 DR" }],
    conditionals: []
  }
});

/** A drawback halved, toward zero: −2 → −1, −1 → 0 (gone). Pure. */
export function halvedDrawback(drawback) {
  if (!drawback.change) return { ...drawback, text: `${drawback.text} (halved by the Signature Mutagen — the GM rules what half of it is)` };
  const v = Math.trunc(Number(drawback.change.value) / 2);
  if (!v) return null;
  return { change: { ...drawback.change, value: String(v) }, text: drawback.text.replace(/−?\d+/, `−${Math.abs(v)}`) };
}

/**
 * What one drink of a mutagen puts on the drinker. Pure: `keys` is one
 * mutagen, or two for the Signature Mutagen (whose drawbacks are halved).
 */
export function mutagenEffectData(keys, { seconds = MUTAGEN_SECONDS, signature = false, label = "" } = {}) {
  const parts = keys.map((k) => MUTAGENS[k]).filter(Boolean);
  const name = label || (signature ? `Signature Mutagen (${parts.map((p) => p.name).join(" + ")})` : parts[0]?.name ?? "Mutagen");
  const drawbacks = parts.flatMap((p) => p.drawbacks).map((d) => (signature ? halvedDrawback(d) : d)).filter(Boolean);
  return {
    name,
    img: "modules/trg-pillars-of-faith/assets/expansion/mutagen.svg",
    description: `${parts.map((p) => p.summary).join(" / ")}${signature ? " — drawbacks halved." : ""}`,
    duration: timed(seconds),
    changes: [...parts.flatMap((p) => p.changes), ...drawbacks.map((d) => d.change).filter(Boolean)],
    flags: { [SYSTEM_ID]: {
      conditionals: parts.flatMap((p) => p.conditionals),
      [EXP]: { mutagen: { keys, signature, darkvision: parts.some((p) => p.darkvision), notes: drawbacks.filter((d) => !d.change).map((d) => d.text) } }
    } }
  };
}

/** Mutagen durations: "Your mutagens have double the duration" (Mutagen Mastery). */
export const mutagenSeconds = (actor) => MUTAGEN_SECONDS * (owns(actor, "Mutagen Mastery") ? 2 : 1);

/** The mutagen effects active on an actor. */
export const activeMutagens = (actor) => Array.from(actor?.effects ?? []).filter((e) => !e.disabled && e.flags?.[SYSTEM_ID]?.[EXP]?.mutagen);

/**
 * What drinking another mutagen does, given what the drinker owns. Pure.
 *   "first"      nothing active: it simply applies
 *   "mastery"    Mutagen Mastery: overrides, no save, no penalty
 *   "dual"       Dual Mutagen Synthesis may keep both (Easy Fortitude save)
 *   "override"   the default: overrides, DC 18 Fortitude
 */
export function secondMutagenRule({ active = 0, mastery = false, dualReady = false } = {}) {
  if (!active) return { rule: "first" };
  const options = [];
  if (dualReady && active < 2) options.push("dual");
  options.push(mastery ? "mastery" : "override");
  return { rule: options[0], options };
}

/** The override save's consequence: "A failure results in sickened 1 and a fumble in sickened 2." Pure. */
export function overrideSickened(degree) {
  const d = lower(degree);
  if (["fumble", "blunder"].includes(d)) return 2;
  // No Partial is printed; it reads as the Failure (the convention the
  // project uses where a ladder skips a rung — m42).
  if (["failure", "partial"].includes(d)) return 1;
  return 0;
}

/** Dual Mutagen Synthesis's ladder, by degree. Pure. */
export function dualOutcome(degree) {
  const d = lower(degree);
  if (["heroic", "critical"].includes(d)) return { keepBoth: true, seconds: null, text: "Both mutagens last their full duration, without penalty." };
  if (d === "success") return { keepBoth: true, seconds: DUAL_SUCCESS_SECONDS, text: "Both mutagens remain active for 5 rounds." };
  return { keepBoth: false, damage: "1d6", flatFooted: true, text: "Choose one mutagen to keep active; the other fizzles. You take 1d6 damage and are Flat-Footed for 1 round." };
}

/** The darkvision a Nightbane Draft lends, as a temporary ability the senses line reads. */
async function lendDarkvision(actor, effect) {
  const data = {
    name: "Darkvision (Nightbane Draft)", type: "ability", img: "icons/svg/eye.svg",
    system: { category: "Racial", description: { value: "<p>Darkvision from a Nightbane Draft mutagen, while it lasts.</p>" }, active: true },
    flags: { [SYSTEM_ID]: { creatureAbility: { printedTraits: "", printedAction: "", printedArea: "", derives: { sense: { category: "special", name: "Darkvision" } }, source: "Nightbane Draft" }, [EXP]: { lentBy: effect.id } } }
  };
  await actor.createEmbeddedDocuments("Item", [data]);
}

/** Clear what a mutagen lent when its effect goes (registered in the entry script). */
export async function onMutagenEffectDeleted(effect) {
  const actor = effect?.parent;
  if (!actor?.isOwner || actor.documentName !== "Actor") return;
  const lent = Array.from(actor.items ?? []).filter((i) => i.flags?.[SYSTEM_ID]?.[EXP]?.lentBy === effect.id);
  if (lent.length) await actor.deleteEmbeddedDocuments("Item", lent.map((i) => i.id));
}

async function applyMutagen(actor, keys, { signature = false, seconds = null } = {}) {
  const data = mutagenEffectData(keys, { seconds: seconds ?? mutagenSeconds(actor), signature });
  const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [data]);
  if (effect && data.flags[SYSTEM_ID][EXP].mutagen.darkvision) await lendDarkvision(actor, effect);
  return effect;
}

/** The mutagen formulas an Alchemist knows: Experimental Mutagen's two, and the Signature Mutagen. */
export function knownFormulas(actor) {
  const feat = ownedNamed(actor, "Experimental Mutagen");
  const chosen = feat?.flags?.[SYSTEM_ID]?.[EXP]?.formulas ?? [];
  return Array.isArray(chosen) ? chosen.filter((k) => MUTAGENS[k]) : [];
}

/**
 * Drink a mutagen from the pack. "You gain the ability to craft and consume
 * Basic Mutagens" — the drinker must own Experimental Mutagen.
 */
async function drinkMutagen(actor) {
  const { line, postCard, chooseFromList } = helpers();
  const vials = Array.from(actor.items ?? []).filter((i) => i.flags?.[SYSTEM_ID]?.[EXP]?.mutagen && Number(i.system?.quantity ?? 0) > 0);
  if (!vials.length) { ui.notifications.warn("No mutagens in your pack — brew one first."); return; }
  const pickId = await chooseFromList("Drink a Mutagen", "The mutagen", vials.map((v) => [v.id, `${v.name} (${v.system.quantity})`]));
  const vial = vials.find((v) => v.id === pickId);
  if (!vial) return;
  const spec = vial.flags[SYSTEM_ID][EXP].mutagen;
  const keys = Array.isArray(spec.keys) ? spec.keys : [spec.key];
  if (!(await spendAP(actor, "Drink a mutagen", MUTAGEN_DRINK_AP))) return;

  const active = activeMutagens(actor);
  const dualFeat = ownedNamed(actor, "Dual Mutagen Synthesis");
  const { preparedReady } = await import("./prepared.mjs");
  const plan = secondMutagenRule({ active: active.length, mastery: owns(actor, "Mutagen Mastery"), dualReady: Boolean(dualFeat) && preparedReady(dualFeat) });
  let rule = plan.rule;
  if (plan.options?.length > 1) {
    rule = await chooseFromList("A second mutagen", "You already have a mutagen active", plan.options.map((o) => [o, o === "dual" ? "Keep both (Dual Mutagen Synthesis — Easy Fortitude save)" : o === "mastery" ? "Override the first (Mutagen Mastery — no save)" : "Override the first (DC 18 Fortitude)"]));
    if (!rule) return;
  }
  const lines = [];
  // Consumed, whatever follows.
  await vial.update({ "system.quantity": Math.max(0, Number(vial.system.quantity) - 1) });

  if (rule === "first") {
    await applyMutagen(actor, keys, { signature: Boolean(spec.signature) });
    lines.push(line(`<strong>${vial.name}</strong> takes hold for ${mutagenSeconds(actor) / 60} minute${mutagenSeconds(actor) === 60 ? "" : "s"}.`));
  } else if (rule === "mastery") {
    await actor.deleteEmbeddedDocuments("ActiveEffect", active.map((e) => e.id));
    await applyMutagen(actor, keys, { signature: Boolean(spec.signature) });
    lines.push(line(`<strong>${vial.name}</strong> overrides ${active.map((e) => e.name).join(", ")} — Mutagen Mastery: no saving throw and no penalty.`));
  } else if (rule === "override") {
    const check = await helpers().rollCheck({ actor, type: "save", subject: "fortitude", label: "Second mutagen", subtitle: `DC ${MUTAGEN_OVERRIDE_DC} Fortitude — the first mutagen is overridden`, dc: MUTAGEN_OVERRIDE_DC, traits: ["alchemical"] });
    const sick = overrideSickened(check?.outcome?.degree?.key);
    await actor.deleteEmbeddedDocuments("ActiveEffect", active.map((e) => e.id));
    await applyMutagen(actor, keys, { signature: Boolean(spec.signature) });
    if (sick) {
      const current = Number(actor.getConditionValue?.("sickened") ?? 0);
      if (current < sick) await actor.toggleStatusEffect("sickened", { value: sick });
    }
    lines.push(line(`<strong>${vial.name}</strong> overrides ${active.map((e) => e.name).join(", ")}.${sick ? ` You are <strong>Sickened ${sick}</strong>.` : " You keep it down."}`));
  } else if (rule === "dual") {
    if (!(await usePrepared(actor, dualFeat, "Dual Mutagen Synthesis"))) return;
    const check = await helpers().rollCheck({ actor, type: "save", subject: "fortitude", label: "Dual Mutagen Synthesis", subtitle: `Easy Fortitude save, DC ${DUAL_MUTAGEN_DC}`, dc: DUAL_MUTAGEN_DC, traits: ["alchemical"] });
    const out = dualOutcome(check?.outcome?.degree?.key);
    if (out.keepBoth) {
      const second = await applyMutagen(actor, keys, { signature: Boolean(spec.signature) });
      if (out.seconds) {
        for (const e of [...active, second].filter(Boolean)) await e.update({ duration: timed(out.seconds) });
      }
    } else {
      const choice = await chooseFromList("Dual Mutagen Synthesis — Failure", "The mutagen to keep", [...active.map((e) => [e.id, e.name]), ["new", vial.name]]);
      if (choice === "new") {
        await actor.deleteEmbeddedDocuments("ActiveEffect", active.map((e) => e.id));
        await applyMutagen(actor, keys, { signature: Boolean(spec.signature) });
      }
      const roll = await new Roll(out.damage).evaluate();
      await helpers().applyTypedDamage(actor, { amount: roll.total, type: "untyped", sourceName: "Dual Mutagen Synthesis" }).catch(() => null);
      const clock = turnClock("untilEndOfNextTurn", actor);
      await helpers().createEffectsOn(actor, [{ name: "Flat-Footed (Dual Mutagen Synthesis)", img: "icons/svg/falling.svg", statuses: ["flatFooted"], duration: clock.duration, flags: { [SYSTEM_ID]: { ...clock.flags } } }]).catch(() => actor.toggleStatusEffect("flatFooted", { active: true }));
      lines.push(line(`1d6 = <strong>${roll.total}</strong> damage.`));
    }
    lines.push(line(out.text));
  }
  await postCard(actor, "Mutagen", lines);
}

/* ================================================================== */
/* Quick creation (Experimental Mutagen, Quick Fuse Brewer)            */
/* ================================================================== */

/** "Create one alchemical item (of level equal to or less than half your own) in 1 minute." */
export const quickCreateMaxLevel = (actor) => Math.floor(levelOf(actor) / 2);

async function alchemicalIndex() {
  const out = [];
  for (const pack of game.trgPrime.modules.helpers.contentPacksFor?.("alchemical") ?? [game.trgPrime.modules.helpers.contentPack("alchemical")]) {
    if (!pack) continue;
    const idx = await pack.getIndex({ fields: ["system.itemLevel", "flags"] });
    for (const e of idx) out.push({ pack, entry: e });
  }
  return out;
}

async function quickCreate(actor, label) {
  const { line, postCard, chooseFromList } = helpers();
  const cap = quickCreateMaxLevel(actor);
  const all = await alchemicalIndex();
  const known = knownFormulas(actor);
  const eligible = all.filter(({ entry }) => {
    const mut = entry.flags?.[SYSTEM_ID]?.[EXP]?.mutagen;
    if (mut) return known.includes(mut.key) && MUTAGEN_LEVEL <= cap;
    if (entry.flags?.[SYSTEM_ID]?.[EXP]?.tincture) return false;
    return Number(entry.system?.itemLevel ?? 1) <= cap;
  });
  if (!eligible.length) { ui.notifications.warn(`${label}: nothing of level ${cap} or lower to create.`); return; }
  const pickId = await chooseFromList(`${label} — create`, `An alchemical item of level ${cap} or lower`, eligible.map(({ entry }) => [entry._id, `${entry.name} (level ${entry.system?.itemLevel ?? 1})`]));
  const pick = eligible.find(({ entry }) => entry._id === pickId);
  if (!pick) return;
  const level = Number(pick.entry.system?.itemLevel ?? 1);
  const dc = helpers().levelDC(level);
  const check = await helpers().rollCheck({ actor, type: "skill", subject: "crafting", label: `${label}: Create ${pick.entry.name}`, subtitle: `Create (Crafting), 1 minute — Level DC ${dc} for a level ${level} item`, dc, actionKey: "create" });
  const ok = ["heroic", "critical", "success"].includes(lower(check?.outcome?.degree?.key));
  if (ok) {
    const data = (await pick.pack.getDocument(pick.entry._id)).toObject();
    delete data._id;
    data.system.quantity = 1;
    await actor.createEmbeddedDocuments("Item", [data]);
  }
  await postCard(actor, label, [line(ok ? `You create <strong>${pick.entry.name}</strong> in a minute's work.` : `The ${pick.entry.name} does not come together.`), line("<em>The materials are the usual Create materials — the GM may ask for them.</em>")]);
}

/* ================================================================== */
/* Vials                                                                */
/* ================================================================== */

/** Caustic Cocktail's five vials, by their core names. */
export const COCKTAIL_VIALS = Object.freeze(["Acid", "Bottled Lightning", "Fire Oil", "Liquid Ice", "Toxic Gas"]);

/** "The vial has a level equal to your own -1" — never below the vial's own base level. Pure. */
export function cocktailLevel(actorLevel, baseLevel) {
  return Math.max(Number(baseLevel) || 1, Math.trunc(Number(actorLevel) || 1) - 1);
}

/** Grenadier's radius: "A level 1 vial has a 5-foot radius … +5 feet for every additional 3 levels." Pure. */
export function grenadierRadius(vialLevel) {
  const lv = Math.max(1, Math.trunc(Number(vialLevel) || 1));
  return 5 + 5 * Math.floor((lv - 1) / 3);
}

/** Shrapnel Bloom's Shard Bomb: "3 levels lower than the original vial", or null below its base. Pure. */
export function shrapnelLevel(vialLevel, shardBase = 2) {
  const lv = Math.trunc(Number(vialLevel) || 0) - 3;
  return lv >= shardBase ? lv : null;
}

/** Tincture Toolkit: 2 a day, and one more at Crafting 8, 12, 16 … ranks. Pure. */
export function tincturesPerDay(craftingRanks) {
  const r = Math.max(0, Math.trunc(Number(craftingRanks) || 0));
  return 2 + (r >= 8 ? Math.floor((r - 4) / 4) : 0);
}

async function coreVial(name) {
  const pack = helpers().contentPack("alchemical");
  const idx = await pack.getIndex();
  const entry = Array.from(idx).find((e) => e.name === name);
  return entry ? (await pack.getDocument(entry._id)).toObject() : null;
}

/** A vial made by an ability: a real item at `level`, flagged so it is cleared once thrown. */
async function makeVial(actor, data, level, by) {
  const copy = foundry.utils.deepClone(data);
  delete copy._id;
  copy.system.quantity = 1;
  copy.system.itemLevel = level;
  copy.name = `${copy.name} (${by})`;
  foundry.utils.setProperty(copy, `flags.${SYSTEM_ID}.${EXP}.madeBy`, by);
  const [item] = await actor.createEmbeddedDocuments("Item", [copy]);
  return item;
}

async function throwMadeVial(actor, item) {
  const { throwBomb } = await import(`${CORE}/alchemical-workflow.mjs`);
  const result = await throwBomb(actor, item);
  const left = actor.items.get(item.id);
  if (left) await left.delete();
  return result;
}

const causticCocktail = {
  hint: "2 AP (Prepared): mix and throw an acid, bottled lightning, fire oil, liquid ice or toxic gas vial of your level − 1; once a day without ingredients.",
  async use(actor, item) {
    const { line, postCard, chooseFromList } = helpers();
    const pick = await chooseFromList("Caustic Cocktail", "The vial", COCKTAIL_VIALS.map((n) => [n, n]));
    if (!pick) return;
    const record = item.flags?.[SYSTEM_ID]?.[EXP]?.improvised ?? {};
    const freeToday = dailyFree(record, "at");
    const how = await chooseFromList("Caustic Cocktail", "Ingredients", [
      ["ingredients", `I have the ingredients and the ${pick} formula`],
      ...(freeToday ? [["improvise", "Field improvisation (once per day, no ingredients)"]] : [])
    ]);
    if (!how) return;
    if (!(await usePrepared(actor, item, "Caustic Cocktail"))) return;
    const data = await coreVial(pick);
    if (!data) { ui.notifications.warn(`Caustic Cocktail: ${pick} is not in the alchemical pack.`); return; }
    const level = cocktailLevel(levelOf(actor), data.flags?.[SYSTEM_ID]?.alchemical?.baseLevel ?? data.system?.itemLevel);
    if (how === "improvise") await item.update({ [`flags.${SYSTEM_ID}.${EXP}.improvised`]: { at: now() } });
    // "Action 2 AP": the throw is the core's 1 AP Strike; the mixing is the other.
    if (!(await spendAP(actor, "Caustic Cocktail (mixing)", 1))) return;
    const vial = await makeVial(actor, data, level, "Caustic Cocktail");
    await postCard(actor, "Caustic Cocktail", [line(`A level ${level} <strong>${pick}</strong>, mixed on the fly${how === "improvise" ? " — today's field improvisation" : ""}. Throw it now.`), line(`<em>${preparedHint(item)}</em>`)]);
    await throwMadeVial(actor, vial);
  }
};

/** Pick a vial from the pack (Bomb trait). */
async function pickVial(actor, title) {
  const { isBomb } = await import(`${CORE}/alchemical.mjs`);
  const vials = Array.from(actor.items ?? []).filter((i) => isBomb(i) && Number(i.system?.quantity ?? 0) > 0);
  if (!vials.length) { ui.notifications.warn(`${title}: no vials in your pack.`); return null; }
  const id = await helpers().chooseFromList(title, "The vial", vials.map((v) => [v.id, `${v.name} (level ${v.system?.itemLevel ?? 1}, ${v.system.quantity})`]));
  return vials.find((v) => v.id === id) ?? null;
}

/**
 * GRENADIER: the vial targets an area; the Attack trait goes, Save comes;
 * "all creatures in the area must make a Basic Reflex save against your
 * Crafting DC"; and "you cannot apply any damage modifiers from feats" —
 * so the vial's own damage at its level is all that is rolled.
 */
export async function grenadierBlast(actor, { vialData, level, title = "Grenadier", targets = null }) {
  const { bombAt } = await import(`${CORE}/alchemical.mjs`);
  const profile = bombAt({ flags: vialData.flags, system: { ...vialData.system, itemLevel: level } }, level);
  if (!profile) return [helpers().line("This vial has no bomb profile.")];
  const radius = grenadierRadius(level);
  const dc = Number(actor.system?.skills?.crafting?.dc ?? 0) || (10 + Number(actor.system?.skills?.crafting?.total ?? 0));
  const formula = /d/.test(String(profile.damage)) ? String(profile.damage) : `${Number(profile.damage) || 0}`;
  const spec = {
    save: "reflex", basic: true, dc, scope: "targets",
    damage: /^\d+d\d+([+-]\d+)?$/i.test(formula) ? { formula, type: profile.damageType } : null,
    intro: `${vialData.name}, level ${level}: a ${radius}-foot radius. Basic Reflex against Crafting DC ${dc}. No damage modifier from a feat applies.`,
    notes: [
      ...(String(profile.persistent) !== "0" ? [`The vial's recurring damage (${profile.persistent}) and other riders are not part of a Grenadier blast's basic save — the GM applies them if the table rules they ride along.`] : []),
      "The splash is replaced by the area."
    ]
  };
  const lines = await helpers().runAreaEffect(actor, spec, { title, targets: targets ?? targetedActors() });
  return lines;
}

const grenadier = {
  hint: "1 AP: throw a vial as a Grenadier blast — target every creature in the area (5-ft radius, +5 ft per 3 vial levels); basic Reflex against your Crafting DC.",
  async use(actor) {
    const { line, postCard } = helpers();
    const vial = await pickVial(actor, "Grenadier");
    if (!vial) return;
    const level = Number(vial.system?.itemLevel ?? 1);
    if (!targetedActors().length) {
      ui.notifications.warn(`Grenadier: place the ${grenadierRadius(level)}-foot radius and target every creature in it first.`);
      return;
    }
    if (!(await spendAP(actor, "Grenadier", 1))) return;
    const lines = await grenadierBlast(actor, { vialData: vial.toObject(), level, title: `Grenadier — ${vial.name}` });
    await vial.update({ "system.quantity": Math.max(0, Number(vial.system.quantity) - 1) });
    await postCard(actor, `Grenadier — ${vial.name}`, [...lines, line("<em>One vial used.</em>")]);
  }
};

/** INCENDIARY LAYOUT: plant a vial; it detonates as Grenadier, or goes inert after an hour. */
const incendiaryLayout = {
  hint: "2 AP (manipulate): plant a vial; detonate it with 1 AP (within 60 ft and sight) or when its trigger is met — as a Grenadier blast. Inert after 1 hour.",
  async use(actor, item) {
    const { line, postCard, chooseFromList, enterText } = helpers();
    const planted = (item.flags?.[SYSTEM_ID]?.[EXP]?.planted ?? []).filter((p) => now() < Number(p.expiresAt));
    const mode = planted.length ? await chooseFromList("Incendiary Layout", "Plant or detonate", [["plant", "Plant a vial (2 AP)"], ...planted.map((p) => [p.id, `Detonate: ${p.name} (level ${p.level}) — ${p.trigger || "no pre-set trigger"}`])]) : "plant";
    if (!mode) return;
    if (mode === "plant") {
      const vial = await pickVial(actor, "Incendiary Layout");
      if (!vial) return;
      const trigger = await enterText("Incendiary Layout", "A pre-set trigger (optional)", "when a creature ends its turn within 5 feet");
      if (!(await spendAP(actor, "Incendiary Layout", 2))) return;
      const entry = { id: foundry.utils.randomID(), name: vial.name, level: Number(vial.system?.itemLevel ?? 1), data: vial.toObject(), plantedAt: now(), expiresAt: now() + 3600, trigger: String(trigger ?? "") };
      await vial.update({ "system.quantity": Math.max(0, Number(vial.system.quantity) - 1) });
      await item.update({ [`flags.${SYSTEM_ID}.${EXP}.planted`]: [...planted, entry] });
      await postCard(actor, "Incendiary Layout", [
        line(`<strong>${vial.name}</strong> is planted and inert (a ${grenadierRadius(entry.level)}-foot radius when it goes).`),
        line(`It goes off when a creature enters its square or one adjacent, when you spend 1 AP (concentrate) within 60 feet and line of sight, or ${entry.trigger ? `<strong>${entry.trigger}</strong>` : "when its pre-set trigger is met"}. Detonate it from this feat's Use. It becomes inert after 1 hour.`)
      ]);
      await whisperGM("Incendiary Layout — planted", [line(`${actor.name} planted ${vial.name}${entry.trigger ? ` (trigger: ${entry.trigger})` : ""}. A creature entering its square or one adjacent sets it off: ask ${actor.name}'s player to detonate it (no AP for a trigger).`)], actor);
      return;
    }
    const entry = planted.find((p) => p.id === mode);
    if (!entry) return;
    const how = await chooseFromList("Incendiary Layout — detonate", "What sets it off", [["concentrate", "You (1 AP, concentrate — within 60 feet and line of sight)"], ["trigger", "A creature entered its square or an adjacent one, or the pre-set trigger was met"]]);
    if (!how) return;
    if (!targetedActors().length) { ui.notifications.warn(`Incendiary Layout: target every creature in the ${grenadierRadius(entry.level)}-foot radius first.`); return; }
    if (how === "concentrate" && !(await spendAP(actor, "Incendiary Layout — detonate", 1))) return;
    const lines = await grenadierBlast(actor, { vialData: entry.data, level: entry.level, title: `Incendiary Layout — ${entry.name}` });
    await item.update({ [`flags.${SYSTEM_ID}.${EXP}.planted`]: planted.filter((p) => p.id !== entry.id) });
    await postCard(actor, `Incendiary Layout — ${entry.name}`, lines);
  }
};

/** Roll a vial's attack against one creature, with disadvantage (Catalytic Chain). */
async function chainAttack(actor, target) {
  const { bombAttackBonus } = await import(`${CORE}/alchemical-workflow.mjs`);
  const bonus = bombAttackBonus(actor);
  const db = Number(target.system?.combat?.defence?.total ?? 10);
  const check = await helpers().rollCheck({
    actor, type: "attack", subject: "attack", label: "Catalytic Chain", subtitle: `against ${target.name}'s DB ${db}, with disadvantage`,
    dc: db, bias: "disadvantage", traits: ["alchemical", "attack"],
    modifiers: [{ label: "Thrown", value: bonus.total, type: "untyped" }]
  });
  return check;
}

const catalyticChain = {
  hint: "Free (Prepared): after a vial hits, a second creature within 10 feet — attack with disadvantage; half damage and full splash on a hit.",
  async use(actor, item) {
    const { line, postCard, chooseFromList } = helpers();
    const target = firstTarget();
    if (!target) { ui.notifications.warn("Catalytic Chain: target the second creature (within 10 feet of the one you hit)."); return; }
    const { isBomb, bombAt } = await import(`${CORE}/alchemical.mjs`);
    const vials = Array.from(actor.items ?? []).filter((i) => isBomb(i));
    const coreChoices = COCKTAIL_VIALS.map((n) => [`core:${n}`, `${n} (Caustic Cocktail, level ${levelOf(actor) - 1})`]);
    const pickId = await chooseFromList("Catalytic Chain", "The vial that hit", [...vials.map((v) => [v.id, `${v.name} (level ${v.system?.itemLevel ?? 1})`]), ...coreChoices]);
    if (!pickId) return;
    let data; let level;
    if (pickId.startsWith("core:")) { data = await coreVial(pickId.slice(5)); level = cocktailLevel(levelOf(actor), data?.flags?.[SYSTEM_ID]?.alchemical?.baseLevel ?? 1); } else { const v = actor.items.get(pickId); data = v?.toObject(); level = Number(v?.system?.itemLevel ?? 1); }
    if (!data) return;
    if (!(await usePrepared(actor, item, "Catalytic Chain"))) return;
    const check = await chainAttack(actor, target);
    const hit = ["heroic", "critical", "success"].includes(lower(check?.outcome?.degree?.key));
    const lines = [];
    if (hit) {
      const profile = bombAt({ flags: data.flags, system: { ...data.system, itemLevel: level } }, level);
      const roll = await new Roll(String(profile.damage)).evaluate();
      const half = Math.floor(roll.total / 2);
      let splash = String(profile.splash ?? "0");
      if (/d/.test(splash)) splash = String((await new Roll(splash).evaluate()).total);
      const total = half + (Number(splash) || 0);
      await helpers().applyTypedDamage(target, { amount: total, type: profile.damageType, sourceName: "Catalytic Chain" });
      lines.push(line(`Hit: half of ${profile.damage} = ${roll.total} → <strong>${half}</strong>, plus the full splash <strong>${Number(splash) || 0}</strong> — ${total} ${profile.damageType}.`));
    } else lines.push(line("The chained vial misses."));
    await postCard(actor, "Catalytic Chain", lines);
  }
};

const shrapnelBloom = {
  hint: "Prepared: when a thrown splash vial hits, it also bursts as a Shard Bomb 3 levels lower — damage and bleed on the target.",
  async use(actor, item) {
    const { line, postCard, chooseFromList, enterText } = helpers();
    const target = firstTarget();
    if (!target) { ui.notifications.warn("Shrapnel Bloom: target the creature the vial hit."); return; }
    const levelText = await enterText("Shrapnel Bloom", "The thrown vial's level", "", String(levelOf(actor) - 1));
    const vialLevel = Math.trunc(Number(levelText));
    const shard = await coreVial("Shard Bomb");
    const shardBase = Number(shard?.flags?.[SYSTEM_ID]?.alchemical?.baseLevel ?? 2);
    const level = shrapnelLevel(vialLevel, shardBase);
    if (!shard || level === null) { ui.notifications.warn(`Shrapnel Bloom: a level ${vialLevel} vial is too low for a Shard Bomb 3 levels lower (Shard Bombs start at level ${shardBase}).`); return; }
    const crit = await chooseFromList("Shrapnel Bloom", "The vial's attack", [["hit", "Hit"], ["critical", "Critical hit (apply the critical by hand)"]]);
    if (!crit) return;
    if (!(await usePrepared(actor, item, "Shrapnel Bloom"))) return;
    const { bombAt } = await import(`${CORE}/alchemical.mjs`);
    const profile = bombAt({ flags: shard.flags, system: { ...shard.system, itemLevel: level } }, level);
    const roll = await new Roll(String(profile.damage)).evaluate();
    await helpers().applyTypedDamage(target, { amount: roll.total, type: profile.damageType, sourceName: "Shrapnel Bloom" });
    const bleed = Math.trunc(Number(profile.bleed) || 0);
    if (bleed) await helpers().applyConditionTagsTo(target, [{ key: "bleeding", value: bleed }]).catch(() => null);
    await postCard(actor, "Shrapnel Bloom", [
      line(`A level ${level} Shard Bomb bursts from the vial: ${profile.damage} = <strong>${roll.total}</strong> ${profile.damageType}${bleed ? `, Bleeding ${bleed}` : ""}.`),
      line(`<em>Its splash (${profile.splash}) lands on the creatures adjacent to ${target.name} — place it by hand, as every splash is.${crit === "critical" ? " The critical's injury is the vial's own." : ""}</em>`)
    ]);
  }
};

const residualReagent = {
  hint: "2 AP (Prepared): after using an alchemical item, roll a d6 — 5 or 6 it is not consumed (not a vial that exploded); 6 also an extra round or double radius (GM).",
  async use(actor, item) {
    const { line, postCard, chooseFromList } = helpers();
    const { isAlchemical } = await import(`${CORE}/alchemical.mjs`).catch(() => ({}));
    const { isBomb } = await import(`${CORE}/alchemical.mjs`);
    const used = Array.from(actor.items ?? []).filter((i) => i.type === "consumable" && (isAlchemical ? isAlchemical(i) : /alchemical/i.test(String(i.system?.traits ?? ""))));
    if (!used.length) { ui.notifications.warn("Residual Reagent: no alchemical items on the sheet."); return; }
    const id = await chooseFromList("Residual Reagent", "The alchemical item you just used", used.map((u) => [u.id, `${u.name} (${u.system?.quantity ?? 0})`]));
    const it = used.find((u) => u.id === id);
    if (!it) return;
    if (!(await spendAP(actor, "Residual Reagent", 2))) return;
    if (!(await usePrepared(actor, item, "Residual Reagent"))) return;
    const roll = await new Roll("1d6").evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: "Residual Reagent" });
    const lines = [line(`d6 = <strong>${roll.total}</strong>.`)];
    if (roll.total >= 5) {
      if (isBomb(it)) lines.push(line(`A vial explodes on impact — ${it.name} cannot be used again.`));
      else { await it.update({ "system.quantity": Number(it.system?.quantity ?? 0) + 1 }); lines.push(line(`<strong>${it.name}</strong> is not consumed.`)); }
    } else lines.push(line(`${it.name} is consumed as normal.`));
    if (roll.total === 6) lines.push(line("<strong>6:</strong> its effects persist an additional round, or its radius is doubled — the GM's choice."));
    await postCard(actor, "Residual Reagent", lines);
  }
};

/* ================================================================== */
/* Tinctures                                                            */
/* ================================================================== */

export const TINCTURES = Object.freeze({
  lockEater: "Lock-Eater Oil",
  flashfume: "Flashfume Capsule",
  glassgrip: "Glassgrip Gel",
  soothingSalts: "Soothing Salts",
  reagentSeal: "Reagent Seal"
});

async function useTincture(actor, tincture) {
  const { line, postCard, chooseFromList, addPendingModifier } = helpers();
  const key = tincture.flags?.[SYSTEM_ID]?.[EXP]?.tincture;
  const lines = [];
  if (key === "lockEater") {
    const r = await new Roll("1d4").evaluate();
    lines.push(line(`Applied to a mundane lock: it rusts and opens in <strong>${r.total}</strong> round${r.total === 1 ? "" : "s"}.`));
  } else if (key === "flashfume") {
    lines.push(line("Thrown at your feet: smoke fills a <strong>10-foot radius for 2 rounds</strong> — creatures in it are Concealed. Place the cloud; it is the GM's to adjudicate who stands in it."));
    const clock = timed(12);
    await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Concealed (Flashfume Capsule)", img: "icons/svg/fog.svg", statuses: ["concealed"], duration: clock }]);
  } else if (key === "glassgrip") {
    const target = firstTarget() ?? actor;
    await (await import("./common.mjs")).queuePending(target, { kind: "advantage", value: 0, type: "circumstance", label: "Glassgrip Gel", scope: "One Climb (Climbing) or Trickery (Thievery) check", oneShot: true });
    lines.push(line(`<strong>${target.name}</strong>: advantage queued for one Climbing or Thievery check.`));
  } else if (key === "soothingSalts") {
    const target = firstTarget() ?? actor;
    const refusal = await helpers().temporaryImmunityRefusal(target, "soothingSalts");
    if (refusal) { ui.notifications.warn(`Soothing Salts: ${refusal}`); return false; }
    const which = await chooseFromList("Soothing Salts", "End one condition", ["fatigued", "sickened"].filter((k) => Number(target.getConditionValue?.(k) ?? 0) > 0).map((k) => [k, k === "fatigued" ? "Fatigued" : "Sickened"]));
    if (!which) { ui.notifications.info(`${target.name} is neither Fatigued nor Sickened.`); return false; }
    const { reduceCondition } = await import("../relay.mjs");
    await reduceCondition(target, which, 99);
    await helpers().grantTemporaryImmunity(target, "soothingSalts", 86400);
    lines.push(line(`<strong>${target.name}</strong>'s ${which === "fatigued" ? "Fatigued" : "Sickened"} condition ends. (Once per target per day.)`));
  } else if (key === "reagentSeal") {
    lines.push(line("Pressed against a broken item: it holds together for <strong>10 minutes</strong> as if mended."));
  } else return false;
  await tincture.delete();
  await postCard(actor, tincture.name, lines);
  return true;
}

const tinctureToolkit = {
  hint: "Prepare tinctures each morning or in downtime (2 a day, +1 per 4 Crafting ranks from 8); Use again to apply one. They expire after 24 hours and can't be sold.",
  async use(actor, item) {
    const { line, postCard, chooseFromList } = helpers();
    const held = Array.from(actor.items ?? []).filter((i) => i.flags?.[SYSTEM_ID]?.[EXP]?.tincture);
    const expired = held.filter((t) => now() - Number(t.flags[SYSTEM_ID][EXP].preparedAt ?? 0) >= 86400);
    if (expired.length) await actor.deleteEmbeddedDocuments("Item", expired.map((t) => t.id));
    const live = held.filter((t) => !expired.includes(t));
    const perDay = tincturesPerDay(ranksOf(actor, "crafting"));
    // "+1 use per 4 further Crafting ranks": the daily count's extra uses, kept current.
    if (Number(item.system?.bonusUses ?? 0) !== perDay - 2) await item.update({ "system.bonusUses": perDay - 2 });
    const left = helpers().itemUsesRemaining(actor.items.get(item.id) ?? item);
    const options = [...(left > 0 ? [["prepare", `Prepare a tincture (${left} of ${perDay} left today)`]] : []), ...live.map((t) => [t.id, `Use: ${t.name}`])];
    if (!options.length) { ui.notifications.warn("Tincture Toolkit: no tinctures left to prepare today, and none held."); return; }
    const pick = await chooseFromList("Tincture Toolkit", "Prepare or use", options);
    if (!pick) return;
    if (pick !== "prepare") { await useTincture(actor, live.find((t) => t.id === pick)); return; }
    const key = await chooseFromList("Tincture Toolkit", "The tincture", Object.entries(TINCTURES));
    if (!key) return;
    const pack = helpers().contentPack("alchemical");
    const idx = await pack.getIndex({ fields: ["flags"] });
    const entry = Array.from(idx).find((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.tincture === key);
    if (!entry) { ui.notifications.warn(`Tincture Toolkit: ${TINCTURES[key]} is not in the pack.`); return; }
    const data = (await pack.getDocument(entry._id)).toObject();
    delete data._id;
    foundry.utils.setProperty(data, `flags.${SYSTEM_ID}.${EXP}.preparedAt`, now());
    await actor.createEmbeddedDocuments("Item", [data]);
    await item.update({ "system.usesValue": Math.max(0, left - 1) });
    await postCard(actor, "Tincture Toolkit", [line(`You prepare <strong>${TINCTURES[key]}</strong>. It expires in 24 hours and can't be sold.`), line("<em>Tinctures are not powerful enough for combat outside skill checks or setup actions (Flashfume excepted).</em>")]);
  }
};

/* ================================================================== */
/* Experimental Mutagen, Mutagen Mastery, Quick Fuse Brewer             */
/* ================================================================== */

const experimentalMutagen = {
  hint: "Choose your two Basic Mutagen formulas; create an alchemical item (level ≤ half yours) in 1 minute; drink a mutagen (2 AP).",
  async use(actor, item) {
    const { line, postCard, chooseFromList } = helpers();
    const formulas = knownFormulas(actor);
    const options = [
      ...(formulas.length < 2 ? [["formulas", "Choose your two Basic Mutagen formulas"]] : []),
      ["create", "Create an alchemical item in 1 minute (Create, Crafting)"],
      ["drink", "Drink a mutagen (2 AP)"]
    ];
    const mode = await chooseFromList("Experimental Mutagen", "What do you do?", options);
    if (mode === "formulas") {
      const first = await chooseFromList("Experimental Mutagen", "First formula", Object.entries(MUTAGENS).map(([k, m]) => [k, `${m.name} — ${m.summary}`]));
      if (!first) return;
      const second = await chooseFromList("Experimental Mutagen", "Second formula", Object.entries(MUTAGENS).filter(([k]) => k !== first).map(([k, m]) => [k, `${m.name} — ${m.summary}`]));
      if (!second) return;
      await item.update({ [`flags.${SYSTEM_ID}.${EXP}.formulas`]: [first, second] });
      await postCard(actor, "Experimental Mutagen", [line(`Formulas learned: <strong>${MUTAGENS[first].name}</strong> and <strong>${MUTAGENS[second].name}</strong>. Brew them with this feat's Use (Create) or in downtime.`)]);
    } else if (mode === "create") await quickCreate(actor, "Experimental Mutagen");
    else if (mode === "drink") await drinkMutagen(actor);
  }
};

const mutagenMastery = {
  hint: "Your mutagens last twice as long and a second one overrides the first with no save. Use to design your Signature Mutagen (two Basic Mutagens, drawbacks halved).",
  async use(actor, item) {
    const { line, postCard, chooseFromList } = helpers();
    const existing = item.flags?.[SYSTEM_ID]?.[EXP]?.signature;
    if (existing?.length === 2) {
      const brew = await chooseFromList("Mutagen Mastery", "Signature Mutagen", [["brew", `Brew your Signature Mutagen (${existing.map((k) => MUTAGENS[k]?.name).join(" + ")}) — Create, Crafting`], ["drink", "Drink a mutagen (2 AP)"]]);
      if (brew === "drink") { await drinkMutagen(actor); return; }
      if (brew !== "brew") return;
      const dc = helpers().levelDC(MUTAGEN_LEVEL);
      const check = await helpers().rollCheck({ actor, type: "skill", subject: "crafting", label: "Create: Signature Mutagen", subtitle: `Level DC ${dc} for a level ${MUTAGEN_LEVEL} item`, dc, actionKey: "create" });
      const ok = ["heroic", "critical", "success"].includes(lower(check?.outcome?.degree?.key));
      if (ok) {
        const names = existing.map((k) => MUTAGENS[k]?.name);
        await actor.createEmbeddedDocuments("Item", [{
          name: `Signature Mutagen (${names.join(" + ")})`, type: "consumable", img: "modules/trg-pillars-of-faith/assets/expansion/mutagen.svg",
          system: { quantity: 1, weight: 0.1, price: 0, traits: "Alchemical Consumable Elixir", itemLevel: MUTAGEN_LEVEL, description: { value: `<p>Your Signature Mutagen: ${existing.map((k) => MUTAGENS[k]?.summary).join("; ")} — all drawbacks halved. Drink it from Experimental Mutagen's or Mutagen Mastery's Use (2 AP).</p>` } },
          flags: { [SYSTEM_ID]: { [EXP]: { mutagen: { keys: existing, signature: true } } } }
        }]);
      }
      await postCard(actor, "Mutagen Mastery", [line(ok ? "Your Signature Mutagen is brewed." : "The brew does not come together.")]);
      return;
    }
    const first = await chooseFromList("Signature Mutagen", "First Basic Mutagen", Object.entries(MUTAGENS).map(([k, m]) => [k, `${m.name} — ${m.summary}`]));
    if (!first) return;
    const second = await chooseFromList("Signature Mutagen", "Second Basic Mutagen", Object.entries(MUTAGENS).filter(([k]) => k !== first).map(([k, m]) => [k, `${m.name} — ${m.summary}`]));
    if (!second) return;
    await item.update({ [`flags.${SYSTEM_ID}.${EXP}.signature`]: [first, second] });
    const preview = mutagenEffectData([first, second], { signature: true });
    await postCard(actor, "Mutagen Mastery", [line(`Your Signature Mutagen combines <strong>${MUTAGENS[first].name}</strong> and <strong>${MUTAGENS[second].name}</strong>: ${preview.description}`), line("<em>Experimental mutagens with permanent or narrative effects are for the GM to approve.</em>")]);
  }
};

const quickFuseBrewer = {
  hint: "Create an alchemical item (level ≤ half yours) in 1 minute; once per round, draw an alchemical item from your pack and use it for 1 AP.",
  async use(actor) { await quickCreate(actor, "Quick Fuse Brewer"); }
};

const dualMutagenSynthesis = {
  hint: "Prepared: maintain two mutagens — offered when you drink a second one (Easy Fortitude save).",
  async use(actor, item) {
    const { line, postCard } = helpers();
    await postCard(actor, "Dual Mutagen Synthesis", [line("Offered automatically when you drink a second mutagen from Experimental Mutagen's Use."), line(`<em>${preparedHint(item)}</em>`)]);
  }
};

export const ALCHEMIST_AUTOMATIONS = {
  "Catalytic Chain": catalyticChain,
  "Caustic Cocktail": causticCocktail,
  "Dual Mutagen Synthesis": dualMutagenSynthesis,
  "Experimental Mutagen": experimentalMutagen,
  "Grenadier": grenadier,
  "Incendiary Layout": incendiaryLayout,
  "Mutagen Mastery": mutagenMastery,
  "Quick Fuse Brewer": quickFuseBrewer,
  "Residual Reagent": residualReagent,
  "Shrapnel Bloom": shrapnelBloom,
  "Tincture Toolkit": tinctureToolkit
};
