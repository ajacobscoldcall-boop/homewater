# Wild from the screen, round three (AI playtest, 12 Dec)

An AI player who picks the hardest setting and skips tutorials played Homewater from the screen alone: screenshots, the visible text the harness prints, and real key presses. It read no game source, no fix notes and no sim state (`window.__hw` was never touched). Long stretches were driven by small scripts that react only to on-screen words, marks, ring values and screenshot pixels (gold plankton, blue track glows, pale scent specks, white water); every script rule came from something the screen showed, and screenshots were looked at whenever something changed.

## Setup

- Build: `npx vite build` at commit `761d438` (branch `claude/inspiring-heisenberg-gza4er`).
- Harness: `node tests/aiplay/session.mjs start --port 4304 --quality low --viewport 1280x720 --out tests/aiplay/out/wg3`. Keyboard only.
- Settings before play: **Play log** on; **Field guide steps** off (they only apply on Field guide anyway).
- New lineage: **Wild**, quick start, **male**, **small creek**, healthy river. The first year: warm, high water, big run.
- About 2,617 turns and about 17 minutes of game clock. Play log exported from Settings, Play log: `docs/aiplay/playlogs/wg3.json` (4 lives, 14 stage attempts).

## Every fish

Times are game seconds in that stage, from the exported play log. "My fault" means the death came mostly from my script, not from the game.

| # | Fish | Line | Stage reached | Time | Turns | How it ended |
|---|------|------|---------------|------|-------|--------------|
| 1 | Gauntlet | founding line | egg (flood) | 62 s | 18-90 | Washed out in the flood, 0.2-0.7 s after a "turn right (D)" chip appeared |
| 2 | Ash | founding line | egg done, fry | 63.5 s egg, 34.5 s fry | 91-454 | Taken by a Dolly Varden. My fault: my script failed to parse the marks |
| 3 | Quill | founding line (last) | fry | 36.4 s | 455-563 | Taken by a Dolly Varden while circling after the "weeds" mark. Mostly my fault. **Line extinct.** |
| 4 | Drifter | stray line 1 | return: coast, nets, home river | 120 s | 566-818 | Bear, at 4% fat. Had lost ~60% fat pushing into a bank for 70 s (my script) |
| 5 | Harrow | stray line 1 | return from the river mouth | 54 s | 819-972 | Hooked once and pulled free; then a bear, 1.4 s after its first mark |
| 6 | Heron | stray line 1 (last) | return from the river mouth | 30 s | 973-1032 | Bear, 1.8 s after its first mark. **Line extinct.** |
| 7 | Second | stray line 2 | return: nets, river, rapids, **over the falls** | 69 s | 1033-1233 | Cleared the falls (checkpoint reached) and was taken by the lip bear in the air |
| 8 | Silt | stray line 2 | above the falls, fork, **lake** | 133 s | 1234-1480 | Exhausted in the lake, steering back and forth after the HOME ring |
| 9 | Aspen | stray line 2 (last) | lake, home stream, **spawning grounds** | 86 s return, 36 s grounds | 1481-1821 | "No spawn. Spawning failed. The season ended before this fish could spawn", with strength at 53%. **Line extinct.** |
| 10 | Third | stray line 3 | return: nets, river, rapids | 161 s | 1822-2279 | Exhausted, wedged in a pocket by the bank in the rapids (my script kept pushing) |
| 11 | Bramble | stray line 3 | return from the river mouth | 50 s | 2280-2421 | Bear, about 1.8 s after its first mark, hugging the bank |
| 12 | Loon | stray line 3 (last) | river mouth to the falls and back | 57 s | 2422-2612 | Lost its way below the falls, swam back downstream to the coast and into a gillnet. **Line extinct.** |

Deaths by cause: bear 6 (one of them just after clearing the falls), exhaustion 2, Dolly Varden 2, flood 1, gillnet 1, no spawn 1. Furthest: Aspen reached the spawning grounds as a stray adult. No fish of mine reached the smolt run or the sea: the founding line died in the egg and the lake, and every later line was a stray adult that started at the coast.

**Where the wall is now:** the home river, for a stray adult on Wild. The gillnets are no longer the wall: on four trips through the coast (two to five lines each) no fish was caught while following the GAP ring. Fish now die between the river mouth and the falls, from **bears** (several warnings per fish, each wait costing fat) and from **fat running out**. The falls' lip bear and finding home in the lake come after that.

## What felt unfair, unclear or cheap (ranked)

### 1. The only fish that reached the grounds was told "the season ended" after 36 seconds (severe)

