# Design audit: the brief against the build (December 2026)

`docs/DESIGN.md` (the design brief) and `docs/STAGES.md` (the stage tables) were written early. This audit compared every concrete promise in them with what the game does now: the simulation (`src/sim/`), `params.json`, `captions.json`, the screens (`src/app/`, `src/ui/`), the advisor notes (which override earlier assumptions) and the balance report (measured lengths and death rates).

For each mismatch one side was wrong:
- **Doc:** the game changed on purpose (decision log or advisor notes), so the doc now describes the game as it is. Obsolete sections were rewritten, not dropped; the old promise is named in the table below.
- **Game (fixed):** the game fell short of a promise that still stands, and the fix was small.
- **Owner:** a bigger gap or a real design choice. Not built; listed under "For the owner" with a recommendation.

## Summary

| Kind | Count |
|---|---:|
| Doc out of date, updated | 54 |
| Game fixed | 2 |
| Doc updated, with the gap left for the owner | 8 |
| **Mismatches in all** | **64** |

Nothing saved changed shape and no determinism hash moved.

## Mismatches

### docs/DESIGN.md

| # | Promise in the brief | What the game does | Wrong side | What was done |
|---|---|---|---|---|
| 1 | Status: "the build is under way, one playable milestone at a time" | The whole life is playable and published; work goes by the improvement plan's tracks | Doc | Status line rewritten, pointing here and to `IMPROVEMENT_PLAN.md` |
| 2 | v1 gillnets "at the river mouth" | Gillnet lines on the approach to the mouths, worked from skiffs; how many follows the run, none when the fishery closes | Doc | Rewritten |
| 3 | Subsistence set nets shown neutrally, as part of the landscape | Not in the main game; set nets and subsistence nets appear only on a changing river, as extra lines in big runs | Owner | Doc says so; item C below. Done 5 Dec: set nets along the shore by the home mouth as scenery (no caption yet) |
| 4 | One life about 30 minutes; stage targets 2/5/4/6/7/5 min | First life about 15 min of bot play (a person 18-22), later lives about 12; the owner's aim is now 20-30 min for a first life | Owner | Table now has the target and today's first-life and later-life lengths; item A |
| 5 | Egg stage: "wriggles to stay oxygenated, then emerges at night"; threats include scavengers | Faces the current, sinks, crawls; swims up toward the light (advisor round 2); threats are surges, flood, low-oxygen pocket, sculpin, silt | Doc | Rewritten |
| 6 | Fry avoid "trout and diving birds" | Dolly Varden (char) and mergansers (the only bird the notes support), through lake days | Doc | Rewritten |
| 7 | Smolt run: "a short sprint, including the change to saltwater" | A night run in a school, ending in an estuary at first light where salt readiness is played | Doc | Rewritten |
| 8 | Ocean: five distinct events (krill feed, orca pass, seal ambush, crowded year, maturation) | A route through the seasons, one hunter and two food patches each, the reveal in the first autumn | Doc | Rewritten |
| 9 | Return: "gillnet gauntlet, then the river and the lake", homing by smell | Also the magnetic track at sea, rapids and a falls, bears and anglers, and the lake crossing | Doc | Rewritten |
| 10 | A sibling takes over "at the last encounter, not at the start of the stage" | At the last checkpoint: partway through the fry, smolt, ocean and return stages; the short egg and spawning stages restart from their start | Doc | Rewritten; the checkpoint list is in STAGES.md |
| 11 | Autosave at each stage boundary | Also at each mid-stage checkpoint, at a death and at the end of a life | Doc | Updated |
| 12 | "v1 ships with creek spawning only. Lake beach and river come later" | All three habitats | Doc | Rewritten |
| 13 | A caption explains why jack rates differ (low in Bristol Bay, far higher at Kodiak's Frazer Lake) | Captions and journal say jacks are rare (1-2 in 100, 10% extremely high) and commonest in creeks with bank cover; Frazer Lake is never mentioned | Owner | Doc says so; item D (needs the advisor) |
| 14 | The family tree shows every ancestor's "traits, journey and death" | Tree nodes show sex, role, habitat, how it spawned or died, eggs, fitness; traits are in the drift chart; an ancestor's journey can't be opened | Owner | Doc says so; item E. Done 5 Dec: a tree node opens that fish's journey |
| 15 | Each offspring "shows its traits and sex" | Also a portrait, trait bars against the river's average, a line on the coming year, and a Suggested badge on Field guide | Doc | Updated |
| 16 | Wild extinction: "you start a new lineage" | Also "a stray from this river" founds a new line there | Doc | Updated |
| 17 | Run size as strong or weak year-classes | The run carries over between generations (Ricker curve, fishery, lake food), drawn as a run chart | Doc | Updated |
| 18 | Recap says "how far it travelled" | A life map of the route; no distance | Doc | Updated (the route says it better than a number) |
| 19 | Score: offspring "compared against the fish's cohort" | Against the average spawner of its own sex that year (owner decision 2 Dec for males) | Doc | Updated |
| 20 | Body needs include injury | Wounds are drawn (gore setting) but have no effect on the body | Owner | Doc says so; item F |
| 21 | Senses: the lateral line | The warning rings stand for it; no sense overlay of its own | Doc | Updated |
| 22 | Predators in v1: bears, eagles, trout, diving birds, orcas, seals; salmon sharks later | Bears, char, mergansers and diving birds, gulls, seals, orcas, salmon sharks, a sculpin; eagles only scavenge | Doc | Rewritten |
| 23 | Every threat gives 1-2 s of warning | True of every predator (longer on Field guide); two deaths have no warning of their own: the unseen later-year roll at sea and a warm year's death before spawning | Doc | Updated, both named |
| 24 | Bears, eagles and birds attack from above | Eagles don't attack; gulls and mergansers do | Doc | Updated |
| 25 | Captions can show the real survival rate beside the player's | Captions give the real rates; brood-mates and the school show the losses | Doc | Updated |
| 26 | Graphics settings stored as a data table; v1 one level | Low, Medium, High and Auto, in code (presentation) | Doc | Updated |
| 27 | Any asset is logged with source and license | No assets: everything is made in code | Doc | Says so |
| 28 | First-person is a toggle | V cycles low chase, high and first-person | Doc | Updated |
| 29 | Controls: "WASD and the mouse steer, Shift bursts" | W swims, A/D or mouse steer, Space/C rise and dive, E acts; rebindable; gamepad and touch | Doc | Updated |
| 30 | HUD immersive by default, "sense overlays" | Minimal rings by default, the H panel, Documentary view | Doc | Updated |
| 31 | No dedicated accessibility features | Rebinding, gamepad, touch, caption size, high contrast, colour-blind markers, reduced motion, slower speeds, read aloud, screen-reader names | Doc | Updated |
| 32 | Field journal and recording script deferred | Both built; captions are queued, have short versions and are tagged by how sure they are | Doc | Updated |
| 33 | Ambience includes bears, eagles and boat engines; v1 ambient loops | Procedural soundscape and adaptive score; bears only in their warning and strike; no eagles or boat engines | Owner | Doc says so; item G. Done 5 Dec: an outboard hum at the skiffs (no eagles) |
| 34 | Tests "run on every push" | Public repo on every push; private repo on pull requests or by hand; Firefox and WebKit too | Doc | Updated |
| 35 | Stages load as the player reaches them | One script of about 1.5 MB, so nothing to load per stage (only the model gallery is separate) | Doc | Updated |
| 36 | Saves: persistent storage requested | Not requested; a localStorage copy backs up IndexedDB | Owner | Doc says so; item B. Done 5 Dec: asked once, after a new lineage or Continue |
| 37 | Rendering: caustics as an animated texture, shafts as cone meshes | Caustics in the bottom's shader; shafts are soft planes; Snell's window shows the world above | Doc | Updated |
| 38 | Hosting under `/sales-sparring/`, the repo must be public | Relative base path; development is private, the public `homewater` repository serves the site | Doc | Rewritten |
| 39 | Playtest tools "through a URL flag or a secret key" | URL flag only; also run, water and weather presets, the play log, the balance bots | Doc | Updated |
| 40 | The feedback button copies stage, traits, **settings and recent events** | It copied the stage and traits only | Game (fixed) | Run report now has the settings, siblings lost and the last 15 lines of the life (`src/app/runReport.ts`, tested) |
| 41 | Deferred to a later version: more graphics levels | Built | Doc | "Since added" list brought up to date |
| 42 | (not in the brief) | The Running dry challenge level | Doc | New "Challenges" section |
| 43 | Milestones 1-6 | All done; work since goes by the improvement plan | Doc | Note added |
| 44 | Check the title is unused before release | The game is published; no record of a check | Owner | Doc says so; item H |

### docs/STAGES.md

| # | Promise in the tables | What the game does | Wrong side | What was done |
|---|---|---|---|---|
| 45 | Length columns are "M1 and full game"; "M1 is a whole life of about 5 minutes" | The Now column is the game as built; a first life is about 15 min | Doc | Intro rewritten |
| 46 | Controls: V switches third/first-person; E "dig, charge, or dart in" | V cycles three views; charges are bursts; J, G, P, M, arrows, rebinding, gamepad, touch missing from the table | Doc | Table updated |
| 47 | Flood "about a third of the way through the yolk" | At 0.58 yolk left: about two fifths used | Doc | Corrected |
| 48 | Flood warning "shorter on Wild" | Wild uses the base value; longer on Field guide | Doc | Corrected |
| 49 | "The card after the flood says how many were lost" | A caption does | Doc | Corrected |
| 50 | The teaching Dolly Varden comes "after a few seconds" | In a first life only after a few bites and never before 15 s | Doc | Corrected |
| 51 | School shield "a little on Wild"; near-miss grace "under 1 s on Wild" | Wild uses the plain values since 2 Dec: 1.5 s | Doc | Corrected |
| 52 | Smolt full game: "with night runs" | The run is already at night | Doc | Moved into Now |
| 53 | Smolt failure: char, bird, merganser or seal | Gulls too | Doc | Added |
| 54 | Smolt about 50-80 s | 56-81 s in the balance report: about 1-1.3 min | Doc | Reworded |
| 55 | Ocean warnings longer after the reveal | On Field guide; on Wild about the same as before it | Doc | Corrected |
| 56 | Ocean table lacks the pacing work | Each hunter passes once at the edge of sight first; other sockeye schools cross; seabirds rest overhead | Doc | Added |
| 57 | At sea: a first life 4-4.7 min for 2-3 years; later lives 2-3.5 min | A first life about 4 min for 2 years and 6 for 3 (the ocean tests); later lives about 3.5 min on average (balance report) | Doc | Corrected |
| 58 | Return full game "with a lake crossing" | Built | Doc | Moved into Now |
| 59 | Lake: wait while the colours come on | Resting deep and still brings them on faster; bears at the lake's mouths and beaches | Doc | Added |
| 60 | Males and jacks "scored against the cohort" | Against an average male (`spawn.meanMaleShare`) | Doc | Corrected |
| 61 | Spawning about 2 min (female, jack), 1-1.5 min (large male) | About 1.5 min on average | Doc | Corrected |
| 62 | Siblings: checkpoint is a stage start or past the nets; Wild gives 3 siblings | Checkpoints in four stages (table added); Wild gives 2 | Doc | Rewritten |

### Other docs and data

| # | Promise | What the game does | Wrong side | What was done |
|---|---|---|---|---|
| 63 | `params.json`: `lineage.siblings.*` in units of "lives" | The value is the number of siblings (a brood is that plus one) | Game (fixed) | Units label corrected; no value changed |
| 64 | `docs/milestones/M1.md` Known gaps: "above the water only a sky and a tree line"; "sound is generated placeholders" | Stale duplicates of the updated bullets beside them (a merge left both) | Doc | The stale pair merged into the current ones; narration bullet mentions read-aloud; a pointer here |

A guard against the docs drifting again: `tests/unit/designAudit.test.ts` checks the brood sizes, school size, season cap and jack base rates quoted in DESIGN.md and STAGES.md against params.json.

## For the owner

These are the gaps between the design and the game that need your judgement (or the advisor's). Nothing here was built. (Done 5 Dec: items B, C, E and G, marked below.)

**A. How long a life is.** The brief planned about 30 minutes; you chose 20-30 for a first life. A first life is about 15 minutes for the bots and probably 18-22 for a person. The short stages against the brief's targets are the smolt run (about 1 min of 4), the return (about 2 of 7) and spawning (about 1.5 of 5). *Recommendation:* turn on the play log for a few real first lives before growing anything. If they still come in under 20 minutes, add decisions, not length: spawning and the smolt run are the best places (for example a second redd site to choose, or a choice of channel on the way to sea). *Done 11 Dec (the smolt run's channel):* partway down the river it now splits round an island: a fast, open main channel with birds about twice as often, or a slow side channel on the right under overhanging roots, where no bird strikes but two char lie in wait; the school takes the way the player takes (`src/sim/stages/smoltChannels.ts`, `smolt.channel.*`; off with `smolt.channelChoice.enabled` 0; a caption, a Field guide step, the stage cards' life map). For the bots the stage's length is unchanged (the main channel is quicker, the side channel slower, about 8 s against 13 s for a player following the lines): it adds a decision, not minutes. A Wild sibling restarting the nest now plays the shorter later-life nest (`docs/freshlook2.md`, For the owner item 4).

**B. Keeping saves safe.** Done 5 Dec: the game asks once per browser (`navigator.storage.persist()`, only if the storage isn't already persistent) right after a new lineage is started, a stray line founded or a save first continued; it remembers that it asked in localStorage, never waits on the answer and swallows every failure (`src/save/persist.ts`, `tests/unit/persist.test.ts`). It replaces an unconditional request at load that the audit missed. *(Original note follows.)* The brief says the game asks the browser for persistent storage, so the browser won't clear the lineage when space runs low. It doesn't ask. Chrome decides quietly; Firefox may show a "store data in persistent storage?" question. *Recommendation:* ask once, when a new lineage is started (so the question follows a click). Small change, worth it: a lost lineage is the worst thing that can happen to a player.

**C. Set nets and subsistence nets.** Done 5 Dec: on the return a few set nets stand along the shore beside the home river's mouth as scenery (two on Low, up to three on Medium and four on High): a line of floats running out from the bank with its mesh hanging below, a rope up the bank to a stake at the water's edge and a red buoy with its anchor line at the outer end (`src/render/env/setNets.ts`, tuning `setNetsConfig.ts`). They are render only, so a fish can't be caught in them: they stand only in the shallows by the bank, never across a river mouth, the gillnet lines (a changing river's extra set-net lines included), the skiffs or the magnetic track's path. Nothing above the water is drawn for them. No caption yet: the wording is an open question for the advisor (`docs/ADVISOR_NOTES.md`, "set nets as scenery"). Tests `tests/unit/setNets.test.ts`; shots `docs/gallery/setnets-*.png`. *(Original note follows.)* The brief wanted them shown neutrally, as part of the landscape and not as a threat. In the main game there are only commercial gillnets; set nets appear only on a changing river, and there as a threat. *Recommendation:* a few set nets along the shore near the river mouth as scenery you can't be caught in, with one plain caption. The wording should go to the advisor first.

**D. Why jacks are commoner in some places.** The brief promised a caption contrasting Bristol Bay's 1-2% with places like Kodiak's Frazer Lake, where jacks are far commoner. The game explains only the habitat side (creeks with bank cover). *Recommendation:* ask the advisor in round 3 whether to add it; the notes call 10% "extremely high", so the wording matters.

**E. An ancestor's journey.** Done 5 Dec: each recorded fish in the family tree is a button ("Show <name>'s journey"); a click, tap or Enter opens its life map in a panel below the tree, built from its saved record (`ancestorJourney` in `src/ui/lifeMap.ts`; no save change), on the Lineages page, the recap and the extinction screen. Close or Esc shuts it. Tests `tests/unit/ancestorJourney.test.ts`, `tests/smoke/journey.spec.ts`; shot `docs/gallery/ancestor-journey.png`. *(Original note follows.)* The brief says the family tree shows every ancestor's journey. Today you see the route map only for the life just lived. *Recommendation:* let a tap on a tree node open that fish's life map. The saved life records already hold what the map needs, so no save change.

**F. Injury.** Wounds are drawn but do nothing. *Recommendation:* leave it. Making wounds slow the fish would punish players twice for one near miss.

**G. Missing sounds and eagles.** Done 5 Dec (the outboard; eagles left as scavengers): a faint outboard idles at each gillnet skiff on the return, louder as the fish nears the end of a net line, none when the fishery is closed (`outboardNear`, `skiffSpots` in `src/audio/mood.ts`; `docs/audio.md`; `tests/unit/outboard.test.ts`). *(Original note follows.)* No boat engines at the nets and no eagle calls; eagles only scavenge. *Recommendation:* add a distant outboard hum near the gillnet skiffs (cheap, and it makes the nets easier to notice in Documentary view). Leave eagles as scavengers unless the advisor says they take live sockeye.

**H. The name.** The brief said to check that no other game is called Homewater before release. There is no record that anyone did. *Recommendation:* a quick search of the big game stores. Only you can decide what to do if something turns up.

Smaller notes, no action needed unless you disagree:
- On Wild, warnings at sea are not longer after the maturation reveal (Wild's own setting cancels it). That came with the Wild tuning and seems fine.
- Starving in the fry's winter costs growth but never kills. The tables have always said so; a death would need its own screen.
- The egg stage and spawning have no checkpoints partway through. Both are short, so a sibling losing a minute is fine.
