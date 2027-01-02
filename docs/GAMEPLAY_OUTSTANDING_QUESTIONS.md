# Block Gameplay Outstanding Questions

**Status:** Living list of unresolved design and tuning decisions  
**Last updated:** 30 December 2026
**Design:** [GAMEPLAY_DESIGN.md](GAMEPLAY_DESIGN.md)  
**Implementation tracker:** [GAMEPLAY_IMPLEMENTATION_PLAN.md](GAMEPLAY_IMPLEMENTATION_PLAN.md)

None of these blocked Steps 2–4. Most are tuning values or implementation
safeguards to settle during the relevant step or through playtesting. When a
question is answered, record the decision in the design document and remove
or mark it resolved here.

## Scoring and combo state

1. Step 3 implements “current score” in `max(1000, 10% of current score)`
   as banked score only, because unbanked combo points are already lost
   when falling breaks the combo. Revisit only if playtesting suggests
   otherwise.
2. Step 3 allows later event producers to mark passive/repeated events
   `countsForMultiplier: false` and/or `extendsCombo: false`. Which events
   should use those flags still needs deciding when awards are implemented.
5. With a 3-second combo window and uncapped multiplier, how are very
   rapid repeated impact/contact events prevented from creating absurd
   multipliers without removing the intended chaos?

## Falling and respawn

6. Respawn lockout duration: Step 4 uses central `Respawn` text and a
   0.8-second lockout (`gameConfig.respawn.lockoutSeconds`) as a playtest
   default.
7. Should thrust restoration after falling become a debug option, a level
   option, or remain a fixed rule after playtesting?

## Rotations and stable landings

8. Does a 180-degree flip that lands upside down count as a rotation trick,
   a landing, or both? It is not a completed 360-degree rotation under the
   current decision.
9. If the player completes rotations, hits a block, bounces and rotates
   again before top-surface contact or a checkpoint, is that one pending
   sequence or several?
10. Does the player need to remain stable until input is released?
11. Can a side landing score if the slab then tips onto its top or bottom?
12. Does sliding while stable count as a stable landing?
13. Are landings on slippery or bouncy blocks worth more?
14. Is the stable-landing award separate from face-contact points, or does
    landing on a new face produce both?

## Faces and final breakdown

15. Are face values defined globally, per block type, or per level?
16. What is the all-six-faces completion value?
17. Do live face-contact values use the same 100/250/1000 defaults as the
    final breakdown?
18. Which future block types, indicated by colour, should participate in
    six-face scoring beyond normal blocks? To be decided when those types
    are introduced.

## Checkpoints and level modes

19. What point coefficients convert checkpoint centre-separation magnitude
    and overall-speed magnitude into bonuses?
20. Are checkpoints gates with a defined plane/direction, volumes that can
    be entered from any direction, or beacons above blocks?
21. Does a visited checkpoint disappear completely or remain as a faint
    marker for navigation/respawn?
22. How clearly should the final checkpoint warn that entering it early ends
    the attempt?
23. Does an ordinary checkpoint update respawn even if crossed backwards or
    from an unusual direction? Current decision is every checkpoint updates
    respawn, but trigger-volume direction rules still need defining.
24. In trick levels, are checkpoints present as scoring gates or respawn
    points even though there is no finish?
25. In trick levels, does reaching an optional target add time or points?
26. Is there a target score or medal thresholds, in addition to per-level
    records?

## Impacts

27. Is impact severity based mainly on normal closing speed, applied
    impulse, overall speed change, or a combination?
28. Does a glancing impact score differently from a head-on impact?
29. Exact impact measure, threshold series and unbounded formula. These are
    debug tuning values and implementation choices for now, ensuring normal
    landings do not trigger impact scoring.
30. How is repeated short-drop impact farming limited if awards are
    uncapped? Minimum thresholds, normal-landing exclusion and event
    aggregation are the first protections.

## Records

31. Are records synchronised later, or remain local only? Local storage is
    the initial decision; no backend is assumed.
32. Old-version records are marked `(old version)` in red (settled
    19 Dec 2026).
33. Negative-score records or a worst-score achievement are deferred to
    later.

## Debug tools

34. Exact replacement debug telemetry, to be decided per implementation
    step.
35. Exact debug layout if controls and telemetry are split into separate
    areas.
36. Minimum FPS removed from the performance section (Step 10).
37. Whether to restore, fix or permanently remove the hidden Historic FPS
    graph after re-examining its usefulness.

## Already settled, for reference

- Pending rotations count as one combo action for the sequence in records,
  even though each spin adds increasing score.
- Trick-level timer expiry loses active unbanked combo points.
- Best combo points means the multiplied amount actually banked; highest
  multiplier means the highest banked multiplier.

## Title screen, audio and performance

38. Title/front end: implemented and released in v0.3 (27 Dec 2026).
    Advert remains a future possibility on the title screen, with no
    space reserved or implementation yet.
39. Audio: which acid track, loop/edit points, file size/format, autoplay
    unlock on first input, volume/mute controls, and which 808/909 hits map
    to which game events (combo banked/lost, checkpoint, impact, fall)?
