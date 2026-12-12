# Fixes from the AI first-timer playtest: the egg stage and the shell (11 Dec)

What changed for the findings in `docs/aiplay/firsttimer.md` that sit in the egg stage and the game's shell
(ranked items 3, 7, 8, 9 and 11). The lake, smolt run, ocean and return were fixed by others at the same time.

Each problem was first seen again in the built game with the turn-based harness (`tests/aiplay/`, port 4330:
a fresh browser, **New lineage**, Field guide, the egg stage played from the screen), then fixed, then played
again from the screen (port 4332). Shots are in `docs/gallery/aifix-egg-*.png` (`-before` from the first session or
the playtest's own shots, `-after` from the second).

## 1. The flood was a coin toss (item 3)

**Seen again.** "not facing upstream yet: turn into the flow" in the guide (and "turn into the flow" on the chip by the
yolk ring) said *that* the alevin faced wrong, never *which way* to turn. From the low egg camera the alevin's head and
the flow are hard to read (`aifix-egg-flow-before.png`).

**Changed (presentation only).**
- The cue says which key turns the alevin toward upstream: **"turn left (A)"** or **"turn right (D)"** (the player's
  own keys; "stick left/right" on touch). Within 0.35 rad of straight behind, where either way is as quick, it says
  "turn into the flow". The chip keeps its side while the alevin turns through straight behind, so it never flips
  under a held key; it takes the other side only when the flow has swung clearly across (`FlowCueWatch.side`,
  `steerSide`, `flowCueId` in `src/ui/vitals.ts`; tuning `VITALS.flow.round` in `hudConfig.ts`). New captions
  `egg.cue.left`, `egg.cue.right` (HUD words, tagged `device`, listed as not recorded in the recording script).
- The Field guide's facing line says the same: "not facing upstream yet: turn left (A)" (`facingLine`, from a new
  `side` in the guide's snapshot).
- **An arrow beside the alevin points upstream on screen** whenever the cue is up, amber while it should turn, pale
  while it already faces into the shifting flow; with or without the guide, off in Documentary view, hidden while
  paused (`flowArrow` in `vitals.ts`, `#flow-arrow`, `HudView.flowArrow`). So the picture says it too.
- The flood's guide step now waits for the flood's own warning (`when`): it had said "Rising, cloudy water means a
  flood" from the moment the sculpin left, through a minute of ordinary surges. Until then the chip gives the
  direction.

**From the screen after.** Following the words literally (hold the key the line names, let go at "facing upstream",
hold C) the alevin rode out a whole Field guide flood with nine gusts (`aifix-egg-flood-after.png`): the line flipped
between "turn left (A)", "turn right (D)" and "facing upstream" and each correction took about half a second.

**Checked in tests.** `tests/unit/aifixEgg.test.ts`: steering the named way reduces the sim's misalignment from every
heading; a keyboard player who reads only the cue's words (half a second late) and holds dive survives every flood on
both difficulties over 8 seeds each, where one who always turns the same way loses most of them.

**Weighed and not done.** Starting the egg in the high view (the player's view setting is global, so it would carry
into the lake, which the playtest disliked too); a softer first wrong turn in a Field guide flood (a rule change; with
the direction said and shown it was not needed). The playtest's remark that D turned the alevin anticlockwise in the
high view was not reproduced: D raises the yaw, which is clockwise seen from above; from a camera the alevin faces, its
right is the screen's left, which the arrow now makes clear.

## 2. The camera hid the alevin behind a big stone (item 7, the egg part)

**Changed (render only).** The egg's big stones (the six the sim lays, and the ring of cobble round the hollow) thin
out by dither where they stand between the camera and the alevin, as swaying plants already do, down to
`STONE_SEE_THROUGH` (0.82) so a ghost of the stone stays (`seeThrough` in `envMaterial`, `HW_SEETHROUGH`, `kit.ts`;
`redd.ts` uses it for the big stones only). In `aifix-egg-stone-after.png` the alevin lies between two stones that
would have covered it; the near halves are see-through.

## 3. The Field guide was lost too early (item 8)

**Changed (shell only).** The guide now stays for every life of a Field guide line until one of them has ended with a
spawn (`stillLearning` in `src/app/guidance.ts`, read by `App.guided`), so the stray after a lost brood is guided.
"Skip guidance" lasts for all those lives (`guideLifeKey`: they share the first life's key), so a player who skipped it
is not shown it again on the stray.

**What a first life means in the sim is unchanged.** `World.firstLife` is still the line's very first life only, so
the stray plays the shorter later-life nest (the flood and one other event, about a minute), not the two-minute nest
with all four events again. The guide's egg steps already wait for their events (`when`) and pass over ones that don't
come (`skipIf`); a unit test walks the guide over a later-life nest. In the lake, the later-life char lesson can come
during the controls lessons; its warning line still shows.

## 4. Egg lines that contradicted each other or came at the wrong time (item 9, egg items)

**Seen again.** "The current is working you loose… sink deeper (C)" stayed on screen beside the pocket step's "Crawl
(W) out" (`aifix-egg-captions-before.png`), and after the flood it came back into the silt step.

**Changed.**
- A new event's warning drops the lines of the quiet moment before it ("working you loose", "Not yet", "the flow is
  shifting"); each event's end drops its own warnings; "swim up" drops "Not yet" (`SUPERSEDES` in `captionConfig.ts`).
- "Working you loose" leaves the screen once the drift it warned of has eased (the moment the sim re-arms the line),
  after at least 2.2 s on screen (`CaptionQueue.withdraw`, `Messages.withdraw`, `AlevinView.loosening`).
- **Sim, egg only:** after each event in the nest a quiet spell of `alevin.eventGap` (4 s) before the next may begin,
  so "The flood passes" is read before the silt's warning (in the playtest they came in the same moment and the silt
  step showed first). And "Not yet" is not said once every event is over and the yolk is within
  `alevin.tooEarlyQuiet` (0.03) of ready: in the playtest it came one second before "swim up", right after the silt
  step had sent the alevin to a high gap. Both are game devices, marked placeholder.
- "Something is nosing… 14 s before anything shows": in both replays the sculpin was marked and on screen from its
  warning, and the camera rose to frame it (`aifix-egg-stone-after.png` is from that moment). One replay met it in the
  nest's night, where the marker showed but the sculpin was hard to see; the night's darkness is left as it is and is
  a checklist item. No change to the step.

**From the screen after.** The pocket line replaced "working you loose" at once (`aifix-egg-captions-after.png`); "The
flood passes. It took 9 of the 12…" showed for 3-4 s before the silt step came.

## 5. The shell (item 11 and the log)

- **Setup page:** Difficulty is now the first choice under the content warning, visible at 1280x720 without scrolling,
  and the pinned row under Back and Next says every choice in one line ("Field guide · quick start · female · small
  creek · healthy river", `setupSummary`), so River and Home are seen before starting (`aifix-egg-setup-*.png`).
- **The guided stage card** shows the objective line too (with the player's keys), and under it "The Field guide box
  will take you through it one step at a time." (`aifix-egg-card-*.png`).
- **Threat markers keep off the Field guide box:** a marker that would sit on it moves just below it, at the same x
  (`clearOfBox` in `vitals.ts`, `Guide.box()`, `MARKER_EDGE.guidePad`). The playtest's case was a merganser over the
  lake guide; checked by a unit test, not from the screen.

## Sim and determinism

Only the egg stage's rules changed (the quiet spell and the near-ready "Not yet"). With `alevin.eventGap` and
`alevin.tooEarlyQuiet` at 0 every determinism case hashes exactly as before (the switched-off case now sets both);
with them on only the egg case's third quarter moved (re-recorded, with a note). The egg probe (300 per cell,
`PROBE_FIRST=1` and later lives, with both params off and on) gave the same deaths and stage lengths to the decimal:
the quiet spell binds only when an event's yolk trigger has already passed, which the bots seldom meet.

| Egg, deaths per fish (stage length) | novice | average | skilled |
|---|---|---|---|
| First life, Field guide | 23.0% (104 s) | 5.3% (117 s) | 0% (121 s) |
| First life, Wild | 43.0% (90 s) | 13.7% (109 s) | 0% (119 s) |
| Later life, Field guide | 5.7% (55 s) | 0% (57 s) | 0% (57 s) |
| Later life, Wild | 24.0% (50 s) | 0% (55 s) | 0% (55 s) |

## Left for others or for the owner

- The silt's "drifting specks beside a stone" were hard to find from the screen in the replay too; no change here.
- The guide's pocket step and the pocket's own short caption can show together for a moment (the warning arrives while
  the previous step is still up).
- How the direction cue, the arrow and the see-through stones feel is for the owner's checklist (470-489).
