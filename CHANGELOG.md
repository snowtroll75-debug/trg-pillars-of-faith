# Changelog — TRG Prime: Pillars of Faith

The full notes for each release are in `release-notes-<version>.md` beside this file. This file is the running record.

## 0.13.12 — 30 December 2026 — containers

- **Five things now hold what the book says they hold:** the Reliquary Case (Small or Tiny items), the Waterproof Bookcase (one book, or ten scrolls: "several" is read as ten), and the Reliquary Shield, the Reliquary Shield of the First Witness and the Reliquary of the First Inscription (one Tiny item each).
- **The Prayer Book and the Liturgical Book** say on their rows how many spells are written in them, and which.
- These need TRG Prime 3.721.132. On an older version they are plain gear, as before. No entry in any compendium changed.

## 0.13.11 — 29 December 2026 — heritage portraits

- **The 20 heritages have their own portraits** (Graham, 29 December 2026): Arathi, Ashen, Avenor, Dornai, Karuum, Kelvan, Korath, Lumari, Lumeri, Morrai, Morrin, Nethri, Sapiren, Serel, Sevrai, Thaeli, Tharos, Vaelori, Velari and Velori. They showed other pictures of the core's.
- **So do the Heritage feats** Vesperyn, Morrowmade, Dawn-Blooded, Dread-Blooded, Order-Blooded, Chaos-Blooded and Balance-Blooded. Every other feat keeps this book's hue.
- A character who already has one takes the portrait when the GM opens the world on TRG Prime 3.721.129, or through Refresh Items on any version. Nothing else in any entry changed.

## 0.13.10 — 29 December 2026 — archetype portraits

- **The 22 archetypes have their own portraits** (Graham, 29 December 2026), on the feat that begins each: Hedge Witch, Inquisitor, Lifebearer, Liturgist, Martyr, Oathkeeper, Prophet, Reliquarian, Sage, Spirit Walker, Undead Hunter, Undead Liege, Unliving Ghost, Unliving Ghoul, Unliving Lich, Unliving Mummy, Unliving Skeleton, Unliving Vampire, Unliving Zombie, Veil Warden, Votary and Waywarden. Undead Hunter and Undead Liege had no picture supplied and show the Inquisitor's and Eldritch Arts' Grave Pact's.
- Every other feat keeps this book's hue, as before.
- A character who already has one takes the portrait when the GM opens the world on TRG Prime 3.721.128, or through Refresh Items on any version. Nothing else in any entry changed.

## 0.13.9 — 29 December 2026 — background portraits

- **12 backgrounds have their own portraits** (Graham, 29 December 2026): Battlefield Chaplain, Doctrine Keeper, Excommunicate, Funeral Cantor, Grave Custodian, Oath Witness, Pilgrim Envoy, Reliquary Seeker, Sacred Chirurgeon, Shrine Mason, Spirit Medium and Temple Chronicler. They were the core backgrounds' pictures in gold.
- A character who already has one takes the portrait when the GM opens the world on TRG Prime 3.721.127, or through Refresh Items on any version. Nothing else in any entry changed.

## 0.13.8 — 29 December 2026 — class portraits

- **Archivist, Folkwarden, Grimward, Healer and Shaman have their own portraits** (Graham, 29 December 2026), in the compendium and wherever the class is picked. They were the core classes' pictures in gold.
- Class abilities keep this book's own hue, as before.
- A character already of one of these classes takes the portrait when the GM opens the world on TRG Prime 3.721.126, or through Refresh Items on any version. Nothing else in any entry changed.

## 0.13.7 — 29 December 2026 — race portraits

- **Eshari, Kethrani, Myrathi and Rhevani have their own portraits** (Graham, 29 December 2026), in the compendium and wherever the race is picked. They were borrowed pictures of the core's races and a mushroom.
- A character already of one of these races takes the portrait when the GM opens the world on TRG Prime 3.721.125, or through Refresh Items on any version. A picture you chose yourself is left alone when the world opens. Nothing else in any entry changed.

## 0.13.6 — 19 December 2026 — Sunlight Weakness is the In Sunlight condition

