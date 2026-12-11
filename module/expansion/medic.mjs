/**
 * MEDIC — the eight V1.2 class feats, on the core's own Medicine actions.
 *
 * The Medic archetype is the Core Rulebook's. Every action these feats touch
 * is the core's (data/skill-actions.mjs) and is run through the core's
 * `resolveAction`, so its DC, its trade-off prompts, its condition steps, its
 * temporary immunity and its card are the ones every other Medicine check
 * uses. What a feat changes is passed in, never re-implemented:
 *
 *   Steady Hands         Fumble → Failure on First Aid and Resuscitation
 *                        (registerDegreeUpgrades), and an offered row for the
 *                        circumstance penalties it lets you ignore.
 *   Rapid Resuscitation  Resuscitation at 2 AP (the core's own "one step
 *                        harder for 1 AP less" then takes it to 1 AP).
 *   Field Antidote       Treat Toxin at 3 AP, one step harder; a Critical
 *                        brings the new save with +2 circumstance.
 *   Combat Surgeon       Battle Medic's Treat Wounds at 2 AP.
 *   Surgical Precision   Treat Injury in 4 hours; a Critical steps the injury
 *                        down a band once per injury per day.
 *   Mass Casualty Care   the per-patient DC is 3, not 5 (EQ-12: the core
 *                        prices it at 5 inside its own prompt; see the
 *                        proposed core seam CS-1).
 *   Master Physician     30-minute Treat Wounds immunity; the once-per-patient
 *                        reroll offered as the check fails.
 *   Forensic Eye         the +2 is offered on Medicine Recall Knowledge.
 */
import { SYSTEM_ID, EXP, helpers, lower, now, ownedNamed, owns, targetedActors } from "./common.mjs";

const CORE = "/systems/trg-prime/module";

async function coreAction(key) {
  const { SKILL_ACTIONS } = await import(`${CORE}/data/skill-actions.mjs`);
  return SKILL_ACTIONS.find((a) => a.key === key) ?? null;
}

/** Steady Hands' degree upgrades. */
export const MEDIC_DEGREE_UPGRADES = {
  "Steady Hands": [
    { actionKey: "firstAid", from: "fumble", to: "failure" },
    { actionKey: "resuscitation", from: "fumble", to: "failure" }
  ]
};

/** The Medicine actions Master Physician's reroll answers. */
export const MASTER_PHYSICIAN_ACTIONS = Object.freeze(["firstAid", "resuscitation", "treatDisease", "treatInjury", "treatToxin", "treatWounds"]);
/** Master Physician: "temporarily immune to your Treat Wounds for 30 minutes instead of 1 hour". */
export const MASTER_PHYSICIAN_IMMUNITY = 1800;
export const CORE_TREAT_WOUNDS_IMMUNITY = 3600;
/** Mass Casualty Care: "raises the Difficulty by 3 per additional target instead of 5". */
export const MASS_CASUALTY_PER_TARGET = 3;
export const CORE_PER_TARGET = 5;

/** The modifier that makes the core's +5 per patient a +3. Pure. */
export function massCasualtyModifier(extraPatients) {
  const n = Math.max(0, Math.trunc(Number(extraPatients) || 0));
  return n * (CORE_PER_TARGET - MASS_CASUALTY_PER_TARGET);
}

/** The immunity a Master Physician's Treat Wounds leaves: rewrite the hour the core just wrote. Pure. */
export function shortenedImmunity(record = {}, at = now()) {
  const key = "treatwounds";
  const until = Number(record?.[key]);
  // Only the hour written by this very treatment (within a few seconds).
  if (!Number.isFinite(until) || Math.abs(until - (at + CORE_TREAT_WOUNDS_IMMUNITY)) > 12) return null;
  return { ...record, [key]: at + MASTER_PHYSICIAN_IMMUNITY };
}

/** Field Antidote's DC: the poison's own, one step harder (+2). Pure. */
export function fieldAntidoteDC(poisonDC) {
  return Math.trunc(Number(poisonDC) || 0) + 2;
}

function poisonsOn(actor) {
  return Array.from(actor?.items ?? []).filter((i) => i.type === "affliction" && lower(i.system?.afflictionType) === "poison");
}

const rapidResuscitation = {
  hint: "Resuscitation for 2 AP at its normal difficulty — or 1 AP one step harder (asked as you roll).",
  async use(actor) {
    const base = await coreAction("resuscitation");
    if (!base) return;
    return helpers().resolveAction(actor, { ...base, name: "Resuscitation (Rapid Resuscitation, 2 AP)", apCost: "2" }, { invokedSkillKey: "medicine" });
  }
};

const combatSurgeon = {
  hint: "Battle Medic for 2 AP: Treat Wounds in combat, the usual DC and limits.",
  async use(actor) {
    if (!owns(actor, "Battle Medic")) { ui.notifications.warn("Combat Surgeon needs Battle Medic."); return; }
    const base = await coreAction("treatWounds");
    if (!base) return;
    return helpers().resolveAction(actor, { ...base, name: "Battle Medic (Combat Surgeon, Treat Wounds, 2 AP)", apCost: "2", requirements: "You are holding healer's tools, or you are wearing them and have a hand free." }, { invokedSkillKey: "medicine" });
  }
};

