/**
 * THE 0.13.x DOCUMENTS, RECOVERED (0.13.4, 11 December 2026).
 *
 * 0.13.0 (the V1.2 expansion: 68 new documents), 0.13.1 and 0.13.2 were built
 * on a branch that was never pushed, and that source tree is lost. 0.13.3 was
 * rebuilt from the installed package, which carries no tools. So the builders
 * for those documents do not exist here.
 *
 * What survives is the compiled 0.13.3 packs, as installed in Graham's
 * Foundry. They were read back and compared, document by document, with
 * what the 0.12.6 builders produce:
 *   - 550 identical;
 *   - 109 different only by Foundry V14's own migration of the installed
 *     packs (an effect's changes moved to `system.changes` with `type`, values
 *     made numbers, display and duration defaults filled in), so the builders
 *     stand for them unchanged;
 *   - 2 with 0.13.3's real edit (the Archivist's Spellbook, the Prayer Book's
 *     "no longer granted"), now made in the builders (classes.mjs);
 *   - 68 new: 0.13.0's V1.2 expansion. These have no builder any more, and
 *     are kept as JSON in `tools/content/recovered-0.13/<pack>/`, their
 *     effects returned to the classic `changes`/`mode` shape the builders
 *     write.
 * This file appends those 68 to their packs (or replaces a built document
 * with the same id, which none does). Edit a recovered document's JSON to
 * change it.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "recovered-0.13");

/** The recovered documents of one pack, in file order. */
export function recoveredDocs(packName) {
  const dir = path.join(DIR, packName);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
}

/** A pack's documents with the recovered ones laid over them by id. */
export function withRecovered(packName, docs) {
  const recovered = recoveredDocs(packName);
  if (!recovered.length) return docs;
  const byId = new Map(recovered.map((d) => [d._id, d]));
  const out = docs.map((d) => byId.get(d._id) ?? d);
  const have = new Set(docs.map((d) => d._id));
  for (const d of recovered) if (!have.has(d._id)) out.push(d);
  return out;
}
