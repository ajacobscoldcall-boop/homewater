# A first-timer plays Homewater (round 9)

I played as a newcomer: an adult who likes nature documentaries and plays the odd casual game. I saw only the screen
(each turn's screenshot and the printed screen text), played with the keyboard at 1280x720, default settings, on the
build of "Progress: round 8 merged and checked" (`c0acaef`), Medium graphics. Setup: Field guide, quick start, female,
the default small creek, healthy river. Turn numbers below are from `docs/aiplay/playlogs/firsttimer9-turns.log`;
pictures are `docs/gallery/aiplay9-ft-NN-*.png`.

## Summary

- **How far:** a whole first life to spawning (Yarrow, then her sister Flint), an offspring chosen (Bramble), and the
  second life through the nest and into the lake's first summer.
- **Game time:** about 15.5 minutes: Yarrow 526 s (nest 108 s, lake 191 s, smolt run 99 s, sea 128 s), Flint 345 s
  (sea 133 s, return 165 s, grounds about 45 s), Bramble about 67 s so far (nest 44 s, lake 23 s).
- **Turns:** 857. The harness was restarted once after turn 410 (the machine shut my session down); the save came back
  with Continue on the death screen, so nothing was lost. The game clock in the log restarts at that point.
- **Deaths:**
  1. **Yarrow, taken by an orca** in her second spring at sea (T405-410). I was swimming 1.5 s turns toward food and
     not looking hard enough; the orca's warning came as a mark only, with no caption (T405: "orca · turn right: put it
     beside you"), then "behind · on your right" with "turn left" (T406-407), then the mark sat on the orca's mouth
     around my fish (T409). Partly my fault, but there was nothing to hear or read, only a mark among the food marks.
  2. **Flint, taken by the grounds bear after spawning** (T785-786). She had laid and covered her eggs; "Bear! Burst
     (Shift) now, any way" came at T785 and I burst on the very next turn, and she was taken anyway. The game counted
     it as a spawned life (eggs already laid, no sibling spent), which felt fair and kind.
- No other deaths. Bramble is alive in the lake at T857.

## What got in the way (most harmful first)

### 1. Steering at sea: overshooting every bite, and mark words that disagree with the arrow

The open sea was the hardest part to enjoy. Food marks move to a new bite each time I ate or passed one, and every
turn of 0.3-0.6 s swung the fish past the bite, so the words flipped "turn left" / "turn right" / "behind" on almost
every turn (T415-438, T443-500, T503-540). Flint's seasons got 5, 4, 2 and 2 bites (spring at T421-438, summer T472-489,
autumn T501-533, winter T548-560) for well over a hundred turns of chasing.

Worse, the words and the drawn arrow often point different ways:

- T465 (`aiplay9-ft-14-down-arrow-says-rise.png`): the food arrow sits at the bottom edge pointing down, labelled
  "food · rise (Space)". I followed the words and the next turn said "behind · turn left".
- T488: the same again, arrow down, "turn left (A) · rise (Space)". This time I followed the arrow and dived, and ate
  two bites. So the arrow was right and the words wrong, or the other way round at T465: I couldn't tell which to trust.
- T438: the mark is above my fish on screen, the words say "dive".
- On the home river, T651 (`aiplay9-ft-18-home-ahead-arrow-left.png`): "HOME · AHEAD" with an arrow pointing left; T632:
  "run from here · turn left (A)" with the ring just in front of my fish's nose on the right. Following the words
  worked there (T633 "ahead").

The camera adds to it: when the fish tilts, the view swings to look straight down or straight up (T432, T438, T545),
and the fish ends up pointing at the surface with every mark "behind" (T545). I expected "ahead" to mean "where the
picture shows it" and "rise" to mean "it is above me on the screen". I ended up reading only the words and ignoring
the pictures, which isn't how anyone wants to play a beautiful game.

### 2. The home river above the falls: nosing into banks with nothing to steer by

After the falls the river is narrow and bends, and I kept swimming into banks: T663, T666, T681, T684, T687, T691,
T696, T700 (`aiplay9-ft-19-home-river-lost-in-corner.png`: a wall of bank on three sides, no mark, no chip). Only once
did a "stuck: turn right (D)" chip show (T611). The guide said "On to the fork, then up whichever side more of the home
scent specks come down", but I never saw a fork or specks I could tell apart; I just found the lake by luck at T701.
I still don't know whether I took the home branch or whether there was one. Turning on the spot (T688) put the camera
into a root and hid the fish entirely. Fat went from 84% at the river mouth (T612) to 28% in the lake (T701), and I
had no idea how much of that was the bears and how much was my bumping about.

