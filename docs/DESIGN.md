# Homewater: Design Brief

A sockeye salmon lifecycle simulator. Working title: **Homewater**.

Status: design reviewed and revised with the scientific advisor's answers (see ADVISOR_NOTES.md). The whole life is playable, published, and being deepened by the tracks in `docs/IMPROVEMENT_PLAN.md`. This brief was brought up to date with the game in the design audit of December 2026 (`docs/design-audit.md`); where it describes something not built yet, it says so.

## Expert input

The scientific advisor has answered two rounds of questions. Their answers, and how each one is applied, are in `docs/ADVISOR_NOTES.md`. They confirmed:
- A composite watershed rather than a real one.
- The six stages.
- The list of heritable traits.
- Gillnets and anglers as the human pressures (no trawl).
- Creek, lake beach and river as spawning habitats.
- Picking the next fish from three offspring.

Where this brief and the advisor notes differ, the notes win.

## Vision

A "life as a sockeye salmon" simulator. Realism comes from tactile detail and the depth of the systems, not from photoreal graphics. The player lives one sockeye's entire life, from egg to death after spawning. The bloodline carries on through the offspring the player chooses.

## Setting

- **Species:** Sockeye salmon (*Oncorhynchus nerka*). Its alternative male life histories, especially early-maturing "jacks" (sneaker males), are well studied in Bristol Bay and on Kodiak Island (see Sources).
- **Place:** For now, a fictional watershed modeled on Bristol Bay's lake systems: bay, then river, then a large lake, then spawning habitat. Bristol Bay's names, words and imagery belong to the Yup'ik, Dena'ina and Alutiiq/Sugpiaq communities who live there. Use none of them without consultation.
- **Human presence:** Present but not preachy.
  - **Gillnets:** size-selective commercial gillnets on the approach to the river mouths, worked from skiffs. How many lines there are follows the year's run: the fishery takes what is above an escapement goal, takes less in a small run and closes in a very small one. Captions say that the fishery is managed to let enough fish through to spawn.
  - **Set nets and subsistence nets** are shown neutrally, as part of the landscape rather than a threat to dodge: on the return a few set nets stand along the shore beside the home river's mouth (fewer on Low graphics), each a line of floats running out from the bank with its mesh hanging below, a rope up to a stake at the water's edge and a buoy at the outer end. They are scenery only, so a fish can't be caught in them, and they keep to the shallows by the bank, clear of the river mouths, the gillnet lines and the magnetic track. No caption names them yet (an open question for the advisor). On a changing river, set nets and subsistence nets also fish open runs harder, as extra lines on the approach in big runs (see below); those can catch a fish.
  - **Anglers** in the home river's pools (added after milestone 1). Their lures can hook a fish, which must fight free.
  - **Dropped:** a rare trawl sweep at sea. Sockeye are rarely caught in trawl fisheries, which mostly catch Chinook and chum.
  - **No dams**, true to Bristol Bay.

## Structure: one full life per run

The brief's first aim was about 30 minutes a life. The owner's current aim (November 2026) is a first life of 20-30 minutes with real decisions, and later lives as shorter vignettes. Today a first life takes about 15 minutes of bot play (a person likely 18-22 minutes) and a later life about 12 (`docs/balance/REPORT.md`).

Six stages with unequal time budgets, matched to their content. Each stage is a few authored encounters in bounded areas, joined by time-skip transitions. None of them is an open world.

| Stage | Target length | Now: first life | Now: later lives |
|---|---|---|---|
| 1. Egg and alevin | 2 min, then a 1-minute vignette | About 2 min (a Wild sibling restarting it: under 1 min) | Under 1 min |
| 2. Fry in the lake | 5 min, shortened after the first life | About 2.5-3 min (plus 1.5 for a second lake year) | About 2.3 min |
| 3. Smolt run downriver | 4 min | About 1-1.3 min | Same |
| 4. Ocean years | 6 min | About 4 min for 2 years, 6 for 3 (a jack about 2) | About 3.5 min |
| 5. Return | 7 min | About 2 min | About 1.75 min |
| 6. Spawning and death | 5 min | About 1.5 min | Same |

The smolt run, the return and spawning are well short of their targets. Whether to grow them, and how, is the owner's call (`docs/design-audit.md`).

