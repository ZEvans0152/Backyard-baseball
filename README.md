# ⚾ Sandlot Sluggers

A **3D** backyard baseball game inspired by the classics — draft the
neighborhood kids, step up to the plate, and play ball! Vanilla JavaScript +
WebGL (Three.js is vendored into the repo): **no build step, no server, no
assets to download** — everything from the sound effects to the announcer's
voice is generated in the browser.

![Batting view](screenshots/batting.png)
![Field view](screenshots/field.png)
![Pitching view](screenshots/pitching.png)

## How to run

Just open `index.html` in any modern browser. That's it.

Or serve it locally if you prefer:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## How to play

1. **Pick your innings** (3 / 6 / 9), difficulty (**Rookie** is forgiving,
   **All-Star** is honest), then choose **QUICK GAME** or **SEASON MODE**.
2. **Schoolyard draft** — pick 9 from **30 original neighborhood kids**, each
   with six stats (Power, Contact, Speed, Arm, Pitching, Fielding) and their
   own personality. Positions and the batting order are set automatically.
3. **Season mode** — a 6-game schedule against two rival squads (the Crushers
   and the Rocket Pops) plus a **championship game** against the tougher one.
   Standings, schedule, and full batting stats (AB/H/HR/RBI/R/SB/AVG) are
   tracked for every kid and saved in your browser between visits. Each
   batter gets a walk-up call with their own theme jingle and live stat line.
4. **Batting** (you're the away team, so you hit first):
   - **Aim your swing with the mouse** — the ring in the zone is where your
     bat is going. Swing under the ball to lift it, over it to chop grounders.
   - Press <kbd>SPACE</kbd> (or click) to swing. **Timing and location both
     matter**: early pulls the ball, late goes the other way; catch it on the
     ring's center for loud contact.
   - Hold <kbd>SHIFT</kbd> for a **power swing** — more pop, smaller windows.
   - Press <kbd>B</kbd> to square up a **bunt** — huge contact window, soft
     tap in front of the plate.
4. **Set your lineup** — before every game you pick the **batting order**
   (▲▼ to shuffle) and tap the ⚾ to choose your **starting pitcher**. In
   season mode it's saved, and you can retool any time from the hub.
5. **Pitching**:
   - Aim anywhere (in or out of the zone) with the mouse.
   - Choose your pitch with <kbd>1</kbd> Fastball, <kbd>2</kbd> Curveball,
     <kbd>3</kbd> Screwball, <kbd>4</kbd> Changeup, then click to throw —
     each pitch has its own delivery (over-the-top heat, loopy curve windup,
     the changeup's hesitation, windmills for the specials).
   - Every pitch shows on the **radar gun** ("58 MPH — CURVEBALL") and leaves
     a color-coded **trail** on its way to the plate. Velocity, movement, and
     control all come from your pitcher's stats — and from fatigue: the
     arm-strength bar drains as the game goes on.
6. **Fielding — you make the throw**: when your fielder gathers a ball with
   runners moving, time freezes and the throw menu pops up. Press
   <kbd>1</kbd>–<kbd>4</kbd> to fire to first/second/third/home. Green means
   an out is on; "close..." means it's a gamble; weak arms can airmail it
   into the rose bushes. Force plays at second turn two automatically when
   the relay beats the batter. Dawdle and your fielder makes the safe throw.
7. **Base stealing** — with a runner on and the pitcher in his windup, press
   <kbd>S</kbd> to send the lead runner. Success depends on the runner's speed
   against the catcher's arm. The other team's speedsters will try it on you too.
8. **Mojo meter** — big plays (hits, runs, strikeouts, double plays, caught
   stealings) fill it. When it's full, press <kbd>E</kbd>:
   - **On the mound** it opens the special-pitch menu:
     <kbd>1</kbd> **Fireball** (blazing heat with a flame trail),
     <kbd>2</kbd> **Crazy Ball** (weaves an S on the way in, rainbow glow),
     <kbd>3</kbd> **Slo-Mo Floater** (an absurd rainbow-arc lob that messes
     with everyone's timing). One meter = one special pitch.
   - **At the plate** it cycles special swings, active for the whole at-bat:
     **Mega Blast** (huge window, huge power), **Eagle Eye** (the pitch comes
     in like it's underwater), **Crazy Bunt** (nearly impossible to miss, and
     half the time the defense trips over itself).

## The fun and funny bits

- **Big-headed 3D kids** with faces (eyes, smiles, hair under the cap), necks,
  hands, fielding gloves, cleats and sock stripes — plus swing animations,
  leg-pumping sprints, full pitching deliveries, and home-run celebration hops.
- **Cutscene moments**: a tracking-camera walk-up for every batter with a
  "NOW BATTING" card and personal jingle, a head-hanging trudge after a
  strikeout, and bat flips + fireworks + confetti + a chase cam on homers.
- **A two-man announcer booth** (browser speech synthesis — toggle on the
  menu): Skip calls the action low and steady, Scooter squeaks the color
  commentary, and the big calls — homers, strikeouts, walk-ups — cut in
  over the chatter.
- **Errors**: low-fielding kids drop fly balls and airmail throws into the
  rose bushes. The scorekeeper (it's a dog) marks an E.
- **The squirrel**: every so often a squirrel steals a ball hit to the
  outfield and everybody takes an extra base. That's just backyard rules.
- **Home-run chase cam**, screen shake, confetti, and a wooden fence with a
  yellow rail standing between you and the neighbors' windows.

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
  the outfield are real gaps. The whole infield moves on contact: someone
  covers first on every grounder (the pitcher, if the first baseman fields
  it), the pivot man takes second on double plays, and on outfield hits the
  cutoff man goes out while the corners cover their bags.
- **The wall is real**: balls that don't clear the fence bounce off it and
  carom back into play — line drives smack off the boards with a thud.
- **Player identity matters**: a rocket-armed right fielder changes what's a
  double; a speedster turns singles into doubles; your ace's curveball breaks
  more than the neighborhood kid you stuck on the mound.
- **Synthesized audio**: bat cracks scale with contact quality, mitt pops,
  crowd cheers, and sad trombones — all generated with WebAudio, no files.

## Project layout

```
index.html         page + menu/draft/game-over overlays
css/style.css      overlay styling
js/lib/three.min.js  Three.js r128 (vendored, MIT)
js/data.js         kid roster, field geometry, constants
js/physics.js      ball flight integrator (drag, bounces, fence checks)
js/game.js         state machine, batting/pitching models, play resolution
js/render3d.js     3D renderer (field, cartoon kids, cameras, squirrel)
js/render.js       2D fallback renderer + shared HUD / play-animation math
js/audio.js        WebAudio sound synthesis + speech-synthesis announcer
js/commentary.js   play-by-play lines
js/ui.js           DOM overlays (menu, draft, game over)
js/main.js         renderer selection, game loop, input
```

If WebGL isn't available, the game automatically falls back to the original
2D canvas renderer — same rules, same physics.
