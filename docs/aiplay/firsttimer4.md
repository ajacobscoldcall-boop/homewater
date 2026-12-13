# AI first-timer, round 4

A playtest from the screen alone: screenshots, the visible text the harness prints, and real key presses. I read no game source, no sim state and no earlier play reports before or during play.

## Setup

- Build: commit `45e4f31` ("Progress: second publish Saturday evening"), `npx vite build`.
- Harness: `node tests/aiplay/session.mjs start --port 4300 --quality low --viewport 1280x720 --out tests/aiplay/out/ft4`.
- First, in Settings, Play log: On. I set it with the keyboard: Down, Right, Enter.
- Title, then New lineage with every default: Field guide, Quick start, female, small creek, healthy river, guide on. The content warning showed Unflinching as already chosen. The first fish was named Silt.
- Keyboard only during play. I clicked menu buttons a few times (Settings tabs, Export). I drove play with small shell loops. Each loop chose keys only from words or places on screen: the mark labels ("food · turn right (D) · dive (C)", "seal · lunging: burst"), the flow chip ("turn left (A)") and the mark positions. I looked at a screenshot whenever something new happened.
- 2,554 turns. The game clock reached 1,250 s, about 21 minutes.
- Play log: `docs/aiplay/playlogs/ft4.json`. It holds 2 lives and 12 stage attempts. The harness doesn't save downloads, so I took the file from Playwright's temporary artifacts folder after clicking **Export play log**.

## How far I got

I did **not** finish a life. All six fish of the first brood died. Five of the six deaths were partly or wholly my script's fault (marked below). The last death ended the brood. Field guide then offered "Continue as the stray". The stray, Alder (a male, generation 2, a lake-beach nest, five siblings), played the egg stage, the first stage of the next line. He came out into the lake at clock 1,245 s. I stopped there because of the turn budget.

| Stage | Fish | Game time (clock) | Turns | Outcome |
|---|---|---|---|---|
| Egg and alevin | Silt | 7-113 s (about 106 s) | 17-119 | Survived. Pocket, sculpin, flood (took 11 of 12 brood-mates), then silt. "Still here: 0 of the 12." |
| Fry in the lake | Silt | 120-153 s (35 s) | 123-178 | **Died**: the teaching Dolly Varden, at 3/5 eaten. My script's turns overshot the weeds. *Mostly my fault.* |
| Fry in the lake | Thistle | 156-219 s (63 s) | 181-333 | **Died**: a Dolly Varden in the deep by day. No caption warning, only an unlabeled red mark. I circled with D held. *Partly my fault.* |
| Fry in the lake | Crane | 227-418 s (about 190 s) | 337-734 | Survived. The lesson char again (escaped into the weeds), lake days, a merganser (escaped deep), winter, then the spring choice: left by the outlet. "More than a good summer's growth." |
| Smolt run | Crane | 420-449 s | 736-797 | **Died**: a seal at the river mouth. The mark said "seal · lunging: burst" about 1.5 s before the strike, but my loop only printed it and pressed nothing. *My fault.* |
| Smolt run | Sedge | 451-668 s (about 217 s) | 799-1306 | Survived. Char at the outlet, a bird, a merganser, the split, then the estuary for about 150 s. The ocean card: "Hunters took 36 of the 40 smolts." |
| Ocean years | Sedge | 670-903 s (about 233 s) | 1308-1937 | Survived 2 years at sea on the thin patch. The play log counts 0 warnings. I never saw a sign that I had eaten anything. |
| Return | Sedge | 905-1079 s | 1939-2290 | Nets went through on the first try. Leaped the falls on the second try. Reached the fork. **Died**: bear in a home-river branch with 12% fat. *Partly my fault: my script followed the "tried · not home" mark for about 25 s (turns 2081-2157), because "home" matched it.* |
| Return | Pebble | 1085-1147 s | 2292-2407 | Resumed above the falls with 68% fat. **Died**: bear. My script dashed until energy reached 8%. *Partly my fault.* |
| Return | Cedar (last) | 1153-1190 s | 2410-2486 | Got a clear scent and a HOME mark at the fork. **Died**: bear, after looping between the lure pool and the bear pool. |
| Egg and alevin | Alder (stray, generation 2) | 1197-1245 s (about 50 s) | 2489-2546 | Survived. A shorter nest: sculpin and flood only. I kept still and low in the open, not at a stone, and the sculpin still moved off. |

