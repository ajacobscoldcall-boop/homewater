# A phone held sideways, round six: marks and their words (13 Dec)

Fixes for `docs/aiplay/phone6.md` (a newcomer on a Pixel 7 held sideways, 863x360, touch only, Field guide, playing from
the screen alone), the part about marks, labels and words: problems 2, 3 and 4 of its top five, and the orca's label.
The home river, the falls pool, the rapids, the fork and the bears (problems 1 and 5) are another session's and are not
touched here, except that their marks' labels now keep off the thumb buttons like every other mark. Owner checklist:
1030-1037 in `docs/milestones/M1.md`.

Nothing saved changes, and nothing in `src/sim` changed (no determinism hash moved): all of it is HUD layout, mark
words, captions, CSS and one Field guide step. Where a change shows on a computer too, it says so.

How it was checked: `tests/smoke/aifix-ph6-shots.mjs` plays each scene in the build before (`2e9274f`) and after, by
touch at 863x360 (one scene at 1280x720 with a mouse), and logs every mark's words, how many lines its label takes,
the way its arrow points and which control or HUD box any part of it lies on. The pairs are
`docs/gallery/aifix-ph6-*.png` (before left, after right). Tests: `tests/unit/aifixPhone6.test.ts` (16 cases), with the
literal player (`tests/unit/player.ts`) reading only what the screen shows, 0.8 s late.

## 1. Marks and labels on the thumb buttons and on each other

**Cause.** Three things together.

- **Lines miscounted.** The layout counted an edge label's lines as its length over 24 characters, but the browser
  breaks at spaces inside a `max-width` of 24ch, which holds about 21 upper-case, letter-spaced characters: "WEEDS ·
  BEHIND · TURN RIGHT (STICK RIGHT) · DIVE" was counted as two lines and drawn as three, so its last line ran onto Rise.
  A ring's label had no width of its own at all: near the right edge it wrapped to fit what was left of the window.
- **Long words.** On a phone a mark's words carried the touch control's name ("turn left (stick left)") and "behind",
  so a hunter's mark with its move came to 40-50 characters: three lines on a 360 px tall screen.
- **Keep-out with gaps.** Markers kept off each control's own circle, but the stick floats to wherever the thumb lands
  in its corner and the right thumb covers the gaps between Rise, Dive and Burst; a label could sit just above Rise or
  in the stick's corner, under a thumb. Where every spot tried was taken, a marker stayed where it was, on a control or
  run into another label ("FIRST: INTO" ran on into "MERGANSER", read as one word).

**Changed.**

- `wrapLabel` (`src/ui/markerLayout.ts`) breaks a label as the browser does; every label now sets its own width
  (`styles.css` `.threat > span`, `width: max-content; max-width: 24ch`), so its lines are known wherever it sits; food
  and sighting labels (lower case, less spacing) are measured as such (`wrapOf`, `MARKER_LAYOUT.labelCh`, `chPx`,
  `charWidthPlain`).
- On a short touch screen (the same test as the picture's shift, `framesFish`): labels may be 30ch wide (`touch.css`,
  `MARK_FONT_SHORT`), and the turn words drop the key ("turn left", "dive"; new HUD words `hud.mark.left/right`,
  `hud.mark.diveWord/riseWord`) and "behind" (the sideways arrow says it; see 2). `MarkWords.compact`, set by
  `screens/play.ts`.
- `touchThumbBoxes`: the stick's whole corner and one box round the right-hand buttons are kept clear by markers (not
  by the fish's framing, which keeps to the controls themselves).
- Labels keep a 5 px gap from each other (`MARKER_LAYOUT.markGap`), and a marker still on a control or on another
  marker after every move tried is put at the nearest clear point of a grid over the screen, as an arrow pointing back
  at its target (`layoutMarkers` step 3); only where none is clear does its label go.
- The caption size setting widens labels in the layout as on screen (`MarkFont.scale` from `--caption-scale`).

**Before / after.** In the shots' logs, before: labels of three lines in 7 of 9 phone scenes ("DOLLY VARDEN · SWIM ON
AWAY · ON YOUR RIGHT", "MERGANSER · DIVE DEEP · BEHIND · ON YOUR RIGHT", "thick food · behind · turn right (stick
right) · rise"), two on Rise; after: every phone label one or two lines, none on a control, none touching another.
Unit test: 400 scenes of one to four marks dropped anywhere on the playtest's phone layout all end clear of every
control, HUD box and thumb's place.

