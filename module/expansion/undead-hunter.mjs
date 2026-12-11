/**
 * UNDEAD HUNTER — the archetype's Grave Sense and its nine class feats
 * (Pillars of Faith V1.2, Chapter 5).
 *
 * GRAVE SENSE IS A SENSE, NOT A REVEAL. It sits on the senses line as a
 * tertiary olfactory sense (TRG Prime's sense framework), and what it tells
 * is the GM's: its Use whispers the GM the undead on the scene, with the
 * Deception-against-Perception contest a hiding undead rolls and the day of
 * immunity a success buys. Nothing here targets, reveals or un-hides a
 * creature for the players — "you can't pinpoint their location".
 *
 * The feats ride the core's rails: Strikes through `rollWeaponAttack`
 * (Bone-Splinter Strike, No Escape from Dawn) and the Strike-resolved hook;
 * a save bonus offered to the ally's save (`registerCheckReaction`, Standing
 * Between); a regeneration or Fast Healing switched off by an effect
 * suppressor (Salt and Iron); a teleport refused by a cast refusal (No
 * Escape from Dawn); temporary immunity on the core's own record.
 */
import { SYSTEM_ID, EXP, helpers, lower, levelOf, now, ownedNamed, owns, traitList, timed, turnClock, tokenOf, sameSide, feetBetween, whisperGM, isUndead, isIncorporeal, targetedActors, setCoreFlag, lowerHp, isRelayGM } from "./common.mjs";
import { spendAP, spendReaction, spendUse, firstTarget } from "../automations.mjs";

const CORE = "/systems/trg-prime/module";
const PASSED = ["heroic", "critical", "success"];

/* ================================================================== */
/* Grave Sense                                                          */
/* ================================================================== */

export const GRAVE_SENSE = Object.freeze({
  category: "tertiary", modality: "olfactory", name: "Grave Sense",
  finds: "the presence of undead (a vague, cloying sense — not their location)"
});
/** "temporarily immune to your Grave Sense for 1 day". */
export const GRAVE_SENSE_IMMUNITY = 86400;
export const graveSenseKey = (hunter) => `graveSense:${String(hunter?.uuid ?? "").replaceAll(".", "_")}`;

/** Does this actor have Grave Sense now (the ability, or Undeath Sense's loan)? */
export function hasGraveSense(actor) {
  if (owns(actor, "Grave Sense")) return true;
  return Array.from(actor?.effects ?? []).some((e) => !e.disabled && (e.flags?.[SYSTEM_ID]?.[EXP]?.graveSense || /undeath sense/i.test(e.name ?? "")));
}

/** The GM's survey: every undead on the scene, by distance, and the contest a hiding one rolls. */
export async function graveSenseSurvey(hunter) {
  const { line } = helpers();
  const me = tokenOf(hunter);
  const rows = [];
  for (const token of Array.from(canvas?.tokens?.placeables ?? [])) {
    const a = token.actor;
    if (!a || a.uuid === hunter.uuid || !isUndead(a)) continue;
    const feet = me ? Number(await helpers().distanceBetween(me, token)) : null;
    const immune = await helpers().temporaryImmunityRefusal(a, graveSenseKey(hunter));
    rows.push({ a, token, feet, immune });
  }
  rows.sort((x, y) => (x.feet ?? 1e9) - (y.feet ?? 1e9));
  const perceptionDC = Number(hunter.system?.skills?.perception?.dc ?? (10 + Number(hunter.system?.skills?.perception?.total ?? 0)));
  const lines = [line(`<strong>${hunter.name}</strong>'s Grave Sense — what is in proximity is yours to judge (the sense may not come at once, and never gives a location). Perception DC ${perceptionDC}.`)];
  if (!rows.length) lines.push(line("No undead on this scene."));
  for (const r of rows) {
    lines.push(line(`${r.a.name}${Number.isFinite(r.feet) ? ` — ${Math.round(r.feet)} ft` : ""}${r.immune ? " — <em>immune (succeeded at Deception within the day)</em>" : ""}`
      + (r.immune ? "" : ` <button type="button" class="gold-button small-button" data-pof-exp="graveSenseHide" data-hunter="${hunter.uuid}" data-undead="${r.token.document?.uuid ?? r.a.uuid}" data-dc="${perceptionDC}">It hides (Deception)</button>`)));
  }
  lines.push(`<p style="margin:2px 0"><button type="button" class="gold-button small-button" data-pof-exp="graveSenseTell" data-hunter="${hunter.uuid}">Tell ${hunter.name}: undead are near</button></p>`);
  await whisperGM("Grave Sense", lines, hunter);
}

