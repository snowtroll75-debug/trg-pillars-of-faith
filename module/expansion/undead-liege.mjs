/**
 * UNDEAD LIEGE — Grave Command, the archetype's Control Levels and its nine
 * class feats (Pillars of Faith V1.2, Chapter 5).
 *
 * ONE REGISTER, ONE CAP. A creature Grave Command takes is recorded in the
 * caster's TRG Prime control register (`recordControlled`, source
 * "dominated") — the same register Aligned Control, conjuring and created
 * undead write to — and the core's page-242 pressure rule (the highest-level
 * creature rolls DC 20 Will each round while the caster is over the cap) runs
 * on it unchanged. No second pool exists.
 *
 * THE UNDEAD-ONLY INCREASE. V1.2: "For the purpose of controlling undead, you
 * increase your Control Levels by 2"; Grave Retinue: "+4 … only when
 * determining how many levels of undead creatures you can control" (+8 at
 * Religion 12). The core's cap is one number for every creature, so the
 * increase is declared on the Undead Liege feat
 * (`flags.trg-prime.controlLevelBonus`, read by the core since 3.683.0) at
 * the size the undead actually fill: min(increase, undead levels held). The
 * cap then works out as
 *
 *     held ≤ base + min(increase, undeadHeld)
 *   ⇔ held ≤ base + increase   AND   non-undead held ≤ base
 *
 * which is exactly "the extra levels can only hold undead". It is rewritten
 * whenever the register or the Religion ranks change.
 *
 * WHAT ENDS CONTROL. The Minion effect on the creature carries its duration
 * (Partial: until the end of your next turn; Failure 1 minute; Fumble 10
 * minutes; Absolute Dominion: 10 minutes and until your next daily
 * preparation). When it goes — expiry, a hostile act by you or an ally, the
 * creature destroyed, Release — the register entry goes with it.
 */
import { SYSTEM_ID, EXP, helpers, lower, levelOf, ranksOf, now, ownedNamed, owns, timed, turnClock, tokenOf, sameSide, feetBetween, whisperGM, isUndead, isMindless, targetedTokens, shiftDegree, releaseFromController, deleteEffectsOn, isRelayGM } from "./common.mjs";
import { spendAP, spendUse } from "../automations.mjs";

/* ================================================================== */
/* Control Levels                                                       */
/* ================================================================== */

/** The archetype's +2, and Grave Retinue's +4 (+8 at Religion 12 ranks). Pure. */
export function undeadControlIncrease({ liege = false, retinue = false, religionRanks = 0 } = {}) {
  if (!liege) return 0;
  return 2 + (retinue ? (Number(religionRanks) >= 12 ? 8 : 4) : 0);
}

/** What is declared on the feat: the increase, as far as undead fill it. Pure. */
export function declaredUndeadBonus(increase, undeadLevelsHeld) {
  return Math.max(0, Math.min(Math.trunc(Number(increase) || 0), Math.trunc(Number(undeadLevelsHeld) || 0)));
}

/**
 * The documented calculation (Stage 4's audit). Pure. `base` is the core's
 * cap without the archetype (level + tradition ability + any class per-level
 * bonus + any other declared bonus).
 */
export function undeadControlReport({ base = 0, increase = 0, undeadHeld = 0, otherHeld = 0 } = {}) {
  const effectiveCap = base + declaredUndeadBonus(increase, undeadHeld);
  const held = undeadHeld + otherHeld;
  return {
    base, increase, undeadHeld, otherHeld, held,
    undeadCap: base + increase,
    effectiveCap,
    over: Math.max(0, held - effectiveCap)
  };
}

/** Is a register entry an undead? Its own record first, else its creature. */
async function entryIsUndead(entry) {
  if (entry?.data?.undead === true || entry?.source === "undead") return true;
  if (entry?.data?.undead === false) return false;
  const creature = entry?.handle ? await helpers().controlledCreature(entry) : null;
  return creature ? isUndead(creature) : false;
}