Deaths: 6. Fry 2, smolt 1, return 3, all three to bears in the home river above the falls. That is 3 fewer deaths in the lake than the last round, but this life stalled in the home river instead.

## What got in the way, ranked

### 1. The home-river bears ask you to wait for a swipe that never comes (hurt: worst, the brood ended here)

- **What the screen showed:** "A bear at the bank. Wait in the pool below until it has swiped, or dash across fast (Shift)." Later this became "A bear again. Drop back into the pool below, out of its reach, until it swipes…". With low fat: "A bear at the bank, and your fat is low: drop back into the pool below, out of its reach, until it swipes." There was an OUT OF REACH ring, sometimes labelled "out of reach · let go, drift back".
- **What I did:** I did what it said with three fish. I drifted back and held S at or near the ring:
  - Sedge, turns 2203-2212, 2229-2234 and 2259-2274.
  - Cedar, turns 2420-2433.
- **What happened:** I never saw a swipe. Each time, the bear mark faded as I drifted out of the pool. When I swam back up it came back, with the same caption ("A bear again"). Meanwhile fat drained: Sedge went from 35% to 20% in that pool (turns 2202-2274). The caption then says "Reserves are running low… Don't burst now", but the bear text still offers "dash past fast (Shift)". The only way past was to dash. That costs about 40% energy a second. Pebble and Cedar both ran out of energy mid-dash, or got pushed into the bank, and were taken.
- **Hurt:** it ended the brood. The rule as written ("wait until it swipes") looked impossible to satisfy from the screen. I could not tell whether the bear had swiped, given up or just left the edge of my view. The low-fat line removes the dash and leaves only the wait, which never resolves.
- Screenshots: `docs/gallery/aiplay-firsttimer4-12-bear-pool-loop.png` (turn 2229).

### 2. Against the bank the camera and the chip give no direction (hurt: high, about 4 minutes lost across the estuary and the home river)

- **What the screen showed:**
  - In the estuary: the chip "against the bank: turn away from it" (turns 852-947, 1036, 1079-1119, 1131-1145). The fish was nosed down into the slope and the camera looked at a wall of sand (turn 1119).
  - In the home river: "stuck: turn away from the bank" (turns 2171, 2243, 2280-2287, 2339, 2417, 2460-2485). The camera sat directly behind and above the fish, looking into green bank, with no water visible (turns 2339, 2377).
- **What I did:** guessed a side (D) each time.
- **What happened:** "Turn away from it" doesn't say left or right. When the fish faces the bank head-on, nothing on screen shows which way the channel runs. At turn 2161 I couldn't tell up from down: I turned "away" and swam downstream until an "upstream · behind" mark appeared (turn 2167). Pebble stayed stuck nose-in for about 15 s of game time while fat went from 56% to 47% (turns 2339-2370).
- **Hurt:** high, because on the return every second costs fat that never comes back.
- Screenshots: `-07-estuary-against-bank.png` (turn 1119), `-11-fork-camera.png` (turn 2077), `-13-stuck-no-direction.png` (turn 2339).

### 3. The estuary after "ready for the sea" has no way out marked, and the hunters don't stop (hurt: high, about 2.5 minutes)

- **What the screen showed:** after the salt ring filled, the guide still said "…until the salt ring fills. Then on to the open sea." / "ready for the sea" (turn 1000 on). There was no mark toward the sea. Seals and gulls kept coming:
  - the seal cycle "seal · still, burst on lunge" → "seal · lunging: burst" five more times;
  - "Gulls. Dive (C) until they strike, then rise…" four more times.
