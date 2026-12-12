# Fixes after the keyboard-and-voice playtest (11 Dec)

What changed after `docs/aiplay/keyboard-voice.md` (a keyboard-only, low-vision player listening with **Read captions
aloud** on), in the report's order, with what was heard before and after. Presentation, UI and text only: nothing
saved changes, the simulation is unchanged and no determinism hash moved.

**How it was checked.** The same set-up as the playtest (Field guide first life, Read captions aloud on, Text size
Largest, caption background full, High contrast markers, Reduced motion, 0.75×, `?quality=low`, 1280x720, keys only)
replayed in the built game under Playwright's fake clock with the harness's speech stub (`tests/aiplay/speechStub.mjs`,
62 ms a character), by a local script (`tests/aiplay/out/kvReplay.mjs`, git-ignored) that listens and acts on what it
hears: it turns the way it is told, keeps still when told to, crawls when the water stops. "Heard" below is the stub's
log (game-clock seconds; `CUT` with the share heard). Shots are `docs/gallery/aifix-keyvoice-*.png`: the title's focus, How to play opened at its top, a stage card with
Begin focused, a sibling's card, the lake with Largest captions, the nest with the larger ring labels.

## 1. A Field guide life was silent at most dangers (ranked 1)

**Cause** (as the report found): a caption on the guide step's `covers` list never shows, so it was never spoken, and
guide steps were never read.

**Fix** (`src/app/guideVoice.ts`, `messages.ts`, `tutorial.ts`, `speech.ts`):

- Each step is read as it appears, in narration words (`spokenWords`: key placeholders left out, as `narrationText`
  and the recording script do), through `Speaker.say`.
- The steps a warning brings (the pocket, the sculpin, the flood and the silt: `GuideStep.urgent`) cut in like the
  warning they stand for; the others wait for the line speaking.
- A covered caption is still read when the step on screen was not read with it: within `SPEECH.guide.coveredByStepMs`
  (4 s) of the step's reading the step carries it; otherwise it is read on its own after `coverWaitMs` (0.4 s, the
  time for a step about to appear). A caption covered only by a later step is left to that step.
