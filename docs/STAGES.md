# Homewater: Stage Design Tables

One table per stage, first written before the stage was built and kept up to date as it changed. Each table covers:
- **Verb:** what the player mostly does.
- **Decision:** the real choice the player makes.
- **Threats:** with how each one warns the player.
- **Failure:** what ends this fish's life.
- **Length:** how long the stage takes now, and the full-game target from the design brief.

The **Now** column describes the game as built. The **Full game** column is the target or a later idea; where it says "Same", the stage already does it.

Milestone 1 was a crude whole life of about 5 minutes. Every stage has been deepened since. A first life now takes about 15 minutes of bot play (a person likely 18-22 minutes), and a later life about 12 (`docs/balance/REPORT.md`). The owner's aim is a first life of 20-30 minutes, with later lives as shorter vignettes. Stage lengths below come from the balance report and the probes named in the decision log.

The numbers live in `src/data/params.json`. The design here describes behaviour, not values.

## Controls (all swimming stages)

| Input | Action |
|---|---|
| Mouse (click to capture) or A / D (or the arrow keys) | Steer |
| W | Swim forward (in the egg stage: crawl) |
| S | Ease off and hold position against the current |
| Space / C | Rise / dive |
| Shift | Burst: a fast dash forward that costs energy (hold it at the falls to leap) |
| E | Stage action: dig, cover the eggs, or dart in |
| R | Let the season pass (a female guarding covered eggs, once offered) |
| V | Camera: tap for the low chase or high view; hold for first-person |
| H | Show or hide the detailed HUD |
| J | Field journal |
| G | Skip the Field guide steps |
| P | Photo mode |
| M | Mute |
| Esc | Pause |

Every key can be rebound (Settings, Controls). A standard gamepad works too (let the season pass: left stick press), and a touch screen gets on-screen controls: a stick, Rise, Dive and Burst, Act on the return and the grounds, and Pass beside Act while the season pass is offered.

## 1. Egg and alevin

The advisor said eggs can do little, but alevin orient into the current (positive rheotaxis) to stay upright and keep oxygen flowing, and swim toward the light as they prepare to feed.

| | Now | Full game |
|---|---|---|
| **Verb** | Turn to face into the current (A/D or mouse; while the alevin faces wrong, a chip by the yolk ring says "turn left" or "turn right" and an arrow points upstream). Sink (C) or rise (Space) within the gravel. Crawl (W) a short way through the gaps between the stones. Ride out one flood. | Same, with more varied flows |
| **Decision** | **Sink:** deeper is more sheltered from surges. **Time the rise:** swim up toward the light once the yolk is nearly used. Rising early leaves you exposed to surges. Every move costs a little yolk, and leftover yolk becomes the fry's starting energy. **Where to lie:** out of still water; in the silt, beside the big stone whose gap is open at your height (low beside some stones, higher beside others); when the sculpin comes, down deep against a stone, and then not moving at all, because movement draws it. | Same |
| **Threats** | **Flow surges:** the drifting flecks swing to a new direction, then surge. A misaligned alevin gets loosened. **The flood** (once, when about two fifths of the yolk is used): the water rises, darkens and clouds with silt for about 4 s (longer on Field guide) while the flow swings to the flood's direction; then about 7 s of scouring flow that swings suddenly from side to side. Only a fish deep in the gravel and facing upstream holds; the top of the gravel is stripped however well you face. **Brood-mates:** about a dozen alevin hatch around the player; the flood tears most of them out (more in high-water years) and surges take a few more, so the loss the advisor describes (only 10-20% of eggs emerge) is seen. A caption after the flood says how many were lost. **The low-oxygen pocket** (first): the flecks around the alevin slow and stop, the water turns murky, and after a few seconds the oxygen falls; the oxygen and strength rings appear, the heartbeat starts as it weakens, and crawling out to moving water restores it. **The sculpin:** a mottled bottom fish glides in over the gravel (a warning and a marker), then noses into the gaps at one spot after another for about 7 s; movement and lying high give the alevin away, and even a still alevin in the open can be found, but one still and deep against a big stone is not. It may take a brood-mate. **Silt** (after the flood): the water clouds and dims and the flecks slow, then silt settles and clogs the gravel for about 16 s; water still moves only in the gap beside each large stone, at that stone's height. Brood-mates lying in clogged gravel are smothered, and a caption says how many are left. A first life meets all four in order (pocket, sculpin, flood, silt); later lives the flood and one other. On Wild a sibling that restarts the nest after a death there also gets the flood and one other (`alevin.siblingShortNest.wild`; Field guide replays the whole nest, `alevin.siblingShortNest.fieldGuide` 0). | Plus freezing |
| **Failure** | Washed out (scour), smothered (no oxygen), taken by a sculpin, or exhausted (yolk spent with no emergence) | Same |
| **Length** | About 2 min in a first life (all four events); under a minute in later lives (the flood and one other), including a 4 s egg interlude, and for a Wild sibling restarting the nest (about 50 s) | 2 min first life, then a 1 min vignette |

