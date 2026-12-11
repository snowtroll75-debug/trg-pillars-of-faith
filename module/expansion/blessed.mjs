/**
 * BLESSED BY THE GODS — the nine class feats (eight in V1.2, and Grace
 * Unbound from the insertion document, Graham's answer of 23 Nov 2026).
 *
 * The archetype is the Core Rulebook's (it grants Lay On Hands). Every feat
 * carries the "Blessed by the Gods" trait — V1.2 prints the short "BLESSED"
 * on the trait line; the core's class-feat picker gates on the archetype's
 * full name — so only an owner of the archetype is offered them.
 *
 * WHERE EACH LANDS
 *   Sacred Conduit   a Focus METAMAGIC option on every Healing-trait cast
 *                    (TRG Prime 3.684.0's registerMetamagic): the Warp?
 *                    dialog offers the three benefits; +1d4 per 2 PP joins
 *                    the heal itself (`healDice`), the other two land on the
 *                    targets once the cast settles.
 *   Restoring Grace  a REQUIRED metamagic on every Healing-trait cast: 2 PP
 *                    paid, a free 2-PP warp, and the Casting DC lowered by
 *                    the 3 those 2 PP would add (1.5 per PP) — "warp the
 *                    spell by 2 PP and do not increase the DC". Restoration's
 *                    second casting a day is a 0-PP warp on Restoration.
 *   Shield of Resolve, Zealot's Gift, Revival Echo
 *                    read Lay On Hands' heal (`trgPrimeSpellHealed`).
 *   Beacon of Restoration
 *                    the feat's Use casts the caster's own Lay On Hands with
 *                    its healing replaced by the chosen effect.
 *   Intercessor's Hand, Burdenbearer's Vow, Grace Unbound
 *                    offered to the reactor as the condition lands (a GM-side
 *                    watcher on condition changes, through the core's
 *                    askReactor).
 */
import { SYSTEM_ID, EXP, helpers, lower, levelOf, now, ownedNamed, owns, traitList, timed, tokenOf, sameSide, feetBetween, whisperGM, isRelayGM } from "./common.mjs";
import { spendReaction, spendUse, firstTarget } from "../automations.mjs";

const isHealing = (ctx) => traitList(ctx?.spell?.system?.traits ?? ctx?.traits).includes("healing");
const isLayOnHands = (spell) => lower(spell?.name).startsWith("lay on hands");

/* ================================================================== */
/* Metamagic: Sacred Conduit and Restoring Grace                        */
/* ================================================================== */

/** Sacred Conduit's +1d4 per 2 PP of the spell cast. Pure. */
export function conduitHealDice(castPP) {
  const n = Math.floor(Math.max(0, Math.trunc(Number(castPP) || 0)) / 2);
  return n ? `${n}d4` : "";
}

/** The Casting DC 2 PP of warping adds — Casting DC is 10 + 1.5 × PP (rounded down). Pure. */
export function restoringGraceDcOffset(totalPP) {
  const t = Math.max(2, Math.trunc(Number(totalPP) || 0));
  return Math.floor(1.5 * t) - Math.floor(1.5 * (t - 2));
}

const conduitTargets = new Map();