/** Rewrite the Undead Liege's declared bonus to match what is held. Safe to call often. */
export async function refreshUndeadBonus(actor) {
  const feat = ownedNamed(actor, "Undead Liege");
  if (!feat || !actor.isOwner) return;
  const increase = undeadControlIncrease({ liege: true, retinue: owns(actor, "Grave Retinue"), religionRanks: ranksOf(actor, "religion") });
  let undeadHeld = 0;
  for (const entry of Array.from(actor.getFlag?.(SYSTEM_ID, "controlled") ?? [])) if (await entryIsUndead(entry)) undeadHeld += Math.max(0, Math.trunc(Number(entry.level) || 0));
  const want = declaredUndeadBonus(increase, undeadHeld);
  const have = Math.trunc(Number(feat.flags?.[SYSTEM_ID]?.controlLevelBonus) || 0);
  if (want !== have) await feat.update({ [`flags.${SYSTEM_ID}.controlLevelBonus`]: want });
}

let refreshTimer = null;
const refreshQueue = new Set();
/** Deferred and coalesced — never written from inside the hook that announced the change. */
export function queueUndeadRefresh(actor) {
  if (!actor || actor.documentName !== "Actor" || !owns(actor, "Undead Liege")) return;
  refreshQueue.add(actor);
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    const list = [...refreshQueue]; refreshQueue.clear();
    for (const a of list) await refreshUndeadBonus(a).catch((err) => console.warn("Pillars of Faith | Undead Liege control levels", err));
  }, 200);
}

/* ================================================================== */
/* Grave Command                                                        */
/* ================================================================== */

export const GRAVE_COMMAND_RANGE = 30;
export const GRAVE_COMMAND_IMMUNITY = 600;
export const graveCommandKey = (liege) => `graveCommand:${String(liege?.uuid ?? "").replaceAll(".", "_")}`;

/** "1 undead creature whose level is no greater than your level -2". Pure. */
export const graveCommandMaxLevel = (level) => Math.trunc(Number(level) || 0) - 2;

/**
 * The degree the target's save is read at. Pure.
 *   already controlled by another: one degree higher — unless Seize the Leash
 *   mindless, with Iron Command: one degree worse, never below Fumble
 */
export function graveCommandDegree(rolled, { controlledByAnother = false, seizeTheLeash = false, mindless = false, ironCommand = false } = {}) {
  let d = lower(rolled);
  if (controlledByAnother && !seizeTheLeash) d = shiftDegree(d, 1);
  if (mindless && ironCommand) d = shiftDegree(d, -1, { floor: "fumble" });
  return d;
}

/**
 * What a degree does. Pure. `duration` is a kind the caller turns into a
 * clock: "untilEndOfNextTurn" | seconds | "untilDailyPreparation".
 */
export function graveCommandOutcome(degree, { absoluteDominion = false } = {}) {
  const d = lower(degree);
  if (["heroic", "critical"].includes(d)) return { kind: "immune", text: "unaffected, and temporarily immune to your Grave Command for 10 minutes" };
  if (d === "success") return { kind: "stunned", text: "Stunned 1" };
  if (d === "partial") return { kind: "control", duration: "untilEndOfNextTurn", text: "a Minion under your control until the end of your next turn" };
  if (d === "failure") return absoluteDominion
    ? { kind: "control", duration: 600, text: "a Minion under your control for 10 minutes (Absolute Dominion)" }
    : { kind: "control", duration: 60, text: "a Minion under your control for 1 minute" };
  return absoluteDominion
    ? { kind: "control", duration: "untilDailyPreparation", text: "a Minion under your control until your next daily preparation (Absolute Dominion)" }
    : { kind: "control", duration: 600, text: "a Minion under your control for 10 minutes" };
}

