/* Game engine: state machine, pitching/batting mechanics, fielding & baserunning resolution. */
var BYB = window.BYB || (window.BYB = {});

BYB.Game = function (playerKids, cpuKids, innings, opts) {
  var F = BYB.FIELD, Z = BYB.ZONE, P = BYB.PHYS;
  var g = this;
  opts = opts || {};

  g.innings = innings || 3;
  g.inning = 1;
  g.half = "top";               // player (away) bats top; CPU (home) bats bottom
  g.outs = 0; g.balls = 0; g.strikes = 0;
  g.bases = [null, null, null]; // runners on 1B/2B/3B
  g.teams = [
    { name: opts.awayName || "Sluggers", kids: playerKids, human: true,  lineup: 0, runs: [], hits: 0, homers: 0, ks: 0 },
    { name: opts.homeName || "Crushers", kids: cpuKids,    human: false, lineup: 0, runs: [], hits: 0, homers: 0, ks: 0 },
  ];
  g.stats = {};                 // per-kid box score for this game (keyed by name)
  g.teams[0].posMap = assignPositions(playerKids, opts.pitcherName);
  g.teams[1].posMap = assignPositions(cpuKids);
  g.fatigue = [0, 0];           // pitcher fatigue per team

  g.state = "banner";           // pitchAim | delivery | windup | pitch | live | banner | over
  g.view = "bat";
  g.mojo = 0; g.mojoArmed = false;
  g.specialSel = "fireball";    // which special pitch is queued when mojo is armed
  g.batSpecialSel = null;       // batter special picked with E ("mega" | "eagle" | "bunt")
  g.batSpecialActive = null;    // consumed special, lasts the rest of the at-bat
  g.deliveryT = 0; g.windupTotal = 1;
  g.comment = ""; g.commentT = 0;
  g.banner = null; g.bannerQ = [];
  g.pitchSel = "fastball";
  g.aim = { x: 0, z: 2.4 };
  g.batCursor = { x: 0, z: 2.4 };   // where the batter is swinging (mouse-aimed)
  g.buntStance = false;             // B toggles a bunt
  g.powerHeld = false;
  g.paStarted = false;              // triggers the walk-up when a new batter steps in
  g.walkup = null; g.slumpT = 0; g.slumpKid = null;
  g.shake = 0; g.fx = [];
  g.pitch = null; g.play = null; g.swing = null;
  g.lastPitchInfo = "";

  // ---------- helpers ----------
  function battingTeam() { return g.half === "top" ? g.teams[0] : g.teams[1]; }
  function fieldingTeam() { return g.half === "top" ? g.teams[1] : g.teams[0]; }
  function batter() { var t = battingTeam(); return t.kids[t.lineup % 9]; }
  function pitcher() { var t = fieldingTeam(); return t.kids[t.posMap.P]; }
  function fielderAt(pos) { var t = fieldingTeam(); return t.kids[t.posMap[pos]]; }
  function playerBatting() { return battingTeam().human; }
  g.battingTeam = battingTeam; g.fieldingTeam = fieldingTeam;
  g.batter = batter; g.pitcher = pitcher;
  g.playerBatting = playerBatting;

  function assignPositions(kids, pitcherName) {
    var idx = kids.map(function (_, i) { return i; });
    var map = {};
    function take(pos, score) {
      var best = -1, bs = -1e9;
      idx.forEach(function (i) {
        if (i < 0) return;
        var s = score(kids[i]);
        if (s > bs) { bs = s; best = i; }
      });
      map[pos] = best;
      idx[idx.indexOf(best)] = -1;
    }
    // manager's choice on the mound; everyone else slots in around them
    take("P", function (k) {
      if (pitcherName) return k.name === pitcherName ? 1e6 : k.pit;
      return k.pit * 2 + k.arm * 0.3;
    });
    take("C",  function (k) { return k.fld + k.arm * 0.6; });
    take("SS", function (k) { return k.fld * 1.5 + k.spd * 0.5; });
    take("CF", function (k) { return k.spd * 1.4 + k.fld; });
    take("2B", function (k) { return k.fld + k.spd * 0.4; });
    take("3B", function (k) { return k.arm + k.fld * 0.6; });
    take("1B", function (k) { return k.fld * 0.5 + k.pow * 0.2; });
    take("LF", function (k) { return k.fld + k.spd * 0.3; });
    take("RF", function (k) { return k.arm * 0.5 + k.fld * 0.5; });
    return map;
  }

  // Per-kid box score for this game (batting + pitching + baserunning)
  function statFor(kid) {
    if (!g.stats[kid.name]) {
      g.stats[kid.name] = { pa: 0, ab: 0, h: 0, d2: 0, d3: 0, hr: 0, rbi: 0, r: 0,
                            bb: 0, so: 0, sb: 0, cs: 0, po: 0, pk: 0, pbb: 0, ph: 0, pr: 0 };
    }
    return g.stats[kid.name];
  }
  g.statFor = statFor;

  function runSpd(kid) { return 13.5 + kid.spd * 1.05; }      // ft/s
  function fldSpd(kid) { return 11 + kid.fld * 0.7; }
  function armSpd(kid) { return 45 + kid.arm * 2.8; }

  // Which announcer takes the line, and which calls interrupt mid-sentence
  var COLOR_GUY = { foul: 1, error: 1, squirrel: 1, single: 1, walk: 1,
                    stealBad: 1, wallBall: 1, basesLoaded: 1, fullCount: 1 };
  var BIG_CALL = { homer: 1, homerDeep: 1, walkup: 1, walkupClutch: 1,
                   strikeout: 1, doubleplay: 1, triple: 1, sacfly: 1 };
  function say(key, ctx) {
    g.comment = BYB.say(key, ctx || { B: batter().nick, P: pitcher().nick });
    g.commentT = 5;
    BYB.SFX.speak(g.comment, COLOR_GUY[key] ? 1 : 0, !!BIG_CALL[key]);
  }

  function pushBanner(text, dur, sub) {
    g.bannerQ.push({ text: text, dur: dur || 1.4, sub: sub || "" });
  }

  function addMojo(v) {
    // Mojo is the human player's meter regardless of which side is up
    g.mojo = BYB.clamp(g.mojo + v, 0, 1);
  }

  // ---------- flow ----------
  g.start = function () {
    g.teams[0].runs.push(0);
    pushBanner("TOP 1", 1.5, g.teams[0].name + " batting — " + batter().nick + " leads off!");
    g.state = "banner";
  };

  function currentRuns(t) { return t.runs.reduce(function (a, b) { return a + b; }, 0); }
  g.score = function (ti) { return currentRuns(g.teams[ti]); };

  function scoreRun(n) {
    var t = battingTeam();
    t.runs[t.runs.length - 1] += n;
  }

  function nextPitch() {
    g.pitch = null; g.swing = null; g.play = null;
    g.view = "bat";
    // New batter? Walk-up moment first: name call, jingle, camera on the kid.
    if (!g.paStarted) {
      g.paStarted = true;
      g.walkup = { t: 0, dur: 1.9, kid: batter() };
      g.state = "walkup";
      var clutch = g.inning >= g.innings && (g.outs === 2 || Math.abs(g.score(0) - g.score(1)) <= 1);
      say(clutch ? "walkupClutch" : "walkup", { B: batter().nick });
      BYB.SFX.jingle(batter().name);
      return;
    }
    // situational color commentary
    if (g.bases[0] && g.bases[1] && g.bases[2] && Math.random() < 0.6) say("basesLoaded", {});
    else if (g.balls === 3 && g.strikes === 2) say("fullCount", {});
    if (playerBatting()) {
      g.state = "windup";
      g.windupT = BYB.rand(0.9, 1.7);
      g.windupTotal = g.windupT;
      // CPU picks its pitch now so the wind-up animation matches
      var types = ["fastball", "fastball", "curveball", "screwball", "changeup"];
      if (g.strikes === 2) types = ["curveball", "changeup", "screwball", "curveball"];
      if (g.balls >= 2) types = ["fastball", "fastball", "fastball", "changeup"];
      g.cpuPitchType = BYB.pick(types);
      g.windupType = g.cpuPitchType;
    } else {
      g.state = "pitchAim";
      // CPU baserunners get itchy feet
      var lead = leadStealer();
      if (lead && lead.runner.spd >= 6 && Math.random() < 0.10) {
        g.cpuStealT = BYB.rand(1.2, 3.5);
      } else g.cpuStealT = 0;
    }
  }
  g.nextPitch = nextPitch;

  // ---------- base stealing ----------
  function leadStealer() {
    // lead runner with an open base ahead (no stealing home)
    if (g.bases[1] && !g.bases[2]) return { runner: g.bases[1], from: 2 };
    if (g.bases[0] && !g.bases[1]) return { runner: g.bases[0], from: 1 };
    return null;
  }
  g.canSteal = function () {
    return g.state === "windup" && playerBatting() && !!leadStealer();
  };

  function resolveSteal(lead) {
    var r = lead.runner, from = lead.from;
    var catcher = fielderAt("C");
    var prob = BYB.clamp(0.5 + r.spd * 0.05 - catcher.arm * 0.05, 0.08, 0.95);
    var stealingTeamIsHuman = battingTeam().human;
    if (Math.random() < prob) {
      g.bases[from] = r;
      g.bases[from - 1] = null;
      statFor(r).sb++;
      say("stealGood", { F: r.nick });
      pushBanner("STOLEN BASE!", 1.4, r.nick + " swipes " + (from === 1 ? "second" : "third"));
      if (stealingTeamIsHuman) { addMojo(0.12); BYB.SFX.cheer(false); }
    } else {
      g.bases[from - 1] = null;
      g.outs++;
      statFor(r).cs++;
      say("stealBad", { F: r.nick });
      pushBanner("CAUGHT STEALING!", 1.4, catcher.nick + " guns down " + r.nick);
      if (!stealingTeamIsHuman) { addMojo(0.15); BYB.SFX.cheer(false); }
      else BYB.SFX.groan();
      if (g.outs >= 3) { endHalfInning(); return; }
    }
    g.state = "banner";
  }

  g.attemptSteal = function () {
    if (!g.canSteal()) return;
    resolveSteal(leadStealer());
  };

  function nextBatter() {
    battingTeam().lineup++;
    g.balls = 0; g.strikes = 0;
    g.batSpecialActive = null;
    g.batSpecialSel = null;
    g.buntStance = false;
    g.paStarted = false;
  }

  function endHalfInning() {
    say("inning", {});
    g.bases = [null, null, null];
    g.outs = 0; g.balls = 0; g.strikes = 0;
    g.paStarted = false;
    var home = g.teams[1], away = g.teams[0];
    if (g.half === "top") {
      // Home team skips its last at-bat if already ahead
      if (g.inning >= g.innings && currentRuns(home) > currentRuns(away)) return endGame();
      g.half = "bot";
      home.runs.push(0);
      pushBanner("BOTTOM " + g.inning, 1.6, home.name + " batting — you're pitching!");
    } else {
      var diff = currentRuns(home) - currentRuns(away);
      if (g.inning >= g.innings && diff !== 0) return endGame();
      if (Math.abs(diff) >= 12 && g.inning >= Math.min(3, g.innings)) return endGame();
      g.inning++;
      g.half = "top";
      away.runs.push(0);
      var label = g.inning > g.innings ? "EXTRA INNINGS — TOP " + g.inning : "TOP " + g.inning;
      pushBanner(label, 1.6, away.name + " batting!");
    }
    g.state = "banner";
  }

  function endGame() {
    g.state = "over";
    g.over = true;
  }

  function checkWalkoff() {
    if (g.half === "bot" && g.inning >= g.innings &&
        currentRuns(g.teams[1]) > currentRuns(g.teams[0])) {
      pushBanner("WALK-OFF!", 2.2, g.teams[1].name + " win it in the last inning!");
      endGame();
      return true;
    }
    return false;
  }

  // ---------- pitching ----------
  g.selectPitch = function (key) {
    if (g.mojoArmed && g.state === "pitchAim") {
      if (key === "1") g.specialSel = "fireball";
      if (key === "2") g.specialSel = "crazyball";
      if (key === "3") g.specialSel = "floater";
      return;
    }
    if (key === "1") g.pitchSel = "fastball";
    if (key === "2") g.pitchSel = "curveball";
    if (key === "3") g.pitchSel = "screwball";
    if (key === "4") g.pitchSel = "changeup";
  };

  // E key: on the mound it opens/closes the special-pitch menu;
  // at the plate it cycles through the batter specials.
  g.armMojo = function () {
    if (g.mojo < 1) return;
    if (playerBatting()) {
      var order = [null, "mega", "eagle", "bunt"];
      g.batSpecialSel = order[(order.indexOf(g.batSpecialSel) + 1) % order.length];
      if (g.batSpecialSel) BYB.SFX.ding();
    } else if (g.state === "pitchAim") {
      g.mojoArmed = !g.mojoArmed;
      if (g.mojoArmed) { say("mojoPitch", { P: pitcher().nick }); BYB.SFX.ding(); }
    }
  };

  function makePitch(type, tx, tz, pitKid, fatigued) {
    var spec = BYB.PITCHES[type];
    var mph = (42 + pitKid.pit * 2.6) * spec.velo * (1 - 0.13 * fatigued);
    var fps = mph * 1.46667;
    var T = F.mound / fps;
    return {
      type: type, spec: spec, mph: mph, T: T, t: 0,
      x0: BYB.rand(-0.4, 0.4) - 1.2, z0: 5.2,
      tx: tx, tz: tz,
      brX: spec.breakX, brY: spec.breakY,
      zig: spec.zig || 0, arc: spec.arc || 0,
      tIdeal: T * (1 - 1.6 / F.mound),
      swung: false, judged: false,
    };
  }

  // Ball position during pitch flight (bat-view space: x lateral ft, z height ft, d dist from plate).
  // zig weaves an S through the flight; arc floats it; both land back on the target.
  g.pitchPos = function (p, t) {
    var f = BYB.clamp(t / p.T, 0, 1.05);
    var x = p.x0 + (p.tx - p.brX - p.x0) * f + p.brX * f * f
          + p.zig * Math.sin(f * Math.PI * 5);
    var z = p.z0 + (p.tz - p.brY - p.z0) * f + p.brY * f * f
          + p.arc * Math.sin(f * Math.PI);
    return { x: x, z: z, d: F.mound * (1 - f) };
  };

  // Click starts the delivery (leg kick + arm whip); the ball releases at the end.
  // The pitch type is locked at the click so the wind-up animation matches it.
  g.throwPlayerPitch = function () {
    if (g.state !== "pitchAim") return;
    g.pendingAim = { x: g.aim.x, z: g.aim.z };
    g.pendingType = g.mojoArmed ? g.specialSel : g.pitchSel;
    g.windupType = g.pendingType;
    g.deliveryTotal = BYB.PITCHES[g.pendingType].windT;
    g.deliveryT = g.deliveryTotal;
    g.state = "delivery";
  };

  function releasePlayerPitch() {
    var k = pitcher();
    var type = g.pendingType;
    if (BYB.PITCHES[type].special) {
      g.mojoArmed = false;
      g.mojo = 0;
    }
    var fat = g.fatigue[g.half === "top" ? 1 : 0];
    var miss = (0.22 + fat * 0.5) * (11 - k.pit) / 8 + BYB.PITCHES[type].wobble * 0.3;
    var tx = g.pendingAim.x + BYB.gauss() * miss;
    var tz = g.pendingAim.z + BYB.gauss() * miss;
    g.pitch = makePitch(type, tx, tz, k, fat);
    announcePitch();
    g.fatigue[g.half === "top" ? 1 : 0] += 0.012;
    g.state = "pitch";
    scheduleCpuSwing();
  }

  // HUD radar gun: "58 MPH — CURVEBALL"
  function announcePitch() {
    g.lastPitch = {
      text: Math.round(g.pitch.mph) + " MPH — " + g.pitch.spec.label,
      ttl: 3,
    };
  }

  function cpuThrowPitch() {
    var k = pitcher();
    var type = g.cpuPitchType || "fastball";
    // Aim: corners mostly; occasionally waste one
    var cx = BYB.pick([-0.55, -0.3, 0, 0.3, 0.55]);
    var cz = BYB.pick([1.8, 2.2, 2.6, 3.0]);
    if (g.strikes === 2 && Math.random() < 0.4) { cx *= 1.8; cz += BYB.rand(-0.7, 0.4); }
    var fat = g.fatigue[1 - (g.half === "top" ? 1 : 0)]; // fielding team is CPU here
    var miss = ((0.2 + fat * 0.5) * (11 - k.pit) / 8 + BYB.PITCHES[type].wobble * 0.3) * BYB.diff().cpuMiss;
    var tx = cx + BYB.gauss() * miss;
    var tz = cz + BYB.gauss() * miss;
    g.pitch = makePitch(type, tx, tz, k, fat);
    announcePitch();
    g.fatigue[g.half === "top" ? 1 : 0] += 0.012;
    g.state = "pitch";
    applyBatterSpecial();
  }

  // Lock in the batter's chosen special when the pitch comes: costs the full
  // meter and stays active for the rest of the at-bat (like the classics).
  function applyBatterSpecial() {
    if (g.batSpecialSel && g.mojo >= 1) {
      g.batSpecialActive = g.batSpecialSel;
      g.batSpecialSel = null;
      g.mojo = 0;
      say("mojoBat", { B: batter().nick });
    }
    if (g.batSpecialActive === "eagle") {
      // Eagle Eye: the ball comes in like it's underwater
      g.pitch.T *= 1.55;
      g.pitch.tIdeal = g.pitch.T * (1 - 1.6 / F.mound);
      g.pitch.eagle = true;
    }
  }

  // ---------- batting ----------
  function inZone(x, z) {
    return x >= Z.left && x <= Z.right && z >= Z.bot && z <= Z.top;
  }

  g.playerSwing = function () {
    if (g.state !== "pitch" || !playerBatting() || g.pitch.swung || g.pitch.t > g.pitch.T) return;
    doSwing(g.pitch.t, batter(), g.powerHeld, g.batSpecialActive === "mega",
            { x: g.batCursor.x, z: g.batCursor.z }, g.buntStance);
  };

  g.toggleBunt = function () {
    if (playerBatting() && (g.state === "windup" || g.state === "pitch" || g.state === "walkup")) {
      g.buntStance = !g.buntStance;
    }
  };

  function scheduleCpuSwing() {
    var p = g.pitch, b = batter();
    var crossIn = inZone(p.tx, p.tz);
    var edge = Math.max(
      Math.max(Z.left - p.tx, p.tx - Z.right, 0),
      Math.max(Z.bot - p.tz, p.tz - Z.top, 0)
    );
    var prob;
    if (crossIn) prob = 0.72 + b.con * 0.012;
    else if (edge < 0.45) prob = 0.42 - b.con * 0.015;
    else prob = 0.16 - b.con * 0.008;
    if (g.strikes === 2) prob += 0.18;
    if (Math.random() < prob) {
      var D = BYB.diff();
      var sd = (0.055 - b.con * 0.002 + (p.mph - 55) * 0.0007 + p.spec.wobble * 0.014) * D.cpuSd;
      if (p.spec.special) sd += 0.015;
      if (p.zig > 0.8) sd += 0.03;             // crazy ball is nearly unhittable
      p.cpuSwingAt = p.tIdeal + BYB.gauss() * Math.max(0.012, sd);
      p.cpuPower = b.pow >= 8 && Math.random() < 0.35;
      // where the CPU kid guesses the ball will be
      var locSd = (0.5 - b.con * 0.022) * D.cpuSd;
      p.cpuCursor = { x: p.tx + BYB.gauss() * locSd, z: p.tz + BYB.gauss() * locSd };
    }
  }

  /* The swing. Contact now has two axes, like the classics:
   *  - WHEN you swing (timing error vs the ball reaching the zone)
   *  - WHERE you swing (the swing cursor vs where the pitch actually crosses)
   * Aiming under the ball lifts it; over it chops it down. Timing pulls or
   * pushes the spray. CPU batters get a simulated cursor from their stats. */
  function doSwing(tSwing, b, powerSwing, mega, cursor, bunt) {
    var p = g.pitch;
    var D = BYB.diff();
    var human = playerBatting();
    p.swung = true;
    g.swing = { t: 0, power: powerSwing || mega };
    var tErr = tSwing - p.tIdeal;

    // Crazy Bunt special: nearly impossible to miss, chaos guaranteed
    if (human && g.batSpecialActive === "bunt") {
      var Wb = (0.042 + b.con * 0.004) * 2.5 * D.win;
      if (Math.abs(tErr) <= Wb) {
        p.result = {
          type: "contact",
          ev: BYB.rand(14, 26), la: BYB.rand(-6, 10),
          spray: BYB.rand(-32, 32), q: 0.3, chaos: true,
        };
        BYB.SFX.crack(0.2);
      } else {
        p.result = { type: "foul" };
        BYB.SFX.whiff();
      }
      return;
    }

    // --- timing window ---
    var W = (0.05 + b.con * 0.005) * (powerSwing ? 0.66 : 1) * (mega ? 1.6 : 1)
          * (bunt ? 2.0 : 1) * (human ? D.win : 1);
    if (human && g.batSpecialActive === "eagle") W *= 1.35;
    if (p.spec.special) W *= 0.85;

    // --- swing location vs actual crossing point ---
    var R = (0.55 + b.con * 0.045) * (powerSwing ? 0.82 : 1) * (mega ? 1.5 : 1)
          * (bunt ? 1.6 : 1) * (human ? D.reach : 1);
    var dx = p.tx - cursor.x, dz = p.tz - cursor.z;
    var dLoc = Math.sqrt(dx * dx + dz * dz);

    if (Math.abs(tErr) > W || dLoc > R) {
      p.result = { type: "whiff" };
      BYB.SFX.whiff();
      return;
    }

    var zin = inZone(p.tx, p.tz);
    var qTime = 1 - Math.pow(Math.abs(tErr) / W, 2);
    var qLoc = 1 - Math.pow(dLoc / R, 2);
    var q = qTime * qLoc * (zin ? 1 : 0.7);

    if (bunt) {
      // a deadened tap out in front of the plate
      p.result = {
        type: "contact",
        ev: BYB.clamp(12 + q * 18, 10, 32),
        la: BYB.rand(-6, 10),
        spray: BYB.clamp(tErr * 600 + BYB.rand(-18, 18), -38, 38),
        q: q,
      };
      BYB.SFX.crack(0.15);
      return;
    }

    var ev = 23 + b.pow * 2.5 + q * (22 + b.pow * 1.9)
           + (powerSwing ? 7 : 0) + (mega ? 15 : 0) + BYB.gauss() * 3;
    // timing pulls/pushes; aiming inside-out nudges it too
    var spray = tErr * 1000 * 0.55 + dx * 6 + BYB.gauss() * 7;
    // swing under the ball -> lift it; over the top -> chop it into the ground
    var la = 10 + dz * 17 + BYB.gauss() * 11 + (powerSwing || mega ? 6 : 0);
    la = BYB.clamp(la, -12, 60);

    if (Math.abs(spray) > 44 || la < -8 || (la > 52 && Math.random() < 0.5) ||
        (q < 0.18 && Math.random() < 0.6)) {
      p.result = { type: "foul" };
      BYB.SFX.crack(0.25);
      return;
    }
    p.result = {
      type: "contact",
      ev: BYB.clamp(ev, 16, 106),
      la: la,
      spray: BYB.clamp(spray, -43, 43),
      q: BYB.clamp(q, 0, 1),
    };
    BYB.SFX.crack(BYB.clamp(q, 0.2, 1));
  }

  // ---------- pitch resolution ----------
  function resolvePitchOutcome() {
    var p = g.pitch;
    p.judged = true;
    var B = batter().nick, Pn = pitcher().nick;
    if (p.result && p.result.type === "contact") {
      g.play = resolveContact(p.result);
      g.state = "live";
      g.view = "field";
      g.liveT = 0;
      return;
    }
    if (p.result && p.result.type === "foul") {
      if (g.strikes < 2) g.strikes++;
      say("foul", { B: B });
      afterPitchPause();
      return;
    }
    var whiffed = p.result && p.result.type === "whiff";
    var strike = whiffed || inZone(p.tx, p.tz);
    BYB.SFX.pop();
    if (strike) {
      g.strikes++;
      if (g.strikes >= 3) {
        g.outs++;
        fieldingTeam().ks++;
        var sB = statFor(batter()), sP = statFor(pitcher());
        sB.pa++; sB.ab++; sB.so++;
        sP.pk++; sP.po++;
        g.slumpT = 1.4; g.slumpKid = batter();   // sad walk back to the bench
        say("strikeout", { B: B, P: Pn });
        if (!playerBatting()) addMojo(0.25);
        else BYB.SFX.groan();
        pushBanner("STRIKE THREE!", 1.3, B + " is out of there");
        nextBatter();
        endOfPlayChecks();
        return;
      }
      pushBanner(whiffed ? "SWING AND A MISS" : "STRIKE!", 0.8);
    } else {
      g.balls++;
      if (g.balls >= 4) {
        var sB2 = statFor(batter());
        sB2.pa++; sB2.bb++;
        statFor(pitcher()).pbb++;
        say("walk", { B: B, P: Pn });
        doWalk();
        pushBanner("BALL FOUR", 1.2, B + " takes first base");
        nextBatter();
        endOfPlayChecks();
        return;
      }
      pushBanner("BALL", 0.7);
    }
    afterPitchPause();
  }

  function afterPitchPause() {
    g.state = "banner";
    if (!g.bannerQ.length) pushBanner("", 0.5);
  }

  function doWalk() {
    var b = batter();
    if (g.bases[0]) {
      if (g.bases[1]) {
        if (g.bases[2]) {
          scoreRun(1);
          statFor(g.bases[2]).r++;
          statFor(b).rbi++;
          statFor(pitcher()).pr++;
          if (playerBatting()) addMojo(0.2);
        }
        g.bases[2] = g.bases[1];
      }
      g.bases[1] = g.bases[0];
    }
    g.bases[0] = b;
    checkWalkoff();
  }

  function endOfPlayChecks() {
    if (g.over) return;
    if (g.outs >= 3) endHalfInning();
    else { g.state = "banner"; if (!g.bannerQ.length) pushBanner("", 0.4); }
  }

  // ---------- ball in play ----------
  function resolveContact(res) {
    var b = batter();
    var ball = P.battedBall(res.ev, res.la, res.spray);
    var proj = P.project(ball, P.fenceAt);
    var ft = fieldingTeam();
    var posMap = ft.posMap;
    var play = {
      ballPath: proj.path, events: [], fielderMoves: [], runnerMoves: [],
      outsAdded: 0, runs: 0, newBases: [null, null, null],
      type: "", duration: 2, batter: b, info: "",
    };
    var runnersOn = [g.bases[0], g.bases[1], g.bases[2]];

    // --- Home run? ---
    if (proj.fence) {
      play.type = "homer";
      play.duration = proj.fence.t + 2.2;
      var n = 1 + runnersOn.filter(Boolean).length;
      play.runs = n;
      battingTeam().hits++; battingTeam().homers++;
      runnersOn.forEach(function (r, i) {
        if (r) play.runnerMoves.push({ kid: r, from: i + 1, to: 4, t0: 0.3, t1: proj.fence.t + 1.2 });
      });
      play.runnerMoves.push({ kid: b, from: 0, to: 4, t0: 0.3, t1: proj.fence.t + 2.0 });
      play.events.push({ t: proj.fence.t, type: "homer" });
      // true carry distance for the announcer
      var proj2 = P.project(P.battedBall(res.ev, res.la, res.spray), null);
      var hrDist = Math.round(proj2.land ? Math.hypot(proj2.land.x, proj2.land.y)
                                         : Math.hypot(proj2.rest.x, proj2.rest.y));
      play.info = (n > 1 ? n + "-RUN HOMER!" : "HOME RUN!") + " " + hrDist + " FEET!";
      if (hrDist >= 220) say("homerDeep", { B: b.nick, D: String(hrDist) });
      else say("homer", { B: b.nick });
      return play;
    }

    // --- Can a fielder get to it? ---
    var POS = F.positions;
    var landT = proj.land ? proj.land.t : 0;
    var best = null;
    Object.keys(POS).forEach(function (pos) {
      var kid = ft.kids[posMap[pos]];
      var fp = POS[pos];
      var spd = fldSpd(kid);
      var outfielder = pos === "LF" || pos === "CF" || pos === "RF";
      for (var i = 0; i < proj.path.length; i++) {
        var p = proj.path[i];
        if (p.z > 10.5 || p.t < 0.2) continue;
        var dx = p.x - fp[0], dy = p.y - fp[1];
        var need = Math.sqrt(dx * dx + dy * dy);
        // outfielders charge grounders cautiously (nobody trusts the hops out there)
        var grounder = p.t > landT && landT > 0;
        var react = outfielder && grounder ? 0.75 : 0.42;
        var eff = outfielder && grounder ? spd * 0.85 : spd;
        var canBy = react + Math.max(0, need - 3) / eff;
        if (canBy <= p.t) {
          if (!best || p.t < best.t) best = { pos: pos, kid: kid, t: p.t, x: p.x, y: p.y, from: fp };
          break;
        }
      }
    });

    // Nobody intercepts along the path: retrieve at rest point
    if (!best) {
      var rp = proj.rest, bp = null;
      Object.keys(POS).forEach(function (pos) {
        var kid = ft.kids[posMap[pos]];
        var fp = POS[pos];
        var dx = rp.x - fp[0], dy = rp.y - fp[1];
        var tt = Math.max(rp.t, 0.28 + Math.sqrt(dx * dx + dy * dy) / fldSpd(kid));
        if (!bp || tt < bp.t) bp = { pos: pos, kid: kid, t: tt, x: rp.x, y: rp.y, from: fp };
      });
      best = bp;
    }

    var caughtInAir = proj.land ? best.t < landT - 0.01 : false;
    play.fielderMoves.push({ pos: best.pos, from: best.from, to: [best.x, best.y], t0: 0.1, t1: best.t });

    // Ball banged off the fence before anyone got to it
    if (proj.wall && proj.wall.t < best.t) {
      play.events.push({ t: proj.wall.t, type: "wall" });
      play.hasWall = true;
    }
    play.chaos = !!res.chaos;

    if (caughtInAir) return resolveCatch(play, best, runnersOn, res);
    return resolveGroundBall(play, best, runnersOn, res, proj);
  }

  function baseXY(n) { return BYB.BASES[n % 4]; }

  // Send a fielder to cover a base (or cutoff spot) unless they're already
  // busy chasing the ball.
  function cover(play, pos, target, t0) {
    if (play.fielderMoves.some(function (m) { return m.pos === pos; })) return;
    var ft = fieldingTeam();
    var kid = ft.kids[ft.posMap[pos]];
    var from = F.positions[pos];
    var d = dist(from, target);
    t0 = t0 || 0.2;
    play.fielderMoves.push({
      pos: pos, from: from,
      to: [target[0] !== undefined ? target[0] : target.x,
           target[1] !== undefined ? target[1] : target.y],
      t0: t0, t1: t0 + d / fldSpd(kid),
    });
  }

  function resolveCatch(play, best, runnersOn, res) {
    var b = play.batter;
    // Butterfingers: low-fielding kids drop some catchable balls
    if (Math.random() < (11 - best.kid.fld) * 0.013) {
      return resolveDrop(play, best, runnersOn);
    }
    play.type = res.la < 12 ? "lineout" : "flyout";
    play.outsAdded = 1;
    play.events.push({ t: best.t, type: "catch", pos: best.pos });
    // batter runs it out anyway — kids always do
    play.runnerMoves.push({ kid: b, from: 0, to: 1, t0: 0.1,
                            t1: 0.3 + F.base / runSpd(b), out: true, outT: best.t });
    play.info = (res.la < 12 ? "LINED OUT to " : "CAUGHT by ") + best.kid.nick;
    say("flyout", { B: b.nick, F: best.kid.nick });
    var endT = best.t + 1.0;

    var outsAfter = g.outs + 1;

    // Your defense + a runner tagging from 3rd = your call at the plate
    if (fieldingTeam().human && runnersOn[2] && outsAfter < 3 && best.y > 100) {
      var r3 = runnersOn[2];
      var runT = best.t + 0.25 + F.base / runSpd(r3);
      play.intents = [{ kid: r3, from: 3, to: 4, t1: runT, forced: false }];
      runnersOn.forEach(function (rr, i) { if (rr && i !== 2) play.newBases[i] = rr; });
      play.gatherT = best.t;
      play.gatherPos = { x: best.x, y: best.y };
      play.fielderKid = best.kid;
      play.fielderPos = best.pos;
      play.tagPlay = true;
      play.throwOpts = throwOptions(play, play.intents, best.t, play.gatherPos, best.kid, 0.5);
      play.decision = { pending: true, timer: 2.0,
                        ai: play.throwOpts[4].canOut ? 4 : 2 };
      play.duration = best.t + 8;
      return play;
    }

    // Runners hold, except sac-fly logic from 3rd (and 2nd->3rd on deep flies)
    runnersOn.forEach(function (r, i) {
      if (!r) return;
      var base = i + 1;
      if (base === 3 && outsAfter < 3 && best.y > 105) {
        var runT2 = best.t + 0.2 + F.base / runSpd(r);
        var throwT = best.t + 0.5 + dist(best, baseXY(0)) / armSpd(best.kid);
        if (runT2 < throwT - 0.1 || r.spd >= 5) {
          play.runs++;
          play.runnerMoves.push({ kid: r, from: 3, to: 4, t0: best.t + 0.2, t1: runT2 });
          play.type = "sacfly";
          play.info = "SAC FLY — " + r.nick + " scores!";
          say("sacfly", { B: b.nick });
          endT = Math.max(endT, runT2 + 0.4);
          return;
        }
      }
      if (base === 2 && outsAfter < 3 && best.y > 135 && r.spd >= 6) {
        var t1 = best.t + 0.3 + F.base / runSpd(r);
        play.runnerMoves.push({ kid: r, from: 2, to: 3, t0: best.t + 0.3, t1: t1 });
        play.newBases[2] = r;
        endT = Math.max(endT, t1 + 0.2);
        return;
      }
      play.newBases[i] = r;
    });
    play.duration = endT + 0.6;
    return play;
  }

  // A dropped fly ball: everybody's safe and the announcer has a field day
  function resolveDrop(play, best, runnersOn) {
    var b = play.batter;
    play.type = "error";
    play.events.push({ t: best.t, type: "drop" });
    play.events.push({ t: best.t + 0.8, type: "field", pos: best.pos });
    cover(play, "1B", baseXY(1), 0.2);
    cover(play, best.y > 60 ? (best.x < 0 ? "SS" : "2B") : "SS", baseXY(2), 0.25);
    var bases = best.y > 120 ? 2 : 1;
    var arriveT = 0.3 + bases * F.base / runSpd(b);
    play.runnerMoves.push({ kid: b, from: 0, to: bases, t0: 0.1, t1: arriveT });
    play.newBases[bases - 1] = b;
    play.info = "DROPPED IT! Error on " + best.kid.nick;
    say("error", { F: best.kid.nick });
    var endT = Math.max(arriveT, best.t + 1.2);
    runnersOn.forEach(function (r, i) {
      if (!r) return;
      var from = i + 1;
      var to = Math.min(4, from + bases);
      while (to < 4 && play.newBases[to - 1]) to++;
      var t1r = 0.15 + (to - from) * F.base / runSpd(r);
      play.runnerMoves.push({ kid: r, from: from, to: to, t0: 0.15, t1: t1r });
      if (to >= 4) play.runs++;
      else play.newBases[to - 1] = r;
      endT = Math.max(endT, t1r);
    });
    play.duration = endT + 1.2;
    return play;
  }

  function dist(a, b) {
    var ax = a.x !== undefined ? a.x : a[0], ay = a.y !== undefined ? a.y : a[1];
    var bx = b.x !== undefined ? b.x : b[0], by = b.y !== undefined ? b.y : b[1];
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* ---------- interactive fielding ----------
   * When the ball is gathered, every runner has an "intent" (where they're
   * headed and when they arrive). The throw decision — YOURS on defense,
   * the CPU's otherwise — determines who's out. While you decide, the game
   * freezes at the gather moment and shows the throw menu. */

  // a runner is forced ahead if every base behind them is occupied
  function forcedAt(runnersOn, from) {
    for (var bse = from - 1; bse >= 1; bse--) if (!runnersOn[bse - 1]) return false;
    return true;   // the batter always forces the runner on 1st
  }

  function buildIntents(play, runnersOn, tg, batBases, squirrel) {
    var b = play.batter;
    var intents = [], takenBases = {};
    // Runners read the fielder's arm: how fast could a throw reach a base?
    function throwEst(base) {
      return tg + (play.infield ? 0.5 : 0.9) +
             dist(play.gatherPos, baseXY(base % 4)) / armSpd(play.fielderKid);
    }
    for (var i = 2; i >= 0; i--) {          // lead runners claim bases first
      var r = runnersOn[i];
      if (!r) continue;
      var from = i + 1, to;
      var forced = forcedAt(runnersOn, from);
      function runT(dest) { return 0.15 + (dest - from) * F.base / runSpd(r); }
      if (play.infield) {
        if (forced) to = from + 1;
        // contact play: dash for the plate when the gather is slow enough
        else if (from === 3 && (r.spd >= 5 || tg > 1.4) &&
                 runT(4) < throwEst(4) + 0.4) to = 4;
        else to = from;                                                   // hold
      } else {
        to = Math.min(4, from + batBases);
        // kids are aggressive on the bases — extra base if the arm allows it-ish
        if (to < 4 && ((r.spd >= 6 && tg > 1.5) || batBases >= 2 || squirrel)) {
          var cand = to + 1;
          var pad = cand >= 4 ? 0.5 : 0.45;
          if (squirrel || runT(cand) < throwEst(cand) + pad) to = cand;
        }
      }
      while (to < 4 && takenBases[to]) to++;
      if (to < 4) takenBases[to] = true;
      intents.push({
        kid: r, from: from, to: to,
        t1: to === from ? 0 : runT(to),
        forced: forced && to === from + 1 && play.infield,
        hold: to === from,
      });
    }
    var bt = batBases;
    while (bt < 3 && takenBases[bt]) bt++;
    intents.push({
      kid: b, from: 0, to: bt,
      t1: 0.3 + bt * F.base / runSpd(b),
      forced: bt === 1 && play.infield, isBatter: true,
    });
    return intents;
  }

  function throwOptions(play, intents, tg, pg, thrower, windupT) {
    var opts = {};
    for (var bse = 1; bse <= 4; bse++) {
      var throwT = tg + (windupT || 0.45) + dist(pg, baseXY(bse % 4)) / armSpd(thrower);
      var target = null;
      intents.forEach(function (it) {
        if (it.hold || it.out) return;
        if (it.to === bse) {
          // at home, the most catchable runner is the last to arrive
          if (!target || it.t1 > target.t1) target = it;
        }
      });
      var force = target && (target.forced || (target.isBatter && bse === 1));
      // home needs a catch AND a tag on a sliding kid; forces need a clean exchange
      var margin = bse === 4 ? 0.45 : force ? 0.12 : 0.3;
      opts[bse] = {
        base: bse, throwT: throwT, target: target,
        canOut: !!target && throwT < target.t1 - margin,
      };
    }
    return opts;
  }

  function pickAiThrow(opts) {
    if (opts[4].canOut) return 4;
    if (opts[2].canOut && opts[2].target && opts[2].target.forced) return 2;
    if (opts[1].canOut) return 1;
    if (opts[3].canOut) return 3;
    if (opts[2].canOut) return 2;
    return 2;   // no play — throw it back in to second
  }

  g.chooseThrow = function (bse) {
    var play = g.play;
    if (g.state !== "live" || !play || !play.decision || !play.decision.pending) return;
    if (bse < 1 || bse > 4) return;
    play.decision.pending = false;
    applyThrow(play, bse);
  };

  function applyThrow(play, bse) {
    var intents = play.intents, opt = play.throwOpts[bse];
    var tg = play.gatherT, pg = play.gatherPos, thrower = play.fielderKid;
    var target = opt.target;
    var outs = [];
    // gunning for a play can backfire — wild-throw risk scales with arm
    var wild = target && Math.random() < (11 - thrower.arm) * 0.012;
    var throwTo = wild ? [baseXY(bse % 4)[0] + 12, baseXY(bse % 4)[1] + 9] : baseXY(bse % 4);
    play.throwChain = (play.throwChain || []).concat(
      [{ t0: tg + 0.3, from: pg, to: throwTo, t1: opt.throwT }]);

    if (wild) {
      play.type = "error";
      play.info = "WILD THROW! Error on " + thrower.nick;
      say("error", { F: thrower.nick });
      intents.forEach(function (it) {
        if (it.to >= 4 && !it.hold) return;
        it.hold = false;
        it.to = Math.min(4, it.to + 1);
        it.t1 = Math.max(it.t1, opt.throwT) + 0.2 + F.base / runSpd(it.kid);
      });
    } else if (opt.canOut && target) {
      target.out = true;
      target.outT = opt.throwT;
      outs.push(target);
      play.events.push({ t: opt.throwT, type: "out", base: bse });
      // turn two: force at 2nd with time to relay on to 1st
      var batterIt = null;
      intents.forEach(function (it) { if (it.isBatter) batterIt = it; });
      if (bse === 2 && target.forced && g.outs + (play.outsAdded || 0) + 1 < 3 &&
          batterIt && !batterIt.out) {
        var pivotKid = fielderAt(play.fielderPos === "SS" ? "2B" : "SS");
        var dpT = opt.throwT + 0.45 + F.base / armSpd(pivotKid);
        if (dpT < batterIt.t1 - 0.06) {
          batterIt.out = true;
          batterIt.outT = dpT;
          outs.push(batterIt);
          play.throwChain.push({ t0: opt.throwT + 0.4, from: baseXY(2), to: baseXY(1), t1: dpT });
          play.events.push({ t: dpT, type: "out", base: 1 });
        }
      }
    }
    finalizeThrowOutcome(play, outs, opt.throwT);
  }

  function finalizeThrowOutcome(play, outs, throwT) {
    var intents = play.intents;
    var endT = play.gatherT + 1.4;
    play.outsAdded = (play.outsAdded || 0) + outs.length;
    var batterIt = null;
    intents.forEach(function (it) {
      if (it.isBatter) batterIt = it;
      if (it.hold) { play.newBases[it.from - 1] = it.kid; return; }
      play.runnerMoves.push({ kid: it.kid, from: it.from, to: it.to,
                              t0: it.isBatter ? 0.1 : 0.15, t1: it.t1,
                              out: !!it.out, outT: it.outT });
      endT = Math.max(endT, it.t1);
      if (it.out) return;
      if (it.to >= 4) play.runs++;
      else play.newBases[it.to - 1] = it.kid;
    });

    if (play.tagPlay) {
      // fly ball already caught; this throw was for the tagging runner
      if (outs.length) {
        play.info = "DOUBLED OFF AT THE PLATE!";
        say("doubleplay", { F: play.fielderKid.nick });
      } else if (play.runs > 0) {
        play.type = "sacfly";
        play.info = "SAC FLY — the run scores";
        say("sacfly", { B: play.batter.nick });
      }
    } else if (play.type !== "error") {
      if (outs.length >= 2) {
        play.type = "doubleplay";
        play.info = "DOUBLE PLAY!";
        say("doubleplay", { F: play.fielderKid.nick });
      } else if (outs.length === 1) {
        if (outs[0].isBatter) {
          play.type = "groundout";
          play.info = "OUT at first!";
          say("groundout", { B: play.batter.nick, F: play.fielderKid.nick });
        } else {
          play.type = "forceout";
          play.info = outs[0].to >= 4 ? "OUT AT HOME!" :
                      "FORCE OUT at " + ["", "first", "second", "third"][outs[0].to];
          say("groundout", { B: outs[0].kid.nick, F: play.fielderKid.nick });
        }
      } else {
        var names = ["", "single", "double", "triple"];
        play.type = names[Math.min(3, Math.max(1, batterIt ? batterIt.to : 1))];
        battingTeam().hits++;
        play.info = play.squirrel ? "SQUIRREL! Everybody runs!"
                  : play.type.toUpperCase() + "! " + play.batter.nick;
        if (play.squirrel) say("squirrel", {});
        else if (play.hasWall) say("wallBall", { B: play.batter.nick });
        else say(play.type, { B: play.batter.nick });
      }
    }
    var lastThrow = play.throwChain && play.throwChain.length
      ? play.throwChain[play.throwChain.length - 1].t1 : 0;
    play.duration = Math.max(endT, lastThrow, throwT || 0) + 1.2;
  }

  function resolveGroundBall(play, best, runnersOn, res, proj) {
    var b = play.batter;
    var tg = best.t, pg = { x: best.x, y: best.y };
    var batSpd = runSpd(b);
    var infield = pg.y < 88 && Math.abs(pg.x) < 88 && tg < 2.1;
    play.infield = infield;
    play.fielderKid = best.kid;
    play.fielderPos = best.pos;
    play.gatherT = tg;
    play.gatherPos = pg;
    play.events.push({ t: tg, type: "field", pos: best.pos });

    var squirrel = false;
    if (infield) {
      cover(play, best.pos === "1B" ? "P" : "1B", baseXY(1), 0.15);
      cover(play, best.pos === "SS" ? "2B" : "SS", baseXY(2), 0.15);
      cover(play, "3B", baseXY(3), 0.25);

      // Crazy-bunt chaos: half the time the defense just falls over itself
      if (play.chaos && Math.random() < 0.5) {
        play.type = "error";
        var t1c = 0.3 + F.base / batSpd;
        play.runnerMoves.push({ kid: b, from: 0, to: 1, t0: 0.1, t1: t1c });
        play.newBases[0] = b;
        var endC = t1c;
        runnersOn.forEach(function (r, i) {
          if (!r) return;
          var to = Math.min(4, i + 2);
          var tt = 0.15 + (to - i - 1) * F.base / runSpd(r);
          play.runnerMoves.push({ kid: r, from: i + 1, to: to, t0: 0.15, t1: tt });
          if (to >= 4) play.runs++;
          else play.newBases[to - 1] = r;
          endC = Math.max(endC, tt);
        });
        play.info = "BUNT CHAOS! Everybody's safe!";
        say("error", { F: best.kid.nick });
        play.duration = Math.max(endC, tg + 1.5) + 1.2;
        return play;
      }
    } else {
      squirrel = Math.random() < 0.045;
      if (squirrel) {
        play.squirrel = { t0: tg, x: pg.x, y: pg.y };
        play.events.push({ t: tg, type: "squirrel" });
      }
      var cutoffPos = pg.x < 0 ? "SS" : "2B";
      cover(play, cutoffPos, [(pg.x + baseXY(2)[0]) / 2, (pg.y + baseXY(2)[1]) / 2], 0.25);
      cover(play, cutoffPos === "SS" ? "2B" : "SS", baseXY(2), 0.25);
      cover(play, "1B", baseXY(1), 0.3);
      cover(play, "3B", baseXY(3), 0.3);
    }

    // how far does the batter try to go? (respecting the fielder's arm)
    var batBases = 1;
    if (!infield) {
      var thr2 = tg + 0.9 + (squirrel ? 1.8 : 0) + dist(pg, baseXY(2)) / armSpd(best.kid);
      var thr3 = tg + 0.9 + (squirrel ? 1.8 : 0) + dist(pg, baseXY(3)) / armSpd(best.kid);
      var t2 = 0.3 + 2 * F.base / batSpd, t3 = 0.3 + 3 * F.base / batSpd;
      if (t2 < thr2 + 0.35) batBases = 2;
      if (batBases === 2 && t3 < thr3 + 0.25) batBases = 3;
      if (squirrel) batBases = Math.min(3, batBases + 1);
      // reckless speedsters stretch anyway sometimes — and can get gunned down
      if (batBases === 1 && b.spd >= 8 && t2 < thr2 + 0.5 && Math.random() < 0.4) batBases = 2;
    }

    var gatherDelay = infield ? 0.45 : 0.9;   // outfielders need a bigger wind-up
    play.intents = buildIntents(play, runnersOn, tg, batBases, squirrel);
    play.throwOpts = throwOptions(play, play.intents, tg + (squirrel ? 1.8 : 0), pg, best.kid, gatherDelay);
    var ai = pickAiThrow(play.throwOpts);

    if (fieldingTeam().human) {
      play.decision = { pending: true, timer: 2.4, ai: ai };
      play.duration = tg + 9;   // provisional; finalized when the throw happens
    } else {
      applyThrow(play, ai);
    }
    return play;
  }

  function finishPlay() {
    var play = g.play;
    var wasPlayerBatting = playerBatting();
    g.outs += play.outsAdded;
    var runs = play.runs;
    // Third out on a force or catch: no runs score on the play
    if (g.outs >= 3 && play.outsAdded > 0) runs = 0;

    // box score bookkeeping
    var sB = statFor(play.batter), sP = statFor(pitcher());
    sB.pa++;
    if (play.type === "sacfly") {
      sB.rbi += runs;
    } else {
      sB.ab++;
      if (play.type === "single") { sB.h++; sP.ph++; }
      if (play.type === "double") { sB.h++; sB.d2++; sP.ph++; }
      if (play.type === "triple") { sB.h++; sB.d3++; sP.ph++; }
      if (play.type === "homer")  { sB.h++; sB.hr++; sP.ph++; }
      sB.rbi += runs;
    }
    sP.po += play.outsAdded;
    sP.pr += runs;
    if (runs > 0) {
      play.runnerMoves.forEach(function (m) {
        if (m.to >= 4 && !m.out) statFor(m.kid).r++;
      });
    }

    if (runs > 0) {
      scoreRun(runs);
      if (wasPlayerBatting) { addMojo(0.18 * runs); BYB.SFX.cheer(runs > 1); }
    }
    if (play.type === "homer") {
      g.shake = 0.6;
      if (wasPlayerBatting) { addMojo(0.4); BYB.SFX.cheer(true); }
      g.fx.push({ type: "confetti", t: 0 });
      g.fx.push({ type: "fireworks", t: 0 });
    } else if (["single", "double", "triple"].indexOf(play.type) >= 0) {
      if (wasPlayerBatting) { addMojo(0.12); if (runs === 0) BYB.SFX.cheer(false); }
    } else if (play.outsAdded > 0 && !wasPlayerBatting) {
      addMojo(play.type === "doubleplay" ? 0.3 : 0.12);
      BYB.SFX.cheer(false);
    } else if (play.outsAdded > 0 && wasPlayerBatting) {
      BYB.SFX.groan();
    }
    g.bases = play.newBases;
    if (play.info) pushBanner(play.info, 1.5);
    nextBatter();
    if (!checkWalkoff()) endOfPlayChecks();
  }

  // ---------- update loop ----------
  g.update = function (dt) {
    if (g.commentT > 0) g.commentT -= dt;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.slumpT > 0) g.slumpT = Math.max(0, g.slumpT - dt);
    if (g.lastPitch && g.lastPitch.ttl > 0) g.lastPitch.ttl -= dt;
    g.fx.forEach(function (f) { f.t += dt; });
    g.fx = g.fx.filter(function (f) { return f.t < 3; });

    if (g.state === "banner") {
      if (!g.banner && g.bannerQ.length) g.banner = g.bannerQ.shift();
      if (g.banner) {
        g.banner.dur -= dt;
        if (g.banner.dur <= 0) g.banner = null;
      }
      if (!g.banner && !g.bannerQ.length) {
        if (g.over) g.state = "over";
        else nextPitch();
      }
      return;
    }

    if (g.state === "windup") {
      g.windupT -= dt;
      if (g.windupT <= 0) cpuThrowPitch();
      return;
    }

    if (g.state === "walkup") {
      g.walkup.t += dt;
      if (g.walkup.t >= g.walkup.dur) {
        g.walkup = null;
        nextPitch();      // paStarted is set now, so this proceeds to the pitch
      }
      return;
    }

    if (g.state === "delivery") {
      g.deliveryT -= dt;
      if (g.deliveryT <= 0) releasePlayerPitch();
      return;
    }

    if (g.state === "pitchAim" && g.cpuStealT > 0) {
      g.cpuStealT -= dt;
      if (g.cpuStealT <= 0) {
        var lead = leadStealer();
        if (lead) resolveSteal(lead);
      }
      return;
    }

    if (g.state === "pitch") {
      var p = g.pitch;
      p.t += dt;
      if (g.swing) g.swing.t += dt;
      // CPU batter swing
      if (!playerBatting() && p.cpuSwingAt !== undefined && !p.swung && p.t >= p.cpuSwingAt) {
        doSwing(p.cpuSwingAt, batter(), p.cpuPower, false, p.cpuCursor, false);
      }
      if (!p.judged && (p.t >= p.T + 0.05 || (p.result && p.t >= p.T))) {
        resolvePitchOutcome();
      }
      return;
    }

    if (g.state === "live") {
      // throw decision: the world freezes at the gather while you pick a base
      var dec = g.play.decision;
      if (dec && dec.pending && g.liveT + dt >= g.play.gatherT) {
        g.liveT = g.play.gatherT;
        dec.timer -= dt;
        if (dec.timer <= 0) g.chooseThrow(dec.ai);
        return;
      }
      g.liveT += dt;
      if (g.swing) g.swing.t += dt;
      g.play.events.forEach(function (e) {
        if (e.done || e.t > g.liveT) return;
        e.done = true;
        if (e.type === "catch" || e.type === "field") BYB.SFX.pop();
        if (e.type === "out") BYB.SFX.ding();
        if (e.type === "homer") { BYB.SFX.cheer(true); g.shake = 0.5; }
        if (e.type === "drop") BYB.SFX.groan();
        if (e.type === "squirrel") { BYB.SFX.whiff(); BYB.SFX.ding(); }
        if (e.type === "wall") BYB.SFX.thud();
      });
      if (g.liveT >= g.play.duration) {
        g.state = "banner";
        finishPlay();      // reads g.play for outs/runs/bases
        g.play = null;
      }
      return;
    }
  };
};