## 2. Fry in the lake

Built from authored moments and lived lake days, joined by time skips (the scene fades to dark water, a caption names the new season, and the next moment opens). The advisor named Dolly Varden and trout as the fry predators, and said about 60% of sockeye spend one year in fresh water.

| Moment | What happens |
|---|---|
| **Weed-edge lesson** (early summer) | A plankton patch just outside the weeds. After a few seconds (in a first life, once the fry has taken a few bites, and never in the first 15 s) a Dolly Varden notices the fry, warns (rings, a longer warning than later ones), then chases. Darting into the weeds ends the chase. |
| **Lake days** (summer) | The summer is lived as lake days (about a minute each, two in the first summer): dawn, day, dusk, night, with the light and the sky following. By day the plankton sinks deep and thins out, the surface and the shallows are bright and warm (warm water burns growth), mergansers hunt from the surface, and a Dolly Varden sees a fry from far off near the top: keep deep and dark. From dusk to dawn the plankton is up near the surface: the best feeding is at dusk and dawn, in the half-light, when char see less far; at night it is too dark to feed well. One char keeps to the weed edge, the others patrol deep by day and rise from dusk to dawn, so neither depth is simply safe. |
| **Winter under the ice** | Cold slows the fish, energy barely recovers, and every movement costs reserves. Food is a few drifting specks. Winter starts with more reserves after a good summer. With reserves empty, the fry burns its own growth. A slow predator still patrols. |
| **Spring decision** | The ice breaks up. Follow the drifting current to the outlet to leave (most fish do), or wait in the weeds to stay another year. A hint says whether this year's growth was good. |
| **Second summer** (if the fish stayed) | More lake days with an extra predator, then another winter passes off-screen. |

| | Now | Full game |
|---|---|---|
| **Verb** | Feed, read warnings, keep deep by day and rise at dusk and dawn, hide in the weeds from char, dive from birds, rest in winter | Same, plus schooling |
| **Decision** | Each lake day: deep and dark (safer, cold, little food) or up near the surface (food at dusk and dawn, birds and char by day). The weeds hide a fry from char but not from birds. In winter, rest or spend reserves. In spring, leave now or stay a second year (bigger when it leaves, more risk). | Same |
| **Threats** | **Dolly Varden:** rings warn of a chase; they won't enter the weeds; they see farther in bright water and lose a fry that falls behind in the dark. Slower in winter. **Mergansers:** time near the surface or over the shallows in daylight brings one; it floats and paddles toward the fry (the bird against the surface and its ripples are the warning), then dives and chases; deeper than it can reach is the escape. While a merganser hunts a fry over the weed shelf, a green **deep water** mark shows the nearest water too deep for it; while a char comes for a fry near the weeds, a green **weeds** mark shows the weed edge. | Plus other birds if the advisor supports them |
| **Failure** | Caught by a Dolly Varden or a merganser. Starving in winter costs growth, which carries into adult size and jack odds; it does not kill outright yet (that needs a death cause and title). | Plus starving over winter |
| **Checkpoints** | Start of the stage, start of winter, start of the second summer | Same |
| **Growth** | Lake growth is recorded as bites (`fryBites`, `fryRichBites`; starving removes plain bites). The ocean stage turns it into a freshwater score: one good year is about half, two years nearly all. | Same |
| **Length** | About 2.5-3 min first life (later lives about 2 min: lake days are 0.75 as long); add about 1.5 min for a second year | 5 min first life, shorter after |

## 3. Smolt run: the gauntlet

The advisor said predation during outmigration is the key bottleneck, and pictured it like the opening of Saving Private Ryan.

