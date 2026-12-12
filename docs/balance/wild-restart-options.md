# Wild: what a lost line costs, and ways to make it cost less

A study, not a change. Nothing in `src/`, `params.json` or the tests was changed. The bot numbers come from `scripts/balance/wildRestart.ts`, which plays each option through the game's own World and lineage code; the raw numbers are in `docs/balance/wild-restart.json`.

## The problem

Both round-two Wild playtests (`docs/aiplay/wildgamer2.md`, `docs/aiplay/wildgamer2b.md`) ran into the same wall. On Wild a lineage has two siblings. When the third fish dies, the line is extinct, and "A stray from this river" founds a new line that starts **as an egg**, with a first life's whole nest (about 1:40) and the lake again.

- In `wildgamer2b.md` a skilled player lost four lines and twelve fish. The first fish to reach the sea was the twelfth, after about 30 minutes. Of 33 minutes of play, about 8 were spent in the nest (six nests) and 17 in the lake.
- In `wildgamer2.md` the one real line (three fish) ended in the estuary after about 11 minutes. No fish reached the sea.
- Across both, a screen-only player's fish died at these rates before the sea: **2 of 7 in the nest, 6 of 10 in the lake, 6 of 7 on the smolt run.** Neither player reached the falls, the lake crossing, the redd choice, the season pass or the offspring choice in real play.

## The options, as a player would see them

- **(a) As now.** A lost line restarts as an egg.
- **(b) The stray joins where the line died.** If the last fish died in the lake, the stray line's first fish starts in the lake. If it died on the smolt run, it starts on the smolt run, and so on.
  - **(b2) A variant:** the stray always joins on the smolt run.
- **(c) Three siblings in a line's first life.** Every new line (founded or stray) has a brood of four in its first life. Later lives have three, as now.
- **(d) A grace sibling before the sea.** If a line's first life is about to end before the sea, the death screen offers one more brood-mate, once. That fish carries on from the checkpoint.
- **(e) The stray skips the nest.** Once the player has brought any fish through the nest, a stray line starts as a fry in the lake.
- **(f) The stray is an adult.** This option is new to this study. A stray line's first fish is what a stray really is: an adult from another river, coming home to this one from the sea. It starts at the return (the coastal approach, then the home river, the lake and the grounds). If it spawns, its young live whole lives here, starting as eggs as usual.
- **(g) Both (d) and (e).**

## Recommendation

**Option (f), "the stray is an adult".** Consider adding (d) later if a new player's very first line is still too often lost before the sea.

Why (f):

1. **It is the honest version of what the game already says.** The extinction screen's line `lineage.strayOffer` reads: "A stray that has joined this river can start a new line here." The advisor's notes describe straying as something returning adults do ("A few percent always stray"). Today the "stray" is in fact a stray's egg.
2. **It keeps the lineage idea.** A line still ends, and its record is archived. The stray founder must still make it home and spawn, with its two siblings. Its young then live the full cycle with today's odds. A death in a living line costs exactly what it costs now. Only recovering from an extinction gets cheaper: it now costs a short adult life, not a new childhood.
3. **It does most for the players who lose lines, and nothing for those who don't.** For novice bots, the first spawn comes after 12.5 minutes of play instead of 43, spawns per hour rise from 1.0 to 4.8, and the share of play spent in the nest halves (22% to 11%). For average and skilled bots, every number stays within noise (lines alive at generations 5 and 10: average 36/10% to 49/15%, skilled 71/37% to 66/37%). Wild stays as hard as it is for a player who keeps a line alive.
4. **It shows a struggling player the half of the game they never reach.** The second line would have started at the return at about minute 4 in `wildgamer2b.md` (line 1 ended in the lake at 3:50) and about minute 11 in `wildgamer2.md`. In both playtests the second half of the game was reached only by debug jumps.
5. **It removes the replayed first-life nest.** The stray's young are not a first life, so they play the shorter later-life nest (about a minute), which the playtester found tolerable.

