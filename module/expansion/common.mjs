/**
 * Shared plumbing for the V1.2 expansion (0.13.0): the Alchemist, Blessed by
 * the Gods and Medic class feats, the Undead Hunter and Undead Liege
 * archetypes, the two Halfling feats and the six Undead Hunter specialist
 * spells.
 *
 * Everything here goes through TRG Prime's own rails: the turn clocks the
 * core sweeps (`endsAtTurnStartOf` / `endsAtTurnEndOf`, 3.707.1/3.707.2), the
 * GM relay for a creature this client does not own, the core's temporary
 * immunity record and its pending-modifier queue. Pure parts are exported
 * for the harness; Foundry is touched only inside async functions.
 */
import { SYSTEM_ID, FEAT_SOURCE_FLAG, helpers } from "../automations.mjs";
import { MODULE_ID, SOCKET } from "../relay.mjs";

export { SYSTEM_ID, FEAT_SOURCE_FLAG, helpers, MODULE_ID };

/** The module's own flag scope for expansion state on actors and items. */
export const EXP = "pofExpansion";

export const lower = (v) => String(v ?? "").trim().toLowerCase();
export const levelOf = (actor) => Math.max(1, Math.trunc(Number(actor?.system?.identity?.level ?? 1)) || 1);
export const ranksOf = (actor, skill) => Math.max(0, Math.trunc(Number(actor?.system?.skills?.[skill]?.ranks ?? 0)) || 0);
export const traitList = (traits) => (Array.isArray(traits) ? traits : String(traits ?? "").split(/[,;]/)).map(lower).filter(Boolean);
export const now = () => Number(globalThis.game?.time?.worldTime ?? 0);

/** An owned feat or ability by name (case-insensitive). */
export function ownedNamed(actor, name) {
  const wanted = lower(name);
  return Array.from(actor?.items ?? []).find((i) => (i.type === "feat" || i.type === "ability") && lower(i.name) === wanted) ?? null;
}
export const owns = (actor, name) => Boolean(ownedNamed(actor, name));

/** The degree ladder, best to worst — the five TRG degrees plus Heroic and Blunder. */
export const LADDER = Object.freeze(["heroic", "critical", "success", "partial", "failure", "fumble", "blunder"]);

/**
 * Move a degree by `steps` (positive = better, negative = worse). Pure.
 * "Treat its result as one degree higher/worse"; `floor`/`ceiling` clamp it
 * (Iron Command: "This cannot reduce a result below Fumble").
 */
export function shiftDegree(degree, steps, { floor = "blunder", ceiling = "heroic" } = {}) {
  const at = LADDER.indexOf(lower(degree));
  const n = Math.trunc(Number(steps) || 0);
  if (at < 0 || !n) return lower(degree);
  const lo = LADDER.indexOf(floor) < 0 ? LADDER.length - 1 : LADDER.indexOf(floor);
  const hi = LADDER.indexOf(ceiling) < 0 ? 0 : LADDER.indexOf(ceiling);
  // Worse is a higher index. A degree already past the limit stays where it is.
  if (n < 0) return LADDER[at >= lo ? at : Math.min(at - n, lo)];
  return LADDER[at <= hi ? at : Math.max(at - n, hi)];
}

/* ------------------------------------------------------------------ */
/* Turn clocks                                                          */
/* ------------------------------------------------------------------ */

/** The combat's turn key, as the core names it (`round:combatantId`). */
function currentTurnKey() {
  const combat = globalThis.game?.combat;
  if (!combat?.started) return "";
  return `${Math.trunc(Number(combat.round) || 0)}:${String(combat.combatant?.id ?? "")}`;
}

/**
 * Effect flags and a world-time backstop for a printed duration, on the
 * core's own clocks. `who` is the actor whose turn it is measured against
 * ("your" turn = the user of the ability; "its" turn = the target).
 *
 *   untilStartOfNextTurn  ends at the start of `who`'s next turn (3.707.1)
 *   untilEndOfNextTurn    ends at the end of `who`'s next turn (3.707.2)
 *   untilEndOfThisTurn    ends as the turn now in progress ends
 *
 * Out of combat the backstop alone ends it (a round is 6 seconds).
 */