export const BLESSED_METAMAGIC = {
  "pof-sacred-conduit": {
    feat: "Sacred Conduit",
    label: "Sacred Conduit",
    hint: "One benefit for this Healing spell (Focus)",
    focus: true,
    needsSpell: true,
    scope: { innate: true, item: false },
    choices: [
      { value: "save", label: "+2 circumstance to the target's next saving throw within 1 minute" },
      { value: "dr", label: "+1 DR for 1 minute" },
      { value: "heal", label: "+1d4 HP per 2 PP of the spell" }
    ],
    applies: (ctx) => isHealing(ctx),
    apply(ctx) {
      conduitTargets.set(ctx.actor?.id, { choice: ctx.choice, targets: Array.from(ctx.targets ?? []).map((t) => t?.actor ?? t).filter(Boolean) });
      if (ctx.choice === "heal") {
        const dice = conduitHealDice(ctx.castPP);
        return dice ? { mods: { healDice: dice }, lines: [`Sacred Conduit: +${dice} healing.`] } : { lines: ["Sacred Conduit: a 1-PP spell gains no die (1d4 per 2 PP)."] };
      }
      return { lines: [ctx.choice === "save" ? "Sacred Conduit: +2 circumstance to the next saving throw." : "Sacred Conduit: +1 DR for 1 minute."] };
    },
    async after(ctx) {
      const held = conduitTargets.get(ctx.actor?.id);
      conduitTargets.delete(ctx.actor?.id);
      if (!held || held.choice === "heal" || !ctx.cast) return null;
      const targets = held.targets.length ? held.targets : [ctx.actor];
      const lines = [];
      for (const target of targets) {
        if (held.choice === "save") {
          await (await import("./common.mjs")).queuePending(target, { value: 2, type: "circumstance", label: "Sacred Conduit", scope: "The next saving throw made within one minute", oneShot: true, checkTypes: ["save"], turns: 10 });
          lines.push(`${target.name}: +2 circumstance queued for the next saving throw (within one minute).`);
        } else {
          await helpers().createEffectsOn(target, [{ name: "Sacred Conduit (+1 DR)", img: "modules/trg-pillars-of-faith/assets/expansion/sacred-conduit.svg", duration: timed(60), changes: [{ key: "system.combat.dr.other", mode: 0, value: "1", priority: 20 }], flags: { [SYSTEM_ID]: { [EXP]: { sacredConduit: true } } } }]);
          lines.push(`${target.name}: +1 DR for 1 minute.`);
        }
      }
      return { lines };
    }
  },
  "pof-restoring-grace": {
    feat: "Restoring Grace",
    label: "Restoring Grace",
    hint: "Warped by 2 PP with no increase to the DC — applied for you when the spell has one 2-PP warp; tick it here when it has several",
    required: true,
    needsSpell: true,
    ppCost: 2,
    scope: { innate: true, item: false },
    applies: (ctx) => isHealing(ctx) && !ctx.cantrip,
    async apply(ctx) {
      const dcDelta = -restoringGraceDcOffset(ctx.castPP);
      const plan = restoringGraceWarp(ctx.spell?.system?.warps ?? [], ctx.spell?.system?.area ?? "", ctx.casterLevel ?? null, await warpTools());
      // 0.13.1 (live test, 23 November 2026): the 2 PP were paid and no warp
      // was applied unless the caster also ticked one — "automatically warp"
      // now applies the spell's own 2-PP warp when there is only one to take.
      if (plan.kind === "auto") return { mods: plan.mods, dcDelta, lines: [`Restoring Grace: warped by 2 PP automatically — ${plan.text} — with no increase to the Casting DC.`] };
      if (plan.kind === "choose") return { freeWarpPP: 2, dcDelta, lines: ["Restoring Grace: this spell has more than one 2-PP warp, so the one ticked in this dialog is the one Restoring Grace pays for (no further PP, no Casting DC)."] };
      return { discount: { pp: 2, floor: 0 }, dcDelta, lines: ["Restoring Grace: this spell has no warp of 2 PP or less, so nothing is warped and its 2 PP are not charged."] };
    }
  }
};

async function warpTools() {
  try {
    const { scaleDice, warpMaxTimes } = await import("/systems/trg-prime/module/magic/spell-warp.mjs");
    return { scaleDice, warpMaxTimes };
  } catch (_err) { return {}; }
}

/**
 * Restoring Grace's warp (0.13.1). Pure, with the core's warp tools passed
 * in. One warp option of 2 PP or less: applied automatically, repeated to
 * fill the 2 PP where the spell allows a repeat (a 1-PP option twice). More
 * than one: the caster picks it in the Warp? dialog. None: nothing to warp.
 * @returns {{kind: "auto"|"choose"|"none", mods?: object, text?: string}}
 */