40. Performance: investigate possible memory leak / frame-rate dips after
    leaving the game running; measure heap, Ammo allocations and DOM growth
    over a long run before fixing. Level load/unload disposal landed
    24 Dec 2026, which removes one compounding leak path, but the long-run
    stutter itself is not yet investigated or claimed fixed.

41. Front end: see docs/FRONTEND_IMPLEMENTATION_PLAN.md. Decisions recorded
    24 Dec 2026 (§10): First Steps is E1 (not a tutorial); E1 open, M1 after
    all Easy, H1 after all Medium; level-select preview with SELECT greyed
    out when locked, SELECT returning to main menu; compositional completion
    criteria instead of a level type (tutorial goal+event/sequence with no
    timer, normal goal within time plus optional criteria, trick minimum
    score/no goal/within time; all criteria must be met to unlock the next
    level or register a high score); game over Retry/Main Menu and possibly Save
    Replay later; Options largely placeholder; keyboard menus, gamepad
    later; attract after 30s idle on title only; advert still a future
    possibility. Still open: number of future placeholder slots, and
    completion-criteria semantics (goal-before-criteria run ordering, trick
    completion timing, score compared, combo-count meaning, required-event
    sequences after falls). Front end, E2 and progression released in
    v0.3 (27 Dec 2026); next direction is new block types and levels
    (see LEVELS_AND_BLOCKS.md).
42. Tuning: combo can run the whole of First Steps (feels good, especially
    edge landing at the end of a big combo), but thrusting through the
    whole level seems possibly wrong. First step taken 27 Dec 2026:
    impulse thrust (velocity toggle retained) with a 16-point activation
    cost (six taps from full), no engagement
    below one activation, air regen 10/sec and contact regen 25/sec
    (playtest defaults, debug-tunable). Bill preferred impulse feel on
    28 Dec 2026 and asked for extra taps for six-face combos; verdict on
    the six-tap default pending. Many E1/E2 blocks
    currently do nothing; contact regen is intended to make landing
    matter, with new block types/levels next. Still needs more level
    variation and feature-by-feature tutorials before final tuning.

## Post-v0.4 ideas under discussion (30 December 2026)

The following are proposals and open questions from Bill and Muse after the
v0.4 release. None is settled or implemented yet, except item 45 (player-centred
HUD, implemented 30 December 2026). `docs/POST_V04_IMPLEMENTATION_PLAN.md`
turns items 43–47 into an ordered implementation plan; Bill clarified
decisions D1–D8 later on 30 December 2026 (all decided except D3, existing
players). The decisions are recorded in the plan; the summaries below are
the original discussion. Bill's current loose plan is
to build out more levels and block types, with more tutorials in parallel;
explanations of combos, rotations, edge landings and the post-level screens
would largely be taught through those tutorials.

43. Tutorial high scores and mandatory tutorials: Bill is leaning towards
    hiding/not registering tutorial high scores until all current tutorials
    have been completed, rather than revealing them after each tutorial's
    first completion. His reasoning: the post-level screens have not been
    explained yet, the temptation to replay a tutorial for score immediately
    after completing it may pull the player away from the remaining lessons,
    and no records are precious while the game is still in development. He is
    also considering making the tutorials mandatory. This would reverse the
    24 December decisions recorded in item 41 (E1 open, tutorials skippable),
    so it needs an explicit decision before implementation. DECIDED
    30 December 2026 (plan D1/D2): yes, mandatory — every T level is a
    mandatory core tutorial and a new player must complete all of them
    before E1 unlocks. Existing players (plan D3) still open: Bill has
    shared the game with a few friends, possibly the development build by
    mistake, and is weighing resetting progress on every master deploy
    (keeping debug/testing unlock options) against leaving it as is.
    - Muse's suggested form, if adopted: "soft-mandatory" core tutorials. A
      new player starts with T1 selected and E1 stays locked until the core
      tutorials are complete, but the menu, options and level-select previews
      remain reachable and tutorials can be replayed for practice. Tutorial
      completion screens stay simple (no breakdown/record table, no records
      registered) until the set is complete; finishing the last one announces
      that high scores are unlocked, after which tutorial replays show the
      full post-level screens and level select shows their records.
    - Open: which tutorials count as the mandatory "core" set as more are
      added? Muse's suggestion is that only foundational tutorials gate E1,
      later mechanic tutorials gate the first level that needs that mechanic,
      and once high scores are unlocked the unlock latches rather than
      re-locking when a new tutorial is added. Also open: what happens to a
      player stuck on a tutorial, or returning on a new browser with no saved
      progress? Options → Testing Unlock all remains the development bypass.