const graveSense = {
  hint: "A vague sense of undead nearby — never their location. Use asks the GM what you sense (they roll a hiding undead's Deception against your Perception DC).",
  async use(actor) {
    const { line, postCard } = helpers();
    await graveSenseSurvey(actor);
    await postCard(actor, "Grave Sense", [line("You attend to the cloying sense of the dead. The GM tells you what you sense.")]);
  }
};

/* ================================================================== */
/* Death-Pattern Reader                                                 */
/* ================================================================== */

export const DEATH_PATTERN_CHOICES = Object.freeze([
  ["defences", "One of its weaknesses, resistances or immunities"],
  ["control", "Whether it acts independently or under an external supernatural control effect"],
  ["return", "Whether it can regenerate, rejuvenate or return after destruction"]
]);

/** What the sheet already knows for each choice — the GM confirms it. Pure on plain data. */
export function deathPatternFacts(creature, { controlledBy = [] } = {}) {
  const combat = creature?.system?.combat ?? {};
  const list = (v) => traitList(v);
  const returns = Array.from(creature?.items ?? []).map((i) => i.name).filter((n) => /regenerat|rejuvenat|fast heal|return|phylactery/i.test(n ?? ""));
  return {
    defences: { weaknesses: list(combat.weaknesses), resistances: list(combat.resistances), immunities: list(combat.immunities) },
    control: controlledBy.length ? `under control (${controlledBy.join(", ")})` : "no control recorded on any sheet",
    return: returns.length ? returns.join(", ") : "nothing on its sheet"
  };
}

async function controllersOf(creature) {
  const out = [];
  const uuid = String(creature?.uuid ?? "");
  const tokenId = String(creature?.token?.id ?? "");
  for (const controller of Array.from(game.actors ?? [])) {
    const entries = Array.from(controller.getFlag?.(SYSTEM_ID, "controlled") ?? []);
    if (entries.some((e) => String(e?.handle?.actorUuid ?? "") === uuid || (tokenId && String(e?.handle?.tokenId ?? "") === tokenId))) out.push(controller.name);
  }
  return out;
}

/** After a successful Recall Knowledge (Religion or Undead Lore) on an undead. */
export async function onRecallKnowledge({ actor, action, degree, targetActor, invokedSkillKey }) {
  if (!actor?.isOwner || action?.key !== "recallKnowledge" || !PASSED.includes(lower(degree))) return;
  if (!targetActor || !isUndead(targetActor) || !owns(actor, "Death-Pattern Reader")) return;
  const skill = lower(invokedSkillKey);
  if (skill && !(skill === "religion" || /undead/.test(skill))) return;
  const { line, postCard, chooseFromList, addPendingModifier } = helpers();
  const pick = await chooseFromList("Death-Pattern Reader", `One more thing about ${targetActor.name}`, DEATH_PATTERN_CHOICES);
  if (pick) {
    const facts = deathPatternFacts(targetActor, { controlledBy: await controllersOf(targetActor) });
    const shown = pick === "defences"
      ? `weaknesses: ${facts.defences.weaknesses.join(", ") || "none on its sheet"}; resistances: ${facts.defences.resistances.join(", ") || "none"}; immunities: ${facts.defences.immunities.join(", ") || "none"}`
      : facts[pick];
    await whisperGM("Death-Pattern Reader", [line(`${actor.name} asks about <strong>${targetActor.name}</strong>: ${DEATH_PATTERN_CHOICES.find(([k]) => k === pick)[1]}.`), line(`From its sheet: ${shown}.`), line("<em>Give one relevant piece; if none applies, say so.</em>")], actor);
  }
  await addPendingModifier(actor, { value: 2, type: "circumstance", label: "Death-Pattern Reader", scope: `Your next Survival check to Track ${targetActor.name} within 24 hours`, oneShot: true, actions: ["track"] });
  await postCard(actor, "Death-Pattern Reader", [line(`${pick ? "The GM tells you one more thing. " : ""}+2 circumstance is queued for your next Track of ${targetActor.name} (within 24 hours).`)]);
}

/* ================================================================== */
/* Salt and Iron                                                        */
/* ================================================================== */

export const SALT_AND_IRON_SECONDS = 3600;
/** A big lockout added to the Codex regeneration's damage tally, and taken off again. */
export const REGEN_LOCKOUT = 100000;

