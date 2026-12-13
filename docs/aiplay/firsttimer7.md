# AI first-timer, round seven (13 Dec)

A newcomer on a desktop keyboard, Field guide difficulty, default settings (low chase camera, Field guide steps on,
Unflinching), playing the built game from the screen only through the AI play harness (`tests/aiplay/session.mjs`,
`?quality=low`, 1280x720). The Play log was turned on in Settings before New lineage and exported at the end with the
game's own button (`docs/aiplay/playlogs/ft7.json`). I read no docs, source or earlier reports. Small helper scripts
(untracked) read only the harness's printed screen text: they steered toward a named mark from its on-screen place and
its words, and reacted to the words of hunter marks. Several of my deaths owe something to those scripts; I say so below.

## How far I got

**Spawning stage reached, no eggs laid.** The life (one first-life female line, Quick start, small creek, a warm,
low-water year) went egg, lake, smolt run, three years at sea, the return across the nets, the home river, the falls
and the lake, onto the spawning grounds. I stopped at the deadline while the fifth fish (Sedge, last sibling but one)
was still trying to stop over a redd site; I never chose an offspring.

- Game time played: about 20.5 minutes of sim time (clock 1245 s), over about 83 minutes of wall time.
- By stage (play log, `simSeconds`): egg 115 s, lake 205 s, smolt run 92 s + 69 s (sibling), ocean 386 s,
  return 117 + 51 + 36 + 129 s (four fish), spawning about 30 s when I stopped.
- Fish used: Willow, then siblings Alder, Osprey, Aspen and Sedge (four of five siblings spent).

## Every death

| # | Fish | Stage, place | Cause on screen | Whose fault |
|---|------|--------------|-----------------|-------------|
| 1 | Willow | Smolt run, estuary, salt ring already full | "Taken by a gull. Birds take more smolts as they near the sea, where the gulls gather." | **Mine (script)**, a little the game's |
| 2 | Alder | Return, home river, bear stretch | "Exhausted. Returning salmon do not eat, and this one ran out of stored energy before reaching home." | **Shared** |
| 3 | Osprey | Return, home river pool with the angler | "Landed by an angler." | **Mine (script)** |
| 4 | Aspen | Return, second bear in the home river | "Taken by a bear. Bears feed most easily in shallow creeks." | **Shared** |

1. **Gull (Willow).** With "salt ready 100%" and "Ready for the sea: swim on out to the open sea (W), the way marked.",
   my script followed "to the open sea" and kept swimming at the surface for two seconds while two marks read
   "bird · dive, then up" and the caption said "Gulls. Dive (C) until they strike, then rise (Space) back to the
   brackish water." That was my script ignoring a clear mark. The game's part: once ready, the "to the open sea" mark
   disappears whenever gulls or a seal show, and reaching the open sea took Alder about 25 s more of seal and gull
   rounds after the salt ring filled, so "swim on out" felt like it never ended (screenshot 09).
2. **Exhaustion (Alder).** Fat went from 85% at the first bear to 0 in about 90 s of game time, all within the bear
   reach below the rapids, in 22-25 °C water. My part: the script's turns overshot and it held burst for several
   turns. The game's part, all from the screen:
   - The "go now · burst past the bear" mark stayed ahead of the fish for about a minute while I swam straight at it:
     its place swung 30% to 70% across the screen every 0.3 s and it never came closer (turns 1958-2077).
   - Two marks for the same way on named opposite turns: at turn 2296 (Aspen, same stretch) "go now · burst past the
     bear · behind · turn left (A)" and "upstream · behind · turn right (D)" were up together.
   - "It has swiped. Go now" came while I was holding S below the bear as told ("Wait below until it swipes"), and by
     then the fish had drifted round so the go-now point was behind it. Holding S turned the fish.
   - No mark said which way was upstream until much later ("upstream" only appeared once I was turned right round).
3. **Angler (Osprey).** The caption was right: "Hooked! Burst (Shift) again and again: 3 hard pulls tear the hook free
   before the line lands you." My script held Shift down instead of pressing it, so the chip stayed at
   "hooked: burst 2 more" until the line landed the fish. The chip alone ("hooked: burst N more") does not say to press
   again and again, but the caption did.