44. Timed tutorial challenge mode: Bill's idea is that once tutorial high
    scores are unlocked, the tutorials also gain a timer, to prevent score
    farming (currently possible because tutorials have no timer and no fall
    penalty, so impacts/rotations can be repeated before finishing). Muse's
    framing: learning mode (no timer, no fall penalty, no records) versus
    challenge mode (timer, full post-level screens, records), announced at
    unlock so the change reads as a new mode. A timer bounds farming rather
    than eliminating it, so duration and the 500-points-per-second time bonus
    need calibrating together; Muse suggested starting around 30 seconds for
    T1/T2 as a playtest default. DECIDED 30 December 2026 (plan D4): yes to
    both — challenge mode restores the normal fall penalty and relaxed
    learning/practice remains selectable after unlocking.
45. Player-centred HUD: implemented as a prototype 30 December 2026 at
    Bill's direction. The top HUD (session score / level / time left) is
    gone; session score sits under the left end of the thrust bar and
    remaining time under the right end (swapped later that day so a red
    bar is not misread as the time), in a slightly smaller font than the
    combo/rotations text, alongside the existing combo display (left),
    rotations display (right), thrust meter and trick notifications
    (below). Time is white, scaling to red over the last
    `gameConfig.hud.timeWarningSeconds` (15s playtest default). Per-level
    `hudElements` switches (thrust/combo/rotations/notifications/time/
    score, default all on, resolved into `gameState.hudElements`) let
    elements arrive gradually through the tutorials; T1/T2 show only the
    thrust meter. Still open: Bill's mobile playtest verdict on placement
    and readability, whether score changes should animate, and abbreviating
    large scores (23K) — Bill's thought for later, full numbers for now.
46. Next level from the completion screen: IMPLEMENTED 30 December 2026
    (plan Step 1, badge DEV · 30 Dec 17:04 · v0.4); Bill's playtest
    verdict pending. Bill was considering loading the
    next level directly from the completion screen instead of returning to
    the main menu and pressing PLAY. DECIDED 30 December 2026 (plan D5) for
    a first implementation, to be fleshed out in playtesting: Next Level
    (only when unlocked) / Replay / Main Menu, "next" in catalogue order
    across categories. Original open points: button set on the final screen
    (Next Level / Replay / Main Menu?), what "next" means at catalogue and
    difficulty boundaries (last tutorial → E1, last Easy → M1, final level),
    behaviour when the next level is still locked because completion criteria
    were not all met, whether the next level's intro screens and loading
    cover run as normal, and input guards so a held THRUST/Enter cannot click
    through into the next level.
47. Tutorial curriculum (Bill's loose plan, 30 December 2026; order
    DECIDED later that day, plan D6: goal placement → checkpoints → face
    touching → combos → rotations → edge landings, because combos link
    tricks together so tricks come first; "edge touching" was a typo for
    face touching; block types are introduced in the E/M/H levels proper,
    not tutorials — plan D2/D8, including cleaning slippery/bouncy out of
    E3 until they are introduced, and E4 probably renamed "Moving
    blocks"; checkpoint angular-momentum scoring DECIDED, plan D7, to be
    implemented with the checkpoint tutorial): after T1
    Thrusting Across and T2 Thrusting Up, the next tutorials might be, in
    Bill's initial order:
    - Goal rotation and placement scoring: just a start stand and an end
      block very close together, teaching the stationary-inside-the-edges
      completion rule and the goal centre/alignment bonuses.
    - Checkpoint scoring: start, end and three or four other blocks that are
      all checkpoints. Bill also floated awarding checkpoint score based on
      angular momentum; scoring at the time was base + centre separation +
      overall speed (since changed, 2 Jan 2027, to height + speed + spin
      with no base), so an angular-momentum term would be a new mechanic, not just a
      tutorial for the existing one.
    - Edge touching explained. Terminology to settle: the current scoring
      system has face touches (top/side/underneath, all-six-faces bonus), not
      literal edge touches, so this may mean face touching.
    - Combos explained (the per-level spawnDrop setting can stage the opening
      impact for this).
    - Rotations explained, and their relation to combos.
    - Edge landings explained. Bill is not sure the current detection is
      100% right, so detection/tuning verification may need to come before or
      alongside teaching it.
    - Then a tutorial for each block type.
    Muse's ordering note: combos are the umbrella system that checkpoint,
    face-touch, rotation and edge-landing points feed into, so teaching
    combos before those categories may read better than Bill's initial order;
    and block-type tutorials (slippery/bouncy already in E3, moving in E4)
    may need to sit just before the first level that uses the type rather
    than after every scoring tutorial, especially if any tutorials become
    mandatory (item 43). Each tutorial also needs a completion criterion
    based on performing the taught event, not only reaching the goal.

48. Interaction-driven moving blocks (Bill, 31 December 2026): blocks
    that move only when the player interacts with them — e.g. a block
    rotating on a horizontal axis based on the player's
    contact/weight/impact, unlike E4's self-moving sliders/spinner.
    Idea only, not designed or scheduled; recorded in
    `docs/POST_V04_IMPLEMENTATION_PLAN.md` (parallel track) with the
    open design questions.

49. Keyboard mapping for menus (Bill, 31 December 2026): revisit
    keyboard mapping for the new vertical-stack menus later,
    including a keyboard mapping on the level select screen.
    Recorded in `docs/POST_V04_IMPLEMENTATION_PLAN.md` (Later).
