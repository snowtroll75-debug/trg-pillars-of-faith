# Pillars of Faith 0.13.5: Chapter 5's existing feats brought to V1.2

16 December 2026. Requires TRG Prime 3.707.2, verified on 3.721.42. No compendium changes.

## Why this release

Graham asked whether every sourcebook had its "existing feats" section. Checked against *Pillars of Faith* V1.2, this module's lists were the earlier ones. They held the core feats only, and none of the heritage limits.

## What changed

**Existing racial feats:**

| Race | V1.2 | Change |
|---|---|---|
| Rhevani | Ephemeral Echo (ES), Self Aware, Worldly | Ephemeral Echo added |
| Eshari | Ethereal Trick (Velari), Innate Courage | Ethereal Trick limited to the Velari |
| Kethrani | Eternal Scholar (Sapiren, EA), Self Aware | Eternal Scholar added, Sapiren only |
| Myrathi | Rapid Regrowth (ES), Stone-Like Endurance (Karuum) | Rapid Regrowth added; Stone-Like Endurance limited to the Karuum |

**Existing class feats:**
- **Folkwarden:** Primal Endurance (ES) added.
- **Shaman:** Ethereal Insight (EA) and Primal Endurance (ES) added. The book also ties its feats to a Spirit Guide: Animal Companion and Animal Soul (Beast), Ethereal Insight (Veil), Favoured Terrain (Land), Primal Endurance (Beast or Land). The core's class access cannot gate by Spirit Guide, so these conditions stay player-checked, as before.
- **Archivist, Grimward and Healer:** already as printed.

A feat marked (EA) or (ES) comes from Eldritch Arts or Echoes of Steel. It is offered only while that module is active.

## Checks

`verify-feats` now holds the lists to V1.2. It checks:
- that each bracketed heritage belongs to its race;
- that each limit reaches the core;
- that each (EA) or (ES) feat exists in that module's compendium source with the right kind.