export function restoringGraceWarp(warps = [], areaText = "", casterLevel = null, { scaleDice = null, warpMaxTimes = null } = {}) {
  const fit = (Array.isArray(warps) ? warps : []).filter((w) => Number(w?.ppCost) > 0 && Number(w.ppCost) <= 2);
  if (fit.length > 1) return { kind: "choose" };
  if (!fit.length) return { kind: "none" };
  const w = fit[0];
  const cost = Number(w.ppCost);
  const max = typeof warpMaxTimes === "function" ? Number(warpMaxTimes(w, areaText, casterLevel)) : 1;
  const times = Math.max(1, Math.min(Math.floor(2 / cost), Number.isFinite(max) && max > 0 ? max : Math.floor(2 / cost)));
  const mods = {};
  for (const [k, v] of Object.entries(w.mods ?? {})) {
    if (/dice$/i.test(k) && typeof v === "string") mods[k] = times > 1 && typeof scaleDice === "function" ? scaleDice(v, times) : v;
    else if (typeof v === "number") mods[k] = v * times;
    else mods[k] = v;
  }
  return { kind: "auto", mods, text: `${times > 1 ? `${times} × ` : ""}${String(w.text ?? "").trim()}` };
}

/** Restoring Grace's second Restoration of the day (a warp on Restoration). */
export const BLESSED_WARPS = {
  "Restoring Grace": [{ match: { name: "Restoration" }, warp: { ppCost: 0, text: "Restoring Grace: cast Restoration upon this target an additional time today", mods: { ignoreDailyLimit: true, once: true } } }]
};

/* ================================================================== */
/* Lay On Hands' riders                                                 */
/* ================================================================== */

/** Lay On Hands' dice at a PP: 1d10, +1d10 per +2 PP warp. Pure. */
export function layOnHandsDice(pp) {
  const p = Math.max(1, Math.trunc(Number(pp) || 1));
  return 1 + Math.floor((p - 1) / 2);
}

/**
 * Shield of Resolve: "+1 luck bonus to DB and saving throws for 1 minute. If
 * the target was below half HP, they also gain an additional +1 per die of HP
 * healed." Pure: the total luck bonus. (EQ-7: read as the bonus growing by
 * one per die.)
 */
export function shieldOfResolveBonus({ hpBefore, hpMax, dice }) {
  const below = Number(hpBefore) < Number(hpMax) / 2;
  return 1 + (below ? Math.max(0, Math.trunc(Number(dice) || 0)) : 0);
}

/** Zealot's Gift: +1, or +2 when the target shares the caster's divine aspect or an alignment trait. Pure. */
export function zealotBonus(casterAspects = [], targetAspects = [], casterAligned = [], targetAligned = []) {
  const a = new Set(casterAspects.map(lower).filter(Boolean));
  const b = new Set(casterAligned.map(lower).filter(Boolean));
  const shared = targetAspects.map(lower).some((x) => a.has(x)) || targetAligned.map(lower).some((x) => b.has(x));
  return shared ? 2 : 1;
}

const ALIGNMENTS = ["good", "evil", "law", "lawful", "chaos", "chaotic"];
const aspectsOf = (actor) => Array.from(actor?.items ?? []).filter((i) => ["divine-aspect", "aspect"].includes(i.type) || i.flags?.[SYSTEM_ID]?.divineAspect).map((i) => i.name);
const alignedOf = (actor) => traitList(actor?.system?.details?.traits).filter((t) => ALIGNMENTS.includes(t));