What (f) does not do: it does not get a player past the smolt run any sooner. The stray's young still face the nest, the lake and the smolt run. For novice bots, the first fish to reach the ocean stage comes at 12.5 minutes, as against 11.5 now, because a stray adult starts after the ocean stage. That wall is a readability problem in the lake and on the smolt run, which the fix sessions are working on. A restart rule should not hide it. If the owner wants the very first line softened too, (f) does nothing for it, because every option starts the first line as an egg. (d) is the narrowest fix for that: in the screen-player model it lifts "a line's first life reaches the sea" from 20% to 29%, and it changes nothing for bots that reach the sea.

Second choice, if a stray adult is not wanted: **(c) three siblings in a line's first life.** It is the smallest piece of work: one number. For screen players it does as much as (d), and for novice bots it does more (spawns per hour 1.0 to 1.8). It also softens a first life after the sea, though: average bots' first lives spawn 85% of the time instead of 64%.

Not recommended: **(b) and (b2).** They are the fastest way to the sea (screen-player median 23 to about 11 minutes). But they turn Wild's extinction into a checkpoint retry under a new name. A line that died on the grounds would be replaced by a fish that starts on the grounds, so a lost line costs almost nothing. A stray that joins as a fry or a smolt is also not what straying means in the advisor's notes.

## What the bots measured

**Method.** A "career" is one player's run of Wild lines. It starts with a freshly founded line (quick start, random sex, creek), and each extinction is followed by a stray line, as the game does. A career starts no new line after 60 minutes of play. A line that has started is played to its end (extinct, or ten generations), so no line is cut short. Each option was run with 24 careers per skill (novice, average, skilled). All options use the same seeds, so the founders, years and bot dice are the same until an option's rule first makes a difference. The options were applied in the harness only, through the public API:

- (c): a sibling count.
- (d): `World.siblingsLeft`.
- (b), (e) and (f): `World.debugJumpTo` to start later. This fills in skipped stages the way the playtest jumps do: typical imprint and growth, ocean years and size decided from a typical sea, fat 0.45 at the return.

Play time is the time spent in stages. Cards, death screens and menus are not counted. Three workers on a shared machine; about 2 hours.

The run measured the game at commit `44b600a`. During the run, the Wild playtest 2 fixes were merged: the female's settle over her redd, where a seal shows at sea, the fry's spring stay and the lost-track grace. They may move the absolute numbers after the sea a little, but not how the restart rules compare. None of them touches the nest, the lake's hunters or the smolt run, where the options differ.

How to read the tables:
- **Minutes to the first sea:** play time until the first fish of any line began the ocean stage. Median, with the middle half of careers in brackets.
- **First life gets past the smolt run:** the share of lines whose first life reached the sea, or began beyond it, as a stray adult does.
- **Minutes to the first spawn:** median play time until any fish spawned.
- **Lines alive at gen 5 / 10:** the share of lines that played a fifth or tenth generation.

### Novice bots (where the options differ)

| Option | Minutes to the first sea (median; middle half) | First life gets past the smolt run (all lines / stray lines) | Minutes to the first spawn | Spawns per hour of play | Lines alive at gen 5 / 10 | Share of play in the nest / lake | Lines |
|---|---|---|---:|---:|---|---|---:|
| (a) As now | 11.5 (6.1-14.0) | 54% / 56% | 43.1 | 1.0 | 0% / 0% | 22% / 36% | 164 |
| (b) Joins where the line died | 6.8 (6.0-8.1) | 85% / 93% | 18.0 | 3.3 | 0% / 0% | 9% / 21% | 145 |
| (b2) Joins on the smolt run | 6.1 (5.7-6.8) | 86% / 95% | 20.7 | 2.3 | 0% / 0% | 7% / 14% | 148 |
| (c) Three siblings, first life | 7.2 (6.1-13.0) | 72% / 75% | 27.6 | 1.8 | 1% / 0% | 18% / 32% | 117 |
| (d) Grace sibling before the sea | 7.2 (6.1-13.0) | 70% / 72% | 43.7 | 1.0 | 0% / 0% | 20% / 36% | 142 |
| (e) Stray starts in the lake | 7.2 (6.1-10.8) | 63% / 66% | 32.4 | 1.3 | 0% / 0% | 5% / 41% | 169 |
| (f) Stray is an adult (the return) | 12.5 (6.1-15.4) | 91% / 100% | 12.5 | 4.8 | 1% / 0% | 11% / 23% | 150 |
| (g) = (d) + (e) | 7.2 (6.1-10.5) | 79% / 83% | 36.1 | 1.2 | 0% / 0% | 5% / 39% | 153 |