const saltAndIron = {
  hint: "10 minutes: prepare one melee weapon or 10 pieces of ammunition (1 hour, one at a time). The first Strike that hits an undead with it: Fortitude against your Level DC, or its Fast Healing or Regeneration is suppressed until your next turn.",
  async use(actor) {
    const { line, postCard, chooseFromList } = helpers();
    const options = Array.from(actor.items ?? []).filter((i) => (i.type === "weapon" && !/ranged|thrown/i.test(String(i.system?.attackMode ?? ""))) || i.type === "ammunition" || /ammunition/i.test(String(i.system?.traits ?? "")));
    if (!options.length) { ui.notifications.warn("Salt and Iron: no melee weapon or ammunition on the sheet."); return; }
    const id = await chooseFromList("Salt and Iron", "Prepare", options.map((o) => [o.id, `${o.name}${o.type === "weapon" ? "" : " (10 pieces)"}`]));
    const item = options.find((o) => o.id === id);
    if (!item) return;
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Salt and Iron" }, content: "<p>Requirements: a weapon, ordinary salt, iron filings and suitable oil or another binding medium. Do you have them, and 10 minutes?</p>", rejectClose: false });
    if (!ok) return;
    for (const other of Array.from(actor.items ?? []).filter((i) => i.flags?.[SYSTEM_ID]?.[EXP]?.saltIron)) await other.update({ [`flags.${SYSTEM_ID}.${EXP}.-=saltIron`]: null });
    await item.update({ [`flags.${SYSTEM_ID}.${EXP}.saltIron`]: { until: now() + SALT_AND_IRON_SECONDS } });
    await postCard(actor, "Salt and Iron", [line(`<strong>${item.name}</strong> is prepared for 1 hour, or until it hits an undead.`), line("<em>It does not bypass immunities, stop ordinary magical healing, or prevent a rejuvenation.</em>")]);
  }
};

function preparedFor(actor, weapon) {
  const live = (i) => Number(i?.flags?.[SYSTEM_ID]?.[EXP]?.saltIron?.until) > now();
  if (weapon && live(weapon)) return weapon;
  // A ranged Strike spends the prepared ammunition when it is on the sheet.
  const ranged = weapon && /ranged|thrown|bow|crossbow|sling/i.test(`${weapon.system?.attackMode ?? ""} ${weapon.system?.group ?? ""}`);
  if (ranged) return Array.from(actor.items ?? []).find((i) => i.id !== weapon?.id && live(i) && (i.type === "ammunition" || /ammunition/i.test(String(i.system?.traits ?? "")))) ?? null;
  return null;
}

async function saltAndIronLands(attacker, target, prepared) {
  const { line, postCard } = helpers();
  await prepared.update({ [`flags.${SYSTEM_ID}.${EXP}.-=saltIron`]: null });
  const dc = helpers().levelDC(levelOf(attacker));
  const check = await helpers().rollCheck({ actor: target, type: "save", subject: "fortitude", label: "Salt and Iron", subtitle: `Fortitude against ${attacker.name}'s Level DC ${dc}`, dc });
  const degree = lower(check?.outcome?.degree?.key);
  if (PASSED.includes(degree)) {
    await postCard(attacker, "Salt and Iron", [line(`${target.name} resists — its regenerative abilities are unaffected. The preparation is spent.`)]);
    return;
  }
  const clock = turnClock("untilStartOfNextTurn", attacker);
  const lockout = REGEN_LOCKOUT;
  await helpers().createEffectsOn(target, [{
    name: "Salt and Iron (regeneration suppressed)", img: "modules/trg-pillars-of-faith/assets/expansion/salt-and-iron.svg",
    duration: clock.duration, flags: { [SYSTEM_ID]: { ...clock.flags, [EXP]: { saltIron: { by: attacker.uuid, lockout } } } }
  }]);
  // The Codex's own Regeneration rail: its damage tally reads past the lockout.
  const tally = Number(target.getFlag?.(SYSTEM_ID, "damageSinceTurn") ?? 0) || 0;
  await setCoreFlag(target, "damageSinceTurn", tally + lockout);
  await postCard(attacker, "Salt and Iron", [line(`${target.name}'s Fast Healing and Regeneration are <strong>suppressed</strong> until the beginning of your next turn.`)]);
}

/** Salt and Iron's suppression: any Fast Healing or Regeneration effect on a creature carrying it. */
export function saltAndIronSuppresses(effect) {
  const actor = effect?.parent;
  if (actor?.documentName !== "Actor") return false;
  const flags = effect.flags?.[SYSTEM_ID] ?? {};
  if (!(Number(flags.fastHealing) > 0 || Number(flags.regeneration) > 0)) return false;
  return Array.from(actor.effects ?? []).some((e) => e !== effect && !e.disabled && e.flags?.[SYSTEM_ID]?.[EXP]?.saltIron);
}