export async function onSpellHealed({ caster, target, spell, healed, ppSpent }) {
  // The hook fires on the casting client only (Hooks.callAll there).
  if (!caster?.isOwner || !target || !isLayOnHands(spell)) return;
  const { line, postCard } = helpers();
  const lines = [];
  const hpNow = Number(target.system?.resources?.hp?.value ?? 0);
  const hpMax = Number(target.system?.resources?.hp?.max ?? 0);
  const hpBefore = Math.max(0, hpNow - Math.max(0, Number(healed) || 0));
  if (owns(caster, "Shield of Resolve")) {
    const value = shieldOfResolveBonus({ hpBefore, hpMax, dice: layOnHandsDice(ppSpent) });
    // "If Lay on Hands is used again, it replaces the original bonus."
    const old = Array.from(target.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.shieldOfResolve).map((e) => e.id);
    const { deleteEffectsOn } = await import("./common.mjs");
    if (old.length) await deleteEffectsOn(target, old);
    await helpers().createEffectsOn(target, [{
      name: `Shield of Resolve (+${value} luck)`, img: "modules/trg-pillars-of-faith/assets/expansion/shield-of-resolve.svg", duration: timed(60),
      changes: ["defence", "saves.fortitude", "saves.reflex", "saves.will"].map((slot) => ({ key: `system.combat.${slot}.luck`, mode: 0, value: String(value), priority: 20 })),
      flags: { [SYSTEM_ID]: { [EXP]: { shieldOfResolve: true } } }
    }]);
    lines.push(line(`<strong>Shield of Resolve</strong>: ${target.name} gains a +${value} luck bonus to DB and saving throws for 1 minute${value > 1 ? " (below half HP: +1 per die healed)" : ""}.`));
  }
  if (owns(caster, "Zealot's Gift")) {
    const value = zealotBonus(aspectsOf(caster), aspectsOf(target), alignedOf(caster), alignedOf(target));
    const rows = [
      { kind: "modifier", value, type: "luck", label: "Zealot's Gift", scope: "Your next melee attack roll", auto: true, when: { checkTypes: ["attack"], attackModes: ["melee"] } },
      { kind: "modifier", value, type: "luck", label: "Zealot's Gift", scope: "That attack's damage", auto: true, when: { checkTypes: ["damage"] } }
    ];
    const old = Array.from(target.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.zealotsGift).map((e) => e.id);
    const { deleteEffectsOn } = await import("./common.mjs");
    if (old.length) await deleteEffectsOn(target, old);
    await helpers().createEffectsOn(target, [{
      name: `Zealot's Gift (+${value} luck)`, img: "modules/trg-pillars-of-faith/assets/expansion/zealots-gift.svg", duration: timed(60),
      flags: { [SYSTEM_ID]: { conditionals: rows, [EXP]: { zealotsGift: true } } }
    }]);
    lines.push(line(`<strong>Zealot's Gift</strong>: +${value} luck to ${target.name}'s next melee attack roll and its damage${value === 2 ? " (shared divine aspect or alignment)" : ""}.`));
  }
  if (owns(caster, "Revival Echo")) {
    await helpers().createEffectsOn(target, [{
      name: "Revival Echo", img: "modules/trg-pillars-of-faith/assets/expansion/revival-echo.svg", duration: timed(60),
      flags: { [SYSTEM_ID]: { [EXP]: { revivalEcho: { by: caster.uuid, until: now() + 60 } } } }
    }]);
    lines.push(line(`<strong>Revival Echo</strong>: for the next minute, if ${target.name} drops to 0 HP you may answer with your Reaction.`));
  }
  if (lines.length) await postCard(caster, "Lay On Hands — blessings", lines);
}

/** Zealot's Gift is spent on the next attack: cleared once the Strike resolves. */
export async function onStrikeResolved({ attacker }) {
  if (!attacker?.isOwner) return;
  const gifts = Array.from(attacker.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.zealotsGift).map((e) => e.id);
  if (gifts.length) await attacker.deleteEmbeddedDocuments("ActiveEffect", gifts);
}

/* ================================================================== */
/* Revival Echo — "when you would fall"                                 */
/* ================================================================== */