Novice bots almost never keep a line to generation 5 under any option. Their later lives start at the egg with two siblings, and they rarely complete one. No restart rule changes that.

Careers whose first spawn came within an hour of play: (a) 14 of 24, (b) 24, (b2) 23, (c) 21, (d) 14, (e) 19, (f) 24, (g) 18.

The grace sibling (d) was used in 46% of novice lines. It gets them to the sea sooner, but they then die later in the same life, so spawns per hour do not move.

### Average bots

| Option | Minutes to the first sea (median; middle half) | First life gets past the smolt run (all lines / stray lines) | Minutes to the first spawn | Spawns per hour of play | Lines alive at gen 5 / 10 | Share of play in the nest / lake | Lines |
|---|---|---|---:|---:|---|---|---:|
| (a) As now | 6.4 (5.9-7.3) | 96% / 96% | 16.4 | 4.0 | 36% / 10% | 10% / 23% | 50 |
| (b) Joins where the line died | 6.4 (5.9-7.3) | 98% / 100% | 16.3 | 4.6 | 45% / 13% | 9% / 22% | 47 |
| (b2) Joins on the smolt run | 6.3 (5.9-7.3) | 98% / 100% | 16.3 | 4.4 | 43% / 16% | 9% / 20% | 49 |
| (c) Three siblings, first life | 6.4 (5.9-7.3) | 100% / 100% | 15.1 | 4.3 | 50% / 15% | 10% / 23% | 40 |
| (d) Grace sibling before the sea | 6.4 (5.9-7.3) | 98% / 96% | 16.4 | 4.0 | 36% / 10% | 10% / 23% | 50 |
| (e) Stray starts in the lake | 6.4 (5.9-7.3) | 96% / 95% | 16.4 | 4.2 | 39% / 11% | 9% / 23% | 46 |
| (f) Stray is an adult (the return) | 6.4 (5.9-7.3) | 98% / 100% | 15.0 | 4.7 | 49% / 15% | 9% / 22% | 47 |
| (g) = (d) + (e) | 6.4 (5.9-7.3) | 100% / 100% | 16.4 | 4.2 | 39% / 11% | 9% / 23% | 46 |

A line's first life spawned: (a) 64%, (c) 85%, (f) 79%, (b) 79%, (e) and (g) 76%. Option (c) softens a first life wherever it is lost, after the sea included. For the founded lines alone, lines alive at generation 5 are 38% under every option except (c), at 46%, because the founded line is the same game in the others.

### Skilled bots

| Option | Minutes to the first sea (median; middle half) | First life gets past the smolt run (all lines / stray lines) | Minutes to the first spawn | Spawns per hour of play | Lines alive at gen 5 / 10 | Share of play in the nest / lake | Lines |
|---|---|---|---:|---:|---|---|---:|
| (a) As now | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.6 | 71% / 37% | 9% / 21% | 35 |
| (b) Joins where the line died | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.8 | 66% / 37% | 9% / 21% | 35 |
| (b2) Joins on the smolt run | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.8 | 72% / 42% | 9% / 20% | 36 |
| (c) Three siblings, first life | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.6 | 74% / 40% | 9% / 21% | 35 |
| (d) Grace sibling before the sea | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.6 | 71% / 37% | 9% / 21% | 35 |
| (e) Stray starts in the lake | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.6 | 69% / 34% | 9% / 21% | 35 |
| (f) Stray is an adult (the return) | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.8 | 66% / 37% | 9% / 21% | 35 |
| (g) = (d) + (e) | 6.3 (6.1-6.8) | 100% / 100% | 14.5 | 4.6 | 69% / 34% | 9% / 21% | 35 |

