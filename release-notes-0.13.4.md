# Pillars of Faith 0.13.4: the source restored

11 December 2026. Requires TRG Prime 3.707.2, verified on 3.721.42. Document ids are unchanged; the compendium content is 0.13.3's.

## Why this release

Graham asked for Pillars of Faith to be brought up to date. GitHub held 0.12.6. Versions 0.13.0 to 0.13.2 were built on a branch that was never pushed, and their source tree is gone. 0.13.3 was then rebuilt from an installed package without tools, so it lacked 0.13.2's two fixes. Graham chose to rebuild the source as 0.13.4.

## What was rebuilt

- **The runtime** (`module/`, `scripts/`, `assets/expansion/`, the manifest) is the installed 0.13.3's, laid over 0.12.6.
- **The compendium.** Every document in the installed 0.13.3 packs was read back and compared with what the 0.12.6 builders produce:

  | Documents | What they were | Kept as |
  |---|---|---|
  | 550 | identical | the builders |
  | 109 | different only by Foundry V14's own migration of the installed packs (an effect's changes moved to `system.changes`, values made numbers, defaults filled in) | the builders, unchanged |
  | 2 | 0.13.3's Spellbook change (the Archivist's granted gear; the Prayer Book's "no longer granted") | the builders, edited |
  | 68 | 0.13.0's V1.2 expansion: 50 feats, 10 mutagens and tinctures, 6 spells, 2 abilities | recovered JSON in `tools/content/recovered-0.13/`, laid in by `tools/content/recovered.mjs` |

  The rebuilt packs match the installed ones document for document, apart from that V14 migration, which Foundry applies again when the packs are opened.
- **The 0.13.x harness edits** were lost too. The eleven suites are re-pinned, each change with a note of where it came from: the version and core pins, the expansion's counts, the Undead Hunter and Undead Liege archetypes, Restoring Grace's warp, the Steady Hands feat/spell name pair (allowed as Rooted Soul is, per the 0.13.0 report), and the Archivist's Spellbook.

## Fixed again (0.13.2's fixes, missing from 0.13.3)

- **A newly placed token's first condition is offered.** The expansion's condition watchers recorded each creature's conditions only when the scene loaded, so a token placed afterwards had its first condition recorded but not offered (Burdenbearer's Vow on the Blessed's own Deafened). The record is now also taken as each token is placed.
- **Restoring Grace's line in the Warp? dialog** no longer says "Automatically warped" on a spell where you must tick the warp.

## Live (Test world, 11 December 2026, on TRG Prime 3.721.42)

- **Passed:** a Blessed (a copy of Valmorius with Grace Unbound and Burdenbearer's Vow) placed on the scene after it loaded, then given Deafened: Grace Unbound was offered at once. This is the case that failed before 0.13.2.
- The world was restored afterwards (19 actors, 3,243 chat messages, time 122, paused).
- **Not run live:** the Restoring Grace dialog line (checked in the harness); the rest of the expansion, which is 0.13.3's content unchanged.

## Harness

`npm run verify` against TRG Prime 3.721.42: twelve suites, 9,690 checks, all green. `verify-expansion` is new (35 checks): the recovered documents, that the build lays them in, their icons, the registrations, and both restored fixes. Three deliberate breaks (no `createToken` hook, the old hint, the overlay dropping new documents) were each caught.

## Not recovered

0.13.0's own builders and its `verify-expansion` (with its book-text checks) are gone. The recovered documents can be edited as JSON; they cannot be regenerated from the book until a builder is written for them.