const fieldAntidote = {
  hint: "3 AP: Treat Toxin in one round on an adjacent poisoned creature, one step harder; a Critical also brings a new save with +2 circumstance.",
  async use(actor) {
    const target = targetedActors()[0];
    if (!target) { ui.notifications.warn("Field Antidote: target the poisoned creature (adjacent)."); return; }
    const poisons = poisonsOn(target);
    if (!poisons.length) { ui.notifications.warn(`Field Antidote: ${target.name} is not poisoned.`); return; }
    const worst = poisons.reduce((a, b) => (Number(b.system?.saveDC ?? b.system?.dc ?? 0) > Number(a.system?.saveDC ?? a.system?.dc ?? 0) ? b : a));
    const dc = fieldAntidoteDC(worst.system?.saveDC ?? worst.system?.dc ?? 0);
    const base = await coreAction("treatToxin");
    if (!base) return;
    return helpers().resolveAction(actor, {
      ...base, name: "Treat Toxin (Field Antidote, 3 AP)", apCost: "3",
      requirements: "You are adjacent to a poisoned creature and have healer's tools or other appropriate medical equipment.",
      fieldAntidote: worst.id
    }, { invokedSkillKey: "medicine", dcOverride: dc, dcLabel: `${worst.name}'s DC, one step harder (Field Antidote)` });
  }
};

const surgicalPrecision = {
  hint: "Treat Injury in 4 hours; a Critical also steps the injury down a band (once per injury per day).",
  async use(actor) {
    const base = await coreAction("treatInjury");
    if (!base) return;
    return helpers().resolveAction(actor, { ...base, name: "Treat Injury (Surgical Precision, 4 hours)", apCost: "4 hours" }, { invokedSkillKey: "medicine" });
  }
};

const MASS_FLAG = `${EXP}.massCasualty`;

const massCasualtyCare = {
  hint: "Treat Wounds on several patients at +3 DC per additional patient instead of +5 — choose the same number of extra patients in the roll's prompt.",
  async use(actor) {
    const { enterText } = helpers();
    const raw = await enterText("Mass Casualty Care", "Additional patients (beyond the first)", "1", String(Math.max(0, targetedActors().length - 1) || 1));
    const n = Math.max(0, Math.trunc(Number(raw) || 0));
    await actor.setFlag(SYSTEM_ID, MASS_FLAG, { n, at: now() });
    ui.notifications.info(`Mass Casualty Care: enter ${n} additional target${n === 1 ? "" : "s"} in the Treat Wounds prompt — the DC is then +${n * 3}, not +${n * 5}.`);
    const base = await coreAction("treatWounds");
    if (!base) return;
    return helpers().resolveAction(actor, { ...base, name: "Treat Wounds (Mass Casualty Care)" }, { invokedSkillKey: "medicine" });
  }
};

/** The check reactions: Mass Casualty Care's correction before, Master Physician's reroll after. */
export const MEDIC_CHECK_REACTION = {
  async before(ctx) {
    const actor = ctx?.actor;
    if (!actor || lower(ctx.type) !== "skill" || lower(ctx.check?.actionKey) !== "treatwounds") return null;
    const rec = actor.getFlag?.(SYSTEM_ID, MASS_FLAG);
    if (!rec || now() - Number(rec.at) > 300 || !owns(actor, "Mass Casualty Care")) return null;
    await actor.unsetFlag(SYSTEM_ID, MASS_FLAG);
    const value = massCasualtyModifier(rec.n);
    if (!value) return null;
    return { modifiers: [{ label: `Mass Casualty Care (+3 DC per patient, not +5; ${rec.n} extra)`, value, type: "untyped" }], line: `<strong>Mass Casualty Care</strong>: ${rec.n} additional patient${rec.n === 1 ? "" : "s"} cost +${rec.n * 3} DC, not +${rec.n * 5}.` };
  },
  async after(ctx) {
    const actor = ctx?.actor;
    if (!actor || !ctx.failed || lower(ctx.type) !== "skill") return null;
    const action = String(ctx.check?.actionKey ?? "");
    if (!MASTER_PHYSICIAN_ACTIONS.includes(action)) return null;
    const feat = ownedNamed(actor, "Master Physician");
    if (!feat) return null;
    if (!["failure", "fumble"].includes(lower(ctx.degree))) return null;
    const patient = targetedActors()[0] ?? null;
    const pkey = String(patient?.uuid ?? "unknown").replaceAll(".", "_");
    const used = feat.flags?.[SYSTEM_ID]?.[EXP]?.patients ?? {};
    if (Number.isFinite(Number(used[pkey])) && now() - Number(used[pkey]) < 86400) return null;
    const { DialogV2 } = foundry.applications.api;
    const yes = await DialogV2.confirm({ window: { title: "Master Physician" }, content: `<p>The ${ctx.label || "Medicine check"} ${lower(ctx.degree) === "fumble" ? "fumbled" : "failed"}${patient ? ` on <strong>${patient.name}</strong>` : ""}.</p><p><strong>Master Physician</strong> (once per patient per day): reroll it — the second result stands.</p>`, rejectClose: false });
    if (!yes) return null;
    await feat.update({ [`flags.${SYSTEM_ID}.${EXP}.patients.${pkey}`]: now() });
    return { reroll: true, label: "Master Physician", line: "<strong>Master Physician</strong>: rerolled — the second result stands." };
  }
};