/** Who else holds this creature in their register, if anyone. */
async function otherController(creature, liege) {
  const uuid = String(creature?.uuid ?? "");
  const tokenId = String(creature?.token?.id ?? "");
  for (const controller of Array.from(game.actors ?? [])) {
    if (controller.uuid === liege.uuid) continue;
    for (const e of Array.from(controller.getFlag?.(SYSTEM_ID, "controlled") ?? [])) {
      if (String(e?.handle?.actorUuid ?? "") === uuid || (tokenId && String(e?.handle?.tokenId ?? "") === tokenId)) return { controller, entry: e };
    }
  }
  // A Minion effect another controller laid (Control Undead, a Binding).
  const effect = Array.from(creature?.effects ?? []).find((e) => !e.disabled && /minion|controlled|bound to/i.test(e.name ?? "") && !e.flags?.[SYSTEM_ID]?.[EXP]?.graveCommand?.by?.includes?.(liege.uuid));
  return effect ? { controller: null, entry: null, effect } : null;
}

function myEntries(liege) {
  return Array.from(liege.getFlag?.(SYSTEM_ID, "controlled") ?? []);
}

async function myUndeadMinions(liege) {
  const out = [];
  for (const entry of myEntries(liege)) {
    if (!(await entryIsUndead(entry))) continue;
    const creature = entry.handle ? await helpers().controlledCreature(entry) : null;
    out.push({ entry, creature });
  }
  return out;
}

async function takeControl(liege, target, token, outcome) {
  const prior = await otherController(target, liege);
  // "Do not permit a controlled Undead creature to be simultaneously assigned
  // incompatible controllers": the new control supersedes the old.
  if (prior?.controller && prior.entry) await releaseFromController(prior.controller, prior.entry.id, "released");
  const entry = await helpers().recordControlled(liege, {
    target, token, level: levelOf(target), name: target.name, source: "dominated",
    data: { graveCommand: true, undead: true, duration: outcome.duration }
  });
  let clock;
  if (outcome.duration === "untilEndOfNextTurn") clock = turnClock("untilEndOfNextTurn", liege);
  else if (outcome.duration === "untilDailyPreparation") clock = { flags: {}, duration: {} };
  else clock = { flags: {}, duration: timed(outcome.duration) };
  await helpers().createEffectsOn(target, [{
    name: `Minion of ${liege.name} (Grave Command)`, img: "modules/trg-pillars-of-faith/assets/expansion/grave-command.svg",
    duration: clock.duration,
    changes: [{ key: "system.details.traits", mode: 2, value: ", Minion", priority: 20 }],
    flags: { [SYSTEM_ID]: { ...clock.flags, [EXP]: { graveCommand: { by: liege.uuid, entryId: entry.id, untilDailyPreparation: outcome.duration === "untilDailyPreparation" } } } }
  }]);
  queueUndeadRefresh(liege);
  return { entry, prior };
}