1. **Egg and alevin:** In the gravel. The alevin faces into the current and keeps low in the gravel; it can crawl a short way between the stones. Threats: flow surges, a flood, a low-oxygen pocket, a sculpin and silt. When the yolk is nearly used it swims up toward the light (the advisor: alevin orient toward the light), rather than emerging at night as first planned.
2. **Fry in the lake:** Feeding on plankton through lake days (dawn, day, dusk, night), avoiding Dolly Varden (char) and mergansers, and surviving winter under the ice; then the spring choice to leave or stay a second year. In the first life this is where swimming is taught.
3. **Smolt run downriver:** A night run in a school, a gauntlet of char, birds, mergansers, gulls and seals, ending in the brackish estuary at first light, where the change to salt water (osmoregulation) is played. Partway down the river splits round an island: a fast, open main channel with more birds overhead, or a slow side channel under the roots where birds can't reach but char lie in wait; the school takes the way the player takes (a game device; `docs/STAGES.md`).
4. **Ocean years:** A route through the seasons with time skips and an ocean map between them, not one open arena. Each season has a shallow and a deep food patch (a drifting krill swarm with a few small fish and squid) and one hunter: a seal, an orca, a salmon shark, or in a crowded year the pink salmon competing for the food. The maturation reveal comes in the first autumn.

   Whether a male matures early as a jack is set by his genes and his growth, which can be partly before the ocean. The game reveals it to the player rather than asking them to decide.
5. **Return:** The magnetic track across open water, the gillnets, the right river mouth, then the home river (rapids, a falls to leap, bears and anglers) and the crossing of the nursery lake to the home stream or beach. Salmon stop eating on the return, so the fish lives on its fat reserves; finding home relies on the magnetic sense at sea and on smell from the river mouth.
6. **Spawning and death:**
   - **Females:** Choose a site, dig a nest (redd) and guard it. Two sites are marked, the best gravel among other redds or finer gravel on its own where fewer rival females come in the game; once the eggs are covered and she has guarded a while, the player may let the season pass, and the rest plays out as she was guarding (`docs/STAGES.md`, Spawning).
   - **Males:** Fight as a large hook-jawed male, or sneak in as a jack. The traits decide which; the player plays it out.
   - **Senescence and death:** Salmon die after spawning. Their bodies decay, and the carcass feeds the ecosystem.

**Before any stage is built,** write a one-page table for it. The table gives the stage's main verb, the decision the player makes, the threats, how failure happens, and the target length. If a stage has no real decision, it gets shortened.

## What is a choice and what is a trait

- **Traits** are set by inheritance plus chance. They shape the odds and the fish's body:
  - Size and shape
  - Jack tendency
  - Run timing
  - Ocean age
  - Homing fidelity
- **Choices** are what the player does within those odds: routes (which river channel on the smolt run), when to burst, when to hide, which redd site, whether to guard to the end or let the season pass, when to sneak in or fight.
- **Choices are never inherited.** Only traits pass to offspring.
- **Ocean age 1** (returning after one year at sea) is for males only. Those are the jacks.

## Lineage and genetics

- **Death:** Permanent. Each life starts with a brood that works as several lives: the fish and its siblings, 6 lives on Field guide and 3 on Wild (`lineage.siblings.*`). If your fish dies before spawning, you take over a sibling at the last checkpoint. Most stages have checkpoints partway through (the list is in `docs/STAGES.md`, Siblings); the egg stage and spawning, both short, restart from their beginning (on Wild a sibling restarting the egg stage plays the shorter later-life nest: the flood and one other event).
- **First fish of a new lineage:** There are three ways to start:
  - **Quick start:** a default fish.
  - **Custom:** set the starting traits and sex, within realistic limits.
  - **Start as a jack:** a male with the early-maturing jack life history locked in. He returns small after one ocean year and spawns using sneaker tactics.
- **Next generation:** After a successful spawn, the player **picks** the next fish from **three** offspring. Each card shows its sex, a portrait in spawning dress, six trait bars against the home river's average, and one line on what its traits mean in the coming year (shown before the year is rolled). On Field guide a Suggested badge marks the best fit when it clearly stands out.
- **Names:** For each fish the player plays, the game suggests a name.
  - **Accept:** one click.
  - **Reroll:** get another suggestion.
  - **Own name:** type any name instead.
  - **Style of suggestions:** short nature names from the setting, such as Alder, Tamarack, Silt or Ember.