function revivalMark(actor) {
  return Array.from(actor?.effects ?? []).map((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.revivalEcho).find((m) => m && now() <= Number(m.until)) ?? null;
}

export const REVIVAL_ECHO_OFFER = {
  async applies({ actor }) {
    const mark = revivalMark(actor);
    if (!mark) return false;
    const caster = await fromUuid(mark.by).catch(() => null);
    const feat = ownedNamed(caster, "Revival Echo");
    return Boolean(feat) && helpers().itemUsesRemaining(feat) > 0;
  },
  async offer({ actor }) {
    const mark = revivalMark(actor);
    const caster = mark ? await fromUuid(mark.by).catch(() => null) : null;
    if (!caster) return null;
    const { answer, result } = await helpers().askReactor(caster, {
      title: "Revival Echo",
      content: `<p><strong>${actor.name}</strong>, whom you touched with Lay on Hands, is being reduced to 0 HP.</p><p><strong>Revival Echo</strong> (Reaction, Focus): they stay at <strong>1 HP</strong> and never gain the Dying condition. A critical's injury still stands.</p>`,
      step: "pof-exp-pay-focus-reaction", data: { name: "Revival Echo" }
    });
    if (!answer || answer === "no" || result !== true) return null;
    if (actor.isOwner) {
      await actor.update({ "system.resources.hp.value": Math.max(1, Number(actor.system?.resources?.hp?.value ?? 0)) });
      if (actor.getConditionValue?.("dying")) await actor.toggleStatusEffect("dying", { active: false });
    }
    const old = Array.from(actor.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.revivalEcho).map((e) => e.id);
    if (old.length && actor.isOwner) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    return { lines: [`<p style="margin:2px 0"><strong>Revival Echo</strong>: ${caster.name}'s blessing holds ${actor.name} at 1 HP.</p>`] };
  }
};

/** The reactor's own client pays: its Reaction and the feat's Focus use. */
export async function payFocusReaction(actor, _answer, data) {
  const item = ownedNamed(actor, data?.name);
  if (!item) return false;
  if (helpers().itemUsesMax(item) !== null && helpers().itemUsesRemaining(item) <= 0) { ui.notifications.warn(`${data.name}: no Focus use left — Refocus restores it.`); return false; }
  if (!(await spendReaction(actor, data.name))) return false;
  if (!(await spendUse(item, data.name))) return false;
  return true;
}

/* ================================================================== */
/* Intercessor's Hand, Burdenbearer's Vow, Grace Unbound                */
/* ================================================================== */

export const INTERCESSOR_CONDITIONS = Object.freeze({ dazed: 2, weakened: 2, injured: 1 });
export const GRACE_UNBOUND_CONDITIONS = Object.freeze(["blinded", "deafened", "fatigued", "slowed", "stunned"]);
const WATCHED = [...Object.keys(INTERCESSOR_CONDITIONS), ...GRACE_UNBOUND_CONDITIONS];

/** Which watched conditions rose, between two snapshots `{key: value}`. Pure. */
export function risenConditions(before = {}, after = {}) {
  return WATCHED.filter((k) => Number(after[k] ?? 0) > Number(before[k] ?? 0));
}

const snapshots = new Map();
function snapshot(actor) {
  return Object.fromEntries(WATCHED.map((k) => [k, Number(actor.getConditionValue?.(k) ?? (actor.hasCondition?.(k) ? 1 : 0)) || 0]));
}

/** Seed the last look for every creature on the scene, so the first change is seen as a change. */
export function seedConditionSnapshots() {
  if (!isRelayGM()) return;
  for (const token of Array.from(canvas?.tokens?.placeables ?? [])) if (token.actor) snapshots.set(token.actor.uuid, snapshot(token.actor));
}

/**
 * A token placed after the scene loaded (0.13.2, live test; restored in
 * 0.13.4, its source having been lost): seed its look as it arrives, or the
 * first condition it gains is only recorded, never offered. Burdenbearer's
 * Vow on the Blessed's own Deafened was missed this way.
 */
export function seedConditionSnapshot(tokenDoc) {
  if (!isRelayGM()) return;
  const actor = tokenDoc?.actor;
  if (actor && !snapshots.has(actor.uuid)) snapshots.set(actor.uuid, snapshot(actor));
}

/** GM side: compare a creature's watched conditions with the last look, and offer the reactions. */
export async function onConditionsChanged(actor) {
  if (!isRelayGM() || actor?.documentName !== "Actor") return;
  const key = actor.uuid;
  const after = snapshot(actor);
  const before = snapshots.get(key);
  snapshots.set(key, after);
  if (!before) return;
  const risen = risenConditions(before, after);
  if (!risen.length) return;
  const victimToken = tokenOf(actor);
  if (!victimToken) return;
  for (const token of Array.from(canvas?.tokens?.placeables ?? [])) {
    const reactor = token.actor;
    if (!reactor || !sameSide(reactor, actor)) continue;
    const self = reactor.uuid === actor.uuid;
    const feet = self ? 0 : await feetBetween(reactor, actor);
    if (feet === null || feet > 30) continue;
    for (const condition of risen) {
      if (INTERCESSOR_CONDITIONS[condition] !== undefined) await offerIntercessor(reactor, actor, condition, self);
      if (GRACE_UNBOUND_CONDITIONS.includes(condition)) await offerGraceUnbound(reactor, actor, condition, self);
    }
  }
}

async function offerIntercessor(reactor, victim, condition, self) {
  const feat = ownedNamed(reactor, "Intercessor's Hand");
  if (!feat || helpers().itemUsesRemaining(feat) <= 0) return;
  if (self && !owns(reactor, "Burdenbearer's Vow")) return;
  const by = INTERCESSOR_CONDITIONS[condition];
  const { answer, result } = await helpers().askReactor(reactor, {
    title: "Intercessor's Hand",
    content: `<p>${self ? "You" : `<strong>${victim.name}</strong> (within 30 feet)`} ${self ? "gain" : "gains"} or worsen${self ? "" : "s"} <strong>${condition[0].toUpperCase() + condition.slice(1)}</strong>.</p><p><strong>Intercessor's Hand</strong> (Reaction, Focus): lower it by ${by}. <em>You must be aware that the condition was suffered.</em>${self ? " (Burdenbearer's Vow)" : ""}</p>`,
    step: "pof-exp-pay-focus-reaction", data: { name: "Intercessor's Hand" }
  });
  if (!answer || answer === "no" || result !== true) return;
  const { reduceCondition } = await import("../relay.mjs");
  await reduceCondition(victim, condition, by);
  const { line, postCard } = helpers();
  await postCard(reactor, "Intercessor's Hand", [line(`${victim.name}'s ${condition} is lowered by ${by}.`), line("<em>Focus use spent — Refocus restores it.</em>")]);
}

/** "Counter the triggering condition using your Specialist spell casting bonus": the higher of magical ability + level and Spellcraft. Pure. */
export function specialistCastingBonus({ ability = 0, level = 1, spellcraft = 0 } = {}) {
  return Math.max(Math.trunc(Number(ability) || 0) + Math.trunc(Number(level) || 0), Math.trunc(Number(spellcraft) || 0));
}

async function offerGraceUnbound(reactor, victim, condition, self) {
  const feat = ownedNamed(reactor, "Grace Unbound");
  if (!feat || helpers().itemUsesRemaining(feat) <= 0) return;
  if (self && !owns(reactor, "Burdenbearer's Vow")) return;
  const { answer, result } = await helpers().askReactor(reactor, {
    title: "Grace Unbound",
    content: `<p>${self ? "You gain" : `<strong>${victim.name}</strong> (within 30 feet) gains`} <strong>${condition[0].toUpperCase() + condition.slice(1)}</strong>.</p><p><strong>Grace Unbound</strong> (Reaction, Focus): attempt to counter it with your Specialist spell casting bonus. <em>You must be aware that the condition was suffered.</em></p>`,
    step: "pof-exp-grace-unbound", data: { name: "Grace Unbound", victim: victim.uuid, condition }
  });
  if (!answer || answer === "no" || result !== true) return;
}

/** Grace Unbound's roll, on the reactor's client; the GM rules the counter. */
export async function graceUnboundStep(actor, answer, data) {
  if (!(await payFocusReaction(actor, answer, data))) return false;
  const magic = actor.system?.magic ?? {};
  const ability = Number(actor.system?.attributes?.[magic.castingAbility]?.total ?? 0);
  const bonus = specialistCastingBonus({ ability, level: levelOf(actor), spellcraft: Number(magic.spellcraft?.total ?? 0) });
  const roll = await new Roll(`1d20 + ${bonus}`).evaluate();
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Grace Unbound — counter ${data.condition} (Specialist casting bonus +${bonus})` });
  const victim = await fromUuid(data.victim).catch(() => null);
  const { line } = helpers();
  await whisperGM("Grace Unbound", [
    line(`${actor.name} counters <strong>${data.condition}</strong> on ${victim?.name ?? "the ally"}: <strong>${roll.total}</strong> against the DC of the effect that caused it.`),
    `<p style="margin:2px 0"><button type="button" class="gold-button small-button" data-pof-exp="graceUnbound" data-target="${data.victim}" data-condition="${data.condition}">Countered — end ${data.condition}</button></p>`
  ], actor);
  return true;
}

/** The GM's button. */
export function registerBlessedButtons() {
  Hooks.on("renderChatMessageHTML", (_message, html) => {
    for (const button of html.querySelectorAll?.('[data-pof-exp="graceUnbound"]') ?? []) {
      button.addEventListener("click", async () => {
        if (!game.user?.isGM) return;
        const target = await fromUuid(button.dataset.target).catch(() => null);
        const actor = target?.documentName === "Actor" ? target : target?.actor;
        if (!actor) return;
        await actor.toggleStatusEffect(button.dataset.condition, { active: false });
        button.disabled = true;
        ui.notifications.info(`Grace Unbound: ${actor.name}'s ${button.dataset.condition} ends.`);
      });
    }
  });
}

