# Wild from the screen, round three: the fixes (12 Dec)

Fixes for `docs/aiplay/wildgamer3.md`, the third screen-only Wild playtest. Each finding below gives the cause found in
the code, the change, the evidence before and after, and one line on how a player perceives it. Tests are in
`tests/unit/aifixWild3.test.ts`; shots are `docs/gallery/aifix-wild3-*.png`, made by
`PW_PORT=4310 node tests/smoke/aifix-wild3-shots.mjs` (Medium, 1280x720; `ONLY=<scene>` for one).

Every rule change has an off switch in `params.json`; with all three off (`WILD3_OFF` in
`tests/unit/determinism.test.ts`) every determinism case hashes exactly as before. No save change.

## 1. Spawning as a male: "her", and a true end

**Cause.** A large male's female digs for `spawn.aiDigTime` (30 s), then waits `spawn.femaleWaitTime` (6 s) for him
to come within 4 u. Aspen got "She is ready to spawn. Get beside her, now." at 30 s; at 36 s, still away, the stage
said "A rival reached the female while you were away." and killed the fish with cause `noSpawn`, whose only line is
"The season ended before this fish could spawn". Nothing on screen marked which of the many red fish was her (the
threat list had marks for rivals, bears, a jack's opening and a female's own redd, never for a male's female). A male
who was rarely beside her while she dug (`spawn.minPresence`) died the same way the moment she finished, with no line
at all.

**Change.**
- **Her mark** (`threats.ts`, `maleMateView` in `spawn/largeMale.ts`): a green ring on the female he is with,
  "her · get beside her" while he is away, "her" beside her, and "her · ready: beside her now" with a pie that empties
  over her 6 s wait once she is ready. Off screen it is an edge arrow saying which way to turn.
- **Another female** (rule, `spawn.mateRetry.*`, placeholders): when she spawns with another male, she guards her
  covered redd, and another female starts digging at the best free gravel at least 6 u away (`mateRetry.digTime`
  20 s). He is told: "She spawned with another male while you were away from her. Another female is digging further
  along the grounds: get beside her, and stay there until she is ready." (`spawn.mateTaken`, short line "...digging
  further along: go to her."). Once (`mateRetry.count` 1), while he has a quarter of his strength left and the season
  has time. Presence for the new female counts from her arrival.
- **A true end**: when no other female is left he dies with the line "Spawning failed. The female spawned with
  another male while this fish was away from her side." (`death.noSpawn.mateLost`, through a new non-saved
  `World.deathLine` the death screen prefers; a reload on the death screen falls back to the cause's line).
- The balance bot goes to the female it is with (`maleMateView`), not the first female in the list.

**Evidence.** Before: `aiplay-wildgamer3-12/13`. After: `aifix-wild3-mate-beside.png` (her ring beside the fish),
`aifix-wild3-mate-ready.png` (her ring with its clock and the "ready" line), `aifix-wild3-mate-taken.png` (the new
line and the new female marked), `aifix-wild3-mate-death.png` (the extinction screen's reason). Tests: a male away all
dig is told and given another female, and staying beside her (as the mark shows) he spawns, 6 seeds of 6; with
`count` 0 the death line names the female, not the season. Probe (spawn, 200 per cell): unchanged in every cell (the
bots stay beside her, so they never lose her): Field guide 12.5/5.5/4.0%, Wild 15.0/10.5/5.5% (novice/average/skilled).

**A player perceives:** a ring on her from the start; when she spawns with another, a line saying so and a second
female marked; and if the line ends, the screen says why.

## 2. Home-river bears: time to get out, and a mark that can be reached

**Cause.** A river bear aims where the fish will be when it swipes (`fish + vel × warning`), so a fish swimming up
along the bank swims into the swipe. Its out-of-reach mark (`bearEscape`) showed only once the fish was already within
the swipe's radius, and it was the nearest safe spot, often behind the fish: a half turn takes 1.3 s at
`swim.turnRate`, and the Wild warning is 1.95 s. The literal player swimming up by the bank, reacting 1.6 s after the
mark (the AI's mark-to-swipe times were 1.4-1.8 s) and then doing what the mark said, was taken 26 times in 30 (the
mark as it was, the warning as it was; a scratch run during this work).

**Change.**
- **The mark** (`escapeFrom` in `return.ts`): each safe spot is timed as a turn (`swim.turnRate`) and a swim
  (`return.escapeSpeed`), or, behind and downstream of a fish that is not still swimming up, as letting the current
  carry it back (`return.escapeDriftMin`); the quickest wins. That mark says "out of reach · let go, drift back" and
  adds no turn words. It now shows as soon as the fish is heading into the swipe (within 1 s along its way), not only
  once it is in reach.
- **A clock on the bear's mark** (`threats.ts` `CLOCK_KINDS`): the pie that empties as the swipe nears, as the lake,
  smolt and sea hunters already had.
- **Warning near the bank** (rule, placeholders): a bear whose swipe will reach a shallow fish warns at least
  `return.bearReact` (0.9 s) plus the fish's coast and the quickest way out reckoned from where it will be then, up to
  `return.bearWarningMax` (2.6 s; × the lip bear's scale). A fish already deep or clear gets the plain warning.

**Evidence.** `aifix-wild3-bear-bank.png`: the bear's mark with its pie, and "out of reach" ahead and to the side
instead of behind. Literal player (`aifixWild3.test.ts`, 20 seeds, Wild, up along the bank, a 1.6 s reaction, then
following the mark): with the new mark but the old warning 18 of 20 taken, with both 0 of 20 (`HW_PRINT=1` prints
them). With a 0.8 s reaction and the new mark nobody was taken either way, so for a quick reader the mark is the fix
and the longer warning is for a slow one. Probe (return, 200 per cell, before → after): Field guide 36.0/22.0/6.0% →
35.5/23.0/6.0%; Wild 76.5/45.5/25.5% → 70.0/38.5/22.0% (bear deaths Wild 24/15/2% → 23/12/2%; the bots do not read
the screen, so they gain only from the longer warning and the slower exhaustion that follows fewer waits).

Not changed: the low-fat bear line (`return.bearLowFat`, below half fat) still offers only the wait. Measured from
the playtest's own numbers a wait costs about 0.5% fat a second and a dash about 2% a second, so the wait stays the
cheaper advice; with the clock the wait now has a visible end.

**A player perceives:** a bear's ring that counts down; an "out of reach" place ahead or beside, or "let go, drift
back" when the current is the way out; and, by the bank, a little more time.

## 3. Stuck against a bank

**Cause.** Nothing in the HUD watched for a fish swimming on the spot: fat burns at the swimming rate whether the fish
moves or not.

**Change.** `StuckWatch` (`src/ui/wayCues.ts`, tuning `STUCK`): swimming forward but making no way along its heading
for 2 s, with the bank (shallow water or a wall) ahead or no movement at all, shows a red chip "stuck: turn away from
the bank" (`return.cue.stuck`) and, in the home river, a soft blue **upstream** mark (below). Gone as soon as the fish
makes way. Not at the falls' face (the leap's own lines say why a burst did not leap) and not in Documentary view.

**Evidence.** `aiplay-wildgamer3-06` (before: nothing); `aifix-wild3-stuck-bank.png`: the chip and "upstream · turn
left (A)". Test: pushing into the river bank shows the chip within 2-3.5 s and an upstream mark up the river; turning
away and swimming on clears it.

Not changed: the chase camera still looks at the bank when the fish's nose is in it; the chip and the arrow say what to
do, and a camera swing there is a feel call for the owner (checklist).

**A player perceives:** within two seconds of swimming into a bank, a red "stuck" chip and an arrow pointing upstream.

## 4. Which way is upstream; the lake's HOME mark

**Cause.** In the home river there is no track and a stray's scent is faint, so nothing said which way the river ran
once a fish had turned round. In the lake, `lakeHomeView` pointed at the nearest point of the home plume, which for a
fish near the plume lies right beside, above or behind it, so its mark jumped from one screen edge to the other.

**Change.**
- The same `StuckWatch` marks **upstream** (9 u up the river, up the branch the fish is in past the fork) after 3 s
  heading down the home river (not while a bear warns, when dropping back is the advice), until the fish faces upstream
  for a second; back out at the coast after having been up the home river, its mouth is marked **home river**.
- The lake's HOME mark now lies `return.lake.pullLead` (8 u) on along the plume toward home from its nearest point.
- Edge-arrow words follow the arrow (finding 7), so the HOME arrow no longer reads left with a right-pointing arrow.

**Evidence.** `aifix-wild3-upstream.png`, `aifix-wild3-home-river-mouth.png`, `aifix-wild3-lake-home.png` (the HOME
arrow toward the plume ahead of home, its words agreeing with it). Tests: swimming down the river shows "upstream" pointing up it and facing up takes it away;
the coast shows "home river" at the mouth; the lake mark lies further along the plume than the fish and over 5 u away.

Not changed: the high view's tilt in the lake shallows and a boulder hiding the fish (the river's rocks already dither
out between camera and fish since the first-timer's round two); checklist items ask the owner to look.

**A player perceives:** a soft blue "upstream" arrow when heading the wrong way or stuck, "home river" at the mouth if
it swims back out, and a HOME ring that sits ahead in the lake.

## 5. Inside a reaction time; cues that disagree

**The flood.** Cause: a flood swing takes 0.25 s; facing the old way then loosens the alevin at full rate at once, and
the loosening it had built up (which recovers at only 0.04/s) was not on screen, so the swing that finished it came
0.2-0.7 s after its "turn right" chip. Change: a **hold** ring beside the yolk ring from 12% worked loose (amber from
30%, red from 60%; `VITALS.hold`), and a rule (`alevin.floodSwingGrace`, 0.6 s, placeholder): after each of the
flood's swings, facing the old way loosens the alevin only gradually over 0.6 s. Evidence:
`aifix-wild3-flood-hold.png` (the hold ring, the chip and the arrow). Test: an alevin kept deep that turns 0.8 s after
each swing loses 60% of its hold through the flood without the grace, 45% with it. Probe (egg, first lives, 200 per
cell): Field guide 25.0/3.0/0.0% → 21.5/3.0/0.0%, Wild 40.0/12.5/0.0% → 31.5/12.5/0.0% (scour Wild novice 15 → 7%);
brood left unchanged (13-15%). **A player perceives:** a ring that shows how loose it is, and a moment to turn after
each swing.

**Arrow against words.** Cause: `MarkWords` chose "left" or "right" from where an edge arrow was pinned, but the
layout may step an arrow along its edge to keep labels apart, so a "BEAR · ON YOUR RIGHT" could point left. Change:
the words follow the way the arrow points (its angle), with the same hold near the middle of the top and bottom edges.
Test: an arrow pinned right of centre and pointing left says "on your left". Found with it: an edge arrow at the
right edge wrapped its label a word a line ("DOLLY VARDEN · ON YOUR RIGHT" in the playtest's fry shot, and "TRACK ·
BEHIND · TURN RIGHT" running into the arrow below it in this round's coast shot), because an absolutely placed marker
near the right edge shrank to the few pixels left of the window; the label now keeps its own width up to 24 characters
(`.threat.off > span { width: max-content }`). **A player perceives:** the words and the arrow always agree, and
labels at the right edge read in two lines, not five.

**The falls.** Cause: the leap ring read "100% (ready)" while the lip bear reached in, and nothing said when it had
swiped. Change: while the lip bear warns or strikes, the leap ring is red and named **wait: bear**; when it has swiped
and missed, "The bear on the lip has reached in and missed. Leap now, before it reaches in again."
(`return.lipBearSwiped`), as the bear rests (`return.bearRest`, 5 s). Evidence: `aifix-wild3-leap-wait.png`.
**A player perceives:** the leap ring turns red while the bear reaches in, and a line says when to go.

## Smaller things

- **Words for a stray** (`STRAY_LINES`, `strayLine` in `captionConfig.ts`, applied where the shell shows a sim line):
  a stray adult hears "This is the river: its faint scent is stronger here." and "The river opens into a lake this fish
  has never seen..." instead of "The smell of home" and "the lake where this fish grew up". The sim, journal and guide
  keep the plain ids. **Perceived:** a stray is never told it grew up here.
- **Which fish is me among the migrants**: the "this is you" glow and ring stay on (steady, 30%) while fellow
  migrants are within 14 u (`YOU_GLOW.migrantNear`). **Perceived:** the ring under the player's fish below the falls.
- **Fat on resume**: a return resumed at a checkpoint says on its card "It starts with 60% fat: what the brood had
  left by here." (`card.resumeFat`). `aifix-wild3-card-fat.png`. **Perceived:** the card explains the fat.
- **Labels over the H panel**: off touch, markers keep off the H panel's rows too (`layoutOffTouch` `others`).
  **Perceived:** a lure's edge label no longer sits on the panel's text.
- **Sea labels**: reproduced in the smoke test's `04-ocean.png` with the Field guide box up: "thick food · behind ·
  turn left (A) · rise (Space)" was written over "seal passing". Both were edge arrows on the top edge, and the layout
  only stepped an arrow along its edge, where the Field guide's box on the left and the objective's on the right left no
  free place, so it gave up. Now, where the edge is full, an arrow moves inward from it (`layoutMarkers` step 2).
  Test: the two arrows of that shot, with both boxes, no longer overlap (they did before). **Perceived:** the labels at
  sea no longer run into each other.

## Not changed, and why

- The playtester's own script deaths (Ash and Quill in the lake, Third wedged in the rapids) are covered by the stuck
  cue, not by rule changes.
- The lake wait's warm inlet trough: the caption already says to rest deep in the cool water, and the H panel shows
  the temperature; left as is.
- Camera handling at a bank, in the lake shallows' high view and behind boulders: owner checklist (feel).