/** When the suppression ends, the lockout comes off the Codex tally (GM). */
export async function onSaltAndIronEnded(effect) {
  const mark = effect?.flags?.[SYSTEM_ID]?.[EXP]?.saltIron;
  const actor = effect?.parent;
  if (!mark || !isRelayGM() || actor?.documentName !== "Actor") return;
  const tally = Number(actor.getFlag?.(SYSTEM_ID, "damageSinceTurn") ?? 0) || 0;
  if (tally >= Number(mark.lockout)) await actor.setFlag(SYSTEM_ID, "damageSinceTurn", tally - Number(mark.lockout));
}

/* ================================================================== */
/* Strikes: Bone-Splinter Strike and No Escape from Dawn                */
/* ================================================================== */

const STRIKE_FLAG = `${EXP}.pendingStrike`;

async function strikeWith(actor, kind, { melee = true } = {}) {
  const { chooseFromList } = helpers();
  const weapons = Array.from(actor.items ?? []).filter((i) => i.type === "weapon" && i.system?.equipped !== false && (!melee || !/ranged/i.test(String(i.system?.attackMode ?? ""))));
  if (!weapons.length) { ui.notifications.warn(`${kind}: no ${melee ? "melee " : ""}weapon equipped.`); return false; }
  const id = weapons.length === 1 ? weapons[0].id : await chooseFromList(kind, "The weapon", weapons.map((w) => [w.id, w.name]));
  const weapon = weapons.find((w) => w.id === id);
  if (!weapon) return false;
  await actor.setFlag(SYSTEM_ID, STRIKE_FLAG, { kind, at: now() });
  await helpers().rollWeaponAttack(actor, weapon, { apPaid: true });
  return true;
}

const boneSplinterStrike = {
  hint: "2 AP: a melee Strike against a corporeal undead — a hit slows it 5 feet (10 and no Step on a critical) until your next turn.",
  async use(actor) {
    const target = firstTarget();
    if (!target) { ui.notifications.warn("Bone-Splinter Strike: target a corporeal undead."); return; }
    if (!isUndead(target) || isIncorporeal(target)) { ui.notifications.warn(`Bone-Splinter Strike: ${target.name} is not a corporeal undead.`); return; }
    if (!(await spendAP(actor, "Bone-Splinter Strike", 2))) return;
    await strikeWith(actor, "Bone-Splinter Strike");
  }
};

const noEscapeFromDawn = {
  hint: "2 AP (Focus): a Strike against an undead — on a hit it makes a Fortitude save against your Level DC or loses its supernatural escapes.",
  async use(actor, item) {
    const target = firstTarget();
    if (!target || !isUndead(target)) { ui.notifications.warn("No Escape from Dawn: target an undead creature."); return; }
    if (helpers().itemUsesRemaining(item) <= 0) { ui.notifications.warn("No Escape from Dawn: no Focus use left — Refocus restores it."); return; }
    if (!(await spendAP(actor, "No Escape from Dawn", 2))) return;
    if (!(await spendUse(item, "No Escape from Dawn"))) return;
    await strikeWith(actor, "No Escape from Dawn", { melee: false });
  }
};

/** Bone-Splinter Strike's slow. Pure: the effect for a hit or a critical. */
export function boneSplinterEffect(critical) {
  const feet = critical ? 10 : 5;
  return {
    name: `Bone-Splinter Strike (−${feet} ft${critical ? ", no Step" : ""})`,
    changes: [{ key: "system.combat.movement.land.other", mode: 0, value: String(-feet), priority: 20 }],
    noStep: Boolean(critical)
  };
}

/** No Escape from Dawn's ladder. Pure. */
export function noEscapeOutcome(degree) {
  const d = lower(degree);
  if (["heroic", "critical", "success"].includes(d)) return null;
  if (d === "partial") return { clock: "untilStartOfNextTurn", teleport: true, phase: false, text: "It cannot teleport until the beginning of your next turn." };
  if (d === "failure") return { clock: "untilEndOfItsNextTurn", teleport: true, phase: true, text: "Until the end of its next turn it cannot teleport, change between corporeal and incorporeal states, or move through solid objects using a supernatural ability." };
  return { clock: "minute", teleport: true, phase: true, repeat: true, text: "As Failure, for 1 minute — it attempts another Fortitude save at the end of each of its turns, ending the effect on a Success or better." };
}