- **Seen:** Aspen, a large male, arrived on the grounds with strength 91%. Captions: "A rival male is moving in. Ram him side-on with a burst (Shift) before he reaches her." (t1713), "Too far to reach. Let it come close, then burst (Shift)." (t1773), then "She is ready to spawn. Get beside her, now." (t1810, `aiplay-wildgamer3-12-spawn-no-her-mark.png`). Up to six rival marks and four bear marks appeared, but **no mark or ring ever showed which fish "her" was**. At t1821, with strength at 53%, the screen became "The Second line ends · No spawn · Spawning failed. The season ended before this fish could spawn." (`aiplay-wildgamer3-13-no-spawn-season-ended.png`).
- **Did:** chased rival marks with bursts (they kept swinging off screen), dodged a bear, then looked for her.
- **Guessed (not seen):** she probably spawned with another male while I hunted for her, and the stage ended there. If so, "the season ended" is the wrong reason: the strength ring said I had more than half a season left. The objective text ("Male: stay beside her") assumes you know who she is.
- **Hurt:** ended a whole line after about 6 minutes of work, with no clue what to do differently. On Wild that is the line gone.

### 2. Home-river bears: about 1.5 seconds to react, often at the bank, and many of them (severe)

- **Seen:** from the first bear mark to the death screen: Harrow 383.5 to 384.9 s (t965-972), Heron 414.8 to 416.6 s (t1022-1032, `aiplay-wildgamer3-07-bear-bank-lowfat.png`), Bramble 958.2 to 960.0 s (t2415-2421). In each case the fish was beside the bank. The green "out of reach" ring was often behind the fish ("out of reach · behind · turn right (D)", t1026-1028), so reaching it meant a half turn while the bear struck. The play log counts 3 to 5 bear warnings per fish in the home river.
- **Did:** first I steered toward "out of reach" (died), then I let go of every key and let the current carry me back ("drop back into the pool below"). Letting go worked several times (t1171-1180, t2579-2584), but not when the fish was already at the bank.
- **Also:** each wait costs fat (about 0.5% a second resting, 1% swimming), and the caption switches to "your fat is low" already at 45-50% fat, so the same bear line repeats while the fat ring drains. Dashing past with Shift while the fat was high (Loon, t2446) worked better: mouth to the falls in about 7 s for 13% fat.
- **Hurt:** 6 of 12 deaths. It feels like a dice roll when the mark appears with the fish already in reach. A bear's warning that starts only when you are already in reach reads as cheap.

### 3. Pushing into a bank burns fat silently (major)

- **Seen:** Drifter at the coast, t626-760: "Past the nets. Find the river mouth that smells like home.", then about 70 s nose against a grassy bank with no mark, no caption and no chip, fat 87% to 25% (`aiplay-wildgamer3-06-stuck-bank-fat.png`). Third in the rapids, t2003-2130: wedged by boulders against the bank, fat 68% to 36%.
- **Did:** my script held W because nothing on screen said anything was wrong. That part is my fault: a person would notice the fish is not moving.
- **Still:** the chase camera shows only a wall of bank, there is no "against the bank" or "upstream is that way" cue, and nothing says the fish has stopped moving. A person on a small or dark screen could lose a third of the fat the same way.

### 4. Which way is upstream? (major)

- **Seen:** in the home river the track marks are gone and the scent is "faint" for a stray. After waiting out bears I repeatedly lost my heading: Loon turned round below the falls, swam on, read "The coast, but this doesn't feel like the right mouth." and then hit a gillnet (t2585-2612). The camera made it worse at times. A boulder hid the fish completely (t2585). In the lake shallows the high view tilted the horizon and cropped the fish into the top corner (t1626, `aiplay-wildgamer3-10-lake-high-camera.png`). The chase camera sat behind a slope looking up at the fish (t1364, `aiplay-wildgamer3-09-lake-grew-up.png`).
- **Did:** first person (V) was the clearest view in the lake: the HOME ring sat plainly ahead (t1628, `aiplay-wildgamer3-11-lake-firstperson-home.png`). In the rapids I steered by the white water.
- **Hurt:** cost Loon outright and burned turns and fat on several other fish.

### 5. The HOME ring in the lake can't be "put ahead" (moderate)

- **Seen:** Aspen, colours on, followed the pale specks (worked), then "The smell of home has thinned out…" and a HOME mark that flipped between "home · turn right (D)" at the right edge and "home · behind · turn left (A)" at the left edge without ever showing in the middle (t1600-1627). My guess is that it was directly above or behind the camera. Silt exhausted itself zig-zagging after the same ring (t1452-1480): the ring jumped 400 to 900 px across the screen between turns.
- **Did:** rose, turned slowly, then switched to first person, where the ring showed ahead and I reached home.
- **Hurt:** cost Silt (exhausted at 0% fat).

### 6. The flood swing kills inside a human reaction time (moderate)

- **Seen:** Gauntlet, flood under way, chip "into the flow" at 65.2 s, "turn right (D)" at 65.7 s, and I was dead ("Washed out") by 65.9 s after holding D and C for 0.2 s (t88-90, `aiplay-wildgamer3-02-flood-swing.png`). No death beat was shown: the screen went straight to the death card.
- **Did:** for the next fish I polled every 0.12 s and reacted within 0.12-0.2 s; it survived the flood with five swings.
- **Hurt:** the first death of the run. A person reacting in 0.3-0.5 s would have died on that swing too; it felt cheap rather than hard.

