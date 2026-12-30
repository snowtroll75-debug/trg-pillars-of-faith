/**
 * This book's containers (TRG Prime 3.721.132, R-0210; Graham, 30 December
 * 2026). What each holds, by name, as registerContainer takes it: see the top
 * of the core's module/containers.mjs. An older core has no such call, and
 * they are plain gear there.
 */
const ONE_TINY = [{ label: "Tiny item", count: 1, size: "tiny" }];

export const CONTAINERS = Object.freeze({
  "Reliquary Case": { lbs: null, only: { label: "Small or Tiny items", size: "small" } },
  // "one large book or several scrolls": several is read as ten.
  "Waterproof Bookcase": { takes: [
    { label: "book", count: 1, types: ["gear"], name: /\b(\w*book|tome|grimoire|codex|manual|bible|journal|ledger)\b/i },
    { label: "scrolls", count: 10, name: /\bscrolls?\b/i }
  ] },
  "Reliquary Shield": { takes: ONE_TINY },
  "Reliquary Shield of the First Witness": { takes: ONE_TINY },
  "Reliquary of the First Inscription": { takes: ONE_TINY }
});

export function registerContainers(api, moduleId) {
  for (const [name, spec] of Object.entries(CONTAINERS)) api.registerContainer?.(name, spec, moduleId);
}