async function graveCommand(liege, item) {
  const { line, postCard } = helpers();
  const max = owns(liege, "Legion Command") ? 3 : 1;
  const tokens = targetedTokens();
  if (!tokens.length) { ui.notifications.warn(`Grave Command: target ${max === 1 ? "an undead creature" : "up to three undead creatures"} within 30 feet.`); return; }
  if (tokens.length > max) { ui.notifications.warn(`Grave Command: ${max === 1 ? "one target (Legion Command allows three)" : "up to three targets"}.`); return; }
  const capLevel = graveCommandMaxLevel(levelOf(liege));
  const valid = [];
  for (const token of tokens) {
    const target = token.actor;
    if (!isUndead(target)) { ui.notifications.warn(`Grave Command: ${target.name} is not undead.`); return; }
    if (levelOf(target) > capLevel) { ui.notifications.warn(`Grave Command: ${target.name} is level ${levelOf(target)}; your Grave Command reaches level ${capLevel}.`); return; }
    const feet = await feetBetween(liege, target);
    if (feet !== null && feet > GRAVE_COMMAND_RANGE) { ui.notifications.warn(`Grave Command: ${target.name} is ${Math.round(feet)} feet away (range 30).`); return; }
    const immune = await helpers().temporaryImmunityRefusal(target, graveCommandKey(liege));
    if (immune) { ui.notifications.warn(`Grave Command: ${immune}`); return; }
    valid.push(token);
  }
  if (helpers().itemUsesRemaining(item) <= 0) { ui.notifications.warn("Grave Command: no Focus use left — Refocus restores it."); return; }
  if (!(await spendAP(liege, "Grave Command", 2))) return;
  // "Grave Command is still expended only once when used in this way."
  if (!(await spendUse(item, "Grave Command"))) return;
  const dc = helpers().levelDC(levelOf(liege));
  const lines = [line(`Level-based Will, DC ${dc}.`)];
  for (const token of valid) {
    const target = token.actor;
    const prior = await otherController(target, liege);
    const check = await helpers().rollCheck({ actor: target, type: "save", subject: "will", label: "Grave Command", subtitle: `Will against ${liege.name}'s Level DC ${dc}`, dc, traits: ["concentrate", "focus", "soul"], sourceUuid: liege.uuid });
    const rolled = check?.outcome?.degree?.key ?? "failure";
    const degree = graveCommandDegree(rolled, { controlledByAnother: Boolean(prior), seizeTheLeash: owns(liege, "Seize the Leash"), mindless: isMindless(target), ironCommand: owns(liege, "Iron Command") });
    const outcome = graveCommandOutcome(degree, { absoluteDominion: owns(liege, "Absolute Dominion") });
    const notes = [];
    if (prior && !owns(liege, "Seize the Leash")) notes.push("already controlled: one degree higher");
    if (prior && owns(liege, "Seize the Leash")) notes.push("Seize the Leash: no step up for its controller");
    if (isMindless(target) && owns(liege, "Iron Command")) notes.push("Iron Command: mindless, one degree worse");
    if (outcome.kind === "immune") await helpers().grantTemporaryImmunity(target, graveCommandKey(liege), GRAVE_COMMAND_IMMUNITY);
    else if (outcome.kind === "stunned") await helpers().applyConditionTagsTo(target, [{ key: "stunned", value: 1 }]);
    else {
      const { prior: superseded } = await takeControl(liege, target, token, outcome);
      if (superseded?.controller) notes.push(`taken from ${superseded.controller.name}, whose control ends`);
    }
    lines.push(line(`<strong>${target.name}</strong>: ${rolled}${degree !== lower(rolled) ? ` → <strong>${degree}</strong>` : ""} — ${outcome.text}${notes.length ? ` (${notes.join("; ")})` : ""}.`));
  }
  const summary = helpers().controlledOf ? await controlLine(liege) : "";
  if (summary) lines.push(line(summary));
  lines.push(line("<em>If you or an ally knowingly takes a hostile action against a creature you hold this way, the control ends — and it knows you controlled it. Focus use spent.</em>"));
  await postCard(liege, "Grave Command", lines);
}

async function controlLine(liege) {
  await refreshUndeadBonus(liege);
  const entries = myEntries(liege);
  const held = entries.reduce((s, e) => s + Math.max(0, Math.trunc(Number(e.level) || 0)), 0);
  const cap = Number(liege.system?.magic?.controlLevels ?? 0);
  return `Control Levels: <strong>${held} of ${cap}</strong> held${held > cap ? " — <strong>over the cap</strong>: the highest-level creature rolls a DC 20 Will save each round to break free" : ""}.`;
}

/* ================================================================== */
/* Commanding minions                                                   */
/* ================================================================== */

/** Lord of the Dead: the first single Command of the round costs 0 AP. Pure. */
export function commandCost({ lordOfTheDead = false, freeUsedThisRound = false } = {}) {
  return lordOfTheDead && !freeUsedThisRound ? 0 : 1;
}

const roundKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}` : "");

async function commandMinion(liege) {
  const { line, postCard, chooseFromList, enterText } = helpers();
  const minions = (await myUndeadMinions(liege)).filter((m) => m.creature);
  if (!minions.length) { ui.notifications.warn("No undead Minion under your control."); return; }
  const id = await chooseFromList("Command", "The undead Minion", minions.map((m) => [m.entry.id, m.creature.name]));
  const m = minions.find((x) => x.entry.id === id);
  if (!m) return;
  const blocked = Array.from(m.creature.effects ?? []).find((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.leashBlocked === liege.uuid);
  if (blocked) { ui.notifications.warn(`${m.creature.name} cannot receive another command from you until the end of its next turn (Sunder the Leash).`); return; }
  const order = await enterText("Command", `What ${m.creature.name} does`, "a simple instruction", "");
  const lord = owns(liege, "Lord of the Dead");
  const freeUsed = liege.getFlag?.(SYSTEM_ID, `${EXP}.lordFree`) === roundKey() && roundKey() !== "";
  const cost = commandCost({ lordOfTheDead: lord, freeUsedThisRound: freeUsed });
  if (cost && !(await spendAP(liege, "Command (auditory, concentrate)", cost))) return;
  if (!cost && roundKey()) await liege.setFlag(SYSTEM_ID, `${EXP}.lordFree`, roundKey());
  await postCard(liege, "Command", [line(`<strong>${m.creature.name}</strong> acts as you bid${order ? `: <em>${order}</em>` : ""}.`), line(cost ? "1 AP (auditory, concentrate)." : "Lord of the Dead: this round's first Command costs 0 AP.")]);
}

async function releaseMinion(liege) {
  const { line, postCard, chooseFromList } = helpers();
  const entries = myEntries(liege).filter((e) => e?.data?.graveCommand);
  if (!entries.length) { ui.notifications.info("Nothing held by Grave Command."); return; }
  const id = await chooseFromList("Release", "The creature to release", entries.map((e) => [e.id, `${e.name} (level ${e.level})`]));
  const entry = entries.find((e) => e.id === id);
  if (!entry) return;
  await endGraveCommand(liege, entry, "released");
  await postCard(liege, "Grave Command", [line(`${entry.name} is released.`)]);
}

/** End one Grave Command: the effect off the creature and the entry off the register. */
export async function endGraveCommand(liege, entry, reason = "released") {
  const creature = entry?.handle ? await helpers().controlledCreature(entry) : null;
  if (creature) {
    const ids = Array.from(creature.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.graveCommand?.entryId === entry.id).map((e) => e.id);
    if (ids.length) await deleteEffectsOn(creature, ids);
  }
  if (myEntries(liege).some((e) => e.id === entry.id)) await releaseFromController(liege, entry.id, reason);
  queueUndeadRefresh(liege);
}

const graveCommandAbility = {
  hint: "2 AP (Focus): Grave Command on an undead within 30 feet (level ≤ yours − 2), Will against your Level DC. Also: Command a Minion (1 AP), Release one.",
  async use(actor, item) {
    const { chooseFromList } = helpers();
    const held = myEntries(actor).filter((e) => e?.data?.graveCommand).length;
    const mode = held ? await chooseFromList("Grave Command", "What do you do?", [
      ["command", "Grave Command — impose your will (2 AP, Focus)"],
      ["order", "Command an undead Minion (1 AP; auditory, concentrate)"],
      ["release", "Release a creature you hold"]
    ]) : "command";
    if (mode === "command") await graveCommand(actor, item);
    else if (mode === "order") await commandMinion(actor);
    else if (mode === "release") await releaseMinion(actor);
  }
};

/* ================================================================== */
/* Dread Marshal, Borrowed Senses                                       */
/* ================================================================== */

/** Dread Marshal: three Minions, five at Religion 12 ranks. Pure. */
export const dreadMarshalCount = (religionRanks) => (Number(religionRanks) >= 12 ? 5 : 3);

const dreadMarshal = {
  hint: "1 AP: one simple command to up to three undead Minions within 60 feet who can perceive you (five at Religion 12 ranks).",
  async use(actor) {
    const { line, postCard, enterText } = helpers();
    const near = [];
    for (const m of await myUndeadMinions(actor)) {
      if (!m.creature) continue;
      const feet = await feetBetween(actor, m.creature);
      if (feet === null || feet <= 60) near.push(m);
    }
    if (near.length < 2) { ui.notifications.warn("Dread Marshal: at least two undead Minions you control must be within 60 feet."); return; }
    const count = dreadMarshalCount(ranksOf(actor, "religion"));
    const { DialogV2 } = foundry.applications.api;
    const picked = await DialogV2.wait({
      window: { title: "Dread Marshal" },
      content: `<p>Up to ${count} Minions, one shared command:</p>${near.map((m) => `<label style="display:block"><input type="checkbox" name="m" value="${m.entry.id}"> ${m.creature.name}</label>`).join("")}`,
      buttons: [{ action: "ok", label: "Command", default: true, callback: (_e, b) => Array.from((b.form ?? b.closest("form")).querySelectorAll('input[name="m"]:checked')).map((i) => i.value) }, { action: "cancel", label: "Cancel" }],
      rejectClose: false
    });
    if (!Array.isArray(picked) || !picked.length) return;
    if (picked.length > count) { ui.notifications.warn(`Dread Marshal: up to ${count}.`); return; }
    const chosen = near.filter((m) => picked.includes(m.entry.id));
    const blocked = chosen.filter((m) => Array.from(m.creature.effects ?? []).some((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.leashBlocked === actor.uuid));
    const order = await enterText("Dread Marshal", "The same simple command", "", "");
    if (!(await spendAP(actor, "Dread Marshal", 1))) return;
    await postCard(actor, "Dread Marshal", [
      line(`${chosen.filter((m) => !blocked.includes(m)).map((m) => `<strong>${m.creature.name}</strong>`).join(", ")} act${chosen.length === 1 ? "s" : ""} as though Commanded${order ? `: <em>${order}</em>` : ""}.`),
      ...(blocked.length ? [line(`${blocked.map((m) => m.creature.name).join(", ")} cannot take your command (Sunder the Leash).`)] : []),
      line("<em>Minions that need different instructions are commanded separately. Lord of the Dead's free Command cannot pay for this.</em>")
    ]);
  }
};

const borrowedSenses = {
  hint: "2 AP (Focus): perceive through an undead Minion within 1 mile for up to 10 minutes (your Perception modifier); unaware of your own surroundings except touch and pain. Use again to end it (free).",
  async use(actor, item) {
    const { line, postCard, chooseFromList } = helpers();
    const standing = Array.from(actor.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.borrowedSenses);
    if (standing.length) {
      await actor.deleteEmbeddedDocuments("ActiveEffect", standing.map((e) => e.id));
      await postCard(actor, "Borrowed Senses", [line("You return to your own senses (Free action).")]);
      return;
    }
    const minions = (await myUndeadMinions(actor)).filter((m) => m.creature);
    if (!minions.length) { ui.notifications.warn("Borrowed Senses: you control no undead Minion."); return; }
    const id = await chooseFromList("Borrowed Senses", "The Minion (within 1 mile)", minions.map((m) => [m.entry.id, m.creature.name]));
    const m = minions.find((x) => x.entry.id === id);
    if (!m) return;
    if (helpers().itemUsesRemaining(item) <= 0) { ui.notifications.warn("Borrowed Senses: no Focus use left — Refocus restores it."); return; }
    if (!(await spendAP(actor, "Borrowed Senses", 2))) return;
    if (!(await spendUse(item, "Borrowed Senses"))) return;
    await actor.createEmbeddedDocuments("ActiveEffect", [{
      name: `Borrowed Senses (${m.creature.name})`, img: "modules/trg-pillars-of-faith/assets/expansion/borrowed-senses.svg", duration: timed(600),
      flags: { [SYSTEM_ID]: { [EXP]: { borrowedSenses: m.creature.uuid } } },
      description: `Perceiving through ${m.creature.name}'s senses with your own Perception modifier. You are unaware of your own surroundings except for touch and pain.`
    }]);
    await postCard(actor, "Borrowed Senses", [line(`You look out through <strong>${m.creature.name}</strong>'s senses for up to 10 minutes, with your own Perception modifier.`), line("<em>You are unaware of your own surroundings except for touch and pain. Use again to end it.</em>")]);
    await whisperGM("Borrowed Senses", [line(`${actor.name} perceives through ${m.creature.name} (its senses, ${actor.name}'s Perception). Describe what it perceives; ${actor.name} notices only touch and pain around their own body.`)], actor);
  }
};

