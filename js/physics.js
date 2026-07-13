/* Ball flight physics: gravity, quadratic air drag, bounces and rolling friction.
 * Units: feet, seconds. World frame: home plate at origin, +y toward CF, +x toward RF, z = height. */
var BYB = window.BYB || (window.BYB = {});

BYB.PHYS = (function () {
  var G = 32.174;          // gravity ft/s^2
  var DRAG = 0.0019;       // quadratic drag coeff (per ft) — tuned near a real baseball
  var BOUNCE_Z = 0.42;     // vertical restitution off backyard grass
  var BOUNCE_XY = 0.72;    // horizontal energy kept per bounce
  var ROLL_DECEL = 11;     // rolling friction ft/s^2
  var DT = 1 / 240;

  function step(b, dt) {
    var v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
    var d = DRAG * v;
    b.vx -= d * b.vx * dt;
    b.vy -= d * b.vy * dt;
    b.vz -= (d * b.vz + G) * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    if (b.z <= 0 && b.vz < 0) {
      b.z = 0;
      b.bounces = (b.bounces || 0) + 1;
      b.vz = -b.vz * BOUNCE_Z;
      b.vx *= BOUNCE_XY;
      b.vy *= BOUNCE_XY;
      if (b.vz < 3) { b.vz = 0; b.rolling = true; }
    }
    if (b.rolling) {
      var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (sp > 0) {
        var ns = Math.max(0, sp - ROLL_DECEL * dt);
        b.vx *= ns / sp;
        b.vy *= ns / sp;
        if (ns === 0) b.stopped = true;
      } else b.stopped = true;
    }
  }

  /* Create a batted ball from exit velocity (mph), launch angle (deg, up),
   * and spray angle (deg, 0 = straight to CF, negative = LF side). */
  function battedBall(evMph, launchDeg, sprayDeg) {
    var v = evMph * 1.46667; // mph -> ft/s
    var la = launchDeg * Math.PI / 180;
    var sa = sprayDeg * Math.PI / 180;
    var vH = v * Math.cos(la);
    return {
      x: 0, y: 1.5, z: 2.8,
      vx: vH * Math.sin(sa),
      vy: vH * Math.cos(sa),
      vz: v * Math.sin(la),
      bounces: 0, rolling: false, stopped: false,
      launch: launchDeg, ev: evMph, spray: sprayDeg,
    };
  }

  /* Simulate a copy of the ball forward; returns key moments:
   *  land  {t,x,y}   — first ground touch (null if starts rolling immediately)
   *  fence {t}       — crossed the fence in the air (home run)
   *  path  [{t,x,y,z}] sampled every ~40ms for AI lookups */
  function project(ball, fenceAt) {
    var b = {}, k;
    for (k in ball) b[k] = ball[k];
    var out = { land: null, fence: null, path: [] };
    var t = 0, sampleT = 0;
    while (t < 12 && !b.stopped) {
      step(b, DT);
      t += DT;
      if (t >= sampleT) {
        out.path.push({ t: t, x: b.x, y: b.y, z: b.z });
        sampleT += 0.04;
      }
      if (!out.land && b.bounces > 0) out.land = { t: t, x: b.x, y: b.y };
      if (fenceAt) {
        var dist = Math.sqrt(b.x * b.x + b.y * b.y);
        var fd = fenceAt(b.x, b.y);
        if (dist >= fd) {
          // Clears the wall in the air: home run
          if (!out.land && b.z > BYB.FIELD.fenceHeight) { out.fence = { t: t }; break; }
          // Otherwise it's off the wall (or rolled into it): reflect the outward
          // velocity component and pin the ball just inside the fence
          var nx = b.x / dist, ny = b.y / dist;
          var vr = b.vx * nx + b.vy * ny;
          if (vr > 0) {
            b.vx -= 1.55 * vr * nx;
            b.vy -= 1.55 * vr * ny;
            if (!out.wall) out.wall = { t: t };
          }
          b.x = nx * (fd - 0.6);
          b.y = ny * (fd - 0.6);
        }
      }
    }
    out.rest = { t: t, x: b.x, y: b.y };
    return out;
  }

  /* Fence distance in the direction of (x,y): interpolates line -> center. */
  function fenceAt(x, y) {
    var F = BYB.FIELD;
    var ang = Math.abs(Math.atan2(x, Math.max(1e-6, y)));   // 0 at CF, pi/4 at lines
    var t = BYB.clamp(ang / (Math.PI / 4), 0, 1);
    return F.fenceDist + (F.fenceDistLine - F.fenceDist) * t;
  }

  return { step: step, battedBall: battedBall, project: project, fenceAt: fenceAt, DT: DT };
})();