export async function onStrikeResolved({ attacker, target, weapon, hits, critical }) {
  if (!attacker?.isOwner || !target) return;
  const pending = attacker.getFlag?.(SYSTEM_ID, STRIKE_FLAG);
  const { line, postCard } = helpers();
  if (pending && now() - Number(pending.at) <= 12) {
    await attacker.unsetFlag(SYSTEM_ID, STRIKE_FLAG);
    if (pending.kind === "Bone-Splinter Strike" && hits) {
      const fx = boneSplinterEffect(Boolean(critical));
      const old = Array.from(target.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.boneSplinter).map((e) => e.id);
      const { deleteEffectsOn } = await import("./common.mjs");
      if (old.length) await deleteEffectsOn(target, old);
      const clock = turnClock("untilStartOfNextTurn", attacker);
      await helpers().createEffectsOn(target, [{ name: fx.name, img: "modules/trg-pillars-of-faith/assets/expansion/bone-splinter.svg", duration: clock.duration, changes: fx.changes, flags: { [SYSTEM_ID]: { ...clock.flags, [EXP]: { boneSplinter: { noStep: fx.noStep } } } } }]);
      await postCard(attacker, "Bone-Splinter Strike", [line(`${target.name}'s Speed is reduced by ${critical ? 10 : 5} feet${critical ? " and it cannot Step" : ""} until the beginning of your next turn.`)]);
    }
    if (pending.kind === "No Escape from Dawn" && hits) {
      const dc = helpers().levelDC(levelOf(attacker));
      const check = await helpers().rollCheck({ actor: target, type: "save", subject: "fortitude", label: "No Escape from Dawn", subtitle: `Fortitude against ${attacker.name}'s Level DC ${dc}`, dc });
      const out = noEscapeOutcome(check?.outcome?.degree?.key);
      if (out) {
        let clock;
        if (out.clock === "untilStartOfNextTurn") clock = turnClock("untilStartOfNextTurn", attacker);
        else if (out.clock === "untilEndOfItsNextTurn") clock = turnClock("untilEndOfNextTurn", target);
        else clock = { flags: {}, duration: timed(60) };
        await helpers().createEffectsOn(target, [{ name: "No Escape from Dawn", img: "modules/trg-pillars-of-faith/assets/expansion/no-escape.svg", duration: clock.duration, flags: { [SYSTEM_ID]: { ...clock.flags, [EXP]: { noEscape: { teleport: out.teleport, phase: out.phase, repeat: Boolean(out.repeat), dc, by: attacker.uuid } } } } }]);
      }
      await postCard(attacker, "No Escape from Dawn", [line(out ? out.text : `${target.name} is unaffected.`), line("<em>It does not force an incorporeal creature to become corporeal, suppress its resistances or stop ordinary movement; a transport it does not activate itself is the GM's.</em>")]);
    }
  }
  // Salt and Iron: the first hit on an undead with the prepared weapon or ammunition.
  if (hits && isUndead(target)) {
    const prepared = preparedFor(attacker, weapon);
    if (prepared) await saltAndIronLands(attacker, target, prepared);
  }
}

/** No Escape from Dawn: a teleport refused while the effect holds. */
export async function noEscapeCastRefusal({ actor, spell }) {
  const traits = traitList(spell?.system?.traits);
  if (!traits.includes("teleportation") && !traits.includes("teleport")) return null;
  const mark = Array.from(actor?.effects ?? []).find((e) => !e.disabled && e.flags?.[SYSTEM_ID]?.[EXP]?.noEscape?.teleport);
  return mark ? `${actor.name} cannot teleport — No Escape from Dawn.` : null;
}

/** The Fumble's repeated save, at the end of each of its turns. */
export async function onTurnEnded({ actor }) {
  if (!actor?.isOwner) return;
  for (const effect of Array.from(actor.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.noEscape?.repeat)) {
    const { dc } = effect.flags[SYSTEM_ID][EXP].noEscape;
    const check = await helpers().rollCheck({ actor, type: "save", subject: "fortitude", label: "No Escape from Dawn — repeated save", dc });
    if (PASSED.includes(lower(check?.outcome?.degree?.key))) await effect.delete();
  }
}

/* ================================================================== */
/* Standing Between                                                     */
/* ================================================================== */

export const STANDING_BETWEEN_TRAITS = Object.freeze(["fear", "possession", "soul"]);

/** Does this save qualify? Pure: by its traits, the source's undead-ness the reactor judges when unknown. */
export function standingBetweenApplies(traits, sourceIsUndead) {
  const t = traitList(traits);
  const named = t.length === 0 || STANDING_BETWEEN_TRAITS.some((x) => t.includes(x)) || t.some((x) => /soul.?drain/.test(x));
  return named && sourceIsUndead !== false;
}

