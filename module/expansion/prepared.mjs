/**
 * THE PREPARED TRAIT (Pillars of Faith V1.2, Chapter 1):
 *
 *   "An ability with this trait can be replenished and used again if you
 *    take a 3 AP (manipulate) Crafting action (level-based DC). Such an
 *    ability will recharge within ten minutes if the action is not taken."
 *
 * It is NOT Focus. Refocus restores Focus-trait items only (TRG Prime's
 * `hasFocusTrait`), so a Prepared item is never offered to it. A Prepared
 * feat carries one tracked use (`usesPerDay: "1"`); spending it stamps the
 * world time, and it comes back either
 *   - by the 3 AP Crafting action, offered when the spent feat is Used
 *     (Crafting against the user's Level DC; Success or better replenishes), or
 *   - by itself ten minutes of world time later (swept by the GM on every
 *     world-time advance).
 * Daily Preparation also refills the use, as it does every tracked use —
 * by then the ten minutes have long passed.
 */
import { SYSTEM_ID, EXP, helpers, lower, levelOf, now, traitList } from "./common.mjs";
import { spendAP } from "../automations.mjs";

export const PREPARED_TRAIT = "prepared";
export const PREPARED_RECHARGE_SECONDS = 600;
export const PREPARED_REPLENISH_AP = 3;
const FLAG = `${EXP}.preparedSpentAt`;

export const isPrepared = (item) => traitList(item?.system?.traits).includes(PREPARED_TRAIT);

/** When a spent Prepared item comes back by itself, or null when it is not spent. Pure. */
export function preparedRechargeAt(item) {
  const at = Number(item?.flags?.[SYSTEM_ID]?.[EXP]?.preparedSpentAt);
  return Number.isFinite(at) ? at + PREPARED_RECHARGE_SECONDS : null;
}

/** Is this Prepared item ready to use? Pure (uses the tracked use where there is one). */
export function preparedReady(item, at = now()) {
  const rechargeAt = preparedRechargeAt(item);
  if (rechargeAt !== null && at < rechargeAt) return false;
  const max = Number(item?.system?.usesMax ?? 1);
  const value = item?.system?.usesValue;
  if (rechargeAt === null && value !== undefined && value !== null && Number(value) <= 0 && max > 0) return false;
  return true;
}

/** Restore a spent Prepared item. */
async function restore(item) {
  const max = Math.max(1, Number(helpers().itemUsesMax?.(item) ?? 1) || 1);
  await item.update({ "system.usesValue": max, [`flags.${SYSTEM_ID}.${EXP}.-=preparedSpentAt`]: null });
}

/**
 * Spend a Prepared ability, or — when it is already spent — offer the 3 AP
 * Crafting action to replenish it. Resolves true when the caller may go on.
 */
export async function usePrepared(actor, item, label = item?.name) {
  if (!item || !isPrepared(item)) return true;
  if (!preparedReady(item)) {
    const rechargeAt = preparedRechargeAt(item);
    const minutes = rechargeAt === null ? null : Math.max(1, Math.ceil((rechargeAt - now()) / 60));
    const { DialogV2 } = foundry.applications.api;
    const choice = await DialogV2.wait({
      window: { title: `${label} — Prepared` },
      content: `<p><strong>${label}</strong> is spent.${minutes !== null ? ` It recharges by itself in about ${minutes} minute${minutes === 1 ? "" : "s"}.` : ""}</p>`
        + `<p>Replenish it now with a <strong>3 AP (manipulate) Crafting</strong> action against your Level DC (${helpers().levelDC(levelOf(actor))})?</p>`,
      buttons: [
        { action: "replenish", label: "Replenish (3 AP Crafting)", default: true },
        { action: "no", label: "Not now" }
      ],
      rejectClose: false
    });
    if (choice !== "replenish") return false;
    if (!(await replenishPrepared(actor, item, label))) return false;
  }
  await item.update({ "system.usesValue": 0, [`flags.${SYSTEM_ID}.${EXP}.preparedSpentAt`]: now() });
  return true;
}

/** The 3 AP Crafting action. Resolves true on a Success or better. */
export async function replenishPrepared(actor, item, label = item?.name) {
  if (!(await spendAP(actor, `${label}: replenish`, PREPARED_REPLENISH_AP))) return false;
  const dc = helpers().levelDC(levelOf(actor));
  const check = await helpers().rollCheck({
    actor, type: "skill", subject: "crafting", label: `Replenish ${label}`, subtitle: `Prepared — Level DC ${dc}`,
    dc, traits: ["manipulate"]
  });
  const degree = lower(check?.outcome?.degree?.key);
  const ok = ["heroic", "critical", "success"].includes(degree);
  if (ok) await restore(item);
  const { line, postCard } = helpers();
  await postCard(actor, `${label} — replenished?`, [line(ok
    ? `<strong>${label}</strong> is replenished and may be used again.`
    : `The Crafting check did not replenish <strong>${label}</strong> — it recharges by itself ten minutes after it was spent.`)]);
  return ok;
}

/** GM side: everything whose ten minutes have passed comes back. */
export async function sweepPrepared(at = now()) {
  for (const actor of Array.from(globalThis.game?.actors ?? [])) {
    const due = Array.from(actor.items ?? []).filter((i) => isPrepared(i) && preparedRechargeAt(i) !== null && at >= preparedRechargeAt(i));
    for (const item of due) await restore(item);
  }
}

export function preparedHint(item) {
  const rechargeAt = preparedRechargeAt(item);
  if (rechargeAt === null) return "Prepared: ready.";
  const left = Math.max(0, rechargeAt - now());
  return left ? `Prepared: spent — recharges in ${Math.ceil(left / 60)} min, or replenish with a 3 AP Crafting action.` : "Prepared: ready.";
}