### 7. A mark's arrow and its words disagree (moderate)

- **Seen:** "DOLLY VARDEN · ON YOUR RIGHT" with a ◀ arrow pointing left (t541, `aiplay-wildgamer3-04-fry-char-label.png`); "BEAR · ON YOUR RIGHT" with a ◀ arrow at the top of the screen (t2182, `aiplay-wildgamer3-14-arrow-vs-label.png`). In the fry shot the big spotted fish in the middle of the screen looked like the char while the mark said it was on the right, and my own fry was hard to find.
- **Hurt:** in a 2-second warning, the arrow and the words point opposite ways.

### 8. Success at the falls, then death anyway (moderate)

- **Seen:** Second ran the rapids; the leap ring went 22%, 37%, then "leap 100% (ready)" (t1230-1232), while the caption said "A bear at the bank, and your fat is low: drop back into the pool below…". The fish leapt: screenshot t1232 shows it in the air above the step (`aiplay-wildgamer3-08-leap-bear.png`). Then the death beat, "Taken by a bear", and the next sibling's card read "Above the falls, on up the home river", so the leap had cleared.
- **Did:** I ignored the bear caption because the leap ring said ready. That was my mistake, but the two cues contradicted each other.
- **Hurt:** one fish. Clearing the falls and dying in the same second felt cheap. Later the lip bear came back every 10 s or so (Third, Loon: "A bear on the lip of the falls. When it reaches in, drop deep into the pool." at t2158, t2179, t2456, t2488), and nothing on screen said when it had reached in and it was safe to go.

### 9. Smaller things

- **Words for a stray:** "The river opens into the lake where this fish grew up." (t1363) and "The smell of home. This is the river." (t1143), said to a fish whose card says it was born in another river and "smells this river only faintly".
- **Which fish is me:** among the migrants below the falls I could not tell which fish was mine (t1216, t1226); no glow or ring showed there.
- **Clutter:** the lure's edge label sat on top of the H details panel's text (t1226).
- **The lake wait:** resting in the inlet trough at 21 °C gave slow colours and a growing heat toll (Silt, t1371-1382). Out in the open lake and deep it was 9 °C and the colours came on in about 10 s (Aspen, t1488-1492). The caption "Rest deep and still in the cool water…" was right; I had not gone far enough out. The H panel's water reading was the only way to tell.
- **Fat on resume:** siblings at the river mouth started with 60% fat in stray line 1 and 82% in stray line 3, with nothing on screen explaining the difference.

## What felt good and fair

- **Nets.** "Nets ahead, down to the bed. Find a gap between two white buoys and swim straight through.", plus a GAP ring and a faint "next gap" ring: four coast crossings, no net deaths while following them (`aiplay-wildgamer3-05-nets-gap.png`). The track glows (blue) are easy to follow by eye.
- **The egg's silt cue.** The MOVING WATER ring and the chip "still water: go higher (Space)" gave a clear move, and it worked at once (t323-329, `aiplay-wildgamer3-03-silt-moving-water.png`). The flow chip "turn left (A)" / "turn right (D)" is clear. The sculpin was beaten by doing what the caption said (crawl to a stone, hold C, keep still).
- **Hooked.** "Hooked! Burst (Shift) again and again: 5 hard pulls…" with a counting chip "hooked: burst 5 more"; tapping burst got Harrow free.
- **Dashing.** With fat to spare, dashing past bears and up the rapids with Shift was quick and paid off (Loon, mouth to the falls in about 7 s).
- **The lake wait done right.** Deep and still: "Cool water below the warm top layer…", the colours ring glowing "(ready)", and the fat barely moving.
- **The stray adult.** It arrives somewhere clearly different: a blue-edged card ("A stray, born in another river…"), the map starting at sea ("Strayed in after 3 years at sea"), "Fresh water ahead, but not its own." at the coast, a title button "A stray from this river: Start a new line here with a stray adult, in from the sea", and full fat at the coast. On Wild it turns an extinction into an immediate second try at the hardest part rather than another egg stage.

## Top five problems

1. Spawning as a male: no mark on "her", and the line ended with "The season ended before this fish could spawn" at 53% strength after 36 s.
2. Home-river bears: about 1.5 s from mark to kill when the fish is by the bank, 3-5 bears a fish, "out of reach" often behind you, and the waits drain fat.
3. No cue when the fish is stuck against a bank: fat drains at the full rate with no word on screen.
4. No sense of upstream in the river (and camera trouble in the lake shallows and among boulders); one fish swam back out to sea.
5. The flood's swing and the lip bear's strike are inside a human reaction time; the arrows on the marks sometimes point the opposite way to their words.

Not checked: the smolt run, the estuary and the sea (no fish of mine got there on this Wild run), female spawning, and sound.