- **What I did:** followed every mark correctly (S on "still", burst on "lunging", C for gulls) and swam W between them.
- **What happened:** each seal pass meant holding still, then a burst that sent me into the bank. A "downstream · to the sea" mark appeared only once I had wandered back into fresh water (turn 1207). I first entered the estuary at about clock 495 and only reached "The open sea" at 668.
- **Hurt:** high in time, though it didn't kill this fish. It felt like a treadmill.
- Screenshot: `-07-estuary-against-bank.png`.

### 4. Pressing Enter to skip the death beat also skips the death screen (hurt: medium)

- **What the screen showed:** the death beat says "Any key to skip". I pressed Enter once, at turn 181 and again at turn 798.
- **What happened:** the next screen came up with **Accept** already focused. The same press (or its key-up) seemed to accept the sibling's name, so I landed straight on the next stage card ("Stage 2 of 6 · Thistle…", "Stage 3 of 6 · Sedge…"). I never saw the cause of death or the sibling count. When I let the beat run out instead (turns 334 and 2291), the death screen did show: "Taken by a Dolly Varden… A sibling carries on from the last checkpoint. After this one, three siblings left." It shares one screen with "Name this fish".
- **Hurt:** medium. The death screen is where a newcomer learns why they died, and Enter is the natural skip key.
- Screenshot: `-04-enter-skipped-death-screen.png` (turn 181). I had pressed Enter on "Any key to skip"; this is the next frame.

### 5. Fry: a char in the deep kills with no caption, and the fry is lost behind the char at the lens (hurt: medium, 2 of 6 deaths)

- **Thistle (turns 327-333):** by day, in the deep, as the guide asked. A "dolly varden · on your left" mark appeared with no caption at all. Two seconds later it was red and the fry was gone. The guide says "if a Dolly Varden chases there, swim on away into the dark", but nothing said it had started chasing. The frame was almost black. The char was a large dithered shape across the top of the screen (turn 332).
- **Silt (turns 167-178):** the lesson char. "Rings spreading: a Dolly Varden is coming. Dart into the weeds (Shift)." The weeds mark first read "weeds · behind · turn right (D)". Then:
  - turning took most of the warning;
  - the fry pitched up to the surface when I added Space for the weeds' "rise" (turn 420, Crane);
  - at turn 176 the char's body filled the foreground and I couldn't see my own fry or its ring.
- **My share:** I overshot turns in 0.4-0.5 s steps. A person with a mouse would do better.
- Screenshots: `-02-char-fills-frame.png` (turn 176), `-03-deep-char-no-caption.png` (turn 332).

### 6. At sea I couldn't find or confirm food (hurt: medium, the sea years felt empty)

- **What the screen showed:** "thick food" and "thin food" marks for a few seconds at each season's start. They often read "behind · turn …" and flipped side as I turned (turns 1309-1363), then vanished. In between there was a pale rose glow, and nothing else (turn 1347). The first summer's step stayed at "0 / 5 eaten" until the season ended (turns 1308-1371).
- **What happened:** for two years on the "thin (safer)" patch I had no sign I ate anything: no counter after the first step, and no growth readout in H at sea. Nothing attacked either. The play log counts 0 warnings in 233 s of ocean.
- **Hurt:** medium. It was safe, but nearly 4 minutes of feeding blind with no feedback. The choice the card promises ("feed where the food is thick… or thin") had no visible consequence for me.
- Screenshot: `-08-ocean-no-marks.png`.

### 7. Falls feedback came late and mixed up (hurt: low, but confusing)

- **First try (turn 2050):** "Too slow. Drop back to the bottom of the pool, then keep burst (Shift) held for the whole run."
- **Second try:** the caption stayed on through the whole run. At turns 2057-2058 the leap ring read 100% (ready). Then it was replaced by a red "wait: bear 100% (critical)" ring, and the caption changed to "A bear on the lip of the falls. When it reaches in, drop deep into the pool." (turn 2060).
- **What happened:** the fish seemed to be in the air or past the lip by then. "Over the falls!" only appeared about 4 s later (turn 2069), still under the bear line.
- Screenshot: `-10-falls-wait-bear.png`.