- **Saving:** The game autosaves at each stage boundary and at each mid-stage checkpoint, and when a fish dies or a life ends. The lineage can be exported and imported as a file (on the Lineages page), because browsers can wipe stored data.
- **Spawning habitat:** Each lineage belongs to its natal habitat. A fish homes to where it was born. Only strays change habitat. The first fish of a lineage chooses its habitat: **creek** (where jacks are most common), **river** or **lake beach**. River fish are larger and deeper-bodied, beach fish more so; bears are most frequent in creeks; jacks have three hiding spots under a creek bank, two on a river and one boulder on a beach.
- **Inherited traits:** Partly heritable, plus environmental noise. Each trait must have an effect the player can feel in play, or it is cut.
  - Jack vs. large-male tendency. In DeFilippo et al. (2019, Frazer Lake, Kodiak), a cohort's jack rate tracks the share of jacks among its sires. The heritability used in the game is 0.4, a middle value; published estimates vary widely between populations.
  - Body size and growth rate
  - Run timing (early or late)
  - Ocean age (1–3 years; 1 for males only)
  - Homing fidelity (whether the fish may stray to another stream)
  - Body shape: streamlined creek fish vs. deep-bodied beach and lake spawners
  - For females, egg size vs. egg count
- **Jack frequency:** Base jack rates depend on habitat. They are highest in small creeks with bank cover (DeFilippo et al. 2018). They are low across Bristol Bay overall: about 1–2% has been reported for the Wood River system. They can be far higher in places like Kodiak's Frazer Lake. In the game, the jack reveal and the journal say jacks are rare (1-2 in 100 males in a typical Bristol Bay run, 10% extremely high) and commonest in small creeks with bank cover. The comparison with Frazer Lake is not in the game yet; it is left for the advisor (`docs/design-audit.md`).
- **Jack mating success** depends on how common jacks are and on habitat cover. Both male strategies can persist.
- **Persistence:** A family tree shows every ancestor's sex, role, habitat, how it spawned or died, its eggs and relative fitness; the trait-drift chart shows how the traits moved. The journey is drawn as a life map for the life just lived (on the recap) and for the last life of an extinct line, and any ancestor's journey opens from its node in the tree (click, tap or Enter), built from its saved life record.
- **Extinction:** Depends on difficulty, if a whole brood dies before any fish spawns.
  - **"Field guide":** You can continue as a stray from another population that joins your home stream, as real strays sometimes do. The tree continues with a new branch.
  - **"Wild":** The line ends. It is archived as extinct, with an ending screen for the line. Then you start a new lineage, or **a stray from this river** founds a new line in the same river. The stray is an adult from another river, coming in from the sea (owner decision 12 Dec, option (f) of `docs/balance/wild-restart-options.md`): its life starts at the return (the coast and nets, the home river, the falls, the lake crossing) and ends on the grounds, with two siblings as for any Wild life. It knows this river's smell only faintly (`imprint.strayAdult`), so its search is harder but the scent never vanishes. Its earlier life is filled in as a typical one elsewhere (its role, sea years and size are decided as for any fish). If it spawns, its young are the first of the line born here and live whole lives (a later life: the shorter nest). Deaths in a living line cost what they always did; only recovery from an extinction is shorter. The stage card, the life map (a route that starts at sea), the recap and the family tree (a "stray adult" tag) say so. Field guide lines never die out, so they are unchanged.

## Year-to-year conditions

Each generation is born into a randomly varied world:
- Run size: strong or weak year-classes, meaning more or fewer rivals. The run carries over: each lineage lives in a river whose run follows its parents' escapement (a Ricker curve with noise, lower after a crowded ocean), a fishery takes what is above an escapement goal, and a crowded lake shares its plankton thinly. The run is drawn as a chart on the recap and the Lineages page.
- Ocean competition: a crowded ocean means slower growth and smaller fish
- Water temperature, including warm years
- River flow: low-water or flood years

The same traits can thrive in one generation and fail in the next. That is bet hedging, as the advisor described it. The year interacts with traits:
- **Warm years** favour early-run fish; **cool years** favour late-run fish.
- **High water** is harder on early-run and deep-bodied fish.
- **Low water** lets bears reach deep-bodied fish more easily.
- **Big runs** bring more big males: harder for large males, more openings for jacks. **Small runs** are the reverse.
- **Crowded ocean years** (pink salmon) mean smaller fish.

The year card and the recap say what the year favoured.