**A player perceives:** on a phone, labels are one or two short lines and never under a thumb or printed over each
other; a computer gets the same spacing between labels.

## 2. Arrows pointing one way while the words say another

**Cause.** The words on an edge arrow (`MarkWords`) are worked out from the way the arrow points, but held for a
moment so they don't flip as the fish turns: within about 60 degrees of straight up or down the side said last stays.
The arrow itself was never changed to match, so a held "turn left" could sit under an arrow leaning right. And a thing
behind the camera is pinned to the top or bottom edge, so its arrow pointed straight up or down ("SCULPIN · BEHIND ·
ON YOUR LEFT" with an up arrow; "BEAR · BEHIND · ON YOUR LEFT" up and right; "lure · behind · on your right" the other
way). The smolt run's split had a second cause: the Field guide said "steer right into the slow side channel" (the
side channel is off the right bank as you swim downstream), while the mark, from a fish turned toward that bank, said
"turn left", which was true.

The flood: the arrow beside the alevin shows where upstream is on screen, and the chip says which key turns it there;
with the camera behind the alevin, upstream is usually "up the screen", so an up arrow sat beside "turn left". (Owner
question 950, whether the arrow should show the turn instead, stays open.)

**Changed.**

- `agreeArrow` (`src/ui/vitals.ts`): a thing behind the camera is drawn at the middle of the side edge its words name,
  pointing straight out that way; a thing in front, off the top or bottom edge, keeps its arrow's up or down but leans
  at least `MARK_WORDS.lean` (about 25 degrees off vertical) toward the side its words name. On every screen.
- The split's guide step names no side: "The side channel (marked) is slow, under the roots… Steer the way its mark
  says." `smolt.split` and its short line say the side channel is off the right bank and that each is marked with the
  way to turn (recording script regenerated; "(marked)" and "as the marks say" are left out when read aloud).
- The egg's flow arrow is labelled "upstream" just below it (`#flow-arrow-label`, HUD word `egg.cue.upstream`).

**Before / after.** Unit test: 2,000 marks wandering round the screen in front and behind, with and without the short
words: every "left" mark's arrow points left by at least the lean, every "right" mark's right. Shots: the lake's food
behind the fry, "deep food · behind · turn right (stick right) · dive" under a left-pointing arrow, now "deep food ·
turn right · dive" at the right edge pointing right; the flood's arrow now reads "upstream".

**A player perceives:** every edge arrow points the way its words say, and a thing behind you is an arrow at the side
to turn to; the flood's arrow reads "upstream"; the split's guide no longer says "right" while the mark says left.

## 3. Two hunters giving opposite orders in the lake

**Cause.** A Dolly Varden's mark said "into the weeds" (the weed bed hides a fry from a char in the game) and a
merganser's line said "out past the weeds to the deep water mark and dive" (the bird reaches the whole shallow shelf);
both ways out were marked and the chip said the bird's. Doing one is the opposite of doing the other.