Skilled bots lose a line only after the sea, mostly in the home river, and often only after several generations. The 24 founded lines are identical under every option, so the differences in lines alive come from the 11 or 12 stray lines and are noise (±10 points).

## What a screen-only player would see (a model from the playtests)

The bots cannot stand in for the playtests here, so the same rules were applied to a small model built from the playtests' own counts. Each fish tries the nest, the lake and the smolt run in turn. It dies there at the playtests' rates: 2/7 nest, 6/10 lake, 6/7 smolt run ("raw"). A second run softens these small samples to (deaths + 1) / (tries + 2): 3/9, 7/12, 7/9. Each try takes the playtests' times:

- the nest: 1:42 for a first life's whole nest, 0:57 for a sibling's shorter one, 0:48 for a death;
- the lake: 3:20 to come through, 0:35 for a death;
- the smolt run: 1:15 to come through, 1:05 for a death.

The model stops at the first fish to reach the sea, so it cannot measure (f). The playtests give no real odds for the return or the grounds: the four fish that got there came by debug jump, and none spawned.

| Option | Minutes to the first sea, median (middle half) | Reach the sea within 30 / 60 min | Lines begun before the sea | Fish played before the sea | Lines whose first life reaches the sea |
|---|---|---|---:|---:|---:|
| (a) As now | 23.0 (11.4-42.9); softened 15.7 | 61% / 86%; softened 77% / 96% | 5.1 | 14.4 | 20% |
| (b) Joins where the line died | 11.7 (8.5-16.6); softened 9.7 | 96% / 100%; softened 100% / 100% | 3.3 | 8.8 | 31% |
| (b2) Joins on the smolt run | 10.6 (7.5-15.2); softened 8.5 | 97% / 100%; softened 100% / 100% | 3.2 | 8.4 | 32% |
| (c) Three siblings, first life | 18.4 (9.0-34.4); softened 14.5 | 69% / 92%; softened 85% / 98% | 3.5 | 12.7 | 29% |
| (d) Grace sibling before the sea | 18.4 (9.0-34.0); softened 14.7 | 70% / 92%; softened 85% / 98% | 3.5 | 12.6 | 29% |
| (e) Stray starts in the lake | 18.5 (9.7-31.3); softened 13.4 | 73% / 95%; softened 88% / 99% | 4.4 | 12.5 | 23% |
| (g) = (d) + (e) | 15.8 (8.6-27.9); softened 12.4 | 79% / 97%; softened 92% / 100% | 3.2 | 11.6 | 31% |

With the raw odds the model reproduces the playtests: a median of 23 minutes and 14 fish before the first reaches the sea; wildgamer2b took about 30 minutes and 12 fish. Its minutes are a little low, because the playtesters' fish took longer than the model's averages.

In the model, (c) and (d) are the same: before the sea, a third sibling and a grace sibling are the same fish.

### The playtests replayed by hand under each option

Using wildgamer2b's four lines:
- Line 1 died in the lake.
- Line 2 died on the smolt run: Crane and Larch in the lake, Birch on the smolt run.
- Line 3: Kelp and Juniper died in the nest, Flint on the smolt run.
- Line 4: Rill died in the lake, Pebble on the smolt run, and Osprey reached the sea.

Under each option:
- **(b):** line 2 would have started in the lake and lines 3 and 4 on the smolt run. Every nest after line 1 (Crane 1:40, Kelp 0:40, Juniper 0:56, Flint 0:58, Rill 1:42, about 6 minutes) and lines 3 and 4's lake (about 7 minutes) would have been skipped. Line 3's two nest deaths would not have happened, and line 3 would have had three smolts at the run instead of one.
- **(c) / (d):** every line would have had a fourth fish. That is one more lake try in line 1, and a smolt-run try for each of lines 2, 3 and 4.
- **(e):** lines 2-4 would have started in the lake. That saves the same 6 minutes of nest, and Kelp's and Juniper's deaths, but not the lake.
- **(f):** line 2's founder would have started at the coastal approach at about minute 4. It would have met the track, the nets, the falls, the lake crossing and the grounds, none of which this player reached by playing.