export const UNDEAD_HUNTER_CHECK_REACTION = {
  async before(ctx) {
    if (lower(ctx?.type) !== "save" || !ctx.actor) return null;
    let source = null;
    if (ctx.sourceUuid) source = await fromUuid(ctx.sourceUuid).catch(() => null);
    const sourceActor = source?.documentName === "Actor" ? source : source?.actor ?? source?.parent ?? null;
    const sourceUndead = sourceActor ? isUndead(sourceActor) : null;
    if (!standingBetweenApplies(ctx.traits, sourceUndead)) return null;
    for (const token of Array.from(canvas?.tokens?.placeables ?? [])) {
      const reactor = token.actor;
      if (!reactor || reactor.uuid === ctx.actor.uuid || !owns(reactor, "Standing Between")) continue;
      if (!sameSide(reactor, ctx.actor)) continue;
      const feet = await feetBetween(reactor, ctx.actor);
      if (feet === null || feet > 30) continue;
      if (game.combat?.started && Number(reactor.system?.resources?.reactions?.value ?? 0) <= 0) continue;
      const { answer, result } = await helpers().askReactor(reactor, {
        title: "Standing Between",
        content: `<p><strong>${ctx.actor.name}</strong> (within 30 feet) must save${ctx.label ? ` — ${ctx.label}` : ""}.</p><p><strong>Standing Between</strong> (Reaction): +2 circumstance to the save — if it is against a fear, possession or Soul Drain effect from an <strong>undead</strong>${sourceUndead === null ? " (the source is not on the roll: judge it)" : ""}, you can see them, and they can hear and understand you.</p>`,
        step: "pof-exp-pay-reaction", data: { name: "Standing Between" }
      });
      if (answer && answer !== "no" && result === true) return { modifiers: [{ label: "Standing Between", value: 2, type: "circumstance" }], line: `<strong>Standing Between</strong>: ${reactor.name} warns ${ctx.actor.name} (+2 circumstance).` };
    }
    return null;
  }
};

export async function payReaction(actor, _answer, data) {
  return spendReaction(actor, data?.name ?? "Reaction");
}

/* ================================================================== */
/* Sunder the Leash, Unmask the Dead, Starve the Dead                   */
/* ================================================================== */

/** Sunder the Leash's ladder. Pure. */
export function sunderOutcome(degree) {
  const d = lower(degree);
  if (["heroic", "critical"].includes(d)) return { blocked: true, block: true, text: "The undead cannot carry out the triggering command, and cannot receive another command from the same controller until the end of its next turn." };
  if (d === "success") return { blocked: true, block: false, text: "The triggering command is disrupted — the undead cannot carry it out this turn." };
  if (d === "partial") return { blocked: false, block: false, text: "The command is briefly weakened, but the undead continues to obey normally." };
  return { blocked: false, block: false, text: "The command is unaffected." };
}

async function controllerOf(creature) {
  const uuid = String(creature?.uuid ?? "");
  const tokenId = String(creature?.token?.id ?? "");
  for (const controller of Array.from(game.actors ?? [])) {
    for (const e of Array.from(controller.getFlag?.(SYSTEM_ID, "controlled") ?? [])) {
      if (String(e?.handle?.actorUuid ?? "") === uuid || (tokenId && String(e?.handle?.tokenId ?? "") === tokenId)) return controller;
    }
  }
  return null;
}

const sunderTheLeash = {
  hint: "Reaction (Focus): when an undead within 30 feet receives a command through magical control, Religion against its controller's Level DC disrupts it.",
  async use(actor, item) {
    const { line, postCard, enterText } = helpers();
    const target = firstTarget();
    if (!target || !isUndead(target)) { ui.notifications.warn("Sunder the Leash: target the commanded undead."); return; }
    if (helpers().itemUsesRemaining(item) <= 0) { ui.notifications.warn("Sunder the Leash: no Focus use left — Refocus restores it."); return; }
    let controller = await controllerOf(target);
    let level = controller ? levelOf(controller) : null;
    if (!level) {
      const raw = await enterText("Sunder the Leash", `The controlling creature's level (no controller is recorded for ${target.name})`, "", "");
      level = Math.trunc(Number(raw));
      if (!Number.isFinite(level) || level < 0) return;
    }
    if (!(await spendReaction(actor, "Sunder the Leash"))) return;
    if (!(await spendUse(item, "Sunder the Leash"))) return;
    const dc = helpers().levelDC(level);
    const check = await helpers().rollCheck({ actor, type: "skill", subject: "religion", label: "Sunder the Leash", subtitle: `Religion against ${controller?.name ?? "the controller"}'s Level DC ${dc}`, dc, traits: ["concentrate", "warding"] });
    const out = sunderOutcome(check?.outcome?.degree?.key);
    if (out.block && controller) {
      const clock = turnClock("untilEndOfNextTurn", target);
      await helpers().createEffectsOn(target, [{ name: `Leash sundered (${controller.name})`, img: "modules/trg-pillars-of-faith/assets/expansion/sunder-leash.svg", duration: clock.duration, flags: { [SYSTEM_ID]: { ...clock.flags, [EXP]: { leashBlocked: controller.uuid } } } }]);
    }
    await postCard(actor, "Sunder the Leash", [line(out.text), line("<em>The control itself does not end, nothing passes to you, and an intelligent undead may still act on its own.</em>")]);
  }
};