| | Now | Full game |
|---|---|---|
| **Verb** | Ride the current downriver at night in a school of 40 smolts. Dodge, dive and burst. Then cross the estuary at first light. | Same, longer |
| **Decision** | **Stay with the school:** predators pick from the whole school, so close school-mates dilute your risk. A bird strike or seal lunge that reaches you among school-mates takes only one fish, and it is often another one (more strongly on Field guide). After a near miss, predators pick other fish for a moment (3 s on Field guide, 1.5 s on Wild). **Spend energy:** bursts are limited. **Choose your water:** deep water avoids birds, banks give cover, and open water is fast. **Choose a channel** (`src/sim/stages/smoltChannels.ts`; off with `smolt.channelChoice.enabled` 0): partway down the river (x 100-185, before the mouth) it splits round an island and rejoins. The main channel runs faster through the split and is open, with no bank cover and diving birds about twice as often: quick, but exposed, and the school loses more fish to birds. The side channel, on the right, is slow water under overhanging roots and fallen trees where no bird strikes and mergansers don't come, a longer way round, with two char under the roots that come out behind the school once it has passed (burst on downstream). The school follows the player's choice. A caption comes as the split comes into view, the Field guide has a step for it, and the stage cards' life map draws the way taken (not saved). | Same |
| **Threats** | **Lake outlet:** char lunge from below, with a ring warning (none in the first 6 s after the card, `smolt.charStartGrace`); burst on downstream when one lunges. **River:** diving birds (a shadow on the surface) and mergansers (a splash ahead, a short dive, then an underwater chase); through the split, more birds over the open main channel, and char under the side channel's roots. **River mouth:** gull flocks with several shadows, and seals (bubbles and a dark shape, then a straight lunge aimed ahead of the target). Hunters come one at a time: a bird, merganser or seal waits while another is warning this fish, and for a moment after (`smolt.warnGap`), and none starts between the split's line and the choice of channel. Each mark names the escape ("bird · dive", "merganser · burst past", "seal · burst across", "char · burst on") and has a clock that empties as the strike comes. | Plus terns and larger fish |
| **Failure** | Taken by a char, bird, merganser, gull or seal | Same |
| **Estuary** | The run ends in a brackish estuary at first light: salinity rises seaward and with depth under a fresher top layer. Readiness for salt water grows all run and faster in brackish water; water saltier than the fish is ready for drains energy and weakens recovery and burst. Hold at the fresh-salt boundary until ready, or push on and pay. Gulls at the mouth; seals show far ahead and keep their distance while they warn. Checkpoint at the estuary's edge. | Same |
| **Also** | The stage-end card says how many of the 40 school-mates were taken | Same |
| **Length** | About 1-1.3 min with the estuary (careful players longer: they hold at the fresh-salt boundary until ready); the split takes about 8 s by the main channel and 13 s by the side channel | 4 min |

## 4. Ocean years

A route through the seasons, joined by time skips with an ocean map, kept within 20-40 m of the surface (advisor). The advisor named seals and sea lions, seabirds and whales as the main ocean predators, and said yes to salmon sharks. Rules in `src/sim/stages/oceanRoute.ts` and `ocean.ts`.

| Season | What happens |
|---|---|
| **First summer, along the coast** | Coastal green water. A shallow and a deep food patch; a seal hunts the shallow one. |
| **First autumn, over the shelf edge** | An orca, or in a crowded (pink) year the pinks competing for the food. Then the **maturation reveal**: `decideMaturation` sets jack or not, years at sea and adult size. |
| **First winter, far out** | Dark grey-blue water, little food and most of it deep; a salmon shark hunts from below. Checkpoint. |
| **Each later year: spring, summer, autumn, winter offshore** | One hunter per season in turn (orca, seal, salmon shark). An unseen roll at each turn of the year carries part of the advisor's "about half survive each later year". Checkpoint each later spring. |
| **The last spring: the turn for home** | The magnetic pull home; the return begins. |

