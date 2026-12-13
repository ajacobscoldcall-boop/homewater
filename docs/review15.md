# Review 15: the fifth round of fixes, where they meet (13 Dec)

Reviewed by a reader who did not write the code: the keyboard-and-voice round (d83f26b, `docs/aiplay/fixes-keyboard-voice5.md`),
the first-timer and Wild round (55422f2, `docs/aiplay/fixes-firsttimer5.md`), their merge (94c7a53, the estuary step in
`src/ui/tutorial.ts` combined by hand), and, once it landed, the nets and coast round (7bbb666, merge c1e54ab,
`docs/aiplay/fixes-nets-coast5.md`). Read with `git diff 6b732b4..HEAD`, by the tests, and by a smoke test in the built
game with Read captions aloud on.

Tests: `tests/unit/review15.test.ts` (11), `tests/smoke/review15.spec.ts` (1). Findings 1, 2, 3 and 5 have tests that
fail on the code before the fix (checked by putting the old file back); 4, 6 and 9 are checked on the words and cues
(and 4 in the built game); 7 and 8 have no test of their own.

Nothing in `src/sim` changed: no save change, no determinism hash moved.

## Findings

| # | Severity | What a player meets | Cause | Fix |
|---|---|---|---|---|
| 1 | Medium (read aloud) | In the nest, "The current is working you loose" is never heard when it comes just after "The flow is shifting" and the turn cue | The voice round's `protectMs` makes the second warning wait its turn at rank 0; the turn cue then leads in, cutting the first, and the first is put back to be re-read, in the same rank, which pushes the waiting warning out of the queue (one line per rank) | `Speaker.hold(line, beside)`: a line re-read after a lead-in waits beside a line of its rank, not in place of it (`src/ui/speech.ts`). Now: "The flow is shifting", "turn left", "working you loose", "The flow is shifting" |
| 2 | Medium | At the falls, setting off from the "run from here" ring as the Field guide says, the ring stays behind the fish for up to 1.6 s as an edge arrow whose words say to turn round | The first-timer round's mark hold (`FALLS_WAY.hold`) kept every change of mark, including the one that follows the instruction | "Leap here" takes over at once when the held mark was "run from here" and that point now lies behind the fish; the other changes still hold 1.6 s (`FallsWay.mark`). The round's flicker test excludes that change (27 changes before, 8 after, as before) |
| 3 | Low | Stuck in the plunge pool or at the coast, the red stuck chip can name the other key from the mark's arrow, and swap keys as the heading wobbles with the mark nearly straight behind | Those marks' labels were not among `WAY_ON_LABELS`, so the chip used `StuckWatch`'s own reckoning, whose side hold worked only near straight ahead: straight behind the shorter turn swaps sides with every wobble | The falls' and the coast's labels are in `WAY_ON_LABELS` (the chip takes the arrow's turn); `StuckWatch` holds the side at both ends (`Math.abs(d) < Math.PI - STUCK.sideHold`) |
| 4 | Medium (read aloud) | With Read captions aloud: the lake's new bear line "Drop back out of its reach (marked)…" is read without its mark and nothing says where out of reach is, nor where to "go now"; meanwhile "The smell of home is ahead" (now said from the moment the colours are on) points past the bear. The Field guide's falls step is read as 'from the "run from here" ring, swim at the "leap here" ring', rings a listener cannot see, and the lake's home step as "Follow the blue home mark (or the light at the edge)…" | The voice round said each mark where it is for the egg only; the first-timer round added the lake's out-of-reach and go marks, the HOME pull from the start, and steps that name the falls' rings | Spoken directions for the out-of-reach mark ("Out of reach to your left", or "Let go of every key and drift back, out of reach behind you"), the go mark ("Go now, past the bear ahead") and the plunge pool's mark ("The place to run from…", "The place to leap…"), from the same points as the marks (`SPOKEN_MARKS`, `FallsWay.shown()` in `screens/play.ts`); the home direction is not said while a bear's mark is; `spoken.json` turns the falls step's rings into "the place to run from" / "the place to leap" and the lake step's "blue home mark (or the light at the edge) and the pale specks…" into "the smell of home". The out-of-reach view is worked out once a frame for the mark and the voice (`escapeMark(…, e)`) |
| 5 | Low | On the grounds, the waiting step reads "a male is beside the redd: stay over it" while the male is still swimming in from across the bed, or fighting another | The readout counted any `guardMale` | `maleAtRedd` in `tutorial.ts` follows the sim's own test for a mate (a courting male within `spawn.mateRadius`, none contesting): "beside the redd", "two males fight: you spawn with the winner", "a male is coming", or "no male yet" |
| 6 | Low | "Just off the gravel. Move in, inside the ring…" at a patch that has no ring (only the two marked sites have one, and none with the redd choice off) | `spawn.needGravel.rim` names the ring, but the rim test counts every gravel patch | Reworded: "Just off the gravel's edge. Move in onto it before you dig." (recording script regenerated) |
| 7 | Low (read aloud) | A step whose moment had passed when it showed (the estuary's, with the salt ring already full) was not read, and the captions it covers were taken as read with it and never said | `Messages.stepShown` let `GuideVoice.step` mark the step read before asking `Guide.sayable` | `sayable` is asked first |
| 8 | Low | Three offspring cards that each switch to the same other line read alike with no note under them | `litterLines` set `alike` only when they kept the shared line | `alike` whenever all lines end the same |
| 9 | Low (read aloud, nets and coast round) | "Lost at the coast. The way home is marked now…" read aloud; the coast's "home river" mark said as "The smell of home is ahead" to a stray whose scent smells of every river alike | The coast round reused the home pull's spoken cue and wrote a line pointing at the mark | `spoken.json`: "The way home now:"; the coast mark is said as "The home river ahead" (`home.what` in `directionCues`) |

## Checked and found sound

- **Determinism and switches.** Only the case "spawn female, choice and pass off" moved, and with `spawn.rimNear` 0 it
  hashes as before (`BEFORE_FT5`). The lake switches (`return.lake.bearGo`, `pullAlways`, `plumeOld`, `restHold`) and
  `estuary.readyWaitBirds` restore the old code paths line for line; `plumeOld` keeps the old plume exactly.
- **Rest hold against the lake bears.** The hold works only before the colours are on and below 0.6 × `restDepth` (3 u),
  deeper than a lake bear reaches (about 2-2.6 u); the go window opens only once the colours are on, so the two never
  meet. The drift mark's forecast (`coastTo`) ignores the hold; they can overlap only in a thin band near 3 u where a bear
  warns (reach + 1) but cannot reach, so the forecast's error there costs nothing.
- **Estuary.** The sim's `estuary.ready` waits for the gulls, the open-sea mark and its spoken direction wait with it,
  the step is read only while the ring is filling, and its readout says "ready, but gulls overhead". These agree.
- **GAP ring hold against the TRACK pull.** `trackForMarks` takes the gap from the same `NetGapPointer` result, so the
  pull, the spoken track cue and the ring point at the same (held) gap.
- **Resumed siblings and reloads.** The falls hold, the stuck watch, the coast watch and the mark words key on the
  fish; `LakeState.bearGo` is stage scratch, absent on a resume.
- **Documentary view.** No marks, so none are said; the new spoken ways are built only outside it.

## Left open

- **The HOME ring beside the out-of-reach ring at a lake mouth.** While a lake bear warns, the HOME mark (now shown at
  once, and leading into the site) points past the bear beside the out-of-reach ring. Read aloud it is now left out; on
  screen it is the first-timer round's choice (it hides HOME only while the go mark shows). For the owner.
- **A held "leap here" off screen.** For up to 1.6 s after the launch spot leaves the screen, the held mark keeps the
  words "leap here" on an edge arrow instead of "falls · leap". Harmless; left.
- **`litterLines` turns every card** to its second line when all share one, even the card for which the shared line was
  the stronger. A wording choice; left.
- **The keyboard-and-voice write-up's own open items** (keys never spoken, the death screen's order, the egg's flow arrow
  against the chip) stand.