/* ================================================================== */
/* Beacon of Restoration                                                 */
/* ================================================================== */

/** The effect rows Beacon of Restoration puts in place of the HP heal. Pure. */
export function beaconRows(mode, warps = 0) {
  const dice = 1 + Math.max(0, Math.trunc(Number(warps) || 0));
  if (mode === "restoration") return [{ kind: "conditionRelief", label: "Beacon of Restoration (Restoration)", target: "targets", condition: "fatigued", amount: 1, oncePerDay: "restoration", choices: ["fatigued", "dazed", "weakened", "injured"] }];
  if (mode === "bleeding") return [{ kind: "conditionRelief", label: "Beacon of Restoration (stops bleeding, as Cure)", target: "targets", condition: "bleeding", amount: dice }];
  if (mode === "disease") return [{ kind: "counteractAffliction", target: "targets", afflictionTypes: ["disease"], label: "Beacon of Restoration (Remove Disease)" }];
  if (mode === "allies") return [{ kind: "heal", target: "allies", formula: `floor((${dice}d10)/2)` }];
  return [];
}

const beaconOfRestoration = {
  hint: "Cast your Lay On Hands as a Restoration, a bleed-stopping Cure, a Remove Disease, or a half-strength heal for every ally within 30 feet.",
  async use(actor) {
    const { chooseFromList, enterText } = helpers();
    const loh = Array.from(actor.items ?? []).find((i) => i.type === "spell" && isLayOnHands(i));
    if (!loh) { ui.notifications.warn("Beacon of Restoration: Lay On Hands is not on your spells table."); return; }
    const mode = await chooseFromList("Beacon of Restoration", "Lay on Hands acts as", [
      ["restoration", "A Restoration spell"], ["bleeding", "A Cure that stops bleeding"], ["disease", "A Remove Disease spell"], ["allies", "Heal every ally within 30 feet of half the usual amount"]
    ]);
    if (!mode) return;
    let warps = 0;
    if (mode === "allies" || mode === "bleeding") {
      const raw = await enterText("Beacon of Restoration", "+2 PP warps (each +1d10 healing, or 1 more point of bleeding)", "0", "0");
      warps = Math.max(0, Math.trunc(Number(raw) || 0));
    }
    const data = loh.toObject();
    delete data._id;
    data.system.effects = beaconRows(mode, warps);
    data.system.warps = [];
    data.system.ppCost = Number(loh.system?.ppCost ?? 1) + 2 * warps;
    if (mode === "allies") { data.system.area = "30-foot emanation"; data.system.areaTargeting = "allies"; data.system.range = ""; data.system.targets = "allies within 30 feet"; }
    data.name = `${loh.name} (Beacon of Restoration)`;
    foundry.utils.setProperty(data, `flags.${SYSTEM_ID}.${EXP}.beacon`, mode);
    const temp = new Item.implementation(data, { parent: actor });
    await helpers().castSpell(actor, temp, {});
  }
};

