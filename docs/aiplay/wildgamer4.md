# Wild from the screen, round four: a female line

An AI playtester playing as an experienced gamer: hardest setting, no tutorial, keyboard only, seeing only screenshots
and the visible text the harness prints (`tests/aiplay/session.mjs`). No game source, sim state or `window.__hw` was
read. Goal: a spawning female on Wild (redd site, digging, covering, guarding, letting the season pass).

## Setup

- Build: commit `45e4f31` ("Progress: second publish Saturday evening"), `npx vite build`.
- Harness: port 4302, `?quality=low`, 1280x720, output `tests/aiplay/out/wg4` (git-ignored).
- Settings: Play log on before starting. Field guide steps left as they were (Wild has none). Camera left on Low chase.
- New lineage: **Wild**, quick start, **female**, small creek, healthy river.
- 2,599 harness turns, about 27 minutes of game time. Long stretches were scripted (shell loops that pressed keys
  according to the on-screen words, marks and rings), with screenshots read whenever something changed.
- Play log exported to `docs/aiplay/playlogs/wg4.json` (5 lives, 18 stage attempts). The harness does not capture
  downloads, so after `stop` a small Playwright script opened the same browser profile and pressed **Export play log**,
  as a player would.

## Result in one line

**No fish spawned. The furthest any fish got was across the nursery lake with its colours on (Alder, a stray male),
where it ran out of fat a few seconds from home.** The original line died at sea; four Wild stray lines (12 adults)
all died in the return: 7 to bears, 3 to gillnets, 1 to heat stress and 2 to exhaustion. I never saw the spawning
grounds, so the redd-site choice, digging, covering, guarding and the season pass are untested.

## Every fish

Game time is the harness clock (the fake clock runs only inside turns). "Turns" are harness turns for that fish.