## How bots differ from screen-only players

The bots read the simulation directly: where each predator is, its timer, the exact depth a merganser can reach, the flow at a point. They react after a fixed reaction time per skill and never misread a mark or lose a hunter behind the camera.

A screen-only player sees the picture and the text. In the playtests, they lost hunters at the screen's edge, guessed "across" from an edge arrow, and could not see the bright flecks in the silt. Even with the game clock stopped between turns, they died before the sea far more often than any bot:

| Death rate per fish | Nest | Lake | Smolt run |
|---|---:|---:|---:|
| Screen player, skilled, Wild (round-two playtests) | 2/7 (29%) | 6/10 (60%) | 6/7 (86%) |
| Wild novice bot (balance report) | 23% | 50% | 67% |
| Wild average bot | 0% | 22% | 25% |
| Wild skilled bot | 0% | 8% | 9% |

The bot rows come from `docs/balance/REPORT.md` of 2 Dec. The smolt run has eased since then.

So a skilled screen player does a little worse than the *novice* bot before the sea. The novice rows above are the closer guide, and even they are hopeful. Average and skilled bots reach the sea in about 6 minutes under every option, which is why most options change little for them.

## Each option in detail

### (a) As now
- **The player sees:** "A stray from this river" starts a new line as an egg, with a first life's whole nest (about 1:40) and both lake summers.
- **Lineage idea:** deaths count most. But a struggling player replays the same opening many times. In wildgamer2b a quarter of play was spent in the nest.
- **Work and saves:** none.
- **Numbers:** novice bots spawn once per hour of play, and their first spawn comes after 43 minutes. Screen model: 23 minutes and 14 fish to the first sea.

### (b) / (b2) The stray joins where the line died / on the smolt run
- **The player sees:** after an extinction, the stray line's first fish starts at the stage where the last fish died (or always on the smolt run). Its later generations start as eggs.
- **Lineage idea:** weakest.
  - Wild's extinction becomes a checkpoint retry under a new line's name. The tree becomes a chain of half-lives, and a line lost on the grounds is replaced by a fish that starts on the grounds.
  - A stray that joins as a fry or a smolt is not what the advisor's notes mean by straying (adults). It would need new wording and an advisor question.
- **Work:**
  - App starts the stray founder's first life at a later stage, with the skipped stages filled in the way playtest jumps fill them. Those values become part of the game.
  - The stage card, death screen and extinction text change.
  - The life map and the family tree must draw a partial life.
  - About one session.
- **Saves:** the life record needs to say where the stray joined, or old stray founders' maps would be drawn wrong. That is a new optional field, so `SCHEMA_VERSION` goes to 10 with a migration that marks older strays as starting at the egg. Where the line died can be read from the extinct line's records. No determinism hash moves.
- **Numbers:** the fastest to the sea. Screen model: 23 to 11-12 minutes, and 96-97% of players see the sea within 30 minutes. Novice bots spawn 2.3-3.3 times per hour.

### (c) Three siblings in a line's first life
- **The player sees:** setup says "three siblings in a line's first life, two after". One more fish in every line's first life.
- **Lineage idea:** kept. The first generation is a little more forgiving, wherever it is lost.
- **Work:**
  - A param (for example `lineage.siblings.wildFirstLife` 3), read where `siblingsFor` is.
  - The setup text (`siblingWords`), DESIGN.md and STAGES.md, and the design-audit test that checks brood sizes against params.
  - About an hour.
- **Saves:** none: the life's `siblingsLeft` is already saved. No determinism hash moves.
- **Numbers:**
  - Screen model: 23 to 18 minutes; 69% see the sea within 30 minutes, against 61%.
  - Novice bots: first spawn 43 to 28 minutes, 1.8 spawns per hour.
  - Average bots: first lives spawn 85% of the time instead of 64%, and lines at generation 5 rise from 36% to 50%. That partly undoes the owner's 2 Dec decision to take a sibling away.