4. **Bear (Aspen).** The fish was pressed against the bank under the bear (chip "stuck: turn left (A), away from the
   bank") with the bear's mark pie nearly empty (screenshot 12). My script pushed forward into the bank; the high view
   I had switched to (V) hid how close the bank was. Shared.

## Top five problems, by cost to a newcomer

### 1. Swimming at a mark in 3D overshoots, and a mark's words, its arrow and its place disagree

This cost me most of the lake's feeding, the sea's feeding, two redd sites and the bear stretch.

- The fish keeps its tilt after rise or dive is let go, so a target swings from the bottom edge to the top edge and
  back: lake food went "food · turn right (D) · dive (C)@48,78" then "food · turn right (D) · rise (Space)@51,14"
  four times in a row (turns 94-110). It took about a minute of game time to eat the guide's 5 bites.
- Words and the arrow disagree. At the falls "falls · leap · turn left (A)" sat at the top right with its arrow pointing
  right (turn 2402). On the grounds "best gravel · busy · turn right (D)" had its arrow pointing
  left (screenshot 15). In the lake at dusk "food · dive (C)" sat at the top of the screen while the fish was nose down
  in the gravel (turn 299). At the plunge pool "leap here · turn left (A)" sat right of centre (turn 2463).
- A centred mark is not where the fish is going: the low camera puts the fish at about 40% from the top, so a mark at
  the screen's middle is below the fish's line, and I swam over the lake food ("deep food@63,53", then it slid off
  the bottom edge).
- Targets slide sideways while the fish swims straight (spawning grounds: "fine gravel · quiet@65,20" to "@84,56" to
  "turn right (D)@89,78" in 1.75 s of W). I never got the fish to stop over either redd site; E said
  "No gravel here. Find a gravel patch, ideally of medium cobble, stop over it and dig (hold E)."

### 2. The home river's bear stretch burns the life away with no clear way through

Three of my four deaths were in the home river, and even the fish that got through arrived at the lake on 40% fat
after starting at 87%. Each pass meant two or three bears; each bear meant: hold S until it swipes, then chase a
"go now" mark that kept its distance (problem 1), in warm water ("water 24°C · warm", "The water is too warm and short
of oxygen. Heat stress is building."). Holding S as told turned the fish so the go-now point was behind it. The fat ring
read "(low)" from 75%. "upstream" appears only after the fish has turned well away; nothing says which way upstream is
when you arrive at a bear facing the bank (screenshots 11, 12).

### 3. Lake feeding is hard to read, so growth stalled at 18% and fell

The first summer ended "grown 18% of a good summer" and the number went down (20% to 18%) through dawn, day and dusk
while I chased marks. "deep food" by day pointed at swarms that were above my fish (screenshot 06: the fish at the
bottom, the gold glows overhead, the mark saying "deep food · turn right (D) · rise (Space)"). "Feed 0/5" took a minute
and the guide box then moved on to "Live the lake days…" without saying that the gold swarms only rise at dusk and dawn
until I read the long step. A big Dolly Varden swam right beside the fry with no mark or line at all (screenshot 05);
later its warning came. The next card said the fish "grew slowly this year".

### 4. The egg's lines contradict each other at the moments that matter

- Pocket step (turn 14): the guide said "Where the flecks have stopped, the water is still and its oxygen is going.
  Crawl (W) out to where they move." while the caption said "The current is working you loose. Face upstream and sink
  deeper into the gravel (C)." and the chip "into the flow" (screenshot 02).
- Swim-up (turn 84): the guide said "Now swim straight up (hold Space): up and away, toward the surface." while the
  caption said "The current is working you loose. Face upstream and sink deeper into the gravel (C)." and the chip
  "turn right (D)" (screenshot 04). I waited, the yolk fell from 17% to 7% "(critical)" before I trusted the guide.
- Silt (turns 72-77): the chip went "still water: go higher (Space)", "still water: go lower (C)", then "still water
  here" with no direction while the "moving water" ring sat just above the fish; one short W fixed it (screenshot 03).
- Between steps the Field guide box simply vanished for about 20 s (after the pocket, before the sculpin), with no
  hint whether to wait or act.

### 5. The camera loses the fish

- In the falls' plunge pool in the high view (V) the camera ended inside a boulder; the "this is you" ring sat under the
  Field guide box at top left and the fish was not visible at all (screenshot 13).
- In the lake's weeds the fish was invisible (screenshot 07) while the chip said "in the weeds: hidden" and the char's
  mark said "dolly varden · swim on away · on your right": two answers to one threat.
- In the lake at dusk (turn 311) the fish nose-down on a black bed filled the screen with dark, no marks, nothing to
  steer by.

## Smaller points

- Setup: the pinned Back / Next row sits over the Sex choice; the female and male cards are cut off behind it
  (screenshot 01). The summary line under it ("Field guide · quick start · female · small creek · healthy river")
  helps.
- A sibling resumed at the home river's mouth had no Field guide box until the practice-ledge step; the first thing on
  screen was "The smell of home. This is the river." and a lure.
- The practice ledge's mark ("ledge · hop") outlasts its use and pulled me round twice; with the lure mark beside it,
  the river below the rapids had two marks and neither said "upstream".
- Marks labelled only "?" appeared beside gulls in the estuary ("bird · dive, then up@58,45 ?@55,43").
- The sibling resumed at the estuary starts at "ready 46%" though the first fish had reached 100% there.
- The ocean is long: 386 s of game time for three years, the longest stage by far. I ate 1 of the guide's 5 bites in
  the first season; the step then moved on. Seals and orcas were fine to read.
- "Face upstream to leap." came while the leap ring was at 97% and the "leap here" mark said "turn left (A) · rise
  (Space)": I was turning to follow the mark's words and lost the leap.
- Fat ring reads "(low)" at 75-80% in the river (an early warning?), which made every later "(low)" mean little.

## What felt good

- **The falls.** From "run from here" to "leap here", hold W and Shift: the leap ring filled to "leap 100% (ready)" and
  "Over the falls!" on the first real try (screenshot 14). Clear and satisfying.
- **The lake wait.** "low fat: rest deep and still", dive a little and let go: "colours" went 42% to 100% in about
  15 s, then the blue HOME mark led across the lake with "The scent is unmistakable. Home."
- **The flood.** The chip "turn left (A)" / "turn right (D)" with the guide's facing line made the flood easy to hold;
  "The flood passes. It took 7 of the 12 alevin hatched around you." landed well.
- **The sculpin.** "against the stone: keep still" plus holding C: it moved off without trouble.
- **Seal marks.** "seal · turn right, side-on, still" then "seal · lunging: burst ahead" worked every time I followed
  them, in the estuary and at sea.
- **Cards and maps.** Stage cards with the life map and objective, death screens that name the cause plainly and hand
  over to a sibling with a name in one click, and the ocean map in the top right (screenshot 10).
- **The smolt split.** "side channel · slow, roots" and "main channel · fast, open" were easy to understand.

## Screenshots

`docs/gallery/aiplay-firsttimer7-NN-<what>.png`:

1. `01-setup-overlap` the pinned Back/Next row over the Sex choice
2. `02-egg-pocket-two-lines` pocket step beside "working you loose … sink deeper"
3. `03-egg-silt-moving-water` the silt step and the moving-water ring
4. `04-egg-swim-up-vs-sink` "swim straight up" beside "sink deeper" and "turn right"
5. `05-lake-char-unmarked` a big Dolly Varden beside the fry, no mark
6. `06-lake-arrow-vs-words` "deep food … rise", gold swarms overhead
7. `07-lake-hidden-fish-gone` in the weeds: the fish is not visible
8. `08-smolt-split` the channel marks
9. `09-estuary-gull-death` the gull's strike
10. `10-ocean-map` the ocean map, year 2 autumn
11. `11-river-go-now` chasing "go now · burst past the bear"
12. `12-river-bear-stuck-bank` stuck on the bank under the bear, its pie nearly empty
13. `13-falls-camera-in-rock` high view: the camera inside a boulder, the fish under the guide box
14. `14-falls-run-from-here` the plunge pool and "run from here"
15. `15-spawn-sites` the two redd sites; "busy · turn right (D)" with its arrow pointing left

Play log: `docs/aiplay/playlogs/ft7.json` (one life, ten stage attempts, exported from Settings, Play log).
