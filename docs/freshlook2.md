# Homewater with fresh eyes, again (5 December 2026)

A week after the first fresh look (`docs/freshlook.md`, 28 November) the game gained a retuned Wild difficulty with two siblings, males scored against an average male, livelier sea seasons and lake wait, the Running dry challenge, an ancestor's journey from the family tree, and many fixes. This is a second look at the game as a new player meets it, ranked by how much each problem gets in that player's way, then what changed since the first review, what this session fixed, and proposals for the owner that would change the rules.

## How it was played

All in the built game (`npm run build`, `vite preview`), headless Chromium with software GL, the balance bot driving the fish through Intent in real time with `tests/smoke/bughunt5-play.mjs` (it logs every caption, guide step and screen; it gained `FRESH=1`, a first visit with no settings, so the setup page shows its content box) and `tests/smoke/dryhunt-play.mjs` for the challenge.

- **A Field guide first life, title to offspring choice,** creek female, "average" bot, `?quality=high`, 1280×720: 381 screenshots. Stage times in play: egg 2:00, fry 2:50, smolt 1:01, ocean 5:50 (three years at sea), return 1:50, spawning 2:11, about 16 minutes of play plus cards and the end sequence. Under software GL at High the game ran slower than real time, so the wall clock was 27 minutes; a person on a real graphics card would see about 18-20.
- **A Wild life from a fresh lineage,** "novice" bot, `?quality=medium`: the founder was taken by a sculpin in the gravel, the first sibling by a Dolly Varden in the lake, the last sibling by an orca in its first winter at sea; then the extinction screen, "A stray from this river" and the stray's first card.
- **Running dry from the title on Field guide,** "average" bot at High: won in 2:40 with no strands.
- **A phone** (Playwright's Pixel 7 held sideways, Auto graphics, touch controls) for the first six minutes: the egg, the whole lake and the start of the smolt run.

Before and after shots of the fixes: `node tests/smoke/freshlook2-shots.mjs` against each build (seeded lineage; `PW_PORT`, prefix `before` or `after`). Neither harness is in the smoke suite.

## The critique, most harmful first

### 1. In lit water you still can't tell which fish is you

The first review's glow round the player's fish works in dark water (the flood, the smolt night). In lit water it vanishes: an additive warm glow over pale gravel or green water adds almost nothing. In the egg stage by day the alevin is one of a dozen; on the spawning grounds the fish nearest the camera is usually someone else, often a big red male, so a new player watches the wrong fish.

![Which alevin is you?](gallery/freshlook2-egg-which-fish.png)
![Which red fish is you?](gallery/freshlook2-spawn-which-fish.png)

**Fixed (render).** A soft ring circles the player's fish under the glow: a pale inner band with a dark outer edge, so one side or the other stands out against light water and dark. It follows the glow's own brightness (the pulse at a stage start, the steady glow among the brood, the school and the crowd) and is off in Documentary view and photo mode, as the glow is. The glow now uses this frame's position of the fish, not last frame's. `ringTexel` in `src/render/youGlow.ts`, tuning `YOU_GLOW.ring`.

![The ring on the grounds (same frame, off and on)](gallery/freshlook2-ba-spawn-glow.png)
![The ring in the gravel](gallery/freshlook2-ba-egg-glow.png)

### 2. Without the Field guide, what to do is hidden below the map

On Wild, in every later life, or with Field guide steps turned off, the stage card's objective is the only instruction a player gets ("Face into the current… Stay low in surges… When the yolk is nearly used, swim up"). Since the first review pinned the Begin button to the bottom of the card, the objective sat under the route map, half hidden behind that button, below the fold on a laptop and out of sight on a phone.

![The Wild egg card](gallery/freshlook2-wild-card-objective.png)

**Fixed (UI).** The objective comes before the map, set off with a green rule (`#card-objective` in `screens/stageCard.ts`, `.card-objective` in `recap.css`).

![Card without the Field guide](gallery/freshlook2-ba-card-unguided.png)

### 3. The Field guide gets ahead of the game, or stuck behind it

- **The silt step came before the silt.** As soon as the flood passed, the guide said "As silt clouds the water, head for a big stone … some gaps are higher (Space)". There was no silt yet; a player who rose to a "higher gap" was told by the game "Not yet. Higher in the gravel the surges hit harder." Every first life (the silt always follows the flood) showed this.
- **An onboarding step nobody did held the guide all summer.** The lake's first steps teach steering, depth and a burst by doing. A player who never bursts (the bot didn't) kept "Now a burst (Shift)" on screen through the lake days, the merganser, winter and spring, and never saw the lake's own steps.