### (d) A grace sibling before the sea
- **The player sees:** when a line's first life would end before the sea, the death screen offers "one more from the brood", once. That fish carries on from the checkpoint.
- **Lineage idea:** kept. It is narrow: only the first life, only before the sea, only once.
- **Work:**
  - A param to switch it on and off.
  - A line and a button on the death screen (`death.ts`), and a caption with its claims tag.
  - App adds one to `World.siblingsLeft`.
  - Whether the grace was used can be read from the life's saved deaths (more deaths than the brood).
  - About half a session with tests.
- **Saves:** none needed. No determinism hash moves.
- **Numbers:**
  - Screen model: the same as (c) (18 minutes).
  - Novice bots reach the sea sooner (first sea 11.5 to 7.2 minutes) but spawn no more often (1.0 per hour): the fish it saves usually dies later in the same life.
  - No change for average or skilled bots.

### (e) The stray skips the nest
- **The player sees:** once any fish of theirs has come through a nest, a stray line's card offers to start as a fry in the lake. The nest's losses (how many brood-mates were lost) are still shown.
- **Lineage idea:** kept. Deaths count as before; only a stage the player has already learned is skipped.
- **Work:**
  - The start at the lake, as in (b).
  - "Keeping the death count" needs the nest's brood losses worked out without playing the nest: a small pure function, or showing the nest as not played.
  - The life map draws a skipped nest.
  - About one session.
- **Saves:** probably a new optional field marking a skipped nest on the record, so schema 10 with a migration. "Has come through a nest" can be read from the save's records and archive. No determinism hash moves.
- **Numbers:**
  - Screen model: 23 to 18.5 minutes.
  - Novice bots: the share of play spent in the nest falls from 22% to 5%, but the lake's share rises to 41%, because the lake is where they die next. Spawns per hour 1.3.

### (f) The stray is an adult (recommended)
- **The player sees:**
  - After an extinction, "A stray from this river" begins at the coastal approach. It is an adult from another river, already at sea for its years, swimming in toward this river's mouth.
  - It plays the return (track, nets, home river, falls, lake crossing) and the grounds, with two siblings as usual.
  - If it spawns, its young are the line's second generation and live whole lives here, starting as eggs (later lives, so the shorter nest).
- **Lineage idea:**
  - Kept, and made truer: the extinction screen already says a stray that has joined the river starts the new line. The founder is a real stray, and its young are the first of the line born here.
  - Deaths in a living line cost what they cost now. Only recovering from an extinction is cheaper.
- **Work:**
  - App starts a Wild stray founder's first life at the return, with its sea years, size and fat filled in as a playtest jump does today. `World.debugJumpTo` already does this; it would become a supported start.
  - The stray founder's card line and the death and extinction screens' wording change, and How to play mentions it.
  - The life map and the family tree draw a founder that joined as an adult (return and grounds only).
  - A question for the advisor: how a stray adult finds this river. The game's home scent stands for the natal river; in the harness the stray followed this river's scent at typical clarity.
  - About one session with tests.
- **Saves:** a new optional field on the life record ("joined as an adult"), so the maps of stray founders who started as eggs before the change stay right. `SCHEMA_VERSION` 10 with a migration and its test. Starting the life in progress at the return needs nothing new: its checkpoint is already saved. No determinism hash moves.
- **Numbers:**
  - Novice bots: first spawn 43 to 12.5 minutes, spawns per hour 1.0 to 4.8, play in the nest 22% to 11%.
  - Average and skilled bots: within noise.
  - First sea for novice bots 11.5 to 12.5 minutes: a stray adult begins past the ocean stage, though its return does begin at sea.
  - The screen model cannot measure it (see above).
  - By the playtests' own timeline, a struggling player reaches the return at about minute 4-11 instead of not at all.

