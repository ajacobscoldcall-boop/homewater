# Playtest: Wild from the screen, round nine

An experienced action-game player who wants a challenge and has never played Homewater, deciding only from each turn's screenshot and the printed screen text. Keyboard only, 1280x720, default settings, `--quality medium`. Setup: Wild, quick start, female, Small creek, healthy river. Build: `claude/inspiring-heisenberg-gza4er` at "Progress: round 8 merged and checked".

Turn log: `docs/aiplay/playlogs/wildgamer9-turns.log`. Pictures: `docs/gallery/aiplay9-wild-NN-*.png`.

## Summary

- **How far:** never spawned. The best fish (Tern, the first line's third sibling) went egg, lake, smolt run, estuary, three years at sea, coast and nets, the whole home river, the falls, the fork and the lake crossing, waited out its colours, and was taken by the bear at the mouth of its home stream with 8% fat left (T1550), a few body lengths from the spawning grounds. Both lines died out. The second line (stray adults) never got past the rapids.
- **Time:** about 2 h 40 min of my time, 2,136 turns, about 21 minutes of game clock (460 s before a harness restart at T508, 816 s after).
- **Harness restart:** at T507 the environment killed my command and the harness server died. I restarted it with the same output folder (T508) and pressed Continue; Tern resumed at the estuary checkpoint with salt readiness reset to 47%. Nothing else was lost.

### Every death

| # | Fish | Where | Turn | Cause | Avoidable from the screen? |
|---|---|---|---|---|---|
| 1 | Ember (line 1, fish 1) | Smolt run, side channel's end | T312 | Merganser | Partly. The warning came about 2 s before the strike while the fish faced a bank; the green "past it · burst" mark moved three times as I burst (turn right + rise, then turn left, then ahead · dive). A cleaner read was possible but hard. |
| 2 | Basalt (line 1, fish 2) | Estuary, salt channel | T469 | Seal | Yes. I took 2-second turns while "to the open sea · turn right" showed; the seal mark appeared at T468 and the lunge came inside my long turn. My fault. |
| 3 | Tern (line 1, fish 3, last) | Return, home stream mouth across the lake | T1550 | Bear | Mostly yes, but tight. With 8% fat the bear's "out of reach · let go of every key, drift back" mark (T1542-1544) became "out of reach · turn right (D)" at T1546; I turned right with W held and swam into the swipe. Holding still might have worked; with 8% fat waiting it out was a gamble either way. |
| 4 | Hazel (line 2, stray adult, fish 1) | Lower home river | T1840 | Bear | Not really. Nine bear warnings between T1614 and T1834 had burned 82% fat down to 4%. At T1834 the out-of-reach mark was behind me; I burst forward instead. By then nothing would have saved it. |
| 5 | Fireweed (line 2, fish 2) | Rapids | T1937 | Heat stress | Unclear. I held my place in 25 °C water because the chip said "out of its reach here: hold your place (S)" (T1866-1872). Heat stress was only visible in the H panel, and the one strong warning, "A heavy toll from the heat", came one turn before death (T1936). |
| 6 | Alder (line 2, fish 3, last) | Lower home river, before the rapids | T2135 | Exhausted | Partly. For about 50 turns (T2070-T2117) the fish pushed against a bank with "go now · burst past the bear · ahead" on screen and no headway, and no stuck chip until T2118, when fat was 8%. |

## What got in the way (most harmful first)

### 1. The home river on Wild is a fat drain I could not plan for: one bear after another

- **What I saw:** Tern entered fresh water at 84% fat (T1240) and reached the lake at 22% (T1437). Between them came bear warnings at T1250, 1278, 1307 (on the lip), 1334, 1367 and 1395. Each one was the same dance: swim to "out of reach", hold S for 2-4 s until "It has swiped. Go now", turn round (the go mark was usually behind me after holding S), burst past. Each cost about 4-8% fat. The stray-adult siblings had it worse: Hazel had nine bear warnings (T1614 to T1834) and never reached the rapids; Alder had seven (T1960 to T2120) and also never reached the rapids.
- **What I expected:** a few bears, placed so that a skilled player who follows the marks arrives with fat to spare. The game told me the right moves every time and I mostly made them; I still ran out.
- **What I tried:** following every mark exactly; bursting only when told; resting by the seep (T1633); diving to deeper water. Nothing changed the arithmetic.
- **Fair?** Each single bear felt fair: the marks were clear, the clock pie showed the swipe coming, the "go now" call was reliable. The total did not. "A bear again" every 12 seconds of play stops being a decision and becomes a tax. With 82% fat a sibling at the river mouth could not get to the rapids, and I could not tell from the screen whether I was meeting new bears or the same ones again after drifting back.

### 2. Holding place and "go now" leave the fish turned round

- **What I saw:** almost every "It has swiped. Go now" mark appeared **behind** me, with "turn left (A)" or "turn right (D)" (T1405, 1657, 1705, 1733, 1765, 1791, 2014-2016). Holding S to stay out of reach let the current swing the fish, so I spent 0.5-1 s turning before I could burst, inside the bear's rest.
- **What I expected:** to face upstream after holding my place, ready to go.
- **Fair?** Annoying rather than deadly, but it eats the rest window and adds fat.

### 3. Pinned against a bank with "go now · ahead" and no warning

- **What I saw:** Alder, T2070-T2117: the mark read "go now · burst past the bear · ahead" turn after turn, I held W, the mark stayed at the same screen spot (about x 630-750) and fat fell from 29% to 8%. The stuck chip, "stuck: turn right (D), away from the bank", appeared only at T2118. After that the chip and the marks disagreed: chip "turn left (A)" while both marks said "ahead" (T2127-2129).
- **What I expected:** "ahead" means swimming will get me there; if the fish is pressing into a bank, the chip should say so within a second or two.
- **Fair?** No. This killed the last fish of the second line. Picture: `aiplay9-wild-22-river-go-now-ahead-while-pinned.png`, `-23-river-stuck-chip-late.png`.

### 4. Heat: the danger is in a panel I don't normally open

- **What I saw:** Fireweed waited out a bear in 25 °C water because the chip said "out of its reach here: hold your place (S)" (T1866-1872). The caption "The water is too warm and short of oxygen. Heat stress is building" came at T1872, but the bear's "go now" mark was up at the same moment. The rings at the bottom show only energy and fat; heat stress and heat toll are rows in the H panel (picture 21, T2025: heat stress about 70%, toll rising). The only strong warning, "A heavy toll from the heat. Keep to the cool water", came at T1936, one turn before "Killed by heat stress" (T1937).
- **What I expected:** a ring or chip for heat stress once it is dangerous, like the fat ring; and the bear's "hold your place" advice not to send me to sit in the hottest water.
- **Fair?** Not really. I had no way to weigh "hold here for the bear" against "this water is cooking you" without opening the details panel, which I only did for the third fish.

### 5. Marks and the camera disagree about where things are

- **What I saw:** marks that say "ahead" drawn at the left edge of the screen (T2081-2083, x 144-170); "turn right (D)" drawn up and left of the fish while the fish faced the camera (T2046, T2133); in the estuary "to the open sea · turn right (D)" drawn left of centre (T599); at sea every food and hunter mark pinned along the top edge with up arrows while the camera looked straight down (T636-638, picture 11); "ahead" and "behind" flipping within 0.4 s at sea (T731-742).
- **What I expected:** the words to match the picture. I learned to trust the words over the picture, which mostly worked, but it means the 3D view is decoration and the HUD text is the game.
- **Fair?** Survivable once learned. A newcomer would turn the wrong way.

### 6. The fish often faces the camera

- **What I saw:** in the lake as a fry (T88-277), at sea (T650-652) and in the home river (T1352, T1393, T2110, T2133) the fish was seen head-on or side-on more often than from behind. In the high view (V) at T1383-1387 it was better.
- **Fair?** It made steering by eye impossible in the river; I steered by mark words only.

### 7. Feeding at sea is hard to read

- **What I saw:** food marks behind or above while swarms were visible ahead (T165-167 as a fry; T636-638 and T731-742 at sea). The fish overshoots swarms at full swim. What worked, found by accident at T704: turn in place near a swarm, each swarm one bite.
- **Fair?** No death from it, and the "eaten this season" chip helped, but I never knew whether I was eating enough.

### 8. The lake's home stream mouth has a bear in front of it with nothing to spare

- **What I saw:** Tern swam the HOME mark across the lake (T1479-T1541, about 30 s), met "A bear in the shallows. Drop back out of its reach (marked) until it swipes" at T1542 with 8% fat. The out-of-reach mark said "let go of every key, drift back" for three turns and then "turn right (D)" at T1546-1549.
- **Fair?** The bear was fair. The mark switching from "drift back" to "turn right" while I was drifting as told confused me, and I swam into the swipe.

### 9. Smolt run: swimming normally leaves the school behind

- **What I saw:** Ember held W and outran the school; at the outlet the line "In a school it may take another fish" showed while the fish was alone (T284). Basalt, riding the current without W, stayed with the school.
- **Fair?** Learnable, but nothing said "don't swim, drift with them".

## What worked

- **The egg stage (T7-87):** pocket, sculpin, flood and silt each had a clear chip; "go higher (Space)" in the silt worked; holding C against a stone beat the sculpin. Clean and fair.
- **The Dolly Varden lesson and the lake's "not hunting yet" mark (T122-126, T225):** I could see what the char was doing and when to hide.
- **Seals in the estuary and at sea:** "turn side-on, hold still, burst when it lunges" worked every time I followed it with short turns (T358-385, T560).
- **Orca and salmon shark at sea:** "turn right: put it beside you", then "beside you: swim on across" got me past every one (T746-764, T801-820, T906-923, T1101-1124).
- **The nets (T1216-1232, T1576-1590):** "gap · ahead", then "gap · on course" straight through. Best-guided moment in the game.
- **The bear rhythm:** "out of its reach here: hold your place (S)" plus the swipe clock plus "It has swiped. Go now" was readable and reliable for each bear (T1395-1405, T1614-1621).
- **The falls (T1290-1295):** the leap ring read "leap now: bear resting", one held burst from the pool cleared it. Very satisfying.
- **The fork (T1319-1333):** "Home is up the right-hand branch as you face upstream: follow the HOME mark", and the HOME mark took me there.
- **The lake wait (T1437-1478):** "low fat: rest deep and still" was true: 0 to 100% colours in about 45 s for 6% fat.
- **Extinction and the stray adult (T1552-1557):** clear screen, a choice of the stray's sex, and a card that said where it starts and with how much fat.

## Smaller things

- The ocean took about 6 minutes of game time (T630-T1187), much of it waiting through season captions with nothing to do (T855-T870, T1144-T1169: whole seconds of empty water).
- After every bear, "A bear again" with the same words; after a while I stopped reading them.
- Captions compete: at T1983 the lure caption showed while a bear warning was live (the bear's mark was up, its line was not).
- The "rapids: N% of the way up" chip went backwards (T1918 50%, T1922 40%) without saying I was being swept down.
- On the practice ledge (T1918-1930) the camera sat inside the bank and I could not see the ledge.
- The lake rest: while resting deep against the slope the camera went into the bank (T1446, T1453); I could see only a dark wall and the fish's shadow.
- "This is the river: its faint scent is stronger here" stayed up for 7-8 turns after a stray sibling resumed, covering the first part of the river.

## Bugs

- **No stuck chip for about 20 s of game time while pinned against a bank**, with "go now · ahead" shown the whole time (T2070-T2117). Then the chip and the marks disagreed (T2124-2129).
- **The game held the HOME and go marks at a fixed screen distance while I swam toward them** (Alder, T2084-2087): the fish made no headway and nothing said so.
- **The camera looked straight down at sea and every mark piled up along the top edge** (T636-638).
- **Marks said "ahead" while drawn at the screen edge** (T2081-2083).
- **Harness, not the game:** the server died at T507 when my command was killed; Continue brought Tern back at the estuary checkpoint correctly.