export function turnClock(kind, who) {
  const uuid = String(who?.uuid ?? "");
  const inCombat = Boolean(globalThis.game?.combat?.started);
  const flags = {};
  let seconds = 6;
  if (kind === "untilStartOfNextTurn") {
    if (inCombat && uuid) flags.endsAtTurnStartOf = uuid;
    seconds = 12;
  } else if (kind === "untilEndOfNextTurn") {
    if (inCombat && uuid) flags.endsAtTurnEndOf = { of: uuid, castTurn: currentTurnKey() };
    seconds = 18;
  } else if (kind === "untilEndOfThisTurn") {
    // The core passes over the turn named in `castTurn`; naming none makes
    // the turn now in progress the one it ends with.
    if (inCombat && uuid) flags.endsAtTurnEndOf = { of: uuid, castTurn: "-" };
    seconds = 6;
  }
  return { flags, duration: { seconds, startTime: now() } };
}

/** A timed duration in seconds (1 minute = 60), with rounds for the combat tracker. */
export function timed(seconds) {
  const s = Math.max(1, Math.trunc(Number(seconds) || 0));
  return { seconds: s, rounds: Math.ceil(s / 6), startTime: now() };
}

/* ------------------------------------------------------------------ */
/* Writes to creatures this client may not own                          */
/* ------------------------------------------------------------------ */

export const EXP_RELAY = "expansion";

function emit(payload) {
  globalThis.game?.socket?.emit?.(SOCKET, { action: EXP_RELAY, ...payload });
}

/** Delete effects (by id) from an actor, through the GM when it is not ours. */
export async function deleteEffectsOn(actor, ids) {
  const list = (ids ?? []).filter(Boolean);
  if (!actor || !list.length) return;
  if (actor.isOwner) {
    const present = list.filter((id) => actor.effects?.get?.(id));
    if (present.length) await actor.deleteEmbeddedDocuments("ActiveEffect", present);
    return;
  }
  emit({ op: "deleteEffects", targetUuid: actor.uuid, ids: list });
}

/** Set (or with `value === null`, unset) one of our flags on an actor, through the GM when needed. */
export async function setExpFlag(actor, key, value) {
  if (!actor) return;
  if (actor.isOwner) {
    if (value === null) await actor.unsetFlag(SYSTEM_ID, `${EXP}.${key}`);
    else await actor.setFlag(SYSTEM_ID, `${EXP}.${key}`, value);
    return;
  }
  emit({ op: "setFlag", targetUuid: actor.uuid, key, value });
}

/** Queue a pending modifier on a creature, through the GM when this client does not own it. */
export async function queuePending(actor, entry) {
  if (!actor) return;
  if (actor.isOwner) { await helpers().addPendingModifier(actor, entry); return; }
  emit({ op: "pending", targetUuid: actor.uuid, entry });
}

/** Set one of the SYSTEM's flags on an actor (the core's own record), through the GM when needed. */
export async function setCoreFlag(actor, key, value) {
  if (!actor) return;
  if (actor.isOwner) { await actor.setFlag(SYSTEM_ID, key, value); return; }
  emit({ op: "setCoreFlag", targetUuid: actor.uuid, key, value });
}

/** Lower a creature's current HP by `amount` (no damage, no defences): Starve the Dead's undoing. */
export async function lowerHp(actor, amount) {
  const n = Math.max(0, Math.trunc(Number(amount) || 0));
  if (!actor || !n) return;
  if (actor.isOwner) {
    const hp = Number(actor.system?.resources?.hp?.value ?? 0);
    await actor.update({ "system.resources.hp.value": Math.max(0, hp - n) });
    return;
  }
  emit({ op: "lowerHp", targetUuid: actor.uuid, amount: n });
}

/** Release an entry from ANOTHER controller's register (Grave Command taking a creature over). */
export async function releaseFromController(controller, entryId, reason = "released") {
  if (!controller || !entryId) return;
  if (controller.isOwner) {
    const { releaseControlled } = await import("/systems/trg-prime/module/magic/control-register-workflow.mjs");
    await releaseControlled(controller, entryId, { reason });
    return;
  }
  emit({ op: "releaseControl", targetUuid: controller.uuid, entryId, reason });
}

/** Whether this client is the one GM that carries relayed writes out. */
export function isRelayGM() {
  const user = globalThis.game?.user;
  if (!user?.isGM) return false;
  const active = globalThis.game.users?.activeGM ?? globalThis.game.users?.find?.((u) => u.isGM && u.active);
  return !active || active.id === user.id;
}