/** A feat that works without a Use: its hint is registered as a passive automation. */
const passive = (hint) => ({ passive: hint });

export const BLESSED_AUTOMATIONS = {
  "Beacon of Restoration": beaconOfRestoration,
  "Sacred Conduit": passive("Offered in the Warp? dialog of every Healing spell you cast (Focus): +2 circumstance to the next save, +1 DR for 1 minute, or +1d4 HP per 2 PP."),
  "Restoring Grace": passive("Every Healing spell you cast is warped by 2 PP with no increase to its Casting DC (applied in the Warp? dialog). Restoration's Warp? dialog offers a second casting on the same target today."),
  "Shield of Resolve": passive("Works automatically: your Lay On Hands gives its target +1 luck to DB and saves for 1 minute (+1 per die healed when they were below half HP); a new casting replaces it."),
  "Zealot's Gift": passive("Works automatically: your Lay On Hands gives +1 luck (+2 with a shared divine aspect or alignment trait) to the target's next melee attack and its damage."),
  "Revival Echo": passive("Works automatically: within a minute of your Lay On Hands, the creature's fall to 0 HP is offered to you as a Reaction (Focus) — it stays at 1 HP, never Dying."),
  "Intercessor's Hand": passive("Offered as the Reaction (Focus) when an ally within 30 feet gains or worsens Dazed, Weakened or Injured: Dazed or Weakened −2, Injured −1."),
  "Burdenbearer's Vow": passive("Works automatically: Intercessor's Hand (and Grace Unbound) are offered for your own conditions too."),
  "Grace Unbound": passive("Offered as the Reaction (Focus) when an ally within 30 feet gains Blinded, Deafened, Fatigued, Slowed or Stunned: your Specialist casting bonus is rolled to counter it, and the GM ends the condition if it succeeds.")
};

export function registerBlessed(api, moduleId) {
  for (const [key, spec] of Object.entries(BLESSED_METAMAGIC)) api.registerMetamagic?.(key, spec, moduleId);
  for (const [name, entries] of Object.entries(BLESSED_WARPS)) api.registerSpellWarps?.(name, entries, moduleId);
  api.registerUnconsciousOffer?.("pof-revival-echo", REVIVAL_ECHO_OFFER, moduleId);
  api.registerReactionStep?.("pof-exp-pay-focus-reaction", payFocusReaction, moduleId);
  api.registerReactionStep?.("pof-exp-grace-unbound", graceUnboundStep, moduleId);
}