**Changing river (optional mode, off by default).** Chosen when a lineage is founded; the main game stays a healthy Bristol Bay-type river with no dams. On a changing river, over the generations: summers warm, some years bring logging silt into the spawning gravel, hatchery strays join the run, and set nets and subsistence nets fish open runs harder, easing off after small runs. Each change shows on the stage card where it matters and as a mark on the run chart, and the Lineages page and the recap say what has changed since the line began. All rates are game placeholders (`change.*`).

## End-of-life summary

After spawning and death, a short sequence plays: the carcass decays and feeds the stream and forest, the seasons pass, and the eggs hatch. It is a series of skippable fades rather than a full cinematic. Then the life ends with a recap and a score.
- **Recap,** in pages: **Your life** (eggs, life history, siblings lost, and a life map of the route from where the fish hatched, with what happened and where each sibling died), **Your river** (the year, what it favoured, the run chart), **Your line** (score, family tree, trait drift, records) and **Next generation**. A fish that dies before spawning gets a death screen with the science behind its death. The recap draws the route rather than giving a distance travelled.
- **Score:** the young the fish leaves (eggs laid or fertilized, times their chance of surviving) against the average spawner of its sex that year. It does not reward distance or years lived, which would unfairly penalize jacks.

### Score across generations

The lineage score rewards a line for lasting and for doing well, and is shown on the recap with a one-line explanation:
- **Persistence:** 100 points for each generation that spawns (`lineage.score.perSpawn`).
- **Fitness:** 100 points × each spawn's relative fitness against the average spawner of its sex that year (`lineage.score.perFitness`), counted up to 3× (`lineage.score.fitnessCap`) so one lucky spawn can't outweigh a long line.
- A life that dies before spawning adds nothing. Years lived and distance travelled still count for nothing, so jacks are not penalized.
- Computed by `lineageScore()` in `src/sim/records.ts`.

### Lineage records, extinction and the Lineages page

- **Records** across every lineage in the save (the current one and up to 20 archived): longest line, most eggs in one life, largest fish, most jacks in a line, best lineage score, and the longest line on each difficulty. Shown on the recap, the extinction screen and the **Lineages** page from the title screen.
- **Family tree:** one node per generation's played fish, with sex, jack or large male, habitat, stray marker ("stray adult" for a founder that came in from the sea), how it spawned or died, eggs and relative fitness. Siblings lost are small marks; offspring not chosen show faintly. Past 12 generations it switches to one line per generation and scrolls, opening at the newest.
- **Extinction (Wild):** an ending screen for the line: how long it lasted, its best fish, a chart of how the mean inherited value of each trait drifted per generation, and the years it lived through. Then a new lineage, or **a stray from this river**: on Wild an adult from another population, coming in from the sea, founds a new line there, starting at the return. The player chooses the stray's sex (female the first time, then the last choice made on that browser; owner decision 13 Dec).

## Realism systems