| # | Fish | Line | Sex | Started at | Reached | Game time | Turns | How it ended |
|---|---|---|---|---|---|---|---|---|
| 1 | Fireweed | original | F | egg | egg (sculpin) | 50 s | 14-53 | Taken by a sculpin while low against a stone, as told |
| 2 | Aspen | original | F | egg (sibling) | smolt run, estuary | 7 min 10 s | 54-485 | Taken by an estuary seal while the "against the bank" chip was steering me |
| 3 | Moss | original | F | estuary checkpoint | ocean, sea year 2 summer | 3 min 15 s | 486-853 | Taken by a seal; it swam straight in, my script never saw a "lunging" label (script's fault mostly) |
| - | | | | | | | | **Line 1 extinct; took "A stray from this river"** |
| 4 | Willow | stray 1 | M | coast | falls (4 failed leaps) | 1 min 55 s | 856-1029 | Fat 23% to 2% on leap tries, then taken by the lip bear |
| 5 | Swale | stray 1 | M | river mouth (82% fat) | over the falls, the fork | 1 min 13 s | 1030-1144 | Followed the HOME ring up the wrong branch, backed out, bear at the fork |
| 6 | Alder | stray 1 | M | above the falls (60% fat) | **across the lake, colours 100%** | 2 min 32 s | 1145-1386 | **Exhausted in the lake** (fat 14% on arrival, the 45 s colour wait, then lost the plume) |
| - | | | | | | | | **Line 2 extinct** |
| 7 | Tamarack | stray 2 (warm year) | M | coast | rapids, above the falls | 1 min 16 s | 1388-1553 | Bear (heat toll building) |
| 8 | Lupine | stray 2 | M | river mouth (83%) | rapids | 1 min 34 s | 1554-1744 | Exhausted: my script twice followed the "home river" mark back out to the coast |
| 9 | Rill | stray 2 | M | river mouth (83%) | rapids | 30 s | 1745-1804 | Heat stress in 24 °C rapids; script did not rest in a seep (script's fault) |
| - | | | | | | | | **Line 3 extinct** |
| 10 | Cotton | stray 3 (big run, high water) | F | coast | over the falls (leap at 100%), the fork | 2 min 7 s | 1805-2076 | Faint scent at the fork, took the wrong branch, bear on the way back |
| 11 | Reed | stray 3 | F | above the falls (60%) | the fork | 43 s | 2077-2164 | HOME ring pointed through the bank into the wrong branch; bear |
| 12 | Crane | stray 3 | F | above the falls (60%) | the fork (both branches) | 1 min 14 s | 2165-2290 | Bear at the fork. I had also cycled V into first person without noticing (my fault) |
| - | | | | | | | | **Line 4 extinct** |
| 13 | Larch | stray 4 (big run) | F | coast | nets | 13 s | 2291-2323 | Gillnet: my script steered for the TRACK mark, which led into the mesh, while the GAP mark was on the other side (script's fault, but see item 6) |
| 14 | Lichen | stray 4 | F | coast | nets | 14 s | 2324-2355 | Gillnet in overlapping lines: "next gap" ring drawn on the NET ring (partly script: slow turns) |
| 15 | Brook | stray 4 | F | coast | through the nets, rapids, the falls pool | 1 min 52 s | 2356-2593 | Lost direction in the plunge pool, swam all the way back down and out to the nets |

Deaths by cause: bear 7, gillnet 3 (2 largely my script), seal 2 (1 largely my script), exhaustion 2, heat 1,
sculpin 1. Deaths in the home river or at the fork: 9 of 12 adults.

## What felt unfair, unclear or cheap (ranked)

### 1. The fork: the HOME ring points through the bank into the wrong branch (worst)

At the fork the caption names the branch, and then the blue dashed **HOME** ring sends you the other way.

- Swale, turns 1092-1130: "The river forks just above. The smell of home comes down the right-hand branch." I
  steered for the HOME ring. Twenty turns later: "The scent is fading. This branch is not home: back out and try the
  other." The HOME ring stayed in view the whole time, over the bank (`aiplay-wildgamer4-06-fork-home-ring.png`).
- Reed, turn 2138: the HOME ring hangs on the grass of the bank, the "tried · not home" mark is behind me, and the
  caption says this branch is not home (`aiplay-wildgamer4-07-home-ring-through-bank.png`).
- Crane, turns 2174-2185: "comes down the right-hand branch"; following the HOME ring again gives "not home". On the
  way back the "tried · not home" mark sat on the side where the HOME ring was, so I could not tell which branch it
  meant.
- Only when I ignored the ring and steered by the specks in a clear chase view (turn 2210,
  `aiplay-wildgamer4-08-fork-clear.png`) could I see the two channels and the divider.

How badly it hurt: each wrong branch cost 15-30 s of swimming and 10-15% fat, and every time I backed out a bear was
waiting at the fork. It contributed to three deaths (Swale, Reed, Crane) and to Alder arriving at the lake with 14% fat.
For a player, a ring that says HOME and a caption that names the branch should never disagree.

### 2. No sense of upstream around the falls and plunge pool

The pool below the falls is the one place where I lost all sense of direction, three times.

- Willow (turns 980-1029), Crane (2190-2210) and Brook (2517-2593) all spun in the pool: after a bear wait (dive and
  hold back), a failed leap, or the current turning the fish, the chase camera showed bank, rock or open water with
  no mark at all. The "upstream" mark appears only once you are well turned around ("upstream · behind").
- Brook (turns 2534-2593) swam steadily the wrong way: the rapids, the lure pool, the "home river" mark (which on the
  return means the river mouth), and out to the coast, where she died in the nets. Nothing on screen said "you are
  going back down the river" until the nets came into view (`aiplay-wildgamer4-14-lost-in-falls-pool.png`).
- The high view (V) did not help here: it looked straight down at the bed with the fish out of frame (turn 2204).

How badly it hurt: one death outright (Brook) and a lot of the fat that killed Willow. A faint "falls ahead" or
"upstream" mark while in the home river, or the falls' own mark like the GAP ring, would fix it.

### 3. Fat on Wild: following the advice uses up the fat

Every bear caption with low fat says to wait: "A bear at the bank, and your fat is low: drop back into the pool below,
out of its reach, until it swipes." I did, every time (4-8 s a bear), and fat kept ticking.

- Typical fat curve for a stray starting at the coast: 100% at the coast, about 80% past the nets, about 60% at the
  falls, 40-50% at the fork, about 15% at the lake. Bears turned up at nearly every pool (five separate bear
  waits for Alder between the falls and the lake).
- Alder (turns 1289-1386) reached the lake with 14% fat. The lake then made him wait about 45 s for "colours"
  (4% to 100%), fat 14% to 9%, with no word that the wait itself costs fat. "Ready: go home" came with 9% left; the
  home plume was not where the HOME ring pointed (it showed "turn right" and the fish hit a bank); he died at 0%
  (`aiplay-wildgamer4-09-lake-fat-gone.png`).
- "Reserves are running low, and they will not come back. Don't burst now" is clear, but by then there is nothing to
  do differently.

How badly it hurt: this is the wall. The bears are fair one at a time; the sum of waiting for all of them, plus the
fork detours, plus the lake wait, is more fat than a stray has. Whether that is Wild's intent is the owner's call,
but a skilled player should be able to see the budget coming (for example, fat expected at the lake).

### 4. The falls leap: good failure messages, but expensive to learn on Wild

- Willow, turns 986-1022: "Too deep to leap. Come up first (Space), then burst again." Then "Too slow to leap. Drop
  back to the bottom of the pool, then keep burst (Shift) held for the whole run." Both are specific and true. But
  four tries took fat from 23% to 2%, and the lip bear came in between.
- Cotton (turn 2013) got over once I rose near the surface first and then held burst from the foot of the
  pool; the **leap** ring going to 100% "ready" was the cue that worked
  (`aiplay-wildgamer4-05-falls-leap.png`). That ring does not show until you are already in the run-up, so you cannot
  use it to line up.

### 5. Bears: fair in the open, cheap at the fork and the falls lip

- The "out of reach" ring and the "wait: bear" ring are good (`aiplay-wildgamer4-04-bear-out-of-reach.png`), and
  waiting in the deep water worked most times.
- Seven of fifteen fish were taken by bears, five of them at the fork or the falls lip, where I was already turning
  around or lost (items 1 and 2). "out of reach · let go, drift back · behind" sometimes points behind you, which
  means letting go into a pool you cannot see.

### 6. Big-run nets: overlapping lines and a TRACK mark that leads into the mesh

- Larch, turn 2321: TRACK · turn left (A) on the left, GAP · turn right (D) on the right, and the fish already at the
  NET (`aiplay-wildgamer4-12-net-track-vs-gap.png`). My script obeyed the track. A player could too.
- Lichen, turn 2349: two or three lines seen through each other; the faint "next gap" ring is drawn exactly on the red
  NET ring (`aiplay-wildgamer4-13-net-maze.png`).
- When I slowed down and steered only to the GAP ring in short steps, all three later crossings worked ("Past the
  nets"), so the nets are fair; the mixed signals are the problem.

### 7. The first fish dies to a sculpin while doing what it was told

Fireweed, turns 36-45: "A sculpin is probing. Crawl (W) to a big stone, get down (C) against it, keep still." I
crawled toward the stone in view and held C. "It is probing right beside you. Keep still, low against your stone." It
took her about 10 s later (`aiplay-wildgamer4-01-sculpin.png`). I could not tell from the screen whether holding C
counts as moving, whether I was close enough to the stone, or what I did wrong. The death text ("one that keeps
still, deep against a stone, is hard to find") read as if I had done exactly that. On Wild with two siblings, losing
the first fish in the first minute this way felt cheap.

### 8. Smaller things

- Ocean seal (Moss, turns 841-851): the mark read "seal" and then nothing else; I never saw a "lunging" label or the
  bubbles the objective talks about before the strike (`aiplay-wildgamer4-03-ocean-seal.png`). My script relied on
  the label; a human watching the seal would have had a better chance.
- The estuary gull frame at turn 372: a seal's body filled the screen at the lens, with the bird marks over it.
- "home river" on the return means the river mouth at the coast. Inside the river it pulled my script (and could
  pull a player) back downstream (Lupine, Brook).
- V cycles chase, high and first person with no on-screen word for which one is active; I ended up in first person
  at the fork without noticing (Crane; my fault, but a small "view: first person" note would help).
- Warm year (Tamarack, Rill): "water 24 °C · warm" and the heat-stress bar in the H panel were clear; dying of heat in
  the rapids with 46% fat was fair given I did not rest (`aiplay-wildgamer4-11-heat.png`).
- Each stray line starts at the coast, so on Wild the nets and the whole river come again with every new line; after
  the third line the coast felt like a loading screen.

## Which deaths were my script's fault

- Moss (ocean seal): mostly; the script waited for a text label instead of watching the seal.
- Rill (heat): yes; it pressed on through 24 °C water instead of resting at a seep.
- Larch (net): mostly; it ranked TRACK above GAP. The conflicting marks are still worth fixing.
- Lichen (net): partly; turns were too slow for overlapping lines.
- Lupine and Brook (exhaustion, nets): partly; the script followed "home river", which points downstream from inside
  the river. Brook was also genuinely lost in the plunge pool (item 2).
- Crane: partly; I had cycled V into first person.
- The fork deaths (Swale, Reed, Cotton) and Alder's exhaustion were the game's cues working against each other or
  the fat budget, not the script.

## What felt good and fair

- **Egg flow chip.** "turn left (A)" / "turn right (D)" beside the yolk ring made the flood easy to read; the flood
  took 10 of 12 brood-mates and not me.
- **Lake fry.** "weeds · turn left (A) · rise (Space)" for the Dolly Varden and "deep water · swim out" plus the
  water chip ("too shallow here", "the bird can reach you: dive", "deep enough for the bird") for the merganser were
  exactly what I needed; both escapes worked first time. The gold plankton glows are easy to find.
- **Smolt run and estuary.** The marks carry the move ("bird · dive", "merganser · burst past", "seal · still, burst
  on lunge" changing to "seal · lunging: burst"), with a clock pie in the ring. I survived about ten seal lunges on the river and in the estuary by holding S and bursting on the label (`aiplay-wildgamer4-02-estuary-seal.png`). The salt-ready ring and
  chip made the wait readable. "side channel · slow, roots / main channel · fast, open" was a clear choice.
- **Ocean.** "thick food / thin food" marks, "seal passing" sightings and the season captions are clear; choosing
  the thin patch kept me safe for two years at sea.
- **Hooked.** "Burst (Shift) again and again: 5 hard pulls" with a counter: clear and fair.
- **Nets when played carefully.** GAP ring plus "Past the nets" worked three times out of three.
- **Falls failure reasons.** "Too deep", "Too slow" each say what to do next.
- **Lake wait.** The colours ring and "The spawning colours have come on. Ready: go home." are clear.
- **Extinction and the stray.** The line-ends screen with the route map and crosses is moving and readable
  (`aiplay-wildgamer4-10-line-ends.png`), and the stray adult offer kept me playing. The stray's stage card ("A stray,
  born in another river ... this river is new to it") set expectations well.

## Does Wild feel hard but fair?

Up to the sea, yes: hard, readable and fair. On the return, the individual threats are fair but the home river is a
fat budget that waiting for bears, detours at the fork and the lake wait together overspend, and two cues (the HOME
ring at the fork, nothing at all in the falls pool) actively send a skilled player the wrong way. The last Wild player
reached the grounds once; this one never did, with the wall in the same place: the home river, its bears and its fat.

## Files

- Report: `docs/aiplay/wildgamer4.md`
- Play log: `docs/aiplay/playlogs/wg4.json`
- Screenshots: `docs/gallery/aiplay-wildgamer4-01-sculpin.png` to `aiplay-wildgamer4-14-lost-in-falls-pool.png`
- Full turn log (local, git-ignored): `tests/aiplay/out/wg4/turns.log`
