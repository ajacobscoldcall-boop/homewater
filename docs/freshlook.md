# Homewater with fresh eyes (28 November 2026)

The last critical review (`docs/IMPROVEMENT_PLAN.md`, 20 November) came before about twenty streams of changes. This is a look at the whole game as a new player meets it today, ranked by how much each problem gets in that player's way, followed by what this session fixed and what it proposes but left alone because it would change the rules.

## How it was played

All in the built game (`npm run build`, `vite preview`), in headless Chromium with software GL.

- **A Field guide first life, title to offspring choice,** at `?quality=high`, 1280×720. The balance bot (`scripts/balance/bots.ts`, "average" skill) drove the fish through Intent only, reading only what a player can see, while the app ran in real time, so the caption queue, cards, cinematics, journal chips and HUD behaved as they do in play. A screenshot every 3 s of play and at every screen: 446 in all. The life took about 23 minutes (egg 1:45, fry 2:50, smolt 1:00, ocean 4:10, return 2:05, spawning 2:10, plus cards and the end sequence), so a first life now sits inside the brief's 20-30 minutes.
- **A Wild later life,** the first life skipped through to reach generation 2, at `?quality=medium`, "average" skill. The first lineage's fish died at the lake outlet 7 s into the smolt run; a second lineage's generation 2 was played from egg to the next offspring choice (it spawned, at 0.07× an average spawner).
- **A phone-sized touch life** for the first two stages (Playwright's Pixel 7 in landscape, Auto graphics).

The harness is `tests/smoke/freshlook-play.mjs` (with `freshlook-bot.ts`), and the before and after shots of the fixes are `tests/smoke/freshlook-shots.mjs`. Neither is part of the smoke suite.

## The critique, most harmful first

### 1. You can't tell which fish is you

In the egg stage the player's alevin is one of a dozen identical alevin, and the camera holds it in mid-frame among them: nothing says which one answers the keys. The same happens on the smolt run (the school), on the spawning grounds (36 or more red spawners, the player usually not the nearest) and, in the lake, with Dolly Varden of a similar shape. A new player presses keys and watches the wrong fish.

![Which one is me?](gallery/freshlook-egg-which-fish.png)

**Fixed (render only).** A soft warm glow round the player's fish: a short pulse after the card in the stages where look-alikes are about, and a faint steady one among them (egg brood, smolt school, spawning crowd). Brood-mates are drawn a little darker. Off in Documentary view and photo mode. `src/render/youGlow.ts`, tuning `youGlowConfig.ts`.

### 2. A whole life ends on "0.04× an average spawner"

After 23 minutes the recap's headline was a bare ratio: "0.04× an average spawner". It reads as failure, and nothing beside it says what it measures or why it is so low. The reason (redd quality, eggs covered, dug into, eggs taken) is a grey line on the first page, under the stats.

![The recap's old headline](gallery/freshlook-recap-headline.png)

**Fixed (text).** The headline now says what happened ("Harrow spawned", or "did not spawn"), and a line under it gives the eggs and, in words, how the young left compare with an average spawner's, with the ratio in brackets and a pointer to Your life for why (`outcomeLine` in `src/ui/recap.ts`).

**Proposal (rule, left alone).** The ratio itself is tuned so that ordinary play looks poor. `spawn.meanEggShare` (0.75, placeholder) says the "average spawner" keeps three quarters of a full clutch, while a female's own young are clutch × redd quality × burial × 0.7 per dig-over × eggs not eaten. An average bot that spawned, covered and guarded scored 0.04 on Field guide and 0.07 on Wild; a skilled bot on a quiet bed scores about 1. Lower `spawn.meanEggShare` to what a typical female actually keeps in the game (the balance probe can measure it per skill), or score against the median female of the same run. The lineage score uses the same ratio, so this needs a balance pass and the owner's word.

### 3. The camera loses the fish behind things

- **The sculpin** comes in right by the alevin, so with the low egg camera it passed through the lens as a huge brown tube, its fin cutting through a stone. It is the egg stage's main threat and it didn't read as a fish.
- **Weed beds** (the fry's weed edge, the lake crossing's shelf) filled the frame with flat green leaves whenever the chase camera sat among them.
- **On the spawning grounds** the low chase camera sat among the cobbles, so two thirds of the frame was stones a few centimetres away and the fish were a band along the top.
- At the falls the camera hugs the rock wall, which fills half the frame (not changed).

![Sculpin across the lens](gallery/freshlook-egg-sculpin-lens.png)
![Spawning camera in the cobbles](gallery/freshlook-spawn-low-camera.png)
![Weeds in front of the fish](gallery/freshlook-lake-weeds.png)

**Fixed (camera and render).** With a sculpin near, the egg camera eases to a higher view from the far side of the fish, looking past it to the sculpin (`CAMERA.eggSculpin`). Swaying plants inside a narrow cone between the camera and the fish, or right at the lens, dither out (`plantView` in `src/render/env/kit.ts`, tuning `PLANT_NEAR`; plants beside and behind the fish stay). The camera keeps above the drawn cobbles on the grounds, not just the bed under them (`cameraProbe`).

### 4. Warnings land on top of the words that explain them

Off-screen threat arrows were pinned to an ellipse reaching 94% down the screen, which is where the caption box and the key hints sit: at the smolt run's start the CHAR arrow sat on the caption's "more" button. Two arrows for threats in the same direction were drawn on top of each other ("RIVAL" over "RIVAL", "RIVAL" over "GULL"), and two rings on rivals side by side printed their labels over each other. On a landscape phone the Field guide's picture of the touch controls covered the stick itself.

![Arrow on the caption](gallery/freshlook-arrow-on-caption.png)
![Stacked arrows](gallery/freshlook-arrows-stacked.png)
![Guide over the stick](gallery/freshlook-phone-guide-over-stick.png)

**Fixed (UI).** Arrows are pinned to a box clear of the captions and hints at the bottom and of the guide's top rows (`MARKER_EDGE`), and arrows on the same stretch of edge step apart (`spreadEdgeMarkers`); of two rings with the same label side by side, only the first keeps its label. On short touch screens the guide drops its controls picture: its words already name the touch controls.

### 5. The button to go on is below the fold

The stage cards grew a route map, and with the caption carried over from the stage before, the fry card's Continue sat at the very bottom edge at 1280×720 and well below it on a phone, under a map that fills the screen. Setup's Next is a long scroll away on every screen.

![Card on a laptop](gallery/freshlook-card-below-fold.png)
![Card on a phone](gallery/freshlook-phone-card.png)

**Fixed (UI).** The stage card's and setup's buttons stay pinned to the bottom of the panel while it scrolls (`.sticky-actions`), and on short screens the map is smaller.

### 6. Scent specks look like UI blobs

The home-water plume and the outlet trail in the fry's spring were drawn as low-poly spheres with additive blending. Close to the camera they were hard-edged grey-green nine-sided discs up to 70 px across, which read as interface stickers, not drifting scent.

![Hard-edged specks](gallery/freshlook-fry-hard-specks.png)

**Fixed (render).** Soft camera-facing glows (the magnetic track's texture) that shrink away right in front of the lens (`SCENT_LOOK`, `scentNearFade` in `bodyConfig.ts`). Documentary view's shimmer is unchanged.

### 7. Gillnets read as stone walls

From a distance the net panels' fine mesh averages to a flat grey, so the net line looks like a row of concrete blocks with square tops, and the gap the guide tells you to find looks like any other gap between blocks.

![Nets as walls](gallery/freshlook-nets-walls.png)

**Fixed (render).** Each gap's edges get a large end buoy and a pale rope hanging down the net's end, as real net ends have (`NET_ENDS`, `src/render/netConfig.ts`). The panels themselves are unchanged.

### 8. "grown 100%" on the first day

The fry's guide shows "grown 100%" by the first afternoon (the target is one good summer's growth), so the rest of the lake stage reads as if its goal were already met.

**Fixed (text).** "grown 63% of a good summer", then "a good summer's growth", then "more than a good summer's growth".

**Proposal (rule, left alone).** `fry.growthTarget` (1.0) is reached on day one by an average bot, so the lake days' feeding choice stops mattering early. If growth past it counts (it does, through the freshwater score), the guide could show it against a skilled fish's year instead; or raise the target. Needs a probe run.

### 9. Long stretches with nothing to look at

- **The ocean** is about four minutes of a dark blue void with the fish small in the middle, a few specks of food and threats that are mostly an edge arrow (ORCA, SHARK) for something never seen. The season map that comes and goes is the best thing on screen.
- **The lake crossing** is a minute of murky green-brown waiting for the colours ring to fill.
- **Nights** (the fry's lake nights, the smolt run) are nearly black; the fish is a faint shape.

![The ocean](gallery/freshlook-ocean-empty.png)
![A lake night](gallery/freshlook-fry-night.png)

**Partly addressed:** the glow (item 1) keeps the player's smolt visible at night.

**Proposals (content and rules, left alone).** In the ocean, have each season's hunter show itself once before it hunts (a pass at the edge of sight) and draw the far schools nearer; consider shortening the later seasons' time skips (the route already carries the sense of distance). For the lake wait, let the time pass faster once the fish is holding still in cool water. For nights, a faint moonlit rim on the player's fish (as the smolt run already has) in the fry's nights too.

### 10. Threats arrive with almost no time on Wild

On the Wild later life the char lunged 6 s after the smolt run's card, before any warning line was read: the caption on screen at the time was a science line about imprinting. The death screen then explained it well ("Taken by a char at the lake outlet. Larger fish gather where the smolts leave the lake.").

![Char at the start](gallery/freshlook-wild-char-at-start.png)
![Death screen](gallery/freshlook-wild-death.png)

**Proposal (rule, left alone).** A grace period at each stage start (no strikes in the first few seconds after the card) on both difficulties: the fish can't have done anything wrong yet.

### 11. Smaller things

- **The setup page** opens with the content warning and gore choice above everything else, and the page is long (fixed in part: Next is pinned).
- **The life map** on each card puts the fish marker where the stage begins, so the fry card still shows it at the nest. "summer, year 4?" with a bare question mark read like a typo: **fixed** to "year 4 or 5" until the sea years are known (and "sea year 1" lost its question mark: every fish has one).
- **The end sequence's eggs** are flat cartoon discs, out of style with the 3D world (`end-flat-eggs`).
- **The HUD ring labels** (energy, fat, colours) are 10 px and grey on grey water.
- **The falls** camera presses against the rock wall (`falls-rock-wall`).
- **Captions** are now calm and one at a time: the queue works. The science lines often land while something else is happening (a merganser, a char), which the queue's priority already handles for warnings.

![Setup](gallery/freshlook-setup-long.png)
![End eggs](gallery/freshlook-end-flat-eggs.png)
![Falls](gallery/freshlook-falls-rock-wall.png)

## What works

- The flow from card to stage to card is clear, and the route map on every card gives the life a shape it lacked.
- One caption at a time, bottom right, with **more**: the screen is far calmer than in the last review.
- The Field guide's steps say what to do, with the keys lit.
- The offspring cards (portraits, trait bars, one line on the coming year) are easy to compare.
- The death screen says what happened, where, and that a sibling carries on.

## Before and after

Shots from the same seeded lineage on a build without and with the fixes (`node tests/smoke/freshlook-shots.mjs`), before on the left, after on the right. The sculpin pair holds the sim still at the same moment in both builds; the others are taken a set time into each stage, so the fish can be in slightly different places.

![Egg: the sculpin](gallery/freshlook-ba-egg-sculpin.png)
![Lake: the weed edge at the start](gallery/freshlook-ba-fry-start.png)
![Lake: scent specks round the fish](gallery/freshlook-ba-fry-scent.png)
![Smolt run: the school](gallery/freshlook-ba-smolt-start.png)
![Return: the net line](gallery/freshlook-ba-return-nets.png)
![Spawning: digging](gallery/freshlook-ba-spawn-dig.png)
![Recap](gallery/freshlook-ba-recap-life.png)

## Not done, and why

- **The falls camera against the rock wall** (item 11): the camera rig's wall handling is shared with every stage and was tuned in two earlier streams; a change there needs its own pass with the falls shots.
- **Flat eggs in the end sequence** and **the HUD ring labels**: art and type choices worth doing with the owner's eye, not a quick fix.
- **Darker nights in the lake** (item 9): a moonlit rim on the fry needs the night look tuned per stage; left with the proposal.
- **Every rule change** in the proposals above: they change balance or what the game says about biology, so they wait for the owner (and, where biology is involved, the advisor).
