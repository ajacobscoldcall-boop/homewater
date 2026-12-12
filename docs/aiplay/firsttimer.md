# A first-time player, played by an AI (11 Dec)

The first playtest of the built game by a player that sees only what a person sees: the screenshot, the text that is
visible on screen and the keys it presses. It used the turn-based harness in `tests/aiplay/` (README there): the
game's clock stands still between turns, so nothing happened while I read a screenshot and decided. No simulation
state was read and I did not read the game's source to work out what to do.

Setup: `?quality=low`, 1280x720, Chromium with software GL, a fresh browser (content warning shown), **New lineage**,
quick start, female, small creek, healthy river, **Field guide** (all defaults). Turns of 0.2-3 s of game time.

Turn numbers below refer to the screenshots of that session (`tests/aiplay/out/ft/<turn>.png`, local and git-ignored;
a pre-run of 12 turns is in `out/ft1/`). The most telling ones are copied to `docs/gallery/aiplay-firsttimer-*.png`.

A note on method. For long stretches I scripted my own reactions (for example "while the guide says *not facing
upstream yet*, nudge A; if that doesn't fix it in a second, try D"; "steer toward the blue glows' position on screen")
so that turns could be short, but every rule came from what I had seen and read on screen, and I looked at the
screenshots whenever something changed.

## How far I got

I did not finish a life. The run ended on the return's coast, at the gillnets, with the last fish of the stray's brood
(13 fish lost in all). About 2,000 turns.

| Stage | Fish | Game time (about) | Turns (about) | Outcome |
|---|---|---|---|---|
| Egg and alevin, first lineage | Harrow (pre-run), Ripple, Cobble, Moss, Quill, Vetch, Ash | 17 s + 5 × 50-70 s + 105 s | 670 | 6 washed out by the flood; Ash, the last of the brood, emerged |
| Fry in the lake | Ash | 125 s | 95 | taken by a merganser on the first lake day: **whole brood gone**, "Continue as the stray" |
| Egg and alevin, the stray's line (generation 2, no Field guide from here on) | Tern | 60 s | 120 | emerged |
| Fry in the lake | Tern, Alder | 70 s + 150 s | 150 | Tern taken by a merganser; Alder lived through two lake days, the winter, and left after one year |
| Smolt run | Alder | 64 s | 55 | reached the sea ("Hunters took 14 of the 40 smolts that left the lake beside you") |
| Ocean years | Alder | 232 s | 120 | 3 years at sea, no attack landed |
| The return | Alder, Pebble, Sable, Tundra, Cotton | 170 s + 4 × 25-70 s | 780 | Alder exhausted searching for the track; the other four caught in gillnets; whole brood gone again |

The first life's guided start took me about 5 minutes of game time to get one alevin out of the gravel. The return's
first two minutes (find and keep the magnetic track, pass the nets) were a wall I did not get past in five tries.

## Running log

### Title and setup
- **t2.** Setup at 1280x720: River and Difficulty are below the fold behind the pinned Back/Next row; I had to scroll to
  see that Field guide was already chosen. A newcomer may never see the difficulty choice. Minor.
- **t5 (stage card).** Pretty map, but no word about controls anywhere before play; "sea year 2?" with a question mark
  read oddly. On the Field guide first life the card had no objective line (later lives' cards do).

### Egg and alevin (first lineage)
- **Pre-run, t10-12.** "The current is working you loose. Face upstream and sink deeper (C)." I could not tell from
  the picture which way was upstream or which end of my alevin was its head; I turned D for 1.4 s and was washed out
  at 17 s of play. First death within 20 seconds of pressing Begin.
- **t8-10.** The flow swung; the guide said "not facing upstream yet: turn into the flow" but never *which way*. I
  copied the brood-mates' heading and was 180° off. Three turns to get it right by trial.
- **t11-13.** Two instructions at once that pull apart: the guide's step 3 "crawl (W) out to where the flecks move"
  and the caption "sink deeper into the gravel (C)". The caption stayed up for about 8 s after its moment had passed
  (still on screen into the next guide step, and again at t624 into the silt step).
- **t13-16, t178-223.** After crawling, or when hiding "close against a big stone" as the sculpin step says, my alevin
  was behind the stone and not visible at all; the camera does not look round the stone. With Moss I lived through the
  whole sculpin and the whole flood without seeing my fish (`aiplay-firsttimer-02-flood-fish-hidden-by-stone.png`).
- **t18-23.** "Something is nosing through the gravel" came about 14 s before anything was visible or marked. I held
  still not knowing what I was waiting for. When the sculpin did come (t23-25) the camera rose and it was clearly drawn:
  a good, tense moment, and keeping still worked every time.
- **t26-60, t108-128, t192-224, t287-368, t432-494: the flood, five deaths.** "Keep turning upstream" with no
  direction; turning is slow in the flood (about 1-2.5 s per correction) and a turn the wrong way is fatal before you
  can learn it was wrong. The only feedback is the text flipping between "facing upstream" and "not facing upstream
  yet", which tells you *that* but not *which way*. I survived three swings with Quill and several with Vetch by luck,
  then guessed wrong (`aiplay-firsttimer-01-flood-which-way.png`).
- **t133.** I opened the journal looking for help with floods: it explains floods well but says nothing practical.
- **t497-543 (Ash).** I pressed V and got the high view (`aiplay-firsttimer-03-high-view-readable.png`): from above the
  alevin's head, the brood's heading and the flow cue's chip are readable, and I lived through the flood. A newcomer
  would not know to try V, and nothing suggests it.
- **t624-659 (silt).** The silt step appeared before "The flood passes" did. I could not see "drifting specks beside a
  stone" in any still. Oxygen fell to 60%; Space by a stone brought it back, then at once: "Not yet. Higher in the
  gravel the surges hit harder. Rise when the yolk is nearly used", after the guide had just told me to go up to a
  higher gap. One second later the fry emerged on its own, so the "Not yet" line was moot. Guide steps 7 and 8 never
  showed.

### Fry in the lake (Ash)
- **t661.** The high view chosen in the egg carried into the lake (V twice to get the chase view back).
- **t662-666.** The lake's onboarding (swim and turn, dive and rise, burst) was quick and clear.
- **t666-751: "Feed: the glowing plankton is just out past the weed edge" never completed (0/5 eaten over a lake day).**
  - The glowing teal specks I swam to by the weeds (t669) were the home-water plume ("Water from home flows into the
    lake here"), not food. Plume, plankton and, in spring, the "drifting specks" to leave by all look the same.
  - Diving tips the camera to look straight down at the bed, so what you dive toward leaves the screen (t671, t679:
    `aiplay-firsttimer-04-fry-dive-camera-looks-at-mud.png`); rising points it at the sky (t681, t685). I lost my
    bearings in open water again and again (t675, t696).
  - I found a plankton swarm once (t689, `aiplay-firsttimer-05-fry-plankton.png`) and a Dolly Varden came at once.
  - Midsummer started (t700) and the glow sank out of sight while the guide still said "past the weed edge".
- **t690-694.** The Dolly Varden: marker, caption, dart into the weeds, "Hidden in the weeds. The Dolly Varden loses
  interest." Clear and satisfying. Earlier a large char swam past with no marker (t676, t686), which was confusing.
- **t702-716.** H shows the stage objective in the top right. On the fry that objective ("Live the lake days: deep by
  day, up at dusk and dawn…") is the best instruction in the stage, and I only found it behind H.
- **t731-752.** A merganser: "Head out over deep water and dive". I dived (and held burst: energy 100 → 17% in
  2.4 s). At t747 the merganser at the lens drew as a giant white dithered band across the screen with its marker in
  it (`aiplay-firsttimer-06-merganser-at-lens.png`). After the dive the fish stayed pitched down and W drove it into
  the bed; the camera looked straight at mud. The red marker drew over the Field guide's text
  (`aiplay-firsttimer-07-marker-over-guide.png`). Taken at about half depth: I could not tell where "deep water" was.
  **Whole brood gone** after the first lake day of a Field guide first life.

### The stray's line
- **t756.** "Continue as the stray" starts the next fish from the egg as generation 2, and the Field guide is gone,
  although this player had never finished a life. The stage cards now show an objective line, which helped.
- **t759-875 (Tern's egg).** With the high view and the flow chip ("turn into the flow" in amber, "into the flow" in
  white) the egg went fine: the chip told me *when* to turn, and the picture which way. The flood took all 12
  brood-mates. In the high view D turned the alevin anticlockwise on screen, which is not what I expected.
- **t882-935 (Tern's fry).** The camera often ended up inside the bank with the fish a ghost (t896). "Daylight. The
  plankton has sunk into deep, cold water. Go down after it": I went to the bottom and saw no food (t905). At dusk a
  swarm was visible only for a moment while turning (t913). A char hung beside me at night, unmarked (t918; the
  caption had said hunters can't see in the dark, but it was startling). Taken by a merganser while on the bottom of
  a shelf at "depth 50%": the depth bar read as "deep" to me (t934, its head filling the top of the screen).
- **t946-958 (Alder).** "Deep by day" sent me straight to a Dolly Varden patrolling deep; the weeds that save you are
  in the shallows. Three bursts took energy to 27%; I escaped by climbing to the weed shelf.
- **t960-1024.** Two lake days passed by just cruising. Growth stayed near zero all summer: I never found food by
  sight. Winter: energy fell to 36% while I kept swimming; "Rest" turned out to mean letting go of the keys. Spring:
  "Follow the drifting specks to leave, or wait in the weeds to stay" and "This fry grew slowly… another year would
  make it bigger": a real choice, nicely put. I lost the specks once and found them by turning on the spot.

### Smolt run (Alder, t1028-1083)
- Very dark start. "Char wait at the lake outlet. Rings in the water warn of a lunge": no word on what to do.
- Bird: "Go deep": worked.
- Merganser: "burst on downstream". I held Shift for 2 s: energy 100 → 31% and "You've left the school. A lone fish is
  the predators' only choice." Holding burst is a trap and nothing says to tap it. The seal the same (energy 8%).
- The estuary arrives as a letterboxed shot of an empty channel with a dashed line and three floating markers while my
  fish was off screen (`aiplay-firsttimer-08-estuary-letterbox.png`).
- Holding back (S) in brackish water: "salt ready" 56 → 100% in 15 s, then "Ready for the sea". Clear and good.

### Ocean years (Alder, t1084-1203)
- Survived three years by cruising and cutting across once when a seal was marked. I never saw food or a food patch and
  never knew whether I was in the thick or the thin patch: the stage's one decision was invisible to me.
- Long empty green-blue void with captions as the only events (`aiplay-firsttimer-09-ocean-void.png`); "passing"
  hunters announced by captions with nothing on screen. The seasons turned every 20 s or so. I don't remember seeing
  the ocean map. About 4 minutes with almost nothing to do.

### The return (t1204-1985)
- **Alder (t1204-1408).** The blue track glows showed in glimpses and vanished after about a second of swimming; I lost
  them by t1212 and never found them again. Turning on the spot gives the same picture in every direction (the camera
  follows the fish; featureless bed and haze), so there is no way to tell where you have been
  (`aiplay-firsttimer-10-return-lost-track.png`). "The pull has faded… turn back toward where you last saw the
  shimmer" came once, about 50 s after I had lost it. Fat 100 → 0 over 3 minutes of searching: Exhausted.
- **Pebble (t1409-1461).** Re-aiming every 0.4 s at the glows' position on screen works: the track zigzags, and a turn
  of a second or more loses it. Near the surface the glows don't show; dive to mid-depth and they come back.
- **Pebble, Sable, Tundra, Cotton: four gillnet deaths (t1460, t1702, t1841, t1985).** The track leads straight to
  the nets, with glows on the far side of the mesh (`aiplay-firsttimer-11-track-into-net.png`). No caption at the
  nets; "Slip through the nets" in the objective is the only hint. The mesh panel is easy to see face-on, but a second
  net seen edge-on is only its line of floats with ropes, which looked like the gap
  (`aiplay-firsttimer-12-net-gap-that-is-not.png`). Turning away from a net at the surface still caught the fish. At
  Cotton's death a large white wedge was drawn from the fish's head (`aiplay-firsttimer-13-net-white-wedge.png`).

## Ranked problems (worst first)

1. **The return's magnetic track cannot be kept by eye.**
   Expected: a trail I can follow at a steady swim, and a way back when I lose it.
   What happened: a few glows near the fish's depth that vanish within a second; the camera's view is the same in every
   direction; the "lost track" line comes late and once. One fish died of exhaustion searching; the others only kept
   it by re-aiming every half second.
   Suggestion: a longer visible run of the track (several glows ahead, fading with distance rather than gone), a soft
   edge-of-screen hint toward the track when it is off screen (as threat markers have), the "drifted off" line as soon
   as the track is lost, and something fixed in the scene (sun direction in Snell's window, sand ripples, a coastline
   silhouette) to turn by.

2. **Gillnets kill a player who follows the track.**
   Expected: the nets to be visible in time and the safe way through to be readable; a warning when I am close.
   What happened: four of five fish caught. The track leads to the nets; the gap is not readable; a net seen edge-on
   looks like open water between floats; nothing is said at the nets.
   Suggestion: let the track run through a gap; a caption and marker as the nets come into view ("Nets ahead: the floats
   mark them. Pass between them, or under"); draw the mesh so it reads edge-on (a darker band, a lead line along the
   bottom); say in the Field guide which way is safe (deep, between, at the ends).

3. **The egg flood is a coin toss for a newcomer.**
   Expected: to learn which way upstream is from the picture or the guide.
   What happened: "turn into the flow" never says left or right; in the chase view the alevin's head and the flow are
   not readable; turning is slow, so one wrong guess ends the life. Six fish lost before one emerged (5 minutes).
   Suggestion: say the direction ("turn left") or show an arrow for the flow on the alevin; start the egg stage in the
   high view (it was the view that made it readable); give the first wrong turn in a Field guide flood a grace period.

4. **The fry's feeding is invisible, and the lake's camera fights the player.**
   Expected: to see plankton and swim through it, as the guide asks.
   What happened: 0/5 eaten in a whole lake day; plume, plankton and the leaving specks look the same; diving turns the
   camera to the bed and rising to the sky, so the target leaves the screen; "deep by day" sends you to the char.
   Suggestion: give plankton its own look (moving, a different colour from the scent); keep the camera level-ish when
   pitching; let the feeding step point at the nearest swarm (marker or glow) on Field guide; say where it is safe deep.

5. **Mergansers kill on the first lake day without the player knowing where "deep" is.**
   Expected: "head out over deep water and dive" to be something I can find.
   What happened: two fry taken on the bottom of a shelf at "depth 50%"; the escape worked only when I happened to be
   over the deep basin. The bird at the lens became a white band across the screen.
   Suggestion: show the deep water (the drop-off in the HUD's depth bar as "deep enough", or a caption "too shallow
   here, the bird can reach you"); keep the hunter-at-the-lens fade from drawing giant shapes.

6. **Holding burst is a trap.** In the smolt run and the fry, holding Shift for a second or two drains energy to near
   nothing and leaves the school. Captions say "burst" and players will hold it. Suggestion: say "tap burst" in the
   lines and the controls picture, or make a held burst a single dash.

7. **The camera hides the fish.** Behind a big stone in the egg (the very place the sculpin step sends you), inside the
   lake's bank, looking at mud after a dive. Suggestion: cut to the high view or fade stones and banks between camera
   and fish, as plants already do.

8. **Losing the Field guide too early.** After the brood died in the lake, the stray started again at the egg as
   generation 2 with no Field guide, although no life had been completed. Suggestion: keep the guide until a first life
   ends with a spawn.

9. **Instructions that contradict or arrive at the wrong time.** Crawl (W) vs sink (C) at the same moment; "working you
   loose" lingering into the next steps; "Something is nosing" 14 s before anything shows; the silt step before "the
   flood passes"; "Not yet… rise when the yolk is nearly used" right after being told to go up; "Go down after it" with
   nothing to find. Suggestion: drop a caption when a guide step that supersedes it appears; hold the sculpin step until
   it is visible.

10. **The ocean is long and empty.** Four minutes of open water where the one decision (thick or thin food) was never
    visible to me. Suggestion: draw the two food patches so they can be seen and chosen, and let the passing hunters be
    seen when the caption names them.

11. **Smaller things.** The best instruction for the fry (the objective) is only behind H; the red marker draws over the
    Field guide's text; the estuary's letterbox shot showed an empty channel; the difficulty choice is below the fold;
    char at the smolt outlet have a warning but no "what to do".

What worked well, for balance: the sculpin's approach and keeping still; the Dolly Varden escape into the weeds; the
egg's flow chip and the high view together; the lake onboarding; the brackish-water wait and its ring; the spring
choice to stay or leave; the death screens, which say plainly what happened and that a sibling carries on.

## Harness notes for the next playtesters

- Text is read only from the visible DOM; the flow chip's text was missing until `screenText.mjs` learned the
  `hud-flow` and `hud-water` regions (fixed during this session).
- Keys held over several turns stay down, so the steering ramp behaves as under a real finger.
- No game code was changed.
