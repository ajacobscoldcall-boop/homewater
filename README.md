# Homewater

**Live one sockeye salmon's whole life, then carry on as one of its offspring.**

Homewater is an original lifecycle simulator that runs in your browser. You start as an egg in the gravel of a cold stream, and if you are quick, careful and a little lucky, you end up years later back in that same stream, spawning. It is a free passion project.

**Play it here: [ajacobscoldcall-boop.github.io/homewater](https://ajacobscoldcall-boop.github.io/homewater/)**

Plays in a recent Chrome, Edge, Firefox or Safari, on a laptop or desktop (keyboard and mouse, or a gamepad), and on a tablet or a phone held sideways with on-screen touch controls. It needs WebGL 2 (graphics acceleration switched on). A first life takes about 20 minutes; later lives, as its offspring, are shorter.

![A sockeye leaping the falls on its way home](docs/screenshots/06-falls.png)

A short clip, egg to spawning grounds: [docs/media/homewater-clip.webm](docs/media/homewater-clip.webm)

## The six stages

1. **Egg and alevin:** hatch in the gravel, face into the current and keep your oxygen: crawl out of still water, keep still when a sculpin probes the stones, find a gap when silt settles, ride out the flood, then swim up toward the light.
2. **Fry in the lake:** lake days from dawn to night. Feed when the plankton rises, keep deep and dark when Dolly Varden hunt and mergansers dive, wait out the winter under the ice, then choose: leave after one year, or stay a second.
3. **The smolt run:** leave the lake at night with your school, past char, birds and seals. Where the river splits round an island, take the fast, open channel or the slow one under the roots. Then wait in the brackish estuary at first light until your body is ready for salt water.
4. **Ocean years:** a route through the seasons, along the coast, out over the shelf and into the open North Pacific. Each season, choose a rich patch of food where the hunters come, or a thin, safer one; orca, seals and salmon sharks are waiting.
5. **The return:** follow the magnetic sense to the coast, thread the nets, smell out your home river, get past bears and anglers, leap the falls, then cross the nursery lake to the stream or beach you came from.
6. **Spawning:** on crowded gravel: choose where to dig a redd (the best gravel among other redds, or a quieter patch on its own), cover and guard your eggs from char, gulls and other females, then guard to the end or let the season pass; or fight for a female, or sneak in as a small "jack" male.

## Lineage and genetics

Your fish carries heritable traits (size, run timing, years at sea, homing, body shape and more). Its offspring inherit them with some variation, and every year favours different fish, so over the generations your bloodline changes, shaped by which fish survive and spawn. Your river has a run of its own that rises and falls with the years. An optional **changing river** mode brings warmer summers, silt, hatchery strays and more fishing across the generations.

## Controls

| Key | Action |
|---|---|
| Click the game | Capture the mouse for steering (Esc releases it and pauses) |
| Mouse or A / D | Steer |
| W | Swim forward |
| S | Ease off and hold position against the current |
| Space / C | Rise / dive (in the egg stage, Space wriggles) |
| Shift | Burst: fast, but burns energy |
| E | Act: dig or cover the redd, or dart in as a jack |
| R | Let the season pass (a female guarding her eggs, once offered) |
| V | Camera: tap for the low chase or high view, hold for first-person |
| H | Show details: energy, fat, oxygen, growth, depth |
| J | Field journal |
| P | Photo mode |
| M | Sound on or off |
| Esc | Pause |

Every key can be rebound, and a gamepad works too. On a touch screen the game shows a stick and buttons instead. The title screen also has **How to play** and **About** panels, and one **Settings** screen: gameplay aids (including a **Documentary view** with subtler cues), controls, readability, graphics, audio (including having captions read aloud), content and the play log.

## Also

- **Running dry:** a short challenge from the title, outside your lineage. Swim a female up a small creek while a data center's pumps draw its water in cycles: wait in the deep pools while the riffles close, move when the water comes back, and keep clear of the intake. Best times are kept per difficulty.
- **Field guide or Wild:** Field guide is forgiving, with step-by-step help on a first life and five siblings to carry on if your fish dies; Wild is harsher, with two.
- **Playing your way:** touch controls on tablets and phones held sideways, captions and guide steps read aloud by your browser's voice, caption size, high-contrast and colour-blind-safe markers, reduced motion, slower game speeds, hold or toggle for swim and burst, and menus that work by keyboard or gamepad alone.
- **Photo mode** holds the scene still for a picture.

## Screenshots

| | |
|---|---|
| ![The title screen: spawners over the gravel of a creek](docs/screenshots/title.png) | ![An alevin among its brood-mates in the gravel](docs/screenshots/01-egg.png) |
| ![A fry feeding in the lake at dusk](docs/screenshots/02-fry.png) | ![The smolt run at night with the school](docs/screenshots/03-smolt-run.png) |
| ![The estuary at first light](docs/screenshots/04-estuary.png) | ![The ocean map during a time skip between seasons](docs/screenshots/05-ocean-map.png) |
| ![An orca passing in the ocean years](docs/screenshots/05-ocean.png) | ![Crossing the nursery lake toward home](docs/screenshots/07-lake.png) |
| ![The crowded spawning grounds](docs/screenshots/08-spawning.png) | ![Leaping the falls](docs/screenshots/06-falls.png) |

More views of every fish and animal model are in [docs/gallery](docs/gallery/).

## The science

The biology follows published research on sockeye salmon; see the Sources section of [docs/DESIGN.md](docs/DESIGN.md). Some numbers are simplified or tuned so the game plays well, and the in-game field journal says which: each entry notes how true it is, and its Sources page lists the research.

**Content warning:** the game shows predation, deaths from fishing, and decay. The game asks before the first life whether to show it plainly or cut away before the worst of it (Settings, Content changes it later).

## Run it locally

You need [Node.js](https://nodejs.org/) 20.19 or later.

```
npm install
npm run dev        # local dev server; open the address it prints
npm run verify     # typecheck, unit tests, production build, browser smoke tests
```

Add `?debug=1` to the address for playtest tools, or `?gallery=1` for the model gallery.

## Built with

[three.js](https://threejs.org/) (WebGL), TypeScript and Vite. Every fish and animal is built in code, and the sound is generated live in the browser. Fonts: Bricolage Grotesque, Instrument Sans and IBM Plex Mono (Google Fonts).