/* ================================================================== */
/* Gravebound Bulwark                                                   */
/* ================================================================== */

/** "unable to issue commands": these conditions. Pure. */
export const CANNOT_COMMAND = Object.freeze(["unconscious", "paralyzed", "stunned", "petrified", "dying", "dead"]);
export function canCommand(conditionKeys = []) {
  const held = new Set((conditionKeys ?? []).map(lower));
  return !CANNOT_COMMAND.some((k) => held.has(k));
}

const BULWARK_ROWS = ["defence", "saves.fortitude", "saves.reflex", "saves.will"].map((slot) => ({ key: `system.combat.${slot}.circumstance`, mode: 0, value: "1", priority: 20 }));

/** GM side: switch each Minion's Bulwark on or off by distance and the liege's state. */
export async function refreshBulwarks() {
  if (!isRelayGM() || !canvas?.ready) return;
  for (const liege of Array.from(game.actors ?? [])) {
    if (!owns(liege, "Gravebound Bulwark")) continue;
    const able = canCommand(Array.from(liege.statuses ?? []));
    for (const entry of myEntries(liege)) {
      if (!(await entryIsUndead(entry))) continue;
      const minion = entry.handle ? await helpers().controlledCreature(entry) : null;
      if (!minion) continue;
      const feet = await feetBetween(liege, minion);
      const on = able && feet !== null && feet <= 30;
      const existing = Array.from(minion.effects ?? []).find((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.bulwarkOf === liege.uuid);
      if (!existing && on) {
        await minion.createEmbeddedDocuments("ActiveEffect", [{ name: `Gravebound Bulwark (${liege.name})`, img: "modules/trg-pillars-of-faith/assets/expansion/gravebound-bulwark.svg", changes: BULWARK_ROWS, flags: { [SYSTEM_ID]: { [EXP]: { bulwarkOf: liege.uuid } } } }]);
      } else if (existing && existing.disabled === on) {
        await existing.update({ disabled: !on });
      }
    }
  }
}

let bulwarkTimer = null;
export function queueBulwarks() {
  clearTimeout(bulwarkTimer);
  bulwarkTimer = setTimeout(() => { refreshBulwarks().catch((err) => console.warn("Pillars of Faith | Gravebound Bulwark", err)); }, 300);
}

/* ================================================================== */
/* Ending control                                                       */
/* ================================================================== */

/** The Minion effect went (expiry, deletion): its register entry goes too (GM). */
export async function onGraveCommandEffectDeleted(effect) {
  const mark = effect?.flags?.[SYSTEM_ID]?.[EXP]?.graveCommand;
  if (!mark || !isRelayGM()) return;
  const liege = await fromUuid(mark.by).catch(() => null);
  if (!liege) return;
  if (myEntries(liege).some((e) => e.id === mark.entryId)) await releaseFromController(liege, mark.entryId, "released");
  // The creature's bulwark goes with its control.
  const creature = effect.parent;
  const bulwark = Array.from(creature?.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.bulwarkOf === liege.uuid).map((e) => e.id);
  if (bulwark.length) await creature.deleteEmbeddedDocuments("ActiveEffect", bulwark);
  queueUndeadRefresh(liege);
}

/** A hostile act by the liege or an ally ends it, and the creature knows (GM; damage is the act the system sees). */
export async function onDamageApplied({ actor, sourceUuid }) {
  if (!isRelayGM() || !actor) return;
  const marks = Array.from(actor.effects ?? []).filter((e) => e.flags?.[SYSTEM_ID]?.[EXP]?.graveCommand);
  if (!marks.length) return;
  const source = sourceUuid ? await fromUuid(sourceUuid).catch(() => null) : null;
  const attacker = source?.documentName === "Actor" ? source : source?.actor ?? source?.parent ?? null;
  for (const effect of marks) {
    const liege = await fromUuid(effect.flags[SYSTEM_ID][EXP].graveCommand.by).catch(() => null);
    if (!liege) continue;
    const hostile = attacker && (attacker.uuid === liege.uuid || sameSide(attacker, liege));
    const destroyed = await helpers().isDead(actor).catch(() => false);
    if (!hostile && !destroyed) continue;
    await effect.delete();
    await whisperGM("Grave Command ends", [helpers().line(destroyed ? `${actor.name} is destroyed — ${liege.name}'s control ends.` : `${attacker.name} harmed ${actor.name}: ${liege.name}'s Grave Command ends, and ${actor.name} knows it was controlled.`)], liege);
  }
}

/** Absolute Dominion's Fumble lasts "until your next daily preparation". */
export async function onDailyPreparation({ actor }) {
  if (!actor || !owns(actor, "Undead Liege")) return;
  for (const entry of myEntries(actor).filter((e) => e?.data?.graveCommand && e?.data?.duration === "untilDailyPreparation")) {
    await endGraveCommand(actor, entry, "released");
  }
}

/** A feat that works without a Use: its hint is registered as a passive automation. */
const passive = (hint) => ({ passive: hint });

export const UNDEAD_LIEGE_AUTOMATIONS = {
  "Grave Command": graveCommandAbility,
  "Undead Liege": {
    hint: "+2 Control Levels for undead only; Grave Command. Use shows the Control Levels calculation.",
    async use(actor) {
      const { line, postCard } = helpers();
      await refreshUndeadBonus(actor);
      const increase = undeadControlIncrease({ liege: true, retinue: owns(actor, "Grave Retinue"), religionRanks: ranksOf(actor, "religion") });
      const entries = myEntries(actor);
      let undeadHeld = 0; let otherHeld = 0;
      for (const e of entries) { if (await entryIsUndead(e)) undeadHeld += Number(e.level) || 0; else otherHeld += Number(e.level) || 0; }
      const declared = Math.trunc(Number(ownedNamed(actor, "Undead Liege")?.flags?.[SYSTEM_ID]?.controlLevelBonus) || 0);
      const base = Number(actor.system?.magic?.controlLevels ?? 0) - declared;
      const r = undeadControlReport({ base, increase, undeadHeld, otherHeld });
      await postCard(actor, "Undead Liege — Control Levels", [
        line(`Base (level + tradition ability + class per-level + other declared bonuses): <strong>${r.base}</strong>.`),
        line(`Undead-only increase: +${increase} (Undead Liege +2${owns(actor, "Grave Retinue") ? `, Grave Retinue +${increase - 2}` : ""}) — up to <strong>${r.undeadCap}</strong> levels if they are undead.`),
        line(`Held: ${r.undeadHeld} undead + ${r.otherHeld} other = <strong>${r.held}</strong> of ${r.effectiveCap}${r.over ? ` — <strong>${r.over} over</strong>` : ""}.`),
        line("<em>Non-undead creatures still fit within the base alone.</em>")
      ]);
    }
  },
  "Iron Command": passive("Works automatically: a mindless undead's save against your Grave Command is one degree worse (never below Fumble)."),
  "Grave Retinue": passive("Works automatically: +4 Control Levels for undead only (+8 at Religion 12 ranks)."),
  "Dread Marshal": dreadMarshal,
  "Borrowed Senses": borrowedSenses,
  "Seize the Leash": passive("Works automatically: an undead already controlled by another does not step its Grave Command save up for that. (Control Undead's own step-up is a note on the core spell, which this cannot reach — the GM applies it.)"),
  "Gravebound Bulwark": passive("Works automatically: undead Minions you control within 30 feet gain +1 circumstance to DB and saves, switched off while you are Unconscious, Stunned or otherwise unable to command. Whether they can perceive you is the GM's."),
  "Legion Command": passive("Works automatically: Grave Command takes up to three targets — separate saves, one Focus use, each counted against your Control Levels."),
  "Absolute Dominion": passive("Works automatically: Grave Command's Failure controls for 10 minutes, its Fumble until your next daily preparation."),
  "Lord of the Dead": passive("Works automatically: the first Command of a single undead Minion each round (Grave Command's Use) costs 0 AP — never Dread Marshal.")
};