/** After a Medicine action resolves: Field Antidote's Critical, Surgical Precision's step-down, Master Physician's 30 minutes. */
export async function onMedicineResolved({ actor, action, degree, targetActor }) {
  if (!actor?.isOwner || !action) return;
  const deg = lower(degree);
  const { line, postCard } = helpers();
  if (action.fieldAntidote && ["heroic", "critical"].includes(deg) && targetActor) {
    const poison = targetActor.items?.get?.(action.fieldAntidote);
    if (poison) {
      await (await import("./common.mjs")).queuePending(targetActor, { value: 2, type: "circumstance", label: "Field Antidote", scope: `The new saving throw against ${poison.name}`, oneShot: true, checkTypes: ["save"] });
      await helpers().rollAfflictionSave(targetActor, poison);
      await postCard(actor, "Field Antidote", [line(`A Critical: ${targetActor.name} makes a new saving throw against ${poison.name} at once, with +2 circumstance.`)]);
    }
  }
  if (action.key === "treatInjury" && ["heroic", "critical"].includes(deg) && targetActor && owns(actor, "Surgical Precision")) {
    const { injurySeverity, injuryValueAfterStepDown } = await import(`${CORE}/injuries.mjs`);
    let worst = null;
    for (const id of ["dazed", "injured", "weakened"]) {
      const value = Number(targetActor.getConditionValue?.(id) ?? 0);
      const band = injurySeverity(value);
      if (band && (!worst || band.min > worst.band.min)) worst = { id, value, band };
    }
    const feat = ownedNamed(actor, "Surgical Precision");
    const key = `${String(targetActor.uuid).replaceAll(".", "_")}:${worst?.id}`;
    const used = feat?.flags?.[SYSTEM_ID]?.[EXP]?.stepped ?? {};
    if (worst && !(Number.isFinite(Number(used[key])) && now() - Number(used[key]) < 86400)) {
      const to = injuryValueAfterStepDown(worst.value);
      const { reduceCondition } = await import("../relay.mjs");
      await reduceCondition(targetActor, worst.id, worst.value - to);
      await feat.update({ [`flags.${SYSTEM_ID}.${EXP}.stepped.${key}`]: now() });
      await postCard(actor, "Surgical Precision", [line(`A Critical: ${targetActor.name}'s ${worst.band.label} ${worst.id} injury is stepped down a band (${worst.value} → ${to}).`)]);
    }
  }
  if (action.key === "treatWounds" && ["heroic", "critical", "success", "partial"].includes(deg) && owns(actor, "Master Physician")) {
    const t = await import(`${CORE}/temporary-immunity.mjs`);
    const patients = new Set([targetActor, ...targetedActors()].filter(Boolean));
    for (const p of patients) {
      const record = p.getFlag?.(SYSTEM_ID, t.IMMUNITY_FLAG) ?? {};
      const next = shortenedImmunity(record, now());
      if (!next) continue;
      const { setCoreFlag } = await import("./common.mjs");
      await setCoreFlag(p, t.IMMUNITY_FLAG, next);
    }
    await postCard(actor, "Master Physician", [line("Your patients are immune to your Treat Wounds for <strong>30 minutes</strong>, not an hour.")]);
  }
}

/** A feat that works without a Use: its hint is registered as a passive automation. */
const passive = (hint) => ({ passive: hint });

export const MEDIC_AUTOMATIONS = {
  "Forensic Eye": passive("+2 circumstance is offered on Medicine Recall Knowledge about an injury, corpse, poison or cause of death. A 10-minute forensic examination takes 1 minute; on a Critical the GM adds one further useful detail."),
  "Steady Hands": passive("Works automatically: a Fumble on First Aid or Resuscitation is a Failure (a Blunder stands). The rows offered on Medicine checks cancel up to 2 points of circumstance penalty from poor light, cramped conditions, weather or battlefield distraction."),
  "Rapid Resuscitation": rapidResuscitation,
  "Field Antidote": fieldAntidote,
  "Combat Surgeon": combatSurgeon,
  "Surgical Precision": surgicalPrecision,
  "Mass Casualty Care": massCasualtyCare,
  "Master Physician": passive("Works automatically: your Treat Wounds leaves 30 minutes of immunity, not an hour; a failed or fumbled First Aid, Resuscitation, Treat Disease, Injury, Toxin or Wounds check is offered one reroll per patient per day (the second result stands).")
};