- **Sunlight Weakness** (the Unliving Vampire's) now says to tick TRG Prime's new **In Sunlight** condition, which applies injured 2 and slowed 2 and suppresses Fast Healing until it is unticked (Graham, 19 December 2026: the per-round sunlight card was "very busy"). The scene and token Sunlit settings it described are gone from TRG Prime 3.721.79. Text only; no rules change.

## 0.13.5 — 16 December 2026 — Chapter 5's existing feats brought to V1.2

- **Existing racial and class feats** now follow V1.2's lists (Graham, 16 December 2026).
  - Added: Ephemeral Echo for the Rhevani, Eternal Scholar for the Kethrani (Sapiren only), Rapid Regrowth for the Myrathi, Primal Endurance for the Folkwarden and the Shaman, and Ethereal Insight for the Shaman.
  - Limited to a heritage: Ethereal Trick (Velari) and Stone-Like Endurance (Karuum).
  - Feats marked (EA) or (ES) are offered only while Eldritch Arts or Echoes of Steel is active. The Shaman's Spirit Guide conditions stay player-checked.
- See `release-notes-0.13.5.md`.

## 0.13.4 — 11 December 2026 — the source restored, on TRG Prime 3.721.42

- **Source restored.** 0.13.0–0.13.3 were never pushed, and their source tree was lost; only the installed 0.13.3 package survived. This release rebuilds the full source from it on top of 0.12.6. The 68 documents of the V1.2 expansion are kept as recovered JSON (`tools/content/recovered-0.13/`), laid into the packs by `tools/content/recovered.mjs`; 0.13.3's Spellbook change is back in the builders. The rebuilt packs match the installed 0.13.3 packs document for document, apart from Foundry V14's own migration of those installed packs.
- **Fixed again (from 0.13.2, lost from 0.13.3).** A token placed after the scene loaded has its conditions recorded as it is placed, so Intercessor's Hand, Grace Unbound and Burdenbearer's Vow are offered the first time it gains a condition. Restoring Grace's line in the Warp? dialog says when the warp is applied for you and when you tick it.
- **Harness.** The eleven suites re-pinned to 0.13.4 and the expansion's counts; new `verify-expansion` (35 checks). 9,690 checks, all green, against TRG Prime 3.721.42.
- **Live.** A Blessed placed after the scene loaded was offered Grace Unbound against her own Deafened.
- **Manifest.** Verified on TRG Prime 3.721.42; still requires 3.707.2.
- See `release-notes-0.13.4.md`.

## 0.13.3 — 24 November 2026 (rebuilt from a package; recorded in 0.13.4)

- The Archivist is granted the core's one Spellbook instead of the Prayer Book, which stays in the compendium, granted by nothing. Built from the installed 0.13.1 package, so it lacked 0.13.2's two fixes.

## 0.13.2 — 23 November 2026 (recorded in 0.13.4)

- A newly placed token's first condition was missed by the expansion's condition watchers; Restoring Grace's Warp? line clarified.

## 0.13.1 — 23 November 2026 (recorded in 0.13.4)

- Restoring Grace applies its 2-PP warp without raising the Casting DC.

## 0.13.0 — 23 November 2026 — the V1.2 expansion (recorded in 0.13.4)

- 68 documents from *TRG Prime: Pillars of Faith* V1.2: Alchemist, Blessed by the Gods and Medic class feats on the core's archetypes; the Undead Hunter and Undead Liege archetypes with Grave Sense and Grave Command; two Halfling feats; six specialist spells; the Prepared trait; mutagens and tinctures; 60 icons. Requires TRG Prime 3.707.2.

## 0.12.5 — 17 November 2026

- **Fixed.** A keep-better reroll no longer prints its line twice. A line is added only when an ally answered.
- **Live test.** 0.12.4 was tested live: 12 entries passed, and Judgement on a Grimward spell and Expert Autopsist were not tested. See `release-notes-0.12.5.md`.
- **Reinstall.** The installed Deep-Rooted Ironcap was stale, so delete the module folder before installing.

## 0.12.4 — 16 November 2026 — on TRG Prime 3.696.0

**Requires TRG Prime 3.696.0.** Document ids are unchanged. Adopts the core proposals built in 3.696.0. Eleven class-C entries are automated (C 85 → 74); full notes are in `release-notes-0.12.4.md`.

- **Rerolls (F19).** Spirit Intercession, Continuity Unbroken, Vowbound Resolve and Revelation in Crisis are offered as the save fails. The system rerolls and keeps the better result.
- **Riders (F20).** Blood Awakened's Bite or Fangs adds 1d6 essence. Hunter's Fangs causes Bleed 1 on a critical.
- **Counteracts (F21).** Break the Evil Eye and Sever Influence always ask. Their "+1 additional effect" warps, and Sever Soulchain's, take a second effect.
- **Equipment and feats (F22–F26):**
  - Ossuary Lamellar: DR against slashing.
  - Deep-Rooted Ironcap: forced movement 5 feet shorter.
  - Ossuary Board: Shove with the bash.
  - Expert Autopsist: the Critical's +4.
  - Redundant Anatomy: offered after a critical injury.
- **Judgement and Final Sanction (F27).** Judgement reaches a Grimward spell. Final Sanction's −1 status to DB lands on a critical.
- **New:** `module/core-reactions.mjs`; `verify-audit` section P; `tools/audit-matrix/gen-audit-0124.py`.

## 0.12.3 — 16 November 2026 — on TRG Prime 3.695.0

**Requires TRG Prime 3.695.0.** Document ids are unchanged.

- **Eternal Resonance.** Fixed. 0.12.2's casting option never reached an innate cast: the core shows no Casting Conditions prompt for one (found live). The feat now declares `spellDCBonus` and `spellAttackBonus` rows (`innateOnly`, `itemCasts`), which TRG Prime 3.695.0 reads on every cast.
- **Mummy Rot.** It also declares `flags.trg-prime.cureSequence`, so a cast Remove Curse and Remove Disease (3.695.0) follow the order too. Cleansing Radiance now keeps its steps where the core does (`flags.trg-prime.cureSteps`), so a Cleansing Radiance step and a cast spell count towards the same cure.

## 0.12.2 — 16 November 2026 — rulings U6–U8

Requires TRG Prime 3.689.1+, verified on 3.694.0. Document ids unchanged.

- **F17.** Eternal Resonance: +1 racial to the attack roll and Save DC of every innate spell, as a required casting option (ruling U7).
- **F18.** Cleansing Radiance applies its effect directly, through the GM for another's creature (ruling U8). New relay action `cleanse`.
- **Mummy Rot** must be cured with Remove Curse and then Remove Disease, as Fiends & Fables says (declared `cureSequence`; Cleansing Radiance follows it). The core's Remove Disease does not yet: CD13.
- **U6.** Plate of the Sealed Sepulchre keeps plain essence Resistance.
- **H4.** The Liturgical Book sweep tolerates an item already removed.
- Installed 0.12.1 retested live (see the test report). verify-audit section O; 9,634 checks.

## 0.12.1 — 16 November 2026 — review fixes and rulings

Requires TRG Prime 3.689.1+, verified on 3.694.0. Document ids unchanged.

### Fixed

- **F11.** Elemental Spirit grants its bonus Verdant cantrip of the chosen element, outside cantrips known. A character who chose earlier Uses it again to take it.
- **F12.** Second Discipline no longer brings the second discipline's 7th-level Advanced Specialist Spell (`module/second-discipline.mjs`).
- **F13.** Sacred Marginalia's Use adds its four Divinity spells to the Prayer Book, outside the level ladder.
- **F14.** The Liturgist's book records its spells. The daily selection and Liturgy of Prayer's pick are granted spells, swept at daily preparation or at the end of the turn. Liturgy of Prayer is limited to recorded spells. New `module/liturgy.mjs`.
- **F15.** The Lantern of the Veil (20 ft) and the Lantern of the Last Road relic (30 ft) shed registered magical light while held and invested. The relic gives Resistance to essence. New `module/item-lights.mjs`.
- **F16.** Final Toll's Use lands its ladder: no Reactions, −1 status to attacks and Slowed 1. Sacred Toll stays expended.

### Rulings (Graham, 16 November 2026)

- **U1.** Gift of Healing's and Healer's Touch's extra HP does nothing on a Dying recipient.
- **U2.** Lumeri/Lumari light is magical.
- **U3.** Break the Evil Eye and Sever Influence counteract Enchantment, with the voluntary-effect warning.
- **U4.** Effects on Invested-trait items wait for Invest Item (module half). The core half is `core-patches/core-invested-conditionals.diff`, not applied.
- **U5.** Lifeline and Not Yet Finished set Fatigued to at least 1.

### Audit

- The inventory had cut every description at 600 characters, which hid most sheet lines from the classifier. Re-run with full text and a broader manual-step scan: A 318, B 222, C 86, D 35.
- New `verify-audit` sections J–N (89 checks).

## 0.12.0 — 16 November 2026 — the automation audit

Requires TRG Prime 3.689.1+, verified on 3.694.0. Document ids unchanged.

### Fixed

- **F1 (critical).** Race Speed (Eshari, Kethrani, Myrathi, Rhevani) and Sevrai's +5 ft write `system.combat.movement.land.base`. The bare node replaced the speed pool, and any later Speed bonus crashed actor preparation.
- **F2 (major).** Healer abilities and the healing feats heal through TRG Prime's `healActor`: the Dying rule, the Unconscious clear, and the GM relay. Temporary HP, condition steps and Lifeline go through the module socket for creatures the player does not own. New `module/relay.mjs`.
- **F3.** Break the Evil Eye, Sever Influence and Sever Soulchain carry the core `counteract` row (curse/possession/fear; curse/possession; possession).
- **F4.** Expel Possessor rolls a `counteractRoll` like Exorcise; its +4 PP warp gives +2 circumstance.
- **F5.** An item effect flagged `worn` is suppressed while the item is unequipped (Plate of the Sealed Sepulchre). New `module/worn-effects.mjs`, through `registerEffectSuppressor`.
- **F6.** Bloom Light and Lantern Glow are registered light sources; the token is lit and restored.
- **F7.** Blood Awakened and Perfected Aberration declare `fastHealing: 1`.
- **F8.** Vesperyn grants Darkvision in place of a duplicate Nightvision. New `module/vesperyn.mjs`.
- **F9.** Not Yet Finished clears the Dying the blow gave (shared Lifeline step).
- **F10.** First Age Theologian offers Intelligence for Wisdom (`valueFrom: "intelligence-wisdom"`).

### Changed

- The loader requires 3.689.1, matching the manifest. The manifest records `verified: 3.694.0`.
- All 22 packs rebuilt and compacted.
- Harness re-pinned to 0.12.0 / 3.689.1.
- `verify-classes` reads the repertoire call where TRG Prime 3.674.0 moved it.
- `verify-feats` normalises scaled conditional rows.
- `verify-grimoire` count raised from 2,111 to 2,121.

### Added

- `tools/verify-audit.mjs`.
- `tools/audit-matrix/`: the inventory and matrix generator.
- The five 0.12.0 reports.

## 0.11.4 and 0.11.3 — November 2026

- Manifest minimum raised to TRG Prime 3.689.1. No release notes shipped with them.

## 0.11.2 — artwork

- Gold artwork on 513 entries.
- Packs rebuilt.

## 0.11.1 — 9 October 2026

- Live-test fixes from the automation pass:
  - Anchored Soul's awareness line;
  - Exorcise's warp as `bonusValue` / `bonusMax`;
  - Sever Influence wording;
  - Nine-Herb Restorative's warp note.

## 0.11.0 — 8 October 2026 — the automation pass and Undead Lords

- See `release-notes-0.11.0.md`.

## 0.10.0 — Chapter 8: Spirits & Haunts

- See `release-notes-0.10.0.md`.

## 0.9.0 – 0.9.3 — Chapter 9: the Unliving

- See `release-notes-0.9.0.md` to `release-notes-0.9.3.md`.

## 0.1.0 – 0.8.1 — foundations, classes, feats, Grimoire, equipment, magic items

- See the release notes for each version.