- No double reading: a step whose covered caption was just read (because the guide's index caught up a frame later)
  is not read; each step is read once per fish (a sibling hears its steps again).
- The speaker now keeps one waiting line per rank (`SPEECH.heldMax`): a science line no longer pushes out a waiting
  step or direction, and a caption warning cutting in keeps a waiting step or direction behind it. A step ranks 0.9
  (`SPEECH.guide.stepRank`), ahead of a guide-tier caption waiting beside it: in the first replay "Water from home
  drifts…" (a guide-tier line) took the waiting place of the lake's first step, which was then never read.

**Before** (the report): nothing heard for the sculpin, the flood warning, the pocket (second fish), silt, the lake
days, the merganser, the smolt run's char and seal, or the spring choice; no guide step ever read.

**After** (replayed egg stage, Field guide first life):

```
21.0s START: "Wait for the egg to hatch."
23.1s START: "When the flow swings round, turn until you face upstream, and hold there."
39.1s START: "The water here has stopped. Crawl to where the flecks move."        (the caption; its step not read again)
64.8s START: "Something is nosing through the gravel. Get right down, close against a big stone, and keep still until it has gone."
72.4s START: "Sculpin ahead."
77.7s START: "It is probing right beside you. Don't move."                       (covered, read on its own: the step was 13 s earlier)
82.7s START: "The sculpin moves off over the stones."
91.0s START: "Rising, cloudy water means a flood. Get right down in the gravel and keep turning upstream until it passes."   (cut in)
98.8s START: "The flood. High water tears at the gravel and scours the redd. Stay deep and keep facing upstream."
107.8s START: "The flood passes. It took 11 of the 12 alevin hatched around you."
112.2s START: "The water is clouding with fine silt and the flecks are slowing. When it settles, it will clog the gravel."
116.9s START: "Silt is clogging the gravel. Find a gap by a big stone where the flecks still move."
```

The lake (replayed from a jump to the fry stage, the same life):

```
26.1s START: "The lake. Most sockeye spend one year here, some two, feeding on zooplankton."
31.2s START: "Swim and steer: turn one way, then the other."                     (the step, waiting behind the line before it)
34.4s START: "Water from home drifts into the lake near the weeds. Linger in it to remember home."   (and no second "Water from home…")
```

The lake days, the merganser, the smolt run's char and seal and the spring choice are covered by steps read when
they first appeared (minutes earlier), so their captions are now read on their own when they come (unit tested in
`tests/unit/aifixVoice.test.ts`; the lake was not replayed in full).

## 2. Directions were shown, not said (ranked 2)

**Fix** (`src/app/directionVoice.ts`, `directionCues` in `screens/play.ts`): with Read captions aloud on, what the
screen shows by place is said in a few words, from the same projection the markers use (`whereOnScreen` over the
markers' `project`): "to your left", "to your right", "ahead", "behind you", "above you", "below you".

| What | Line | When |
|---|---|---|
| The egg's flow cue | "turn left" / "turn right" / "turn into the flow" (`egg.cue.*`, the chip's own words) | while the cue says turn; cuts in once the flow's warning has been heard `turnCutAfterMs` (1.5 s), so it comes before the surge |
| The most pressing hunter (`threatFocus`) | "Sculpin ahead.", "Bear to your right." (`hud.cue.threat`) | before its warning if the warning began under `leadInMs` (0.7 s) ago (the warning is then read from its start), else after it |
| The weeds, while a Dolly Varden hunts the fry | "Weeds to your left." (`fry.cue.weeds`) | while it hunts and the fry is not in the weeds |
| The lost magnetic track | "The track is to your left." (`return.cue.track`) | while the track is lost |
| Marked food (the guide's feeding step; thick and thin food at sea) | "Food ahead.", "Thick food to your right." (`hud.cue.food`) | slower: `foodChangeGapMs` 9 s, `foodRepeatMs` 20 s |

Each cue is said when it starts (or comes back after 3 s away), again when its side changes (at most every 4 s) and
again every 12 s while it holds; a line that waited is said only if the cue still holds with the same side. The words
are new HUD-word captions (`*.cue.*`, tagged `device` in `claims.json`, listed as not recorded by the recording
script). Off in Documentary view, like the markers they read.

**Before:** "Face upstream", "the weeds at the shallow edge give cover", "Turn back toward where you last saw the
shimmer": no side. **After:** heard in the replays: `72.4s "Sculpin ahead."`, `85.5s "turn right"`, and on the
return (a sibling resumed at the river mouth):

```
55.8s START: "A bear at the bank. Wait in the pool below until it has swiped, or dash across fast."
55.8s CUT (0% heard)
55.8s START: "Bear ahead."
56.9s START: "A bear at the bank. Wait in the pool below until it has swiped, or dash across fast."
```

A first try said the bear's side after its 5.5 s warning, by when the bear had struck and the cue had gone; hence the
lead-in.

## 3. Cards and death screens read too little (ranked 3)

**Fix:** stage cards read the place line, then the year line and the objective (`objectiveSaid`, no key names), one
after another (`Speaker.screenAfter`, a queue of a screen's further lines; Begin stops it). Death screens read the
death line, then the sibling line, or the brood-gone line (Field guide), or "The … line ends", `lineage.extinct` and
the stray's offer (Wild).

**Before** (t83-84, t119): `"Autumn. An egg in the gravel."` only; the death screen `"Washed out. A surge of water…"`
only. **After:**

```
4.5s  START: "Autumn. An egg in the gravel."
6.6s  START: "A warm year. A small run."
8.6s  START: "Face into the current. Stay low in surges, and deep through the flood. Crawl to moving water; keep still for a sculpin. When the yolk is nearly used, swim up."
19.4s START: "The yolk ran out before the alevin left the gravel. An alevin has to swim up and start feeding before its stored food is gone."
27.6s START: "A sibling carries on from the last checkpoint. After this one, four siblings left."
35.4s START: "Autumn. An egg in the gravel."        (the sibling's card, read again)
```

## 4. Focus (ranked 4)

- A 3 px yellow ring (`--focus-ring` #ffd84a) with a dark halo outside it, in every theme, and a lighter fill on the
  focused button; with High contrast markers the ring is 4 px. It reads on teal, on red primary buttons and over the
  title's backdrop (`aifix-keyvoice-01-title-focus.png`).
- While keys move focus elsewhere, a red primary button keeps its red text but loses its fill, so it no longer looks
  focused (`#screen:has(:focus-visible) button.primary:not(:focus-visible)`; `aifix-keyvoice-01-title-focus.png`).
- Up and Down go to the next row (`nearestInDirection`: only the nearest row's controls count, within
  `MENU_NAV.rowBand`), and Left and Right keep to the row when it has a control that way: Down from the Readability
  tab reaches Text size; Right from Read captions aloud reaches Try the voice beside it and Down the voice picker,
  before Back.
- How to play and Lineages open with focus on their heading at the top (`data-focus-start`; any page whose first choice
  lies below the fold does the same; `aifix-keyvoice-02-howto-top.png`), and Up and Down scroll a long page (or its
  own scrolling panel, as How to play has) by `scrollShare` before focus jumps to a control far off screen.
- Opening an ancestor's journey moves focus to the panel's Close button; Esc closes it and focus goes back to the node.

## 5. Large captions (ranked 5)

- On a wide screen the caption box keeps to 44% of the width at the largest size (it took the lower right quarter;
  `aifix-keyvoice-05-large-captions.png`), and the objective to 30%, clear of the journal chip at the top middle.
- Markers that would sit under the caption box move just above it (`clearOfCaptions`), as they move clear of the guide.
- The Field guide box, the chips beside the rings, the ring labels, the objective and the marker
  labels scale with the caption size (`--caption-scale`).

## 6. Bugs

- **"Egg thieves" unlocked in the smolt run:** its unlock list no longer has the plain `warning.char` and
  `warning.gull` keys; the spawning lines (`spawn.charEggs`, `spawn.gullEggs`, …) unlock it.
- **The silt warning before "The flood passes":** `LEADS` in `captionConfig.ts`: a line that must come before a newer
  one goes up first when both wait, is not cut on screen by it (only shortened), and read aloud the newer warning
  waits for it to end. Replayed: `107.8s "The flood passes…"`, then `112.2s "The water is clouding with fine silt…"`.
- **"This is the river" before "Fresh water ahead":** the scent lines lead `return.rightRiver`, and a scent line that
  comes after "This is the river" goes to the journal (`REDUNDANT`).
- **Two "Water from home…" lines back to back:** `imprint.fry` and `imprint.fryHint` are `REDUNDANT` with each other:
  once one has been shown, the other goes to the journal's This life page.
- **"Rise into fresher water, or push through" against "Ease off (hold S)":** `estuary.saltStress` (and its short
  line) now say "Rise into fresher water and ease off until the salt ring fills" (short: "until ready").
- **"Year 3 at sea" after "2 years at sea in all":** the ocean map names the last spring "Spring · turning for home".
- **A bear with no caption (t1338-1341):** the sim says `return.bear` once a stage (`emitOnce`), so the second bear's
  warning came with no line. Fixed outside the sim: App gives every later return bear warning `return.bearAgain`
  ("A bear at the bank again. Wait in deeper water until it has swiped, or dash past fast."), a warning, which read
  aloud may repeat after 3 s (`SPEECH.repeatGapFor`) rather than the usual 20 s. No sim change, so no hash moved.

## Left as they were

- The rest of the report's item 8 (Settings tabs need Enter, "Click a key to change it", "Paused" not read, the
  caption's **more** not announced) and focus returning to the button that opened a screen.
- An objective on a resumed sibling's card that starts at the stage's beginning (t1294).
- Oxygen going critical in the silt with no line: the sim's `egg.gasping` is said once a stage (a sim change, not made).
