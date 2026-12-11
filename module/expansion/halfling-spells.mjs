/**
 * THE TWO HALFLING RACIAL FEATS and THE SIX UNDEAD HUNTER SPECIALIST SPELLS'
 * runtime halves (Pillars of Faith V1.2, Chapters 5 and 10).
 *
 * HEARTHBOUND COURAGE AND HEARTHWARD ARE KEPT APART. V1.2 makes Hearthward a
 * prerequisite of Hearthbound Courage, and they do different things:
 * Hearthward is a passive +1 RACIAL to your OWN saves against Fear and
 * soul effects while an ally is beside you; Hearthbound Courage is a
 * Reaction giving an ALLY a +2 CIRCUMSTANCE to their NEXT save against the
 * fear effect they just failed. Different bonus types stack under Appendix 1
 * (and they land on different creatures in the ordinary case), so neither is
 * folded into the other and no stacking defect arises (Duplication report).
 *
 * The spells' declared rows (saves, resistances, the sense) are on the pack
 * items and land through the core's cast. What a row cannot say is here,
 * driven by `trgPrimeSpellSettled` on the casting client: Death Eater's
 * per-hit essence, Grave Sight's whispered reading, Necromantic Oath's weapon
 * damage, and the GM's cards for Speak with Soul and Undeath Sense.
 */
import { SYSTEM_ID, EXP, helpers, lower, levelOf, now, ownedNamed, owns, timed, turnClock, tokenOf, sameSide, feetBetween, whisperGM, isUndead, targetedActors, traitList } from "./common.mjs";
import { spendReaction } from "../automations.mjs";
import { graveSenseSurvey } from "./undead-hunter.mjs";

/* ================================================================== */
/* Hearthbound Courage                                                  */
/* ================================================================== */

export const HEARTHBOUND_BONUS = 2;

export const HEARTHBOUND_REACTION = {
  async after(ctx) {
    const ally = ctx?.actor;
    if (!ally || !ctx.failed || lower(ctx.type) !== "save") return null;
    if (!traitList(ctx.traits).includes("fear")) return null;
    for (const token of Array.from(canvas?.tokens?.placeables ?? [])) {
      const reactor = token.actor;
      if (!reactor || reactor.uuid === ally.uuid || !owns(reactor, "Hearthbound Courage") || !sameSide(reactor, ally)) continue;
      const feet = await feetBetween(reactor, ally);
      if (feet === null || feet > 30) continue;
      if (game.combat?.started && Number(reactor.system?.resources?.reactions?.value ?? 0) <= 0) continue;
      const { answer, result } = await helpers().askReactor(reactor, {
        title: "Hearthbound Courage",
        content: `<p><strong>${ally.name}</strong> (within 30 feet) failed a saving throw against a fear effect${ctx.label ? ` — ${ctx.label}` : ""}.</p><p><strong>Hearthbound Courage</strong> (Reaction): +2 circumstance to their next saving throw against the same fear effect within the next minute — if they can hear and understand you.</p>`,
        step: "pof-exp-pay-reaction", data: { name: "Hearthbound Courage" }
      });
      if (!answer || answer === "no" || result !== true) continue;
      // Written here, on the client rolling the ally's save — which owns them.
      await helpers().addPendingModifier(ally, { value: HEARTHBOUND_BONUS, type: "circumstance", label: "Hearthbound Courage", scope: `The next saving throw against the same fear effect${ctx.label ? ` (${ctx.label})` : ""}, within one minute`, oneShot: true, checkTypes: ["save"], turns: 10 });
      return { line: `<strong>Hearthbound Courage</strong>: ${reactor.name} calls out — +2 circumstance waits on ${ally.name}'s next save against this fear (within a minute; none if the effect allows no further save).` };
    }
    return null;
  }
};

/* ================================================================== */
/* A Place at the Table                                                 */
/* ================================================================== */

/** Temporary HP: half your level (Success), your level (Critical). Pure. */
export function placeAtTheTableTempHp(degree, level) {
  const d = lower(degree);
  const lv = Math.max(0, Math.trunc(Number(level) || 0));
  if (["heroic", "critical"].includes(d)) return lv;
  if (d === "success") return Math.floor(lv / 2);
  return 0;
}

