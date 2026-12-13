# Fixes after the fifth keyboard-and-voice playtest (13 Dec)

What changed after `docs/aiplay/keyboard-voice5.md` (a keyboard-only, low-vision player listening with **Read captions
aloud** on and the largest captions), by the report's findings. Speech, spoken directions, the guide's reading, the
marks' words and menu keys only: nothing saved changes, nothing in `src/sim` changed and no determinism hash moved.

**How it was checked.** Unit tests in `tests/unit/aifixKv5.test.ts` play each rule against a fake speech engine and
the HUD's pure parts; `tests/smoke/aifixKv5.spec.ts` presses the Settings keys in the built game. The nest was also
played by ear in the built game, before and after, by a local listener script (`scratch/kvfix/kvcheck.mjs`, not
committed): the harness's speech stub (`tests/aiplay/speechStub.mjs`, 62 ms a character) logs every line started and
cut with the share heard; the script holds A or D when it hears "turn left" / "turn right" (for at most 0.8 s, or until
it hears "Facing upstream"), keeps low otherwise and rises when told to swim up. Same seed and the same Field guide
first life on both builds; numbers below are from that log. The listener is crude (it turns for at most 0.8 s per
cue and never crawls), so it measures what is said and when, not how well a person would do.

| Nest, seed 1 (Field guide first life) | Before | After |
|---|---|---|
| Outcome | emerged at 106 s | emerged at 99 s |
| Lines started / cut / cut under 10% heard | 26 / 12 / 2 | 33 / 17 / 3 |
| "Facing upstream: stop turning" said | 0 | 2 |
| Flood step read with a side | no ("…until it passes.") | "…until it passes. You face upstream now: hold there." |
| "Now swim straight up" read after it showed | 6.7 s | 0.0 s (it cuts in) |
| "The flow is shifting" heard before it was cut (second reading) | 68% | 33% (cut by "Facing upstream") |

| Smolt run, seed 1 (Field guide, jumped there) | Before | After |
|---|---|---|
| "Char: burst now!" / "Seal: burst now!" said | 0 / 0 | 1 / 1 |
| Estuary step read after it showed | never (taken by the seal first) | 1.0 s |