### 8. Smaller things

- **Egg pocket (turn 24):** the "working you loose… sink deeper (C)" line was still up while the guide said the water was still and to crawl out with W. The two instructions contradict each other.
- **Fish name "Silt" (my problem, but a real one):** a default suggested name is also a hazard word on screen ("silt").
- **Spring, turn 708:** the screen was almost entirely flat teal with the fish barely visible, while the guide's choice text was up. 1.5 s later the scene faded in. This may be the "dark teal frame" an earlier round reported.
- **Fork (turns 2080-2160):** the "tried · not home" mark appeared on the first fish's very first entry to the fork. Its words share "home" with the HOME mark. That is partly a trap for a script, but a person skimming might read it the same way.
- **"Right-hand branch" (turn 2419):** "The smell of home comes down the right-hand branch" while the HOME ring sat on the left of the screen. Seen from a camera that may face downstream, "right-hand" is ambiguous.
- **Seal advice changes between stages:** the smolt run says "turn side-on and hold still, then burst as it lunges". The ocean card says "keep away from a seal's bubbles, then turn hard and burst as it lunges". Both may be right, but a newcomer notices the change.
- **Bear captions are stale in places:** the bear captions stayed on screen 10-20 s after the bear mark had gone (turns 2023, 2211-2226).

## What worked

- **Spoken-in-words marks are the best part of the game for a newcomer.** "food · turn right (D) · dive (C)", "bird · dive", "seal · still, burst on lunge" → "seal · lunging: burst", "merganser · burst past", "char · burst on". They tell you what to press. With them I survived two seal lunges and many gulls in the estuary. Crane's seal death was my loop ignoring "lunging: burst", not the game.
- **The egg flow cue** ("not facing upstream yet: turn left (A)", the "into the flow" chip, the upstream arrow on the alevin) made the flood easy. **The silt's aqua streams with "in moving water"** worked on the first try (turns 101-117).
- **The spring choice** (turn 710: "OUTLET · LEAVE" and "WEEDS · STAY") is clear and well framed.
- **The nets** (turn 1965): GAP and NET rings, white buoys and a clear mesh. I went straight through on the first approach.
- **The smolt run's channel marks**: "side channel · slow, roots" and "main channel · fast, open".
- **Field guide's stray** ("salmon sometimes stray… and a stray has found its way into yours") is a gentle way not to lose the line.

## Moments that felt good

- The first sight of the brood hatching round the ringed alevin (turn 19).
- The fry escaping a merganser into near-black deep water, with "deep enough for the bird" (turns 498-505).
- The first sea year's map, "Year 1 at sea · winter · far out / little food · a warm year" (turn 1536).
- Clearing the nets cleanly.
- The leap: the ring went to 100%, then "Over the falls!".
- The fork caption for Cedar, the one fish that "smelt home clearly": "The smell of home comes down the right-hand branch", with a HOME mark. The siblings felt different from one another.

## Which deaths were my script's fault

| Fish | Cause | My script's share |
|---|---|---|
| Silt | Lesson char | Mostly mine: 0.5 s steering overshot the weeds. |
| Thistle | Deep char | Partly mine: I circled. The game gave no caption warning. |
| Crane | Seal | Mine: the loop ignored "lunging: burst". |
| Sedge | Bear | Partly mine: about 25 s wasted following the "tried · not home" mark and draining fat. The bear-wait loop did the rest. |
| Pebble | Bear | Partly mine: I dashed down to 8% energy. The pool loop and the bank were the setting. |
| Cedar | Bear | Mostly the game: I followed every on-screen instruction and the wait never resolved. |

## Files

- Screenshots: `docs/gallery/aiplay-firsttimer4-01-pocket.png` through `-14-home-mark-left-vs-caption-right.png`.
- Play log: `docs/aiplay/playlogs/ft4.json`. `npm run playlog` on it reads:
  - per-fish deaths: fry 2/3, smolt 1/2, home river 3/3;
  - warnings per attempt: smolt 21, return 5.7 (bear 17 in all), ocean 0.