**Changed.** `fryTwoHunters` (`src/render/threats.ts`, pure): with both hunting the fry,
- out in open water (where the char's way is "swim on away"), one order is true for both: away from the char and
  deep, into the dark where it loses sight and below the bird's reach. The char's mark says "swim on away, deep", the
  chip "both hunting: away and deep".
- near the weeds, the one that strikes first (the less time before its chase or dive) gets the marks: its way out is
  the only one marked, its mark says what to do ("dolly varden · first: into the weeds"), the other's says "next", and
  the chip says it ("the char strikes first: into the weeds, then the bird"). When the char is first, a caption says so
  once (`fry.charFirst`, warning tier, supersedes `fry.merganser`).

**Before / after.** The literal player near the weed edge with both hunting, doing what the marks and the chip say,
60 fry each: Wild 23 → 20 taken, Field guide 3 → 1 (the marks as they were, with `TWO_HUNTERS_ON` off, against now).
Also tried and dropped: marking the weeds less deep for this case (worse: 19 of 40 against 14).

**A player perceives:** with a Dolly Varden and a merganser both hunting, the screen gives one order: the first
hunter's way out, with "next" on the other, or "away and deep" for both out in open water.

## 4. Seal lines with no direction

**Cause.** "Side-on and hold still" never said which way to turn, and "LUNGING: BURST" never said which way to burst;
the playtester burst straight at the seal. At sea, "turn hard and burst" left the way open.

Tried with the literal player at sea (Wild, a seal to one side ahead, 60 each, 0.8 s late): turning away from the
seal as it lunges was taken 11 times, turning toward it 1, bursting straight on 1, and turning first so it lay square
beside the fish, then bursting ahead, 0 (at 1.2 s late: 15, 14, 14 and 7). The seal lunges at where the fish is
going, so having it beside you and bursting ahead takes the fish across its path.

**Changed.** The seal's mark (`sealWords`, `SEAL_WORDS`):
- smolt run and estuary: "turn left, side-on, still" (or right: side-on toward open water, away from the nearer bank,
  as the estuary's tested move), then "side-on: still, burst on lunge", then "lunging: burst ahead";
- at sea: "turn left: put it beside you" (the smaller turn, as the orca's), then "beside you: burst on lunge", then
  "lunging: burst ahead".
`smolt.seal`, `ocean.seal` and their short lines and the two guide steps say to turn as the mark says and burst
ahead, across its path (the mark's part is left out when read aloud; the spoken direction says where the seal is).

**Before / after.** Wild estuary waits doing only what the seal's mark says, 30 waits, 0.8 s late: 28 live (the
estuary's hand-made rule, 29). At sea, following the mark: 0 of 60 taken, against 11 turning away.

**A player perceives:** a seal's mark says which way to turn and, as it lunges, to burst ahead.

## 5. The orca's label cut off

**Cause.** "turn left till it is beside you, swim" read as cut mid-sentence, and with its name and side it took three
lines.

**Changed.** `ACROSS_WORDS`: "turn left: put it beside you" (the next words, once it is beside, stay "beside you: swim
on across"). Two lines on a phone with its name.

**A player perceives:** the orca's mark is a whole sentence that fits.

## Shots

| File (before left, after right) | What it shows |
|---|---|
| `aifix-ph6-egg-flood.png` | The flood, facing the wrong way: the arrow now reads "upstream" beside the chip's turn |
| `aifix-ph6-lake2-weeds.png` | Char and merganser near the weeds: one way out marked, "first: into the weeds" and "next", the caption and chip; labels apart |
| `aifix-ph6-lakeopen-deep.png` | Both out in open water: "swim on away, deep" and "both hunting: away and deep" |
| `aifix-ph6-behind-char.png` | A char's label of three lines on Rise, then two lines clear of it; food behind printed over it, then apart |
| `aifix-ph6-rightedge-merganser.png` | Food behind the fry: "behind · turn right" under a left arrow, then "turn right" at the right edge pointing right (the merganser had gone by the after frame) |
| `aifix-ph6-split.png` | The split's guide step no longer says "steer right" |
| `aifix-ph6-seal-estuary.png` | "seal · still, burst on lunge", then "seal · turn left, side-on, still" |
| `aifix-ph6-oceanseal.png`, `aifix-ph6-orca.png` | A seal and an orca at sea with the way to turn, whole; food labels of three lines now two |
| `aifix-ph6-desktop-lake2.png` | The two lake hunters on a computer |

## The title's download

Merged with the river and bears round, the JavaScript the title waits for came to 495.7 KB gzipped, past the load
budget of 495 KB (`tests/smoke/load.spec.ts`; the dev branch alone was at 493.9, these fixes add about 1.8). As that
test's note asks, two menu-only screens now load from `src/app/lazyScreens.ts`, fetched in the background with the
others a few seconds after the title: Settings' Play log tab (`playLogModule`; the tab shows "Loading…" until it is in,
normally at once) and the Running dry challenge's intro card and result screen (`challengeScreens`;
`CHALLENGE_ENTRY` moved to `src/app/challengeEntry.ts`). Now 493.7 KB. A player sees no difference.

## Left

- The falls' curtain behind the Field guide's box on a phone (problem 2's last point) is the camera's framing at the
  falls, the other session's; the "falls · leap" mark already shows while the launch spot is under the box.
- Near the weeds with both hunters, a fry that hides from the char is still in the merganser's reach on the shelf; the
  marks now say which comes first, but the sim's rules leave that case hard (20 of 60 Wild fry taken following the
  screen).