What I wanted: the "upstream" mark whenever I face a bank with no way on, or simply a calm "upstream" arrow for the
whole river.

### 3. "Go now" after a bear's swipe: chasing a mark that swings side to side

Three river bears (T618-625, T646-680, T667-680) and one lake bear (T743-750). Holding still (S) where the chip said
"out of its reach here" worked every time; it was the go mark after the swipe that hurt. At T652-662 the mark said
"turn right", then "ahead", "turn left", "turn left", "turn right", "turn right", "ahead"; I burst four times and
spent about 8% fat and the pie ran out before I got past (T655: the mark at the left edge, the fish nosed into the
bank). The same at T671-680. The caption "a short burst carries you past it while it rests" stayed
on screen for 10 turns after I was well past (T621-625: "It has swiped. Go now" while I was already up at the practice
ledge with a lure beside me).

### 4. The second orca came with no line at all

Yarrow's first orca (sea year 1, T344-356) had a caption and the marks worked: "turn left: put it beside you", then
"beside you: swim on across", burst, survived. The second orca, a year later (T405-409, `aiplay9-ft-12-orca-no-caption.png`),
came with no caption and no sound I could notice, only a mark among two food marks. A newcomer who has learned "the
caption tells me when danger comes" will miss it. Also at T334 (`aiplay9-ft-11-orca-passing-far-off.png`) the caption
said "Far off … orcas, passing" while an orca filled the middle of the screen with the "orca passing" mark on its side.

### 5. Lines that contradict each other or the screen

- T799 (`aiplay9-ft-23-water-stopped-vs-moving.png`): caption "The water here has stopped. Crawl (W) to where the
  flecks move." while the chip says "in moving water". A turn later the chip said "still water: crawl out".
- T715-723, resting deep and still in the lake as the guide and chip said ("low fat: rest deep and still"), the
  captions said "Reserves are running low … swim on steadily" (T715) and then "The water is too warm … Find deeper,
  cooler water and rest" (T717-723). I was already resting, as deep as I could see. The chip never changed to say I was
  resting right, so I didn't know if I was.
- T618: "A bear again" for the first bear Flint met.
- T768: "A char is after the loose eggs … cover the eggs (hold E)" when the guide's readout said "covered 100%".
- T774: "Driven off." while I had done nothing at all.
- T10 (`aiplay9-ft-01-egg-arrow-vs-chip.png`, first life): the chip says "turn left (A)", the arrow beside the alevin
  points right and says "upstream", the caption says "working you loose", and the guide box is on a different step
  (the oxygen pocket). Four things at once, and two of them seemed to disagree.
- T412 (`aiplay9-ft-13-death-card-repeats.png`): the death card reads "Taken by an orca" and under it "Taken by an orca."

### 6. The first lake (first life): feeding and the camera

From the first life (T61-153): the fry pitched into the bed or up to the surface on most turns, the camera swung with
it, and marks flipped "ahead"/"behind" (T63, T75 `aiplay9-ft-03-lake-nosed-into-bed.png`, T76, T127). Eating the five
bites of the feeding step took about 30 s and many turns. Over the weed shelf I lost my way (T107-110) with the chip
saying "warm over the weeds … out past them" and nothing showing which way "out" was. With a merganser, the mark said
"stay deep" while the chip said "bird can reach you: dive" (T136, `aiplay9-ft-05-merganser-stay-deep-vs-dive.png`);
at T172 I was already on the bottom over the shelf and no deep-water mark showed. A burst downslope saved me.

In the second life the "this is you" ring was missing in the lake at T842 and T848 (`aiplay9-ft-24-lake-no-you-ring.png`):
I had to guess which of two fish was mine while a Dolly Varden came.

### 7. The smolt run's estuary went on and on

The estuary (T226-294, about 70 s) was gull, seal, gull, seal; the seal's words flipped "turn left"/"turn right" from
one turn to the next (T242-264); at T258 (`aiplay9-ft-10-estuary-fish-under-guide.png`) the camera swung to the seal
and my own fish's ring sat under the guide box in the top left; the "to the open sea" mark drifted and I kept hitting
the bank (T257, T288). The seal's mark label was cut off at the right edge ("BURST ON LU", T230,
`aiplay9-ft-09-seal-label-clipped.png`). At the split (T205, `aiplay9-ft-08-split-words-vs-ring.png`) the side channel's
ring was right in front of the fish's nose but its words said "turn right (D)".