const unmaskTheDead = {
  hint: "1 AP (concentrate): when Grave Sense tells of an undead within 30 feet, a Search (Perception) check against its Stealth or Deception DC — the GM tells you what it reveals.",
  async use(actor) {
    const { line, postCard } = helpers();
    if (!hasGraveSense(actor)) { ui.notifications.warn("Unmask the Dead needs Grave Sense."); return; }
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Unmask the Dead" }, content: "<p>Requirements: your Grave Sense indicates the presence of an undead creature within 30 feet.</p>", rejectClose: false });
    if (!ok) return;
    if (!(await spendAP(actor, "Unmask the Dead", 1))) return;
    const check = await helpers().rollCheck({ actor, type: "skill", subject: "perception", label: "Unmask the Dead (Search)", actionKey: "search", traits: ["concentrate", "investigation"], rollMode: "gmroll" });
    const total = Number(check?.outcome?.total ?? check?.total ?? 0);
    const { resolveDegree } = await import(`${CORE}/dice/resolution.mjs`);
    const me = tokenOf(actor);
    const rows = [];
    for (const token of Array.from(canvas?.tokens?.placeables ?? [])) {
      const a = token.actor;
      if (!a || !isUndead(a) || !me) continue;
      const feet = Number(await helpers().distanceBetween(me, token));
      if (!(feet <= 30)) continue;
      const stealth = Number(a.system?.skills?.stealth?.dc ?? 10 + Number(a.system?.skills?.stealth?.total ?? 0));
      const deception = Number(a.system?.skills?.deception?.dc ?? 10 + Number(a.system?.skills?.deception?.total ?? 0));
      const dc = Math.max(stealth, deception);
      rows.push(line(`${a.name} (${Math.round(feet)} ft): DC ${dc} (Stealth ${stealth}, Deception ${deception}) → <strong>${resolveDegree(total - dc).label}</strong>`));
    }
    await whisperGM("Unmask the Dead", [
      line(`${actor.name}'s Search: <strong>${total}</strong>.`), ...(rows.length ? rows : [line("No undead within 30 feet of their token.")]),
      line("Critical: its exact location and that it is undead (hidden or invisible, it stays so — they know its space). Success: its direction and a 10-foot area. Partial: its direction only. Failure: nothing beyond Grave Sense."),
      line("<em>No barrier that blocks Grave Sense is pierced, no invisible creature revealed, and nothing becomes targetable that could not already be.</em>")
    ], actor);
    await postCard(actor, "Unmask the Dead", [line("You concentrate on the disturbance. The GM tells you what you learn.")]);
  }
};

/** Starve the Dead's ladder: how much of the HP regained is kept. Pure. */
export function starveKept(degree, amount) {
  const d = lower(degree);
  const n = Math.max(0, Math.trunc(Number(amount) || 0));
  if (["heroic", "critical", "success"].includes(d)) return 0;
  if (d === "partial") return Math.floor(n / 2);
  return n;
}

const starveTheDead = {
  hint: "Reaction: when an undead within 30 feet regains HP by damaging a living creature, Religion against its Fortitude DC denies or halves it.",
  async use(actor) {
    const { line, postCard, enterText } = helpers();
    const target = firstTarget();
    if (!target || !isUndead(target)) { ui.notifications.warn("Starve the Dead: target the feeding undead."); return; }
    const raw = await enterText("Starve the Dead", `HP ${target.name} regains from the damage it dealt`, "", "");
    const amount = Math.max(0, Math.trunc(Number(raw) || 0));
    if (!amount) return;
    if (!(await spendReaction(actor, "Starve the Dead"))) return;
    const fort = target.system?.combat?.saves?.fortitude ?? {};
    const dc = Number(fort.dc ?? (10 + Number(fort.total ?? 0)));
    const check = await helpers().rollCheck({ actor, type: "skill", subject: "religion", label: "Starve the Dead", subtitle: `Religion against ${target.name}'s Fortitude DC ${dc}`, dc, traits: ["concentrate", "warding"] });
    const degree = lower(check?.outcome?.degree?.key);
    const kept = starveKept(degree, amount);
    // The HP has usually landed already: what is denied comes back off.
    if (amount - kept > 0) await lowerHp(target, amount - kept);
    if (["heroic", "critical"].includes(degree)) {
      const clock = turnClock("untilEndOfNextTurn", target);
      await helpers().createEffectsOn(target, [{ name: "Starved (cannot feed)", img: "modules/trg-pillars-of-faith/assets/expansion/starve-dead.svg", duration: clock.duration, flags: { [SYSTEM_ID]: { ...clock.flags, [EXP]: { starved: true } } } }]);
    }
    await postCard(actor, "Starve the Dead", [
      line(kept === amount ? "It regains its HP normally." : kept ? `It regains only <strong>${kept}</strong> of the ${amount} HP.` : `It gains <strong>no HP</strong> from the attack${["heroic", "critical"].includes(degree) ? ", and cannot regain HP through the same ability until the end of its next turn" : ""}.`),
      line("<em>The victim's damage stands; unrelated Fast Healing, Regeneration and others' healing are untouched.</em>")
    ]);
  }
};