![Burst step still up in the lake's second day](gallery/freshlook2-fry-guide-stuck.png)

**Fixed (UI).** A guide step can wait to be shown (`GuideStep.when`); the silt step waits for the silt warning, and the guide box is empty in between. The three controls lessons are passed over once the summer's days begin (`onboardingOver` in `src/ui/tutorial.ts`).

![Just after the flood](gallery/freshlook2-ba-egg-after-flood.png)

### 4. Dying on Wild: the count is off by one, and nothing says the last sibling is the last

The setup page promises "Wild: two siblings". After the founder died, the death screen read "A sibling carries on from the last checkpoint. 2 siblings left", and a moment later the HUD showed one. After the second death it read "1 sibling left" while handing over the last fish, with nothing to say that its death would end the line; the extinction screen then counted "Siblings lost: 3".

![The old death screen](gallery/freshlook2-wild-death-siblings.png)
![Extinction](gallery/freshlook2-wild-extinction.png)

**Fixed (text).** The line now counts what is left after the sibling taking over: "After this one, four siblings left", and for the last one "the last of the brood", adding on Wild "If it dies too, the line ends here" (`siblingCarriesOn` in `src/ui/text.ts`). The line summary says "Fish lost" (the founder is counted too).

![Death screen](gallery/freshlook2-ba-death-sibling.png)

The rest of dying on Wild reads well: the death title and line, the naming screen for the sibling, the extinction pages ("The Silt line ends", "The whole brood died before any of them could spawn"), and "A stray from this river" founding a new line in the same river with its own first card. The naming screen for the stray has no line saying who this fish is; the extinction page explains strays just before, so it was left.

### 5. Predators pass through the lens

The low chase camera sits beside the fish, so a hunter that strikes across it often passes right by the camera: a merganser's dark body and red bill fill a third of the screen on the smolt run, a seal's flipper sweeps across the frame, a Dolly Varden's flank covers the left of the screen in the lake, and the orca's death beat at sea is a black shape filling the frame. The warnings before them read well (rings, markers, the orange edge); it is the strike itself that turns into an unreadable shape.

![Bird at the lens](gallery/freshlook2-smolt-bird-at-lens.png)
![Char at the lens](gallery/freshlook2-fry-char-at-lens.png)
![The orca's beat](gallery/freshlook2-wild-orca-beat.png)

**Not fixed: proposal (camera).** Fade or pull back from a predator inside about a body length of the lens, and frame the death beat a little wider for big hunters. The camera rig and the gore beat were tuned in several earlier streams; this wants its own pass with the camera shots (`camera-shots.mjs`, `gore-shots.mjs`), not a quick change.

### 6. Facing upstream in the gravel has no feedback

The egg stage's first lesson is "turn until you face upstream", and its flood and waiting steps ask the same. In the gravel nothing on screen says which way upstream is except the flecks drifting with the flow, which are hard to read in a still frame and at the start.

**Fixed for the Field guide (UI).** The facing, flood and waiting steps show "facing upstream" or "not facing upstream yet: turn into the flow" under their text (`facingLine` in `tutorial.ts`). Without the guide there is still no cue (proposal below).

![Facing line](gallery/freshlook2-ba-egg-facing.png)

### 7. A crowd of RIVAL markers on the spawning bed

On a busy bed every rival female heading in got a ring or arrow: three to five "RIVAL" labels at once, next to CHAR, GULL and BEAR, over a bed already patterned with pale rings (the crowd's redds).

![Rival markers](gallery/freshlook2-spawn-rival-markers.png)

**Fixed (UI).** Only the two nearest rivals keep a marker; one that is charging always does (`capMarkers` in `src/ui/vitals.ts`, `MARKER_CAP`).

### 8. Text that is wrong, early or broken

- At the maturation reveal in the first autumn at sea a female was told "After 3 years at sea, she turns for home", while she still had two years to go. Now "3 years at sea in all, then she will turn for home" (`ocean.revealFemale`, same ID).
- The fry's winter line read aloud as "Rest when you can: let go of and take only the food that drifts close" (the key left out), and on a phone as "let go of (push the stick up)"; the guide's winter step the same. Now "stop swimming and take only …" with no key (`fry.winterHint`, the guide's winter step). The recording script is regenerated.

![The winter step on a phone (before)](gallery/freshlook2-phone-winter-text.png)

### 9. Running dry: is this a pool or a riffle?

The challenge's one rule is "wait in a deep pool while the pumps draw". From the low camera a pool and a riffle look alike: a flat bed of cobbles under green water, the gauges the only landmark.

![Pool or riffle?](gallery/freshlook2-dry-pool-or-riffle.png)

**Fixed (UI).** While the pumps start or draw, the chip says where the fish is: "pumps drawing · in a deep pool" or "· on a riffle: get to a pool" (`dryPlace` in `vitals.ts`). Smaller: the challenge's first line ("When the pumps start, wait in a deep pool") comes before its intro ("The pumps are quiet for now…"), because instructions outrank science in the caption queue; left.

### 10. Dull stretches

- **Guarding the redd:** once the eggs were covered, the female guarded for about 95 s (37 s to 131 s of the stage) with nothing to do but charge the odd rival or char, while "Too far to reach" lines repeated. The stage length is set by senescence.
- **The ocean** is still the longest stage: almost 6 minutes of a 16-minute first life for three years at sea. The first review's proposals helped (each hunter's pass at the edge of sight, schools crossing, seabirds), and the sea is no longer an empty void, but the later seasons are much alike.
- **The lake wait** on the way home was about 34 s and read well (the colours ring and the resting).

![A later season at sea](gallery/freshlook2-ocean.png)

### 11. Smaller things

- **The egg's flow flecks** drifting right past the lens were drawn as pale six-sided blobs a tenth of the screen across. **Fixed (render):** they shrink away near the camera (`fleckNearFade`, `FLECK_LOOK` in `reddThreatsConfig.ts`).
- **Silt specks** are points without a texture, so one at the lens was a flat pale square (seen on an older build; the code was unchanged). **Fixed (render):** soft round dots capped at 7 px (`REDD_FX.silt.speckMaxPx`).
- **The fry card's map** still put the fish at the nest (the first review's item 11). **Fixed (UI):** it is at the lake now.
- **"More than a good summer's growth"** shows on the fry's first day (phone run, fry@32 s): the first review's proposal on `fry.growthTarget` stands.
- **On a phone** the threat rings can sit over the guide box's text, and the stage card's map is mostly hidden under the Begin button; both readable after a scroll or a moment.
- **Death lines repeat the death title** ("Taken by a sculpin" / "Taken by a sculpin. In the game, …"): the lines are written to be read aloud on their own.
- **Lines said twice:** a line cut by a warning comes back ("The flood passes…" twice, "Warm water burns…" twice); the queue's design, noted in bug hunt 7.
- **The HUD ring labels** are still 10 px grey (first review, item 11).

## What changed since the first review

| First review | Now |
|---|---|
| 1. You can't tell which fish is you | Works in dark water; failed in lit water (item 1). Fixed with the ring. |
| 2. The recap's bare "0.04×" | Gone: "Fireweed spawned. 3,628 eggs laid … about as many young as an average female (1.05×)". |
| 3. Camera behind things | The sculpin view works (the egg camera rises and frames the sculpin). The spawning camera still sits low among the cobbles; weeds still fill the first frame of the lake. New: predators at the lens (item 5). |
| 4. Warnings on top of words | Arrows clear of the captions. New: too many RIVAL markers (item 7, fixed). |
| 5. The button below the fold | Fixed then, but it pushed the unguided objective under the button (item 2, fixed). |
| 6. Scent specks as UI blobs | Gone: soft glows. Egg flecks had the same problem (item 11, fixed). |
| 7. Nets as stone walls | End buoys and ropes read as gaps. |
| 8. "grown 100%" on day one | Now words, but "more than a good summer's growth" still comes on the first day (proposal stands). |
| 9. Long stretches | The sea has sightings, schools and birds; nights in the lake have a moonlit fish; the lake wait is short. The redd guard is a new one (item 10). |
| 10. Threats before you can act on Wild | Not seen this time: the Wild deaths came 40 s into the egg, mid-lake and in the first winter at sea. |
| 11. Smaller | Fry card marker fixed; the setup page is still long; flat end-sequence eggs not looked at again; HUD ring labels unchanged. |

## What works

- The whole first life is clear from card to card; the Field guide's steps match what happens (once the two timing slips above are fixed).
- The death screens, extinction pages and the stray read well and say what happened.
- The recap's headline and the offspring cards (portraits, bars against the river's average, a line on the coming year, the Suggested badge) are easy to read.
- The falls leap, the lake crossing and the estuary at first light look and read well.
- Running dry is clear from its intro card to its result screen, and the intake marker and "pumps" chip say what matters.
- On a phone the touch controls, the guide's touch wording and the caption box all fit.

![The recap](gallery/freshlook2-recap.png)
![Setup on a first visit](gallery/freshlook2-setup.png)
![A stage card on a phone](gallery/freshlook2-phone-card.png)

## Fixes in this session

All presentation, UI, text or camera; nothing saved changes and no determinism hash moved.

| Fix | Where | Test |
|---|---|---|
| Ring round the player's fish under the glow | `src/render/youGlow.ts`, `youGlowConfig.ts` | `freshlook2.test.ts`; shots `freshlook2-ba-*-glow.png` |
| Objective above the map on stage cards | `screens/stageCard.ts`, `recap.css` | smoke `life.spec.ts`; shot `freshlook2-ba-card-unguided.png` |
| Silt step waits for the silt | `tutorial.ts` (`GuideStep.when`) | `freshlook2.test.ts`; shot `freshlook2-ba-egg-after-flood.png` |
| Lake onboarding passed over once summer begins | `tutorial.ts` (`onboardingOver`) | `freshlook2.test.ts` |
| Facing upstream line in the egg guide | `tutorial.ts` (`facingLine`) | `freshlook2.test.ts`, `tutorial.test.ts`; shot `freshlook2-ba-egg-facing.png` |
| Sibling count after the one carrying on; "Fish lost" | `ui/text.ts` (`siblingCarriesOn`), `screens/death.ts`, `lineageView.ts` | `freshlook2.test.ts`; smoke `life.spec.ts`, `lineage.spec.ts`; shot `freshlook2-ba-death-sibling.png` |
| At most two rival markers | `ui/vitals.ts` (`capMarkers`), `hudConfig.ts` (`MARKER_CAP`), `screens/play.ts` | `freshlook2.test.ts` |
| Female reveal, winter lines | `captions.json`, `tutorial.ts`; recording script regenerated | `claims.test.ts`, `instructions/fry.test.ts` |
| Pool or riffle in the Running dry chip | `ui/vitals.ts` (`dryPlace`) | `freshlook2.test.ts`; smoke `dryrun.spec.ts` |
| Fry card's fish at the lake | `ui/lifeMap.ts` | `freshlook2.test.ts`, `recap.test.ts`; shot `freshlook2-ba-fry-card.png` |
| Egg flecks and silt specks at the lens | `Renderer.ts`, `reddThreats.ts`, `reddThreatsConfig.ts` | `freshlook2.test.ts` |

![Fry card](gallery/freshlook2-ba-fry-card.png)

## For the owner

This is what a new player would trip over now, in plain words, with what I changed and what I'd like you to decide.

**What I changed (no rules touched).** Your own fish now has a soft ring round it, so you can find it on bright gravel and in the spawning crowd, where the old glow disappeared. On Wild and in later lives the stage card shows what to do before the map, not hidden under the Begin button. The Field guide no longer tells you about silt before the silt comes, and no longer gets stuck on "Now a burst" for a whole summer if you never pressed it. In the egg it tells you whether you are facing upstream. When a fish dies, the screen now says how many siblings are left after the one taking over, and on Wild that the last one is the last. The spawning bed shows at most two "RIVAL" markers. Running dry tells you whether you're in a pool or on a riffle while the pumps draw. A few lines were wrong or broken and now read right.

**What I'd like you to decide.**

1. **The wait at the end (spawning).** Once the eggs are covered there are about one and a half minutes of guarding with little to do. *Recommendation:* after the eggs are covered, offer "Let the season pass" after about 20 seconds, which goes straight to the end; or make the guarding shorter. The life's length barely changes; the dull part goes. *Done 11 Dec:* after the eggs are covered and she has guarded 20 s, a line offers "let the season pass" (R, a Pass touch button beside Act, the left stick press; `src/sim/stages/spawn/seasonPass.ts`, params `spawn.seasonPass.*`). The rest of the season is played at once by the same rules, with her guarding as she had been (her own share of rivals driven off, the misses spread evenly), so the result reads as a natural end and is neither a shortcut nor a penalty on average. Alongside it, a female now chooses between two marked redd sites (`reddChoice.ts`). Shots `gallery/season-pass-*.png`, `gallery/redd-choice-*.png`.
2. **Predators filling the screen.** When a hunter strikes, it often passes right by the camera and fills the screen with a dark shape. *Recommendation:* a short camera pass that fades or backs off from a hunter very close to the lens, and frames the orca's and seal's death moments a little wider. Worth doing; it needs its own session with the camera shots. *Done 5 Dec:* a hunter's drawn body coming close to where the chase camera would be eases the camera back and aside, away from it (a cut, not a swing, with reduced motion), its parts right by the lens dither out as the plants do, and a big killer's death beat (the orca, a seal) eases out to a side-on view so it reads as an animal (`src/render/hunterLens.ts`, `lensFade.ts`, `hunterBody.ts`, `LENS` in `cameraConfig.ts`; first person and photo mode untouched; render only). Shots `gallery/hunterlens-ba-*.png`.
3. **Facing upstream without the Field guide.** Only the guide says whether the alevin faces upstream. *Recommendation:* a small arrow or a word on the yolk ring ("into the flow") while the flow is shifting, in all lives, off in Documentary view. Small, and it helps later lives too. *Done 5 Dec:* in every life a small word beside the yolk ring says "turn into the flow" while the alevin faces away and "into the flow" while the flow shifts and it faces right (`FlowCueWatch` in `src/ui/vitals.ts`, captions `egg.cue.*`); off in Documentary view, larger on touch, and hidden while the Field guide's own facing line is on screen (the steps' `covers`). Shots `gallery/flowcue-*.png`.
4. **A Wild sibling replays the whole nest.** The egg stage has no checkpoint, so when the founder dies there, the sibling plays all four nest events again (two minutes). *Recommendation:* give a sibling in the nest the shorter later-life nest (the flood and one other event). It is a rule change, so it is yours to call. *Done 11 Dec (Wild):* on Wild a sibling that restarts the nest after a death there plays the later-life nest: the flood and one other event, about 50 s instead of about 110 s for a player following every line, with 17% of its brood-mates left when it is ready (the advisor's 10-20%) (`fullNest` in `src/sim/stages/eggThreats.ts`, `alevin.siblingShortNest.wild` 1; `World.nestRetry`, kept across a reload from the life's saved deaths, no save change). Field guide still replays the whole nest (`alevin.siblingShortNest.fieldGuide` 0): yours to switch. The Field guide's egg steps now wait for their own event, so they read right with the shorter queue too.
5. **The fry's growth goal is met on day one** (the first review's proposal, still true). *Recommendation:* measure a typical player's lake growth with the play log before changing the goal.
6. **The ocean is a third of a first life** for a three-year fish. *Recommendation:* wait for real play logs; if players find the later seasons slow, shorten those seasons for a fish's third year only.

## Not done, and why

- **Predators at the lens** (item 5): needs a camera pass of its own. (Done 5 Dec: see For the owner, item 2.)
- **The spawning camera among the cobbles and the weeds at the start of the lake** (first review, item 3): the camera rig is shared by every stage.
- **Death lines that repeat the title**: they are written to be read aloud alone; trimming them on screen only is possible but would make the screen and the recording differ.
- **Every rule change** in "For the owner".