export const PLACE_AT_THE_TABLE_SECONDS = 8 * 3600;
export const PLACE_AT_THE_TABLE_KEY = "aPlaceAtTheTable";

const aPlaceAtTheTable = {
  hint: "After 30 minutes sharing a meal in a safe place: Diplomacy against the Level DC of the highest-level ally — temporary HP for 8 hours (half your level; your level on a Critical). Once per day per creature.",
  async use(actor) {
    const { line, postCard } = helpers();
    const allies = targetedActors().filter((a) => a.uuid !== actor.uuid);
    if (!allies.length) { ui.notifications.warn("A Place at the Table: target the allies sharing the meal."); return; }
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "A Place at the Table" }, content: `<p>You and ${allies.map((a) => a.name).join(", ")} spend 30 minutes sharing a meal and resting in a reasonably safe location?</p>`, rejectClose: false });
    if (!ok) return;
    const eligible = [];
    const lines = [];
    for (const ally of allies) {
      const refusal = await helpers().temporaryImmunityRefusal(ally, PLACE_AT_THE_TABLE_KEY);
      if (refusal) lines.push(line(`${ally.name} has already benefited today.`)); else eligible.push(ally);
    }
    if (!eligible.length) { await postCard(actor, "A Place at the Table", lines); return; }
    const top = Math.max(...allies.map(levelOf));
    const dc = helpers().levelDC(top);
    const check = await helpers().rollCheck({ actor, type: "skill", subject: "diplomacy", label: "A Place at the Table", subtitle: `Diplomacy against the Level DC of the highest-level ally (level ${top}): DC ${dc}`, dc, traits: ["auditory", "emotion", "mental"] });
    const amount = placeAtTheTableTempHp(check?.outcome?.degree?.key, levelOf(actor));
    if (amount) {
      const { giveTempHp } = await import("../relay.mjs");
      for (const ally of eligible) {
        await giveTempHp(ally, amount);
        await helpers().grantTemporaryImmunity(ally, PLACE_AT_THE_TABLE_KEY, 86400).catch(() => null);
        await helpers().createEffectsOn(ally, [{ name: `A Place at the Table (${amount} temporary HP)`, img: "modules/trg-pillars-of-faith/assets/expansion/place-at-table.svg", duration: timed(PLACE_AT_THE_TABLE_SECONDS), flags: { [SYSTEM_ID]: { [EXP]: { tableTempHp: amount } } } }]);
        lines.push(line(`${ally.name} gains <strong>${amount}</strong> temporary HP for 8 hours (or until depleted).`));
      }
    } else lines.push(line("The meal is pleasant, but brings no extra resilience."));
    await postCard(actor, "A Place at the Table", lines);
  }
};

/** When the 8 hours end, what is left of those temporary HP goes (owner's client). */
export async function onTableEffectDeleted(effect) {
  const amount = Number(effect?.flags?.[SYSTEM_ID]?.[EXP]?.tableTempHp);
  const actor = effect?.parent;
  if (!amount || !actor?.isOwner || actor.documentName !== "Actor") return;
  // Only when the 8 hours ran out — not when it was deleted because the temp HP were spent.
  const temp = Number(actor.system?.resources?.hp?.temp ?? 0);
  if (temp > 0) await actor.update({ "system.resources.hp.temp": Math.max(0, temp - amount) });
}

/* ================================================================== */
/* The spells                                                           */
/* ================================================================== */

/** Death Eater's ladder. Pure. */
export function deathEaterOutcome(degree) {
  const d = lower(degree);
  if (["heroic", "critical"].includes(d)) return null;
  if (d === "success") return { dice: "1d8", every: false, clock: "untilEndOfThisTurn", text: "the next physical attack that hits it before the end of your turn" };
  if (d === "partial") return { dice: "1d8", every: false, clock: "untilStartOfNextTurn", text: "the next physical attack that hits it before the beginning of your next turn" };
  if (d === "failure") return { dice: "1d8", every: true, clock: "untilEndOfNextTurn", text: "every attack that strikes it before the end of your next turn" };
  return { dice: "2d8", every: true, clock: "untilEndOfNextTurn", text: "every attack that strikes it before the end of your next turn" };
}