/** A feat that works without a Use: its hint is registered as a passive automation. */
const passive = (hint) => ({ passive: hint });

export const UNDEAD_HUNTER_AUTOMATIONS = {
  "Grave Sense": graveSense,
  "Death-Pattern Reader": passive("Works automatically: after a successful Religion or Undead Lore Recall Knowledge on an undead you choose one more thing to learn (the GM answers from its sheet), and +2 circumstance waits on your next Track of it."),
  "Unhallowed Pursuit": passive("+2 circumstance is offered on Survival checks to Track undead; you may follow grave-dust, displaced soil and decay, and corporeal undead across hard surfaces while some evidence remains."),
  "Salt and Iron": saltAndIron,
  "Bone-Splinter Strike": boneSplinterStrike,
  "Standing Between": passive("Offered as the Reaction when an ally within 30 feet must save against a fear, possession or Soul Drain effect from an undead: +2 circumstance to that save."),
  "Sunder the Leash": sunderTheLeash,
  "Unmask the Dead": unmaskTheDead,
  "Starve the Dead": starveTheDead,
  "No Escape from Dawn": noEscapeFromDawn
};

/** The GM's buttons on the Grave Sense card. */
export function registerUndeadHunterButtons() {
  Hooks.on("renderChatMessageHTML", (_message, html) => {
    for (const button of html.querySelectorAll?.('[data-pof-exp="graveSenseHide"]') ?? []) {
      button.addEventListener("click", async () => {
        if (!game.user?.isGM) return;
        const hunter = await fromUuid(button.dataset.hunter).catch(() => null);
        const doc = await fromUuid(button.dataset.undead).catch(() => null);
        const undead = doc?.documentName === "Actor" ? doc : doc?.actor;
        if (!hunter || !undead) return;
        const dc = Number(button.dataset.dc);
        const check = await helpers().rollCheck({ actor: undead, type: "skill", subject: "deception", label: "Hide from Grave Sense", subtitle: `Deception against ${hunter.name}'s Perception DC ${dc}`, dc, rollMode: "gmroll" });
        if (PASSED.includes(lower(check?.outcome?.degree?.key))) {
          await helpers().grantTemporaryImmunity(undead, graveSenseKey(hunter), GRAVE_SENSE_IMMUNITY);
          ui.notifications.info(`${undead.name} hides its presence — immune to ${hunter.name}'s Grave Sense for 1 day.`);
        }
        button.disabled = true;
      });
    }
    for (const button of html.querySelectorAll?.('[data-pof-exp="graveSenseTell"]') ?? []) {
      button.addEventListener("click", async () => {
        if (!game.user?.isGM) return;
        const hunter = await fromUuid(button.dataset.hunter).catch(() => null);
        if (!hunter) return;
        const owners = Array.from(game.users ?? []).filter((u) => !u.isGM && hunter.testUserPermission?.(u, "OWNER")).map((u) => u.id);
        await ChatMessage.create({ whisper: [...owners, game.user.id], speaker: ChatMessage.getSpeaker({ actor: hunter }), content: `<div class="trg-prime trg-check-card"><p style="margin:2px 0"><strong>Grave Sense</strong>: a cloying, rotting wrongness — undead are near. You cannot tell where.</p></div>` });
        button.disabled = true;
      });
    }
  });
}

export function registerUndeadHunter(api, moduleId) {
  api.registerReactionStep?.("pof-exp-pay-reaction", payReaction, moduleId);
  api.registerCheckReaction?.("pof-undead-hunter", UNDEAD_HUNTER_CHECK_REACTION, moduleId);
  api.registerCastRefusal?.("pof-no-escape-from-dawn", noEscapeCastRefusal, moduleId);
  api.registerEffectSuppressor?.("pof-salt-and-iron", saltAndIronSuppresses, moduleId);
  // Undead Hunter specialist spells: open only to an owner of the archetype.
  api.registerSpecialistAccess?.("pof-undead-hunter-spells", (actor, spell) => lower(spell?.system?.specialistClass) === "undead hunter" && owns(actor, "Undead Hunter"), moduleId);
}