/** The GM's side of the expansion's relayed writes. */
export async function handleExpansionRelay(data, { resolve = (uuid) => fromUuid(uuid) } = {}) {
  if (data?.action !== EXP_RELAY || !isRelayGM()) return false;
  const doc = await Promise.resolve(resolve(data.targetUuid)).catch(() => null);
  const actor = doc?.documentName === "Actor" ? doc : doc?.actor;
  if (!actor) return false;
  if (data.op === "deleteEffects") {
    const present = (data.ids ?? []).filter((id) => actor.effects?.get?.(id));
    if (present.length) await actor.deleteEmbeddedDocuments("ActiveEffect", present);
  } else if (data.op === "setFlag") {
    if (data.value === null) await actor.unsetFlag(SYSTEM_ID, `${EXP}.${data.key}`);
    else await actor.setFlag(SYSTEM_ID, `${EXP}.${data.key}`, data.value);
  } else if (data.op === "pending") {
    await helpers().addPendingModifier(actor, data.entry ?? {});
  } else if (data.op === "setCoreFlag") {
    if (!["temporaryImmunity", "damageSinceTurn"].includes(String(data.key))) return false;
    await actor.setFlag(SYSTEM_ID, String(data.key), data.value);
  } else if (data.op === "lowerHp") {
    const hp = Number(actor.system?.resources?.hp?.value ?? 0);
    await actor.update({ "system.resources.hp.value": Math.max(0, hp - Math.max(0, Math.trunc(Number(data.amount) || 0))) });
  } else if (data.op === "releaseControl") {
    const { releaseControlled } = await import("/systems/trg-prime/module/magic/control-register-workflow.mjs");
    await releaseControlled(actor, String(data.entryId), { reason: String(data.reason ?? "released") });
  } else return false;
  return true;
}

export function registerExpansionSocket() {
  globalThis.game?.socket?.on?.(SOCKET, (data) => {
    if (data?.action !== EXP_RELAY) return;
    handleExpansionRelay(data).catch((err) => console.warn("Pillars of Faith | expansion relay", err));
  });
}

/* ------------------------------------------------------------------ */
/* Small UI helpers                                                     */
/* ------------------------------------------------------------------ */

/** The tokens the user has targeted, as actors (unique). */
export function targetedActors() {
  const out = [];
  for (const t of Array.from(globalThis.game?.user?.targets ?? [])) if (t?.actor && !out.includes(t.actor)) out.push(t.actor);
  return out;
}
export function targetedTokens() {
  return Array.from(globalThis.game?.user?.targets ?? []).filter((t) => t?.actor);
}

/** This actor's token on the scene, if any. */
export function tokenOf(actor) {
  return actor?.getActiveTokens?.()?.[0] ?? null;
}

/** Feet between two actors' tokens, or null when either is off the scene. */
export async function feetBetween(a, b) {
  const ta = tokenOf(a); const tb = tokenOf(b);
  if (!ta || !tb) return null;
  const feet = Number(await helpers().distanceBetween?.(ta, tb));
  return Number.isFinite(feet) ? feet : null;
}

/** A whisper to every GM. */
export async function whisperGM(title, lines, speakerActor = null) {
  const gms = Array.from(globalThis.game?.users ?? []).filter((u) => u.isGM).map((u) => u.id);
  return ChatMessage.create({
    speaker: speakerActor ? ChatMessage.getSpeaker({ actor: speakerActor }) : undefined,
    whisper: gms,
    content: `<div class="trg-prime trg-check-card"><header class="check-header"><div class="check-heading">`
      + `<span class="check-actor">GM</span><h3>${title}</h3></div></header>${lines.join("")}</div>`
  });
}

/** The creature type(s) an actor reads as (its creature-type item, race or declared traits). */
export function creatureKinds(actor) {
  const out = new Set();
  for (const i of Array.from(actor?.items ?? [])) if (["creature-type", "race"].includes(i.type)) out.add(lower(i.name));
  for (const t of traitList(actor?.system?.details?.traits)) out.add(t);
  for (const t of traitList(actor?.system?.details?.creatureTraits)) out.add(t);
  return out;
}
export const isUndead = (actor) => creatureKinds(actor).has("undead") || creatureKinds(actor).has("unliving");
export const isMindless = (actor) => creatureKinds(actor).has("mindless");
export const isIncorporeal = (actor) => creatureKinds(actor).has("incorporeal") || Boolean(actor?.hasCondition?.("incorporeal"));

/** Same side as the user's token (a disposition match), for "ally" triggers. */
export function sameSide(a, b) {
  const ta = tokenOf(a); const tb = tokenOf(b);
  if (!ta || !tb) return true;
  return Number(ta.document?.disposition ?? 0) === Number(tb.document?.disposition ?? 0);
}

/** A once-a-day record keyed on an actor flag: `{ [key]: worldTime }`, 24 hours. */
export function dailyFree(record, key, at = now()) {
  const when = Number(record?.[key]);
  return !Number.isFinite(when) || at - when >= 86400;
}