| | Now | Full game |
|---|---|---|
| **Verb** | Feed through the seasons and dodge each season's hunter | Same |
| **Decision** | Each season, feed at the rich patch (more growth, but the season's hunter comes for a fish that lingers where the food is thickest) or keep to the thin patch (safer, slower growth). A warm year at sea has less food; a crowded year less in summer and autumn. | Same |
| **Threats** | **Seal:** bubbles and a dark shape, then a lunge aimed ahead (keep your distance, then turn hard as it lunges). **Orca:** a silhouette and warning, then a charge (swim across its path). **Salmon shark:** a grey shape below, then a strike. Warnings are longer after the reveal on Field guide (the fish is bigger); on Wild they stay about as long as before it. Each season's hunter first passes once at the edge of sight, then hunts. | Plus seabirds hunting at the surface |
| **Company** | Between hunts, loose schools of other sockeye cross at a distance (never in a pinks season), and seabirds rest on the surface overhead, seen through Snell's window. | Same |
| **Failure** | Taken by an orca, seal or salmon shark; lost at sea at the turn of a later year | Same |
| **Growth** | The fish is drawn and swims at its size along the route (about a third of adult size in the first summer). Bites before the reveal and the lake's freshwater score make `growthPerf` (jack odds, adult size); bites after it nudge adult size. | Same |
| **Length** | A first life about 4 min at sea for 2 years and 6 for 3 (a jack about 2); later lives about 3.5 min on average (2-4) | 6 min |

## 5. The return: navigation

The advisor said navigation is the most interesting challenge. Salmon follow the magnetic field at sea and smell once in the river. The commonest mistakes are overshooting and entering the wrong river, and fish test a branch and back out.

| | Now | Full game |
|---|---|---|
| **Verb** | Follow a faint magnetic track across open water to the coast, then pick the right river mouth and swim upstream following the scent, then cross the nursery lake to the home stream or beach | Same, longer |
| **Decision** | **At sea:** stay on the track. Its glows run ahead only while you are near it; off it, the lost line says so and a blue TRACK mark (in Documentary view a blue light at the edge) shows which way. **At the nets:** the mesh hangs to the seabed; find a gap (a green GAP ring marks one in the next line, and a red NET ring shows mesh close ahead) (one in every line lies near the track) and swim through head-on; meeting the mesh at a slant you glance off, head-on it catches you (on Field guide the first touch of each line frees you); small fish slip through. **At the coast:** which mouth? Wrong rivers dead-end, so back out. **Upstream:** spend fat to burst, or rest in slack water. **In the rapids:** dash from boulder to boulder and rest in the slack water behind each. **At the falls:** rest deep in the plunge pool, then from its foot swim at the falls near the surface holding burst: the fish builds speed and leaps at the white water of the standing wave below the low step (a leap ring shows how good a leap from here would be, and every miss says why). A miss costs energy and a little fat and drops the fish back; the side channel opens after 2 misses (Field guide) or 3 (Wild): a longer climb that costs fat. **Across the lake:** wait while the spawning colours come on (resting deep and still brings them on faster, and the deep water is cool in a warm year), then follow the home scent to the right stream or beach; wrong ones dead-end. **At the fork:** test a branch and back out if the scent fades. | Same, plus timing against tides and fishery openings |
| **Threats** | **Gillnets** across the approach (two lines in an ordinary year, up to five in a big run with a changing river's set nets, never closer than 11 u; a fish meets mesh head first to be caught: at a slant, turning away from it or carried into it tail first it glances off). **Bears** at the riffles and on the lip of the falls (a shadow and a splash first), and at the lake's stream mouths and beaches, where they reach only shallow water. **Anglers' lures** swinging across the pools: if hooked, burst repeatedly to tear free. **Fat** running out, faster in warm, low-water years. **Heat** in warm, low-water years: heat stress builds in warm water and eases in cool pools, seeps and the lake below the thermocline; time spent heat-stressed adds to a lasting toll carried to the grounds, and only full stress in the very hottest water kills on the spot. | Plus eagles |
| **Company** | About a dozen other sockeye join at the home river's mouth and travel with the player: they hold in pools, jostle, try the falls (some fail), and split at the fork. A bear's swipe among them takes only one fish, and a bear may go for one of them instead of the player. | Same |
| **Failure** | Caught in a net, taken by a bear, landed by an angler, exhausted, or killed by heat in extreme water | Same |
| **Checkpoint** | Inside the home river; above the falls; at the lake | After each encounter |
| **Length** | About 1.5-2 min, with the lake crossing (about 30-40 s of it) | 7 min |

## 6. Spawning and death

The advisor's answers that shape this stage:
- **Large males:** fights are quick and mostly settled by size; skill is timing and positioning.
- **Bears:** they take males first, then large females, and jacks last.
- **Jacks:** they fight each other for hiding spots when cover is scarce. They are rare (1-2% of males is typical) and have lower reproductive success than large males.
- **Females:** they judge gravel by cobble size. Which male they spawn with mostly comes down to who wins the fights. They guard against other females digging up their eggs until they die, and live several weeks after spawning, rarely more than a month.
- **Senescence:** fish turn sluggish and ragged after weeks on the spawning grounds.

| | Now | Full game |
|---|---|---|
| **Verb (female)** | Choose one of two marked sites (or other gravel), read the cobble and hold E to dig the redd (not on top of another female's). Wait over the finished redd for a male (two males may fight; she spawns with the winner). Hold E again to cover the eggs, charging off any char that comes for them (Shift), then charge rival females until her strength runs out, or, after guarding a while, let the season pass (R) | Same |
| **Verb (large male)** | Stay beside the female, and ram rivals side-on (Shift) before they reach her. After spawning, a second female arrives along the bed: swim to her for a second spawning, or stay | Same, plus displays and jaw-locking fights |
| **Verb (jack)** | Claim a hiding spot under the bank (charge other jacks out), then dart in (E) when the big males clash, beside his own pair or any crowd pair close by, as often as the openings come | Same |
| **Decision** | **Female:** where to dig. Two sites are marked: further on, the best gravel (medium cobble) with other redds all round it, where more rival females come; nearer where she comes in (downstream in a creek or river; a lake beach has no stream), on its own across the bed, finer gravel (eggs get less oxygen), where few come but no crowd shares the bear's attention. A good guard keeps more eggs on the best gravel, a poor one on the quiet patch (see the redd-site choice below). Elsewhere medium cobble is best; coarse is hard to dig and fine gives the eggs less oxygen; the best patches draw more rival females, and on crowded grounds space goes first. Then cover the eggs at once, or chase a rival or a char first. **Large male:** when and where to meet a rival. Side-on and early beat head-on and late, but size still dominates. After spawning, leave for a second female (costs strength, bears come more often) or stay. **Jack:** fight for a spot, or wait in the open and risk the guard. Go at once, or let another jack go first. | Same |
| **Threats** | **Rivals.** **Bears:** a shadow over a chosen fish, then a swipe. Bears choose males first, and jacks hiding in a spot are safe. **Other jacks:** taking your spot or your opening; there are more of them in jack-rich years. **Rival females** digging over the eggs, more often late in the season, on crowded grounds and on good gravel. **Egg thieves:** char come for uncovered eggs (a warning, then they eat until charged off or the eggs are covered); over a shallow redd a gull too, which only covering stops. **The crowd:** dozens of other spawners in a typical year, many more in a big run, a handful in a small one; the rivals come out of it, and the bear chooses among the crowd near it as well as the player. **Senescence:** strength drains on the grounds (faster when bursting) and never recovers; energy cannot rise above it. **A warm year's toll:** the heat toll carried up the river, plus crowding in warm water, means less strength on arrival, faster senescence and, before spawning, a chance of dying first. | Same |
| **Failure** | No spawn before strength runs out (or the season's 180 s cap), taken by a bear before spawning, or (a burdened fish in a warm year) died before spawning. A fish taken by a bear after it has spawned ends its life as a spawned life: its eggs are in the gravel (`spawn.afterSpawnDeath.enabled`) | Same |
| **Result** | **Female:** eggs laid × egg survival, where survival = gravel quality × burial × the share left after the redd was dug over (the first dig costs `spawn.superimposeLoss`, later ones less, at most `spawn.superimposeMax` in all) × (1 − the share char and gulls took) (`eggSurvival`); scored against an average female's young (`spawn.meanEggShare`, about 0.4 of a clutch since the redd-site choice). **Large male:** share of the eggs fertilized, from one or two females, scored against an average male's share (`spawn.meanMaleShare`). **Jack:** each sneak adds a share that falls as jacks get commoner (`jackFrequencyFactor`), capped below a large male's, and is scored against an average male too. So each fish is scored against the average spawner of its sex that year. | Same |
| **Then** | Death and decay as fades, then the eggs hatch, the recap and score, and the pick of the next fish from three offspring | Same, longer |
| **Length** | About 1.5 min (senescence ends the stage; 180 s is the cap). A large male who stays may be done sooner; a female who lets the season pass ends about a minute sooner (the rest is played at once). | 5 min |

**The redd-site choice** (owner decision 11 Dec; `spawn.reddChoice.*`, `src/sim/stages/spawn/reddChoice.ts`). For a female, two of the six gravel patches become marked sites, ringed on the bed and named on screen until she begins her redd: the **busy** site mid-grounds (medium cobble, quality 1, `busyRimRedds` crowd redds round its rim) and the **quiet** site toward the downstream end across the bed (fine cobble, quality 0.6, no crowd redd within `quietClear`). The other patches are made no better than `otherMaxQuality`. The trade-offs come from rules the stage already had: egg survival scales with gravel quality, good gravel draws rival females more often (`patchContest`), and at the quiet site they come `quietContest` times as often (the same game device: no other female digging nearby; captions say "in the game"); char wait below the crowd's fresh redds, and the crowd near the bear shares its attention. A guard who drives off nearly every rival keeps more eggs on the busy site; one who lets rivals dig in keeps more on the quiet one. `spawn.reddChoice.enabled` 0 lays the grounds out exactly as before.

**Let the season pass** (owner decision 11 Dec; fresh look 2, For the owner item 1; `spawn.seasonPass.*`, `src/sim/stages/spawn/seasonPass.ts`). Once a female's eggs are covered she guards until her strength runs out, about a minute and a half with little to do. After `spawn.seasonPass.after` (20 s) of guarding, a line offers to let the season pass (R, the Pass touch button beside Act, or the left stick press), and so does the Field guide's last step. Taking it plays the rest of the season at once by the same rules (the rival timer, the bear, the crowd, senescence), with her guarding the way she was: over her redd, driving off rival females at her own rate this season (the share of the rivals that came to her redd that she drove off, eased toward `guardPrior` by `priorWeight` imagined rivals), and dodging bear swipes at the same rate; the ones she lets through are spread evenly through the rest of the season. The result screen and recap read as a natural end (a bear can still take her; her life still counts as spawned). The pass is not offered while a bear's swipe is aimed at her or a bear is stalking her (or a fish within its reach of her). The large male needs no pass: after spawning he decides within about 16 s and his stage ends soon after. `spawn.seasonPass.enabled` 0 turns it off.

**Frequency-dependent jack success.** The run's jack share is the habitat's base rate × the year's run size (`yearJackFraction`). One sneak is worth `jackShareBase × (1 + k·ref) / (1 + k·share)`: 1× at the creek base rate, more when jacks are rarer, less when they are commoner. Jack-rich years also bring more rival jacks to the grounds (`rivalJackCount`), so openings are contested more, and large males lose a little more of their share to sneakers.

**Habitats.** The advisor confirmed creek, lake beach and river. Each lineage belongs to one, and it is chosen for the first fish.

| | Creek | River | Lake beach |
|---|---|---|---|
| **Water** | Shallow, slow current | Deeper, fast current, coarse gravel | Still lake shore, shallow to deep |
| **Fish** | Baseline | Larger, deeper-bodied | Largest, deepest-bodied |
| **Bears** | Most frequent | Less often | Least often |
| **Jack cover** | 3 spots under the bank | 2 spots | 1 boulder |
| **Jack base rate** | 4% | 2% | 1.5% |

## Siblings

A dead fish is replaced by a sibling, which resumes at the last checkpoint. "Field guide" mode gives five siblings and "Wild" gives two (`lineage.siblings.*`), so a brood is six or three lives. Checkpoints:

| Stage | Checkpoints |
|---|---|
| Egg and alevin | The start of the stage (on Wild a sibling gets the shorter later-life nest) |
| Fry | The start; the start of winter; the start of a second summer |
| Smolt run | The start; the edge of the estuary |
| Ocean | The start; the first winter far out (after the maturation reveal); each later spring |
| Return | The start; inside the home river (past the nets); above the falls; at the lake |
| Spawning | The start of the stage |

A sibling shares what was decided before its checkpoint (jack or not, years at sea). If every sibling dies before spawning:
- **"Field guide":** a stray from another stream continues the line.
- **"Wild":** the line ends. Then a new lineage, or a stray from this river founds a new line in the same river. The stray is an adult from another river, in from the sea: its life starts at the return (stage 5) and ends on the grounds, with two siblings resuming at the return's checkpoints as above. It follows this river's scent only faintly. Its young start as eggs (a later life). Saves since schema 10 record where a life began (`joined`).