Seed 3 (taken by the sculpin at 49.6 s on both builds) heard 16 → 18 lines, 7 → 8 cut. More lines are cut than before
because more is said (the facing cue, the turn cue's repeats, the side in the steps); the cuts that remain under 10%
are a hunter's side leading in before its warning (re-read from the start), a science line cut by a warning, and a
line cut by the stage ending. A first version said "Facing upstream" on every flicker at the tolerance's edge and
chattered with "turn right" (42 lines, 26 cut); the facing cue now waits for 0.6 s of facing (`VITALS.flow.facingHold`)
and the two don't replace each other within 1.5 s (`DirCue.group`, `minGapMs`; left to right is still at once).

## 1. The nest: when to stop turning, a side in every surge, warnings no longer cut to fragments

**Cause.**
- The turn cue ("turn left" / "turn right") was said when it started, again only after 12 s, and never said that the
  alevin now faced upstream (`egg.cue.into` and the guide's "facing upstream" were on screen only).
- The flood's step and the egg's other steps were read in fixed words: "keep turning upstream until it passes".
- Once the yolk was spent the flow cue switched off (so the chip would not say "turn" beside "swim straight up"), and
  the last surge came with no side at all.
- Any warning cut any line at once: "The flow is shifting…" (warning) was cut by "working you loose" (warning) a few
  hundred milliseconds in, and a line cut by a direction's lead-in was put back at the head of the queue, ahead of a
  Field guide step waiting there.

**Change.**
- `Vitals.flowTurnId` (src/ui/vitals.ts) also carries `egg.cue.facing` ("Facing upstream: stop turning and hold
  there.") once the alevin has turned to the flow after a turn cue; spoken once (`DirCue.once`). The turn cue is said
  again every `SPEECH.direction.turnRepeatMs` (4 s) while the alevin still faces away (`DirCue.repeatMs`).
- `FlowRead.surge` (a pulse or the loosening line's bout): a surge after the yolk is spent brings the turn cue back.
- The egg's first flow step and the flood step add the facing line when read aloud (`GuideStep.sayNow`,
  `facingSaid` in tutorial.ts): "…until it passes. Not facing upstream yet: turn right."
- `Speaker` (src/ui/speech.ts): a caption warning does not cut another caption warning (or urgent step) heard less
  than `SPEECH.protectMs` (1.3 s); it waits that long, then cuts in. Screen lines, "more", lead-ins and "Burst now!"
  still cut at once. A line cut by a lead-in now waits in its own rank (`hold`), so a step goes before a re-read
  science line.

**Before / after.** See the nest table above: "Facing upstream" said twice where nothing was said, the flood step
names the alevin's facing, and the swim-up step is read the moment it shows instead of 6.7 s later. A turn cue is not
said over a step that is saying the same turn (`skipIfSaying`), and "Facing upstream" never leads in before a line
just begun (it had cut "Now swim straight up" at 15%). The swim-up step is now `urgent` (it cuts in like a warning).

**Perceived:** in the nest the voice now says "Facing upstream: stop turning" when you have turned enough, repeats
the side while you still face away, names the side in the flood and in the last surges, and warnings are heard whole
enough to understand.

## 2. The moment to act against a hunter is said

**Cause.** The seal's lunge ("lunging: burst") and the char's "as its ring runs out" were shown on the mark only; the
spoken hunter direction ("Seal to your right.") came a second late and was cut by the strike. The second estuary seal's
warning was dropped because the same line had been spoken 20 s before (`SPEECH.repeatGapMs`), though the sim says it
again for each seal (every 12 s).

**Change.**
- `directionCues` (src/app/screens/play.ts) adds `hud.cue.burstNow` ("Seal: burst now!", "Char: burst now!") for the
  hunter in focus whose line says to burst at that moment (`BURST_NOW`: the smolt run's seal and char, the sea's seal)
  when `SPEECH.direction.nowShare` (a quarter) of its warning ring is left or it lunges (`burstMoment`). Said once per
  attack, cutting in at once (`SayOptions.now`).
- Hunter warnings the sim repeats (smolt.seal, smolt.char, the birds, gulls, merganser, fry char and merganser, the
  sea's hunters) may be spoken again after 8 s (`SPEECH.repeatGapFor`; a `.short` line takes its full line's gap).
- An out-of-date step is not read (item 3), so it no longer holds the speech while a warning comes.

**Perceived:** read aloud, "Seal: burst now!" comes as the seal lunges (and "Char: burst now!" as the char's ring runs
out), and every seal is announced, not only the first.

## 3. Guide steps read in time, and not when out of date

**Cause.**
- "Now swim straight up" waited behind a science line ("The flow flushes the silt…") that a direction had cut and put
  back first in the queue.
- The estuary step waited 25 s: every new hunter direction (rank 0.5) and gull warning went ahead of it (rank 0.9),
  and it was then read after the salt ring had filled, its "until the salt ring fills" out of date.
- "This fry grew slowly this year…" showed while spring's long step was read; when the step ended the caption had left
  the screen, so it was dropped.

**Change.**
- Lines waiting are taken by rank, but one kept waiting longer than `SPEECH.starveMs` (3 s) goes ahead of spoken
  directions (`SPEECH.starveRank` 0.4; warnings still first): `Speaker.nextHeld`.
- `GuideStep.sayWhile`: a step is read (and still read after waiting) only while it holds; the estuary step only while
  the salt ring is not yet full (`Guide.sayable`). Its spoken words add how ready the fish is ("Ready 47%.").
- A guide or science caption that waited for the line speaking is still read up to `SPEECH.heldGraceMs` (12 s) after
  it showed (`Messages.show`).

**Perceived:** the Field guide's steps are read soon after they appear, never after their moment has passed, and the
spring line that explains staying a second year is heard after the spring step.

## 4. Spoken lines no longer point at unseen marks; the marks are said where they are

**Cause.** Narration said the screen's words: "(marked)", "the way marked", "the deep water mark", "follow the HOME
mark". The moving-water, hiding-stone, pocket, deep-water, outlet and stay marks had no spoken direction.

**Change.**
- `src/data/spoken.json`: words that point at a mark and what narration says instead; `spokenWords` (src/ui/text.ts,
  so Read captions aloud and the guide's steps) and `scripts/recording-script.mjs` (so recordings) apply them. "Out
  past the weeds to deep water and dive", "…head for the aqua stream of flecks beside a big stone, and get into it…",
  "Ready for the sea: swim on out to the open sea." The recording script was regenerated.
- `directionCues` says the places marked to go, from the same projection as the marks: the lake's and the smolt run's
  deep water ("Deep water to your left.", before other directions while a bird hunts), the outlet and the weeds to stay
  in at spring, her redd and her mate on the grounds (`SPOKEN_OPENINGS`); the egg's moving water (silt and pocket) and
  the hiding stone ("The hiding stone ahead."), read from the HUD's own mark functions (`SpokenWay`); the weeds while a
  Dolly Varden hunts now come from the weeds mark itself and right after the hunter's side (it had waited 8 s); the
  estuary's way on is "The open sea", not "Downstream". No key names are said (the report's point about keys in
  spoken lines is left: recorded narration must never name a key, and the keys are on the Controls page).

**Perceived:** read aloud, there is no more "(marked)"; instead you hear where to go: "Moving water to your left.",
"Deep water to your right.", "The outlet ahead.", "The open sea behind you."

## 5. A mark's words agree with its arrow and with the chip

**Cause.**
- A thing nearly straight behind kept its "turn left/right" words (to stop them flipping, AI phone playtest 4) while
  its arrow swung to the other side: "food · behind · turn right (D)" under an arrow pointing left.
- "Behind" went on and off each time the mark crossed the camera's side.
- The smolt run's bank chip chose its turn from the river's geometry, the "to the open sea" mark from the screen: they
  could name opposite keys.

**Change** (`MarkWords` in src/ui/vitals.ts):
- While the side is held for a thing behind, the arrow is drawn on that side (mirrored across the middle), so words and
  arrow agree.
- "Behind" changes only after the other reading has held `MARK_WORDS.behindDwell` (30) frames.
- `MarkWords.turnFor` gives the turn the marks name toward the way on (`WAY_ON_LABELS`: downstream, the open sea,
  upstream, home, back out); the smolt run's bank chip and the home river's stuck chip take it when one shows.

- A thing behind keeps its side until it is about 36 degrees off straight back (`MARK_WORDS.behindHold` 0.2 → 0.35;
  22 degrees before). AI Wild playtest 5 (T209-216) saw the lake's weeds mark go "turn right", "turn left", "turn
  right" in successive half seconds of a Dolly Varden chase, the fry zig-zagging until its energy was gone: the weeds
  lie behind a fleeing fry, and its wiggles swung the mark either side of the old 22 degrees.
- "dive" / "rise" on a mark stay until the place is within 60% of the threshold depth (`MARK_WORDS.verticalKeep`):
  the same chase had them come and go each half second.

**Perceived:** a mark's arrow points the way its words say, the weeds mark keeps one turn through a chase, "behind",
"dive" and "rise" no longer flicker, and the bank chip names the same key as the way-on mark beside it.

Not changed: the egg's flow arrow beside the alevin (turn 628) shows where upstream lies on screen, while the chip
names the fish's own turn; seen from in front of the alevin the two point opposite ways. Left for the owner (a change of
what the arrow means).

## 6. Menus: arrows on a row of tabs stay on it

**Cause.** `menuNav` picked the nearest control in the direction pressed; from the last Settings tab nothing lay to
the right on its row, so focus dropped into the panel (and on to High contrast's On, which was then pressed by
mistake); from a panel control Right could climb to a tab.

**Change** (`MenuNav.move`, src/ui/menuNav.ts): Left and Right on a tab move along its tab list and wrap at the ends;
from anywhere else they never land on a tab; Up from a panel into the tabs lands on the open tab.

**Perceived:** in Settings, Right from Play log goes round to Gameplay, Right inside a page stays in the page, and Up
from a page's first row lands on its own tab.

## Left open

- Keys are never spoken (the report's point 4, last bullet): narration must not name keys; a spoken key help is a
  bigger change for the owner to weigh.
- The death screen's sibling line still waits for the death line (pressing Accept cuts it), and "Hatched…" may still
  be lost at a nest's start under the card's lines.
- The egg's flow arrow and the chip can point opposite ways on screen (item 5).
- The ocean card's "keep away from its bubbles" is a picture word on a card (card lines are not recorded).
- In the nest of the check above, the silt's Field guide step is now read when the silt comes (before, it waited for
  "The flood passes…" and was then dropped); "The flood passes…" itself waited in the caption queue behind the silt's
  warning and was not heard in that run.
- "Facing upstream" may cut "The flow is shifting" once that has been heard 1.5 s (the turn cue's cut-in time).
