# A casual phone player, played by an AI (11 Dec)

The second playtest with the turn-based harness in `tests/aiplay/` (README there), this time as a different person:
a casual player new to the game, on a phone held sideways, touch only, no keyboard, **Field guide** with the guide on.
As before I saw only what a person sees (the screenshot and the visible text) and the game clock stood still between
turns. I did not read the game's source or the sim's state to decide what to do.

Setup: Pixel 7 landscape (863x360 CSS pixels, touch, `?quality=low`), Chromium with software GL, a fresh browser,
**New lineage** with every default (Unflinching, Field guide, quick start, female, small creek, healthy river). The
stick was a finger dragged from where the thumb lands; Rise, Dive, Burst and Act were fingers held on those buttons,
alone or together with the stick.

Turn numbers refer to `tests/aiplay/out/phone/<turn>.png` (local, git-ignored); `dbg` turns are a second session in
`out/phone-dbg/`. Twelve telling shots are copied to `docs/gallery/aiplay-phone-*.png`.

A note on method. As the first playtester did, I scripted my own reflexes for long stretches ("steer toward the food
marker", "when a merganser shows, hold Dive and swim on", "when the chip says turn left, push the stick left") so that
turns could be short; every rule came from what I had read or seen, and I looked at the screenshots whenever things
changed. Some deaths below are my reflexes being worse than a person's, and I say so where that is the case.

## How far I got

The first life ended in the **smolt run**: the whole Field guide brood of six was gone after about 78 s of it (one
washed out in the flood, four taken in the lake, the last by a merganser at the river mouth). I then pressed
**Continue as the stray**, which kept the Field guide, and stopped there. To judge today's fixes at sea and on the
return on a phone, I started a second lineage with `?debug=1`, jumped to the ocean and then to the return, hid the
debug panel (a harness switch, so taps reached the game) and played them by touch. That part is labelled **(jump)**:
a real player would not get there that way.

| Stage | Fish | Game time (about) | Turns (about) | Outcome |
|---|---|---|---|---|
| Egg and alevin | Pip, Sable | 62 s + 110 s | 150 | Pip washed out (I turned 2 s late); Sable emerged |
| Fry in the lake | Sable, Reed, Moss, Kelp, Ash | 95 + 58 + 167 + 72 + 175 s (with two restarts of the session) | 600 | 1 Dolly Varden, 3 mergansers; Ash lived through summer, winter and spring |
| Smolt run | Ash | 78 s | 40 | taken by a merganser: **whole brood gone** |
| Ocean (jump) | Tansy | 50 s | 95 | first summer and autumn, a seal and an orca dodged |
| The return (jump) | Tansy | 32 s | 30 | track to the nets, tangled once, through the nets, into the home river |

## Running log

### Title, menus and setup
- **t1-3.** The title shows only **New lineage** and **Lineages and records**; Running dry, the journal, Settings,
  About and How to play are below the fold. A swipe scrolls the menu (that works well), but nothing hints there is more.
- **t4-8.** How to play on a phone has its own **Touch** table (stick lower left, Rise/Dive, Burst, Act, Pass, i,
  pause) and says "On a phone, hold it sideways". Clear. Four swipes to reach Back.
- **t11-12.** Setup: the pinned **Back / Next** row sits in the middle of the screen (y 263-303 of 360) with a dark band
  behind it, over whatever card is there: first the Unflinching/Documentary choice, then the Difficulty cards (Field
  guide hidden behind the buttons). The one-line summary under it ("Field guide · quick start · …") saved me
  (`aiplay-phone-01-setup-buttons-over-cards.png`).
- **t13.** Name screen: typing works (a real phone's keyboard would cover half the landscape screen; not emulated).
  On every later death screen the "Name this fish" field and its suggested name sit under the pinned Accept row
  (t43, t362).
- **t15.** Stage card: the objective names the touch controls ("Face into the current (the stick)… Dive… Rise"), which
  is right; **Begin** overlaps the last line of it.

### Egg and alevin
- **t16-18.** Stick lower left, Rise and Dive stacked, a big Burst on the right, caption bottom centre between the
  thumbs, rings and the Field guide box top left. My alevin, ringed, sits at about (425, 180), and the guide box's right
  edge (x 413) covers part of it in almost every egg shot (`aiplay-phone-02-egg-turn-hint-guide-over-fish.png`).
- **t21-23 (today's fix).** "not facing upstream yet: turn right (stick right)" with an orange arrow beside the fish.
  0.8 s of stick right fixed it at once. Every later swing (the flood's five) I fixed with a 0.5 s nudge the way the
  chip said. **The best moment of the egg.**
- **t23-26.** The pocket: "Crawl (push the stick up) to where the flecks move". I could not see flecks move in a still;
  6.5 s of pushing up got me out.
- **t33-40.** Sculpin marker, Dive held 12 s, it went. The camera rose for it. Fine.
- **t41-43 (Pip).** The chip said "turn left (stick left)" at t41; I was still holding Dive for the sculpin and only
  turned at t43, 2 s later: washed out. Fair, but the gap from "turn" to death is about 3 s.
- **t102-116 (Sable).** The flood with Dive held by the right thumb and nudges with the left: comfortable, and
  survivable on directions alone. "It took 10 of the 12 alevin hatched around you."
- **t117-150.** Silt: "head (push the stick up) for a big stone with drifting specks beside it". On the phone I could
  not see specks at all (fish behind the guide box again). I held Dive; oxygen fell to 17%, strength to 53%, then the
  flow came back.
- **t156.** "Now swim straight up (hold Rise)": 2 s and out. Egg about 110 s.

### Fry in the lake
- **t158-164.** The lake's controls lesson by touch: fine, except that a 30-degree diagonal push on the stick did not
  count as a turn (I needed a near-sideways push). After each death or session restart the lesson ran again: I did
  swim, turn, dive, rise and burst four times.
- **Harness, t163.** A Burst "tap" did nothing; Playwright's tap lifts the finger before a frame runs. I changed the
  harness to hold a tap for three frames (as a finger does) and it worked from then on (t175). Probably not a game bug,
  but a game that latched presses between frames would be safe either way.
- **t164-243 (the gold swarms).** Today's gold plankton reads well: gold food and the teal home-water plume are clearly
  different now (t189). The **food** marker is a big help. But reaching a swarm was hard:
  - Every Dive pitches the fish and the camera down and every Rise up, so the swarm and its marker jump from the top
    of the screen to the bottom and back. A scripted "steer toward the food marker" (t284-308) oscillated for 25 turns
    and ate nothing. By hand I got 3/5 in 70 s.
  - The swarm and the food marker often sit right behind the Rise/Dive/Burst cluster (t182, t240:
    `aiplay-phone-04-food-behind-thumb-buttons.png`), or under the journal toast at the top right (t206), or on the
    caption (t178). On a real phone the right thumb would be over it.
  - My fry was often hidden behind the guide box, or not on screen at all (t341: a blank teal screen).
- **t194-200.** Dolly Varden: its edge marker drew **over the energy ring and its label** (top left,
  `aiplay-phone-03-char-marker-over-energy-ring.png`), and a moment later on top of the Burst button (t196). I burst
  to the shallows: "Hidden in the weeds. The Dolly Varden loses interest." Then "Well read. Food in the open is worth
  having, but only with cover close by", which I did not understand as praise for anything I had done.
- **t222-228 (today's fix).** The merganser now comes with a chip: "the bird can reach you: dive", then "deep enough
  for the bird" once I was. Holding Dive with the right thumb while pushing the stick with the left: comfortable.
  Survived it four times out of seven.
- **Three merganser deaths (Reed, Moss, Kelp).** Each time the fry was on the sandy shelf and the chip said
  **"too shallow here: out past the weeds, then dive"**. From the camera's view (sand, a slope, weeds) I could not tell
  which way "out" was; at t670 the deep blue water was to the right, but 4 s of turning right and swimming did not get
  there before the bird struck (`aiplay-phone-06-merganser-too-shallow.png`). My script was also chasing food into the
  shallows, which a person might not.
- **t549.** With **Large** captions (Readability) the caption box covers a quarter of the screen including the fish,
  and the food marker drew over the caption's text (`aiplay-phone-05-large-caption-covers-fish.png`).
- **t771.** The "Live the lake days" guide step is six lines on a phone; the box's bottom edge (y 228) meets the top of
  the stick's ring, and the fish is behind it (`aiplay-phone-07-long-guide-over-stick.png`).
- Ash lived: summer growth fell from 42% to 20% "of a good summer" in warm water and to 0% in winter (my script kept
  swimming when the guide said rest: my fault). In spring I did nothing and the current took me out.

### Smolt run (Ash)
- **t866.** Night, the school drawn round a ringed fish: readable. The stage card's objective is good.
- **t866-904.** Char caption, a diving bird ("Go deep"), the river split, seals. My reflex of a 0.3 s Burst every turn
  while a merganser or seal marker showed drained energy to 8% and left the school ("You've left the school"): the
  first playtester's "held burst is a trap" again, this time as repeated taps. At t902 four edge markers (bird, bird,
  seal, merganser) stood in a row along the bottom just above the caption, the screen was dark and my fish was not
  visible (`aiplay-phone-08-smolt-four-edge-markers.png`). Taken by a merganser: **the whole brood is gone.**
- **Continue as the stray** (Heron, generation 2): the stage card still says the Field guide box will take you
  through: today's fix to keep the guide for a stray worked.

### Pause, settings, journal, photo mode and holding the phone upright (Sable's lake, t250-273)
- **Pause** (❚❚ top right): fits, Save and quit half cut at the bottom.
- **Settings**: the seven tabs fit in one row. The Controls tab on a phone shows the touch setting and then a whole
  keyboard rebinding list. Readability's caption sizes preview well.
- **Back from Settings leaves the pause menu scrolled down**: Resume is off the top of the screen, and my next tap
  for Field journal landed in empty space (t258, `aiplay-phone-09-pause-menu-scrolled.png`). Reproduced at t560.
- **Field journal** opens on "The smolt run" tab (the merganser seen in the lake unlocked a smolt-run entry, "chase
  smolts"), scrolled so its heading is cut off. **This life** (every line, newest first) is a good idea on a phone.
- **Photo mode**: nothing on screen says how to move the camera until you open Options ("One finger: orbit · Two
  fingers: pinch to zoom"). One-finger orbit works (`aiplay-phone-12-photo-mode-options.png`). **Take picture**
  shows no sign that a picture was taken.
- **Upright (t272)**: "Turn your device sideways · Homewater plays in landscape", and the game paused itself; turning
  back left it paused. Good.

### Ocean (jump)
- **dbg t7-15.** Today's thick and thin food markers are clear words ("thick food", "thin food") and a real choice. On
  the phone the **thin food** marker sat beside the stick (under the left thumb), the two markers overlapped each
  other when they lay the same way (t56), and "thick food" overlapped "seal passing" at the top ("thick foodseal
  passing", t7).
- **dbg t57.** The ocean map during the season change comes up at the bottom right, **under Rise, Dive and Burst**:
  "Year 1 at sea · autumn · the shelf edge" is half covered by the buttons
  (`aiplay-phone-10-ocean-map-under-buttons.png`). The journal toast moved to the top centre over the name line.
- A seal pass, then a charge, an orca pass, then a charge: bursting sideways across their path worked both times.

### The return (jump)
- **dbg t111-114 (today's fix).** "If it fades, turn back toward it: blue at the edge of the screen shows which way."
  The track glows read well as soft blue dots on a phone, though some sat behind the guide box or under the **Act**
  button. "The pull has faded" came promptly when I lost it (t124).
- **dbg t116-134 (today's fix).** The nets: "Find a gap between two white buoys and swim straight through", a green
  **GAP** ring, the mesh clearly drawn face-on. But the ring sits on my fish and flips between **GAP** and an amber
  **NET** as I turn, so it reads as a status, not as where the gap is. I swam into the mesh once: "Tangled in the
  mesh! You twist free, scraped." (forgiving, as Field guide should be) and got through on the next try. The **TRACK**
  edge arrow sat on the stick's ring (t119) and later next to Act (t122)
  (`aiplay-phone-11-nets-gap-ring-track-arrow.png`).
- **dbg t135-140.** "The coast, but this doesn't feel like the right mouth" and 4 s later, swimming straight on,
  "The smell of home. This is the river." The guide's "Practice first: hop the low ledge" came at the mouth. I stopped
  here.

## Ranked problems (worst first)

1. **On a phone the HUD sits on the fish and the thumbs sit on the world.**
   Expected: the middle of the screen kept for the fish, and the thumbs' corners kept for the controls.
   What happened: the Field guide box (top left, up to six lines) reaches the screen's centre line and covers the
   alevin in most egg shots and the fry often; long steps touch the stick's ring. Threat, food and track markers
   land under the right thumb (Rise/Dive/Burst/Act), on the stick, on the energy ring and on the caption; the ocean
   map opens under the buttons. With Large captions the caption covers the fish.
   Suggestion: on short screens, a narrower guide box that collapses to its first line (tap to open), or sits at the
   top centre; keep the fish's ring framed in the free middle (shift the camera's aim up when the guide shows); keep
   edge markers, the ocean map and toasts out of the stick and button zones (a safe area for touch).

2. **The lake on a phone: the merganser in the shallows, and swarms that run away from the camera.**
   Expected: "out past the weeds, then dive" to be a direction I can find; to reach a gold swarm I can see.
   What happened: three of five fry taken by mergansers while on the sandy shelf, unable to tell which way was out;
   every Dive or Rise swings the camera so the swarm flips between top and bottom of the screen (25 scripted turns
   steering at the marker ate nothing).
   Suggestion: point the "too shallow" chip at deep water (an arrow, or an edge marker "deep" like "track");
   keep the camera's pitch flatter while diving or rising so a target stays on screen.

3. **A Field guide first life can end before the sea.** Six fish, all gone by the smolt run's river mouth (one flood,
   one char, four mergansers). The lake and the smolt run each took most of the brood. With the phone's crowded
   screen this is harder than on a desktop. Suggestion: on Field guide, a first merganser that misses (as the char's
   first chase effectively does), or a longer warning in the shallows.

4. **Repeated short bursts drain like a held one.** On the smolt run a short Burst each time a marker showed took
   energy to 8% and out of the school. Captions say "burst on downstream" and a phone's big red Burst invites tapping.
   Suggestion: say "one short burst" in those lines; show the energy ring by the Burst button on touch.

5. **Menus on a short screen.** The setup page's pinned Back/Next row covers the cards it is choosing between;
   death screens hide the name field under Accept; the title hides half its menu below the fold with no hint; Back
   from Settings leaves the pause menu scrolled so Resume is off screen (a bug); the journal opens scrolled with its
   heading cut off. Suggestion: pin the action row to the very bottom with no dark band over content, or don't pin
   it below a height; reset the pause menu's scroll when it is shown.

6. **The net ring reads as status, not direction.** The GAP/NET ring sits on the fish and flips as you turn. A
   marker on the nearest gap itself (between its two white buoys) would say where to go.

7. **Smaller things.** The lake's controls lesson repeats after every sibling and reload; a diagonal stick push does not
   count as a turn for the lesson; "Well read. Food in the open…" after hiding is puzzling; photo mode gives no sign a
   picture was taken and no hint until Options is opened; the Controls tab shows a keyboard list on a phone; the
   coast's "doesn't feel like the right mouth" was followed 4 s later by "This is the river" while I swam straight on.

**Frame rate.** Not judged: under the harness's fake clock the debug stats read 63 fps whatever the load, and the real
frame rate of a phone can't be measured this way. Under software GL the Low look was used throughout.

## What worked

- Today's egg fix: "turn right (stick right)" with an arrow beside the alevin. It made the flood fair on a phone: every
  swing fixed by a half-second nudge, with Dive held by the other thumb.
- Today's merganser chips ("the bird can reach you: dive", "deep enough for the bird"), and holding Dive while
  steering is comfortable with two thumbs.
- Gold plankton against the teal home plume: distinct at last. The **food**, **thick food** and **thin food** markers
  name what they point at.
- The return's track glows, the prompt "pull has faded" line, the nets' caption and a forgiving first tangle on Field
  guide.
- The stick (lands where the thumb lands), Rise/Dive stacked, a big Burst: where a thumb expects. Swipe scrolling in
  menus works. How to play has a real touch table. Holding the phone upright pauses with a clear message.
- The Field guide kept for the stray.
- The death screens say plainly what happened and that a sibling carries on.

## Harness notes for the next playtesters

Changed in `tests/aiplay/` during this session (no game code was changed):
- `--tap` holds the finger for three frames (about 50 ms) instead of Playwright's instant tap, which a game reading its
  buttons once a frame can miss (Burst taps did nothing before).
- On a phone, screenshots are in CSS pixels, buttons carry their centre (`[Burst @793,286]`) and threat markers their
  place (`food @604,200`), so a point read off the screen is the point to tap or steer toward.
- `--orient portrait|landscape` turns the phone; `--debug-panel hide|show` hides the `?debug=1` panel after a jump so
  taps reach the touch buttons.
- A finger is lifted at the end of each turn, so the stick is re-planted every turn.
- Shared scratch space: another playtester's helper script of the same name overwrote mine in the session's shared
  scratchpad, and for about a minute I ran theirs, which drove **their** keyboard session (out/kv) with W+A/D steering.
  Keep helper scripts in a folder of your own.