### (g) Both (d) and (e)
- **The player sees:** the grace sibling and the stray starting in the lake.
- **Numbers:**
  - Screen model: 23 to 16 minutes; 79% see the sea within 30 minutes.
  - Novice bots: 1.2 spawns per hour, 5% of play in the nest.
- **Work and saves:** both of the above.
- **Verdict:** the best of the options that keep every line starting young, but it is two pieces of work for less than (f) gives novices.

## Not measured

- Combinations with (f), such as (f) plus (d), were not run.
- How the four kinds of real players (`docs/aiplay/`) do at the return and on the grounds in real play: the playtests reached them only by debug jump. Before choosing (f), a playtest that starts a Wild stray line at the return would say whether a screen-only player can bring a stray home.

## Applied (12 Dec): option (f), as built

The owner chose (f). It is in the game (`lineage.strayAdult.wild`, `World.strayAdult`; see the decision log in `CLAUDE.md`). Two things differ from the study's harness: the stray adult knows this river's smell only faintly (`imprint.strayAdult` 0.3 against an average 0.6; the study's harness gave it typical clarity), and the harness now plays the game's own stray adult instead of a playtest jump (`World.debugJumpTo`); option (a) clears the flag so its stray lines still start as eggs. Same seeds and settings as above (24 careers per skill, 60-minute budget, three workers), run on the branch after the round-two fixes; raw numbers in `docs/balance/wild-restart-built.json`.

| Skill | Option | Minutes to the first spawn | Spawns per hour of play | Stray lines whose first life spawned | Lines alive at gen 5 / 10 | Share of play in the nest / lake | Minutes to the first sea | Lines |
|---|---|---:|---:|---:|---|---|---|---:|
| Novice | (a) as now | 33.7 | 1.1 | 12% | 0% / 0% | 23% / 36% | 11.5 (6.1-14.0) | 164 |
| Novice | (f) built | 12.7 | 4.7 | 74% | 1% / 0% | 11% / 22% | 11.7 (6.1-17.0) | 153 |
| Average | (a) as now | 16.6 | 3.7 | 73% | 31% / 2% | 11% / 23% | 6.4 (5.9-7.3) | 54 |
| Average | (f) built | 15.0 | 4.5 | 100% | 34% / 2% | 9% / 21% | 6.4 (5.9-7.3) | 56 |
| Skilled | (a) as now | 14.6 | 4.8 | 100% (6 lines) | 80% / 60% | 9% / 21% | 6.3 (6.1-6.8) | 30 |
| Skilled | (f) built | 14.6 | 4.9 | 86% (7 lines) | 77% / 58% | 9% / 21% | 6.3 (6.1-6.8) | 31 |

The fainter scent costs the bots little: novice spawns per hour 4.7 against the study's 4.8, first spawn 12.7 minutes against 12.5. Average and skilled numbers stay within noise of (a), as the study found; average lines alive at generation 10 are lower than in the study under both rules (2% against 10%), from the fixes merged since, not from the restart rule. The ordinary balance report (`npm run balance`) is not changed by (f): its Wild lineage runs stop at the first extinction, and its single lives start as eggs.

A screen-only playtest of the built rule is in `docs/aiplay/wild-stray-adult.md`.

## Reproduce

```
npx vite-node scripts/balance/wildRestart.ts -- all 24 --budget 60 --workers 3 --out docs/balance/wild-restart.json
npx vite-node scripts/balance/wildRestart.ts -- --screen      # the screen-player model only (seconds)
SCREEN_DIE='egg=0.3,fry=0.5,smolt=0.7' npx vite-node scripts/balance/wildRestart.ts -- --screen   # other odds
npx vite-node scripts/balance/wildRestart.ts -- current,adult 24 --budget 60 --workers 3 --cache <fresh folder> --out <file>   # (a) against the built (f)
```

Seed 20261212. Finished tasks are kept in `docs/balance/wild-restart-cache/` (not committed), so a run that is cut short picks up where it stopped; delete the folder to start afresh. About 2 hours on three workers of a shared, busy machine.