### 8. Smaller confusion on the grounds

- The season pass was never offered in about 25 s of guarding after the eggs were covered (T772-784); a bear was about
  most of that time, but nothing said why the pass I'd read about wasn't there.
- At T785 "Bear! Burst (Shift) now, any way" and I burst at once, W and Shift for 0.6 s, and was taken anyway. If 0.6 s
  of burst is not enough, "now, any way" promises more than it gives.

## What worked

- **Choosing a redd site** (T752, `aiplay9-ft-20-redd-sites.png`): two clear rings on the bed, "best gravel · busy" and
  "fine gravel · quiet", the guide explaining the trade. Digging, waiting for the male, spawning and covering were
  clear, short and satisfying (T757-772).
- **The nets** (T589-604, `aiplay9-ft-16-nets-gap-on-course.png`): the camera lined up behind the fish, the gap ring
  said "gap · on course · ahead", and I went through two lines of a "more nets" year without a scrape.
- **Bears, when the chip says "out of its reach here: hold your place (S)"**: holding S and waiting for the swipe
  worked all four times (T647-651, T667-670, T745-747).
- **The falls**: from the "run from here" ring, W and Shift toward "leap here", the leap ring filled to 100% "ready"
  and Flint was over on her first try (T638-643). The practice ledge (T628-629) taught it.
- **The end of a life**: the bear taking Flint after her eggs were laid was handled gently: the egg picture
  (`aiplay9-ft-21-bear-after-spawning.png`), "her eggs were already laid", the recap's life map and "1.42× an average
  female". It made me want to go on.
- **The sibling taking over** after Yarrow died at sea started from the same sea year, with a new name; it felt like a
  real brood.
- **Holding still for the sea's hunters**: Yarrow's first orca (T344-356) and the salmon shark (T380-387) were both
  survived by doing exactly what the mark said.
- **Looks**: the ice in winter (T185, `aiplay9-ft-06-winter-ice.png`), the spring marks "outlet · leave" and
  "weeds · stay" (T189, `aiplay9-ft-07-spring-marks.png`), the coast and the nets, the crowded red grounds. The gold glow
  on lake food (T834) is easy to see.

## Smaller things

- The fat ring says "(low)" at 77% and 73% (T620, T624) and flips "critical" at 42% then "low" at 41% (T676).
- The year line on the ocean card (T413: "A warm year. High water.") and the ocean map at the same moment ("plenty of
  food · a cool year") read as if they contradict; I worked out later one is the river and one the sea.
- The ocean map box covers part of the objective text in the top right (T329, T391).
- The guide's numbering jumps: "step 1 of 4" became "step 2 of 3" (T438-439) for the sibling at sea.
- The H details panel stays open from one life to the next (T797).
- All three offspring cards warned only of "harder going" (T791, `aiplay9-ft-22-offspring-all-warnings.png`), with no
  card standing out; I picked the female because I knew how females play.
- "That is a leap. The falls ahead are higher" came at T641, long after the practice hop at T628, when I was already
  at the falls.
- At T786 the end sequence repeated its first card on two turns (fine, but "Any key to skip" showed twice).
- The second life (no guide) was much easier to read in the nest: the flow chip "turn left (A)" / "into the flow" did
  exactly what it said through the flood (T809-827). But all 12 brood-mates were lost (T827).

## Bugs

- T513 (`aiplay9-ft-15-square-edged-glow.png`): the rose food glow at sea is cut off by a hard horizontal edge, a
  square-topped box of light.
- T24 (`aiplay9-ft-02-sculpin-over-fish.png`): the sculpin drawn huge right over the alevin, covering it, while the chip
  said "against the stone: keep still".
- T409: the orca's open mouth drawn around my fish with the camera inside the orca's head; no strike warning in text.
- T610 (`aiplay9-ft-17-coast-nosed-into-bank.png`): at the coast, nosed into the bank with the screen filled by the
  wall, no mark of any kind (the track's pull had stopped, no "home river" mark yet).
- T842/T848: no "this is you" ring on the fry in the second life's lake while look-alike fish were about.
- T768: char line after the eggs were 100% covered; T774 "Driven off." with no rival in sight.