async function targetOf(r) {
  const t = r?.target;
  if (!t) return null;
  if (typeof t === "string") { const doc = await fromUuid(t).catch(() => null); return doc?.documentName === "Actor" ? doc : doc?.actor ?? null; }
  return t.documentName === "Actor" ? t : t.actor ?? null;
}

async function deathEater(ctx) {
  const { line, postCard } = helpers();
  const lines = [];
  for (const r of ctx.saveResults ?? []) {
    const target = await targetOf(r);
    if (!target) continue;
    if (!isUndead(target)) { lines.push(line(`${target.name} is not undead — unaffected.`)); continue; }
    const out = deathEaterOutcome(r.degree);
    if (!out) { lines.push(line(`${target.name}: no effect.`)); continue; }
    const clock = turnClock(out.clock, ctx.actor);
    await helpers().createEffectsOn(target, [{ name: `Death Eater (+${out.dice} essence)`, img: "modules/trg-pillars-of-faith/assets/expansion/death-eater.svg", duration: clock.duration, flags: { [SYSTEM_ID]: { ...clock.flags, [EXP]: { deathEater: { dice: out.dice, every: out.every, by: ctx.actor.uuid } } } } }]);
    lines.push(line(`${target.name} takes <strong>${out.dice}</strong> secondary essence damage from ${out.text}.`));
  }
  if (lines.length) await postCard(ctx.actor, "Death Eater", lines);
}

/** A physical Strike hitting a creature marked by Death Eater: the essence, on the attacker's client. */
export async function deathEaterOnStrike({ attacker, target, hits }) {
  if (!hits || !target || !attacker?.isOwner) return;
  const effect = Array.from(target.effects ?? []).find((e) => !e.disabled && e.flags?.[SYSTEM_ID]?.[EXP]?.deathEater);
  if (!effect) return;
  const mark = effect.flags[SYSTEM_ID][EXP].deathEater;
  const roll = await new Roll(mark.dice).evaluate();
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: attacker }), flavor: `Death Eater — secondary essence damage to ${target.name}` });
  await helpers().applyTypedDamage(target, { amount: roll.total, type: "essence", sourceName: "Death Eater" });
  if (!mark.every) {
    const { deleteEffectsOn } = await import("./common.mjs");
    await deleteEffectsOn(target, [effect.id]);
  }
}

async function graveSight(ctx) {
  const caster = ctx.actor;
  const me = tokenOf(caster);
  if (!me) return;
  const { line } = helpers();
  const rows = [];
  for (const token of Array.from(canvas?.tokens?.placeables ?? [])) {
    const a = token.actor;
    if (!a) continue;
    const feet = Number(await helpers().distanceBetween(me, token));
    if (!(feet <= 30)) continue;
    const hp = a.system?.resources?.hp ?? {};
    const conditions = Array.from(a.statuses ?? []).filter(Boolean);
    const state = isUndead(a) ? "undead" : (Number(hp.value ?? 0) <= 0 ? "dying or dead" : "living");
    rows.push(line(`<strong>${a.name}</strong> (${state}): ${Number(hp.value ?? 0)} / ${Number(hp.max ?? 0)} HP${conditions.length ? `; ${conditions.join(", ")}` : "; no conditions"}`));
  }
  const owners = Array.from(game.users ?? []).filter((u) => caster.testUserPermission?.(u, "OWNER") || u.isGM).map((u) => u.id);
  await ChatMessage.create({ whisper: owners, speaker: ChatMessage.getSpeaker({ actor: caster }), content: `<div class="trg-prime trg-check-card"><header class="check-header"><div class="check-heading"><span class="check-actor">${caster.name}</span><h3>Grave Sight</h3></div></header>${rows.length ? rows.join("") : line("No creature within 30 feet.")}<p style="margin:2px 0"><em>Whispered to you and the GM. A creature hidden from you is the GM's to leave out.</em></p></div>` });
}

