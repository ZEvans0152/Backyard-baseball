# ⚾ Sandlot Sluggers

A backyard baseball game inspired by the classics — draft the neighborhood kids,
step up to the plate, and play ball! Pure HTML5 canvas + vanilla JavaScript:
**no build step, no dependencies, no assets to download.**

![Batting view](screenshots/batting.png)
![Field view](screenshots/field.png)

## How to run

Just open `index.html` in any modern browser. That's it.

Or serve it locally if you prefer:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## How to play

1. **Pick your innings** (3 / 6 / 9) and hit **PLAY BALL!**
2. **Schoolyard draft** — you and the rival captain alternate picks from 18
   original neighborhood kids, each with six stats (Power, Contact, Speed,
   Arm, Pitching, Fielding) and their own personality. Positions and the
   batting order are set automatically from your picks.
3. **Batting** (you're the away team, so you hit first):
   - Watch the pitch come in and press <kbd>SPACE</kbd> (or click) to swing.
   - **Timing is everything**: swing early and you'll pull the ball, late and
     it goes the other way. Perfect timing = loud contact.
   - Hold <kbd>SHIFT</kbd> before swinging for a **power swing** — more pop,
     much smaller timing window.
4. **Pitching**:
   - Aim anywhere (in or out of the zone) with the mouse.
   - Choose your pitch with <kbd>1</kbd> Fastball, <kbd>2</kbd> Curveball,
     <kbd>3</kbd> Changeup, then click to throw.
   - Your pitcher **tires out** over the game — the arm-strength bar shows it.
     Tired pitchers lose velocity and location.
5. **Mojo meter** — big plays (hits, runs, strikeouts, double plays) fill it.
   When it's full, press <kbd>E</kbd> to arm:
   - **Mega Swing** at the plate: huge timing window and serious exit velocity.
   - **Inferno Pitch** on the mound: an extra-hot fastball with late break.

## What makes it "more realistic"

The arcade feel hides a real physics and baseball-logic sim underneath:

- **Batted-ball physics**: every ball in play is integrated with gravity and
  quadratic air drag (tuned to a real baseball's drag profile), plus bounces
  with energy loss and rolling friction. Exit velocity, launch angle, and
  spray angle come from your timing, the pitch location, and batter stats.
- **Little-League field geometry**: 46 ft mound, 60 ft base paths, ~165–195 ft
  fences — real backyard dimensions, so the physics produces believable
  outcomes (a 75 mph exit velo at 28° really does clear the fence).
- **Full rules engine**: balls/strikes/fouls, walks (with forced runners),
  strikeouts, force outs, 6-4-3 double plays, fielder's choice, infield
  singles, extra-base hits decided by a real race between runner speed and
  the fielder's retrieve-and-relay time, sacrifice flies with tag-ups,
  walk-offs, extra innings, and a 12-run mercy rule.
- **Fielding AI**: each fielder computes whether they can intercept the ball's
  simulated flight path given their range, reaction time, and speed — gaps in
  the outfield are real gaps.
- **Player identity matters**: a rocket-armed right fielder changes what's a
  double; a speedster turns singles into doubles; your ace's curveball breaks
  more than the neighborhood kid you stuck on the mound.
- **Synthesized audio**: bat cracks scale with contact quality, mitt pops,
  crowd cheers, and sad trombones — all generated with WebAudio, no files.

## Project layout

```
index.html         page + menu/draft/game-over overlays
css/style.css      overlay styling
js/data.js         kid roster, field geometry, constants
js/physics.js      ball flight integrator (drag, bounces, fence checks)
js/game.js         state machine, batting/pitching models, play resolution
js/render.js       canvas renderer (batting view, field view, HUD, FX)
js/audio.js        WebAudio sound synthesis
js/commentary.js   play-by-play lines
js/ui.js           DOM overlays (menu, draft, game over)
js/main.js         game loop + input
```