- **Body needs:** Hunger and fat reserves, fatigue (energy), water temperature and dissolved oxygen (the alevin's oxygen in the gravel, heat stress and a lasting heat toll on the return), readiness for salt water in the estuary, and strength (senescence) on the spawning grounds. Injury is drawn (wounds from near misses, fights, hooks and nets, under the gore setting) but has no effect on the body yet.
- **Senses:**
  - Smell-based homing (natal stream imprinting). This has a visible direction cue, so players can read it: scent specks, clearer for a fish that learned home well.
  - The magnetic sense at sea, drawn as a faint track of soft glows.
  - The lateral line, which senses movement and pressure in the water: the rings that warn of a char's lunge or chase stand for it. It has no sense overlay of its own.
  - Limited underwater visibility. This also helps performance.
- **Water:** Current strength, temperature, oxygen, and the freshwater/saltwater change (osmoregulation) in the estuary.
- **Ecosystem:**
  - **Predators:** bears (the home river, the lake's shores and the spawning grounds), Dolly Varden (char), mergansers and other diving birds, gulls, harbour seals, orcas, salmon sharks, and in the gravel a sculpin (a game choice from published research; not in the advisor's notes). Anglers and gillnets are the human pressures. Eagles and gulls scavenge carcasses on the grounds and an eagle may take a drifting dead fish; eagles don't hunt the player.
  - **Prey:** plankton in the lake; at sea a krill swarm with a few small fish and squid.
  - **Others:** rivals and mates, brood-mates in the nest, the smolt school, other sockeye at sea and on the way home, the pink salmon of crowded years, and a crowd of other spawners on the grounds.
- **Spawning behavior:** Distinct male and female roles, and the two male strategies.

## Readability rules

- **Warnings:** Every threat gives warning first, usually 1–2 seconds or more and longer on Field guide: a shadow, rings in the water (the lateral line), a splash or a sound, plus a threat marker unless Documentary view is on. On the smolt run hunters come one at a time: a bird, merganser or seal waits while another is warning this fish. Most deaths should come from the player's mistakes, with clear warnings, not from bad luck. Two deaths come without a warning of their own: the unseen roll for each later year at sea, which carries part of the advisor's "about half survive each later year", and, in a warm year, dying before spawning on the grounds (the heat toll that brings it is shown on the way up the river).
- **Threats from above:** Bears and birds (diving birds, mergansers, gulls) attack from above, so the camera and the cues have to show them: markers sit over the strike spot at the fish's depth, and shadows fall on the surface and the bed.
- **Clarity:** Realism never outranks clarity.

## Difficulty and tone

- **Adjustable difficulty:** From "Field guide" (forgiving) to "Wild" (harsher, closer to real odds). Real odds of well under 1% would end nearly every lineage, so "Wild" is never presented as true odds. Captions give the real survival rates (10-20% of eggs emerge, 5-10% of fry leave the lake, about half survive each later year at sea), and the brood-mates in the nest and the smolt school show those losses happening; the balance report sets the game's odds beside the real ones. New players start on "Field guide".
- **Guidance:** In "Field guide" mode, the first life works as a guided tutorial with clear objectives at each stage (the Field guide steps; they can be skipped with G or turned off in Settings, Gameplay). Later lives are hands-off.
- **Tone:** Unflinching realism: predation, wounds, decay.
  - **Gore setting:** "Unflinching" by default, with a milder "Documentary" setting players can choose (a fade to black on the strike). It is a different thing from Documentary view, which changes the aids (see Presentation).
  - **Warning:** a specific content warning naming predation, deaths from fishing, and decay, shown with the gore choice once before the first life (first-run setup) and kept in Settings, Content.
  - **Human-caused deaths** are no more graphic than natural ones.

## Presentation

- **Visuals:** Stylized realism, with lighting and water doing the heavy lifting: depth fog, light shafts, caustics, particles, the surface seen from below.
  - The salmon is built procedurally, its shape generated in code. Size, depth, fat, shape and stage coloring are inputs from day one: yolk sac, faint parr marks, smolt silver, then spawning red and green with the hooked jaw and hump.
  - **Other animals:** shown mostly in part, through murk, shadow and silhouette, with simple motion made in code. The game doesn't depend on fully animated models. Any asset used is logged with its source and license, preferring CC0. So far there are none: every model, place and sound is made in code.
  - **Graphics settings:** presets in a table in code (`src/render/quality.ts`, presentation, not params.json): Low, Medium, High and Auto. Auto (the default) measures frames in play and only ever steps down.
  - Art is kept separate from game systems, so it can be upgraded later.
  - **A photoreal look test** (off by default; `?look=real` on the High preset only): scanned CC0 textures on the spawning grounds' bed and stones, and a filmic finish. It is a test of what a rollout would cost, not the game's look (`docs/look-test.md`).
- **Camera:** Third-person is the designed default: a low chase camera near the fish's depth, so the fish is seen side-on with the surface in frame. A tap of V switches it to a higher view and back; holding V gives first-person. In the chase view the gaze sits a little ahead along the fish's heading, so what lies ahead of it is near the middle of the screen. Short cinematic shots frame key moments (hatching, the lake, the night run, the sea, maturation, home, spawning); they can be skipped with any key and turned off.
- **Controls:** Assisted swimming: W swims, A and D or the mouse steer, Space and C rise and dive, Shift bursts (a tap still gives a short dash), E is the stage's action and R lets a guarding female's season pass once it is offered. Every key can be rebound, and a gamepad and touch screens work too. The physics model (current, fatigue, energy) runs underneath. A fully physical tail-stroke mode is a possible later option.
- **HUD:** Minimal by default: a few thin rings for energy (or yolk), fat on the return and strength on the grounds, and others only where they matter; state also shows through the world itself (a dark vignette when weak, sluggish swimming, a heartbeat). The detailed panel is toggled with H. Marks on screen say what to do as well as what is there: a hunter's mark names the move that escapes it ("bird · dive", "seal · burst across") and, while it warns, a clock in its ring empties as the strike comes; green marks point to an opening (deep water from a merganser, the weeds from a Dolly Varden, a gap in a net); the Field guide points to food in the lake, and at sea marks say which patch has thick food and which thin; on the way home a TRACK mark points back to the magnetic track when it is lost; in the egg an arrow and a chip say which way to turn into the flow. **Documentary view** (off by default) swaps the game-style aids, such as threat markers and bright scent specks, for subtler cues: shadows, shimmer and the edge of the screen darkening toward a threat.

## Audience and goal

- **Audience:** Adult simulator and survival players, and nature and science fans, equally.
- **Goal:** A free passion project.
- **Accessibility:** The first build had no dedicated features; the priority was that the game is easy to understand. Since added: rebindable keys and a gamepad, touch controls for tablets, caption size and background, high-contrast and colour-blind-safe threat markers, reduced motion, slower game speeds (0.75× and 0.5×), hold or toggle for swim and burst, captions, Field guide steps and spoken directions ("turn left", "bear to your right") read aloud by the browser's own voice, a clear focus ring and row-by-row arrow keys in the menus for playing by keyboard alone, larger captions that keep clear of the markers, and screen-reader names for the menus.

## Narration (science woven into play)

- Brief documentary-style on-screen captions at key moments, one at a time through a queue: warnings first, then what to do, then science. Long lines show a short version with **more**.
- Every line has a stable ID in a single script file (`src/data/captions.json`). If an audio file with that ID is listed in the manifest, it plays alongside the caption. No narration is recorded yet; until then the browser's own voice can read captions aloud (off by default).
- Every caption and journal entry is tagged by how sure it is (`src/data/claims.json`): established (with a source), simplified, or a game device. Claims the notes leave open say "in the game" or "thought to".
- **Field journal:** entries unlock from what happens in play, with "How true is this?" notes and a Sources page; a **This life** page keeps the lines of the current life.
- **Recording script:** `npm run narration:script` writes it from the captions.

## Audio

- **Ambience:** A layered, stage-specific soundscape, all made in the browser with no sound files: muffled currents, shifting gravel and the flood's rumble, rain on the surface, the lake's plops, the night river, the estuary's surf, ocean swells and a distant orca call, the falls' roar, the rapids, the spawning crowd's splashes. Each warning has its own sound, so Documentary view can rely on it. A distant outboard idles at each gillnet skiff on the way home, quiet, so the nets can be found by ear. Not yet: eagles (bears are heard only in their warning footfalls and their strike). Audio starts after the player's first click, as browsers require.
- **Score:** a calm score generated in the browser that adapts to the action, in named music slots (one per stage, danger, the end, the title). A composer's recordings can fill those slots later.

## Technical approach

- **Engine:** Three.js with its standard WebGL renderer.
  - The Three.js version is pinned exactly. The newer WebGPU renderer and its shading language are avoided for now, because they are still changing.
  - Alternatives were considered and rejected:
    - **Unity and Godot web exports:** large downloads, and binary scene files that can't be reviewed line by line.
    - **Godot's threaded build:** needs server headers that GitHub Pages can't send.
    - **Babylon.js and PlayCanvas:** no decisive gain.
- **Language and tooling:** TypeScript in strict mode, with Vite and npm.
- **Simulation separate from rendering:** The game logic is plain TypeScript with no Three.js imports. It updates at fixed time steps, and one seeded random-number generator drives all chance. The renderer only reads the simulation's state. A debug handle on the page lets tests and the playtest tools read state and step the simulation.
- **One data file for every number:** biology, tuning and difficulty values. Each entry has:
  - ID
  - value
  - units
  - allowed range
  - source
  - placeholder flag

  It is checked when the game loads. The advisor's numbers drop in without code changes. Difficulty presets are multipliers over this data.
- **Verification:**
  - Unit tests on the simulation, including survival odds and inheritance checked over many simulated runs.
  - Headless-browser smoke tests that boot the game, step through each stage, fail on any console error and save screenshots.
  - Both run in CI: on the public repository on every push, on the private development repository on pull requests or by hand. Firefox and WebKit run the smoke tests too.
  - Each milestone ends with a playable build, screenshots, and a short checklist of things for the owner to try in the browser. Only the owner signs off on feel.
- **Performance budget:** 60 frames per second at 1080p on a laptop with integrated graphics. Fewer than about 200 draw calls, and a first download under about 20 MB. The whole game is one script of about 1.5 MB, so stages need no loading of their own (only the model gallery loads separately). A frame-rate counter shows in playtest mode. Measured numbers are in `docs/performance.md`.
- **Rendering techniques:**
  - Depth fog
  - Caustics computed in the bottom's shader (a cheaper pattern on Medium, none on Low)
  - Light shafts as soft planes that fade into the fog
  - Instanced particles
  - The surface seen from below, with Snell's window: the sky, the banks and trees, a bear or a skiff above the water, rain and weather

  Expensive techniques are avoided.
- **Fish animation:** The body is generated in code, and swimming motion is a traveling wave computed on the graphics card. Movement and collisions use custom steering code, not a physics engine.
- **Saves:** Stored in IndexedDB, with a copy in localStorage in case IndexedDB fails. The game asks the browser once for persistent storage (`navigator.storage.persist()`), right after the player starts a new lineage or first continues one, so the question follows a click; it never asks again and never waits on the answer (`src/save/persist.ts`). Every save carries a schema version, migrations are tested, and lineages can be exported and imported. Saves store seeds and trait values, not derived data.
- **Agent handbook:** A `CLAUDE.md` in the repo holds the architecture map, folder rules, commands, what "verified" means, and a decision log. Every coding session reads it first and updates it.
- **Hosting:** GitHub Pages, deployed by the official GitHub Action on pushes to `main`. The build's base path is relative (`./`), so the same build works under any repository name. Development happens in a private repository; the public `homewater` repository gets clean snapshots of the source and serves the site.

## Playtest tools

Hidden from players, reached only through a URL flag (`?debug=1`):
- **Stage select:** jump straight to any stage.
- **Trait editor:** set a fish's inherited traits by hand.
- **Feedback button** (Copy run report): copies a summary of the current run (stage, traits, settings, siblings lost, recent lines) to paste when reporting issues.
- **Frame-rate counter,** with draw calls and the graphics level.
- **Year presets:** the run (small, typical, big), the water (ordinary, warm, hot) and the weather.

Also for playtesting: an opt-in, local-only **play log** (Settings, Play log) that records real play for balance, and the balance simulator (`npm run balance`), whose bots play thousands of lives.

## Definition of done (first build)

Playable end to end:
- All six stages
- Male and female paths, including jacks
- Creek spawning
- Lineage with offspring selection and the family tree
- Stylized-realism visuals
- Captions

Rough edges are acceptable.

The first build met this. Since added: cinematic camera moments, anglers, salmon sharks, lake-beach and river spawning, the recording script, the adaptive score, the field journal and guided first life, the fry and ocean stages as short scenes with time skips, animals built in code, graphics levels, the river's population and fishery, imprinting and scent, warm years with heat and oxygen, the falls and fellow migrants, the lake crossing home, the estuary, the egg stage's threats, the crowded spawning grounds, weather and seasons, photo mode, the life map and the paged recap, the changing river mode, touch controls, read-aloud captions and the living title, and later the choice of channel on the smolt run, the choice of redd site and letting the season pass on the grounds, a shorter nest for a Wild sibling, and readability fixes from screen-only playtests (`docs/aiplay/`). The trawl was dropped on the advisor's advice.

## Challenges

Stand-alone levels from the title, outside the lineage: never saved, no siblings, and they can't end a line.
- **Running dry:** an average creek female swims up a small creek while a data center's pumps draw cooling water from it in cycles. Each draw drops the creek: riffles close, shallow water warms, and only the deep pools stay. Wait in deep pools while the pumps draw, move when the water comes back, and keep clear of the intake screen. A best time is kept per difficulty. The pumps and the data center are a game scenario, said "in the game" on screen.

## Milestones

Each milestone keeps the full life playable. Later milestones deepen it and never break it. These six milestones are done; the work since is organised as the tracks of `docs/IMPROVEMENT_PLAN.md` (readability, a longer first life with real decisions, presentation, science integrity, code health).

1. **A whole life in grey boxes, about 5 minutes:** egg to spawn, then the pick of the next fish with inherited traits. Swimming should feel right in a creek, with current, surface and gravel. This milestone also sets up the foundations: simulation separate from rendering, the data file, tests, the agent handbook, and versioned saves. The per-stage tables are written first.
2. **The return, polished until it's fun:** the gillnets, current, fat reserves, smell homing, and bears in the creek. The underwater look is established here.
3. **Spawning, polished:** both sexes, and large males vs. jacks with frequency-dependent success.
4. **The remaining stages deepened:** egg, fry, smolt and ocean events.
5. **Lineage depth:** family tree, year-to-year conditions, extinction, recap and score, names, and export and import.
6. **Presentation and tuning:**
   - Captions and audio
   - The gore setting and guided first life
   - Difficulty, pacing and performance

The user reviews and can redirect after each milestone. Outside playtesters can try the game from milestone 1 on.

## Known risks

- **Size:** The cut list and the milestones above manage this.
- **Other animals:** They will be the roughest visuals, so they are shown in part, through murk and silhouette.
- **Ocean stage:** Built from distinct events so it doesn't feel empty.
- **Advisor timing:** The current choices hold as defaults unless they say otherwise. Biology lives in the data file, so their corrections are tuning changes rather than rewrites.

## Title

**Homewater**: the stream every salmon is imprinted on and returns to. The game is already published under this title; whether anyone checked that no other game uses it is not recorded (`docs/design-audit.md`).

## Sources

- Chapman, D. W. 1988. Critical review of variables used to define effects of fines in redds of large salmonids. Transactions of the American Fisheries Society 117: 1-21 (fine sediment and the flow of water and oxygen through redds; used for the egg stage's silt and still water)
- Foote, C. J. and Brown, G. S. 1998. Ecological relationship between freshwater sculpins (genus *Cottus*) and beach-spawning sockeye salmon (*Oncorhynchus nerka*) in Iliamna Lake, Alaska. Canadian Journal of Fisheries and Aquatic Sciences 55: 1524-1533 (sculpins and sockeye eggs; the egg stage's sculpin)
- [DeFilippo PhD dissertation: Salmon Life Histories and Fisheries Management (UW)](https://digital.lib.washington.edu/researchworks/items/f492992e-1b79-4cf0-ad84-4c19b0ff6d9a/full)
- [DeFilippo et al. 2019, Frazer Lake jacks (listing)](https://pherobase.com/literature/data/details/M/38760); [UW SAFS summary](https://fish.uw.edu/?p=16965)
- [DeFilippo et al. 2018, stream geomorphology and jacks (USGS listing)](https://pubs.usgs.gov/publication/70197438)
- [Juneau Empire on DeFilippo's jack research, including the Wood River rate](https://www.juneauempire.com/news/short-lived-salmon-play-a-role-in-long-term-survival)
- [NOAA: Investigating salmon bycatch in the Alaska pollock fishery](https://www.fisheries.noaa.gov/feature-story/investigating-salmon-bycatch-dynamics-alaska-pollock-fishery)
- Changing river mode (cited in params.json, no links): Isaak et al. 2012, Climatic Change (summer stream warming in the US Northwest, 1980-2009); Jensen et al. 2009, Reviews in Fisheries Science (fine sediment and salmon egg-to-fry survival, a meta-analysis); Araki et al. 2007, Science, and Christie et al. 2014, Evolutionary Applications (reproductive success of hatchery-origin fish spawning in the wild)
- Further published sources behind the captions and journal (full list on the journal's Sources page, `src/data/journal.json`; which line each supports is in `src/data/claims.json`):
  - Burgner (1991), Life history of sockeye salmon, in Groot & Margolis (eds), *Pacific Salmon Life Histories*; Heard (1991), Life history of pink salmon, same volume.
  - Quinn (2018), *The Behavior and Ecology of Pacific Salmon and Trout*, 2nd ed.; Dittman & Quinn (1996), *J. Exp. Biol.* 199.
  - DeFilippo et al. (2018), *J. Evol. Biol.* 31; DeFilippo et al. (2019), *Evol. Appl.* 12 (the two DeFilippo listings above).
  - Narver (1970), *J. Fish. Res. Board Can.* 27; Clark & Levy (1988), *Am. Nat.* 131; Scheuerell & Schindler (2003), *Ecology* 84.
  - Brett (1971), *Am. Zool.* 11; Wetzel (2001), *Limnology*, 3rd ed.
  - Ruggerone et al. (2003), *Fish. Oceanogr.* 12; Ricker (1954), *J. Fish. Res. Board Can.* 11.
  - Gende et al. (2001), *Oecologia* 127; Gende et al. (2002), *BioScience* 52.