async function necromanticOath(ctx) {
  const { line, postCard, chooseFromList } = helpers();
  const caster = ctx.actor;
  const weapons = Array.from(caster.items ?? []).filter((i) => i.type === "weapon" && i.system?.equipped !== false && !/missile|ranged|thrown/i.test(String(i.system?.attackMode ?? "")));
  if (!weapons.length) { await postCard(caster, "Necromantic Oath", [line("You must be wielding a melee weapon — none is equipped.")]); return; }
  const id = weapons.length === 1 ? weapons[0].id : await chooseFromList("Necromantic Oath", "The melee weapon you swing", weapons.map((w) => [w.id, w.name]));
  const weapon = weapons.find((w) => w.id === id);
  if (!weapon) return;
  // +2 PP: "increase the base damage inflicted by 1 (max +5)" — the cast's bonusValue.
  const extra = Math.min(5, Math.max(0, Math.trunc(Number(ctx.warpMods?.bonusValue ?? 0) || 0)));
  const lines = [];
  for (const r of ctx.saveResults ?? []) {
    const target = await targetOf(r);
    if (!target) continue;
    if (!isUndead(target)) { lines.push(line(`${target.name} is not undead — the essence passes through it.`)); continue; }
    const d = lower(r.degree);
    if (["heroic", "critical"].includes(d)) { lines.push(line(`${target.name}: no damage (Critical).`)); continue; }
    const token = tokenOf(target);
    await helpers().rollWeaponDamage(caster, weapon, { preset: { targetToken: token, damageType: "essence", glancing: d === "success", critical: false, note: `Necromantic Oath — basic Fortitude: ${d}` } });
    if (extra) await helpers().applyTypedDamage(target, { amount: d === "success" ? Math.floor(extra / 2) : extra, type: "essence", sourceName: "Necromantic Oath (warped)" });
    lines.push(line(`${target.name}: ${d} — ${d === "success" ? "half" : "full"} weapon damage as essence${extra ? `, +${d === "success" ? Math.floor(extra / 2) : extra} from the warp` : ""}.`));
  }
  lines.push(line("<em>A Failure's extra critical dice from the save margin are the GM's to add.</em>"));
  await postCard(caster, "Necromantic Oath", lines);
}

async function speakWithSoul(ctx) {
  const { line } = helpers();
  const soul = (ctx.saveResults ?? [])[0];
  const resisted = soul && ["heroic", "critical", "success"].includes(lower(soul.degree));
  await whisperGM("Speak with Soul", [
    line(`${ctx.actor.name} communes with a soul for 10 minutes${soul ? ` — its Will save: <strong>${soul.degree}</strong>${resisted ? " (it resists the spell)" : ""}` : ""}.`),
    line("The soul speaks any language it knew and may converse freely; it is not undead and is not compelled to speak or to tell the truth. It knows what it knew in life, more only if it kept awareness after death."),
    line("<em>Requires the soul's place of death or its presence (a receptacle, an intelligent item…).</em>")
  ], ctx.actor);
}

async function undeathSense(ctx) {
  for (const target of targetedActors()) await graveSenseSurvey(target);
}

export async function onSpellSettled(ctx) {
  if (!ctx?.cast || !ctx.actor?.isOwner) return;
  const name = lower(ctx.spell?.name);
  if (name === "death eater") await deathEater(ctx);
  else if (name === "grave sight") await graveSight(ctx);
  else if (name === "necromantic oath") await necromanticOath(ctx);
  else if (name === "speak with soul") await speakWithSoul(ctx);
  else if (name === "undeath sense") await undeathSense(ctx);
}

/** A feat that works without a Use: its hint is registered as a passive automation. */
const passive = (hint) => ({ passive: hint });

export const HALFLING_AUTOMATIONS = {
  "Hearthbound Courage": passive("Offered as the Reaction when an ally within 30 feet fails a save against a fear effect: +2 circumstance waits on their next save against it (within a minute)."),
  "A Place at the Table": aPlaceAtTheTable
};

export function registerHalflingAndSpells(api, moduleId) {
  api.registerCheckReaction?.("pof-hearthbound-courage", HEARTHBOUND_REACTION, moduleId);
}
