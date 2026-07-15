/* Canvas renderer: batting view (behind the plate), field view (live plays), HUD & FX. */
var BYB = window.BYB || (window.BYB = {});

BYB.Render = (function () {
  var W = 960, H = 600;
  var Z = BYB.ZONE, F = BYB.FIELD;

  // --- batting-view perspective ---
  var CX = 480, HORIZON = 205, PLATE_Y = 520, PPF = 38, K = 12;
  function persp(d) { return K / (K + d); }
  function groundY(d) { return HORIZON + (PLATE_Y - HORIZON) * persp(d); }
  function sx(x, d) { return CX + x * PPF * persp(d); }
  function sy(z, d) { return groundY(d) - z * PPF * persp(d); }

  // --- field-view mapping ---
  var FX0 = 480, FY0 = 556, FS = 1.95;
  function fx(x) { return FX0 + x * FS; }
  function fy(y) { return FY0 - y * FS; }

  function screenToAim(mx, my) {
    return {
      x: BYB.clamp((mx - CX) / PPF, -2.2, 2.2),
      z: BYB.clamp((PLATE_Y - my) / PPF, 0.4, 4.6),
    };
  }

  // ---------------- kids ----------------
  function kidLook(kid) {
    var h = 0;
    for (var i = 0; i < kid.name.length; i++) h = (h * 33 + kid.name.charCodeAt(i)) >>> 0;
    return {
      jaw: 7.2 + (h % 4) * 0.45,
      faceH: 9.5 + ((h >> 2) % 4) * 0.45,
      eyeGap: 2.7 + ((h >> 4) % 3) * 0.25,
      smile: ((h >> 6) % 3) - 1,
      hair: BYB.hairFor(kid)
    };
  }

  function drawKid(ctx, x, y, s, kid, opts) {
    opts = opts || {};
    var look = kidLook(kid);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // legs, socks, cleats: longer limbs and stance read less like tokens and more like people.
    ctx.fillStyle = "#3b3b6d";
    ctx.fillRect(-6.8, -21, 5.2, 21);
    ctx.fillRect(1.6, -21, 5.2, 21);
    ctx.fillStyle = "#f4f4f4";
    ctx.fillRect(-6.8, -6, 5.2, 6); ctx.fillRect(1.6, -6, 5.2, 6);
    ctx.fillStyle = "#222";
    ctx.fillRect(-9.5, -1, 9, 3.2); ctx.fillRect(.5, -1, 9, 3.2);
    // jersey with tapered sides, neckline, center seam and number
    ctx.fillStyle = kid.shirt;
    ctx.beginPath();
    ctx.moveTo(-9.5, -43); ctx.lineTo(9.5, -43); ctx.lineTo(8, -18); ctx.lineTo(-8, -18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(0, -18); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.strokeRect(-8.5, -40, 17, 20);
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.font = "bold 10px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(kidNumber(kid), 0, -29);
    ctx.fillStyle = shade(kid.shirt, -35);
    ctx.fillRect(-13, -40, 5.5, 9); ctx.fillRect(7.5, -40, 5.5, 9);
    ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.beginPath(); ctx.arc(0, -41, 3.2, 0, Math.PI); ctx.stroke();
    ctx.fillStyle = "#33261a"; ctx.fillRect(-8.5, -20, 17, 3);
    // arms and glove
    ctx.strokeStyle = kid.skin; ctx.lineWidth = 4; ctx.lineCap = "round";
    if (!opts.noArms) {
      ctx.beginPath(); ctx.moveTo(-10, -38); ctx.lineTo(-16, -25); ctx.lineTo(-14, -18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, -38); ctx.lineTo(16, -25); ctx.lineTo(14, -18); ctx.stroke();
      ctx.fillStyle = "#8a5a2b"; ctx.beginPath(); ctx.ellipse(-15, -18, 4.5, 5.8, -.3, 0, Math.PI * 2); ctx.fill();
    }
    // neck, head, ears, hair, nose, eyes, brows, mouth
    ctx.fillStyle = kid.skin; ctx.fillRect(-3, -46, 6, 6);
    ctx.beginPath(); ctx.arc(-look.jaw, -53, 2.2, 0, Math.PI * 2); ctx.arc(look.jaw, -53, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -54, look.jaw, look.faceH, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = look.hair;
    ctx.beginPath(); ctx.ellipse(0, -61, look.jaw + 0.8, 3.4, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = shade(kid.skin, -14); ctx.beginPath(); ctx.ellipse(0, -53, 1.35, 2.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(-look.eyeGap, -56, 1.05, 0, Math.PI * 2); ctx.arc(look.eyeGap, -56, 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shade(look.hair, -20); ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(-look.eyeGap - 2, -58.5); ctx.lineTo(-look.eyeGap + 1.2, -59); ctx.moveTo(look.eyeGap - 1.2, -59); ctx.lineTo(look.eyeGap + 2, -58.5); ctx.stroke();
    ctx.strokeStyle = "#7a3b2e"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, -50.5, 2.8, 0.2, Math.PI - 0.2, look.smile < 0); ctx.stroke();
    // cap
    ctx.fillStyle = shade(kid.shirt, -25);
    ctx.beginPath(); ctx.ellipse(0, -62, look.jaw + 1, 5.5, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-look.jaw - 1, -62, (look.jaw + 1) * 2, 3);
    ctx.beginPath(); ctx.ellipse(0, -60, 6.5, 1.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function kidNumber(kid) {
    var n = 0;
    for (var i = 0; i < kid.name.length; i++) n = (n * 17 + kid.name.charCodeAt(i)) % 99;
    return String(n + 1);
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = BYB.clamp((n >> 16) + amt, 0, 255);
    var gg = BYB.clamp(((n >> 8) & 255) + amt, 0, 255);
    var b = BYB.clamp((n & 255) + amt, 0, 255);
    return "rgb(" + r + "," + gg + "," + b + ")";
  }

  // ---------------- batting view ----------------
  function drawBackyard(ctx, g) {
    // sky
    var sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
    sky.addColorStop(0, "#5db4e8");
    sky.addColorStop(1, "#bfe6f5");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON + 40);
    // sun
    ctx.fillStyle = "#ffe680";
    ctx.beginPath(); ctx.arc(830, 60, 34, 0, Math.PI * 2); ctx.fill();
    // clouds
    ctx.fillStyle = "rgba(255,255,255,.85)";
    [[140, 60, 1], [420, 95, 0.7], [680, 45, 0.9]].forEach(function (c) {
      ctx.beginPath();
      ctx.arc(c[0], c[1], 22 * c[2], 0, Math.PI * 2);
      ctx.arc(c[0] + 24 * c[2], c[1] - 8 * c[2], 18 * c[2], 0, Math.PI * 2);
      ctx.arc(c[0] + 48 * c[2], c[1], 20 * c[2], 0, Math.PI * 2);
      ctx.fill();
    });
    // distant houses
    var hs = [[40, "#d98e73"], [190, "#8ea9c9"], [640, "#c9b78e"], [790, "#9cc98e"]];
    hs.forEach(function (h) {
      var x = h[0];
      ctx.fillStyle = h[1];
      ctx.fillRect(x, HORIZON - 52, 90, 52);
      ctx.fillStyle = "#7d4a3a";
      ctx.beginPath();
      ctx.moveTo(x - 8, HORIZON - 52); ctx.lineTo(x + 45, HORIZON - 84); ctx.lineTo(x + 98, HORIZON - 52);
      ctx.fill();
      ctx.fillStyle = "#fff8dc";
      ctx.fillRect(x + 12, HORIZON - 40, 16, 16);
      ctx.fillRect(x + 58, HORIZON - 40, 16, 16);
    });
    // big tree left
    ctx.fillStyle = "#6d4c2f";
    ctx.fillRect(320, HORIZON - 60, 14, 60);
    ctx.fillStyle = "#3e7c3a";
    ctx.beginPath();
    ctx.arc(327, HORIZON - 78, 38, 0, Math.PI * 2);
    ctx.arc(300, HORIZON - 58, 26, 0, Math.PI * 2);
    ctx.arc(354, HORIZON - 58, 26, 0, Math.PI * 2);
    ctx.fill();
    // wooden fence along horizon
    ctx.fillStyle = "#a8794f";
    ctx.fillRect(0, HORIZON - 14, W, 16);
    ctx.fillStyle = "#8f6540";
    for (var i = 0; i < W; i += 26) ctx.fillRect(i, HORIZON - 16, 22, 20);
    // small ballpark details: bleachers, dugouts, scoreboard, and warning track
    ctx.fillStyle = "#b7c4c7";
    for (var br = 0; br < 4; br++) {
      ctx.fillRect(82, HORIZON - 38 - br * 9, 120, 5);
      ctx.fillRect(760, HORIZON - 38 - br * 9, 120, 5);
    }
    [[98, HORIZON - 41], [124, HORIZON - 50], [166, HORIZON - 59],
     [776, HORIZON - 41], [812, HORIZON - 50], [856, HORIZON - 59]].forEach(function (fan, idx) {
      ctx.fillStyle = ["#e74c3c", "#2980b9", "#f39c12", "#8e44ad", "#16a085", "#fff"][idx];
      ctx.beginPath(); ctx.arc(fan[0], fan[1], 6, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = "#173b2a"; ctx.fillRect(420, HORIZON - 104, 120, 60);
    ctx.strokeStyle = "#e7d99a"; ctx.lineWidth = 2; ctx.strokeRect(424, HORIZON - 100, 112, 52);
    ctx.fillStyle = "#ffd23f"; ctx.font = "bold 10px Arial"; ctx.textAlign = "center";
    ctx.fillText("SANDLOT FIELD", 480, HORIZON - 88);
    ctx.fillStyle = "#f2f0d8"; ctx.font = "bold 7px Arial";
    ctx.fillText("INN", 444, HORIZON - 76); ctx.fillText("R", 472, HORIZON - 76); ctx.fillText("H", 494, HORIZON - 76); ctx.fillText("E", 516, HORIZON - 76);
    ctx.fillStyle = "#9fe870"; ctx.font = "bold 8px Arial";
    ctx.fillText((g.half === "top" ? "T" : "B") + g.inning, 444, HORIZON - 62);
    for (var tmRow = 0; tmRow < 2; tmRow++) {
      var ty = HORIZON - 68 + tmRow * 12;
      ctx.fillStyle = "#101f18"; ctx.fillRect(464, ty - 8, 16, 10); ctx.fillRect(486, ty - 8, 16, 10); ctx.fillRect(508, ty - 8, 16, 10);
      ctx.fillStyle = "#f8f1c6"; ctx.font = "bold 8px Arial";
      ctx.fillText(String(g.score(tmRow)), 472, ty);
      ctx.fillText(String(g.teams[tmRow].hits || 0), 494, ty);
      ctx.fillText("0", 516, ty);
    }
    ctx.fillStyle = "#f2f0d8"; ctx.font = "bold 7px Arial";
    ctx.fillText("B" + g.balls + " S" + g.strikes + " O" + g.outs, 480, HORIZON - 50);
    ctx.textAlign = "left";   // don't leak centered text into the HUD
    ctx.fillStyle = "#3f5f35"; ctx.fillRect(230, HORIZON - 30, 120, 20); ctx.fillRect(610, HORIZON - 30, 120, 20);

    // grass
    var gr = ctx.createLinearGradient(0, HORIZON, 0, H);
    gr.addColorStop(0, "#79b95a");
    gr.addColorStop(1, "#8ed164");
    ctx.fillStyle = gr;
    ctx.fillRect(0, HORIZON + 4, W, H - HORIZON);
    // warning track sits between the fence and playable grass
    ctx.fillStyle = "#b77743";
    ctx.beginPath();
    ctx.moveTo(0, HORIZON + 4);
    ctx.quadraticCurveTo(CX, HORIZON + 34, W, HORIZON + 4);
    ctx.lineTo(W, HORIZON + 24);
    ctx.quadraticCurveTo(CX, HORIZON + 54, 0, HORIZON + 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, HORIZON + 24); ctx.quadraticCurveTo(CX, HORIZON + 54, W, HORIZON + 24); ctx.stroke();
    // mowing stripes converging toward mound
    ctx.strokeStyle = "rgba(255,255,255,.07)";
    ctx.lineWidth = 26;
    for (var s = -3; s <= 3; s++) {
      ctx.beginPath();
      ctx.moveTo(CX + s * 40, HORIZON + 8);
      ctx.lineTo(CX + s * 210, H);
      ctx.stroke();
    }
    // dirt mound
    var mgy = groundY(F.mound), mp = persp(F.mound);
    ctx.fillStyle = "#c49058";
    ctx.beginPath();
    ctx.ellipse(CX, mgy + 4, 90 * mp * PPF / 6, 26 * mp * PPF / 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // home plate dirt circle
    ctx.fillStyle = "#c49058";
    ctx.beginPath();
    ctx.ellipse(CX, PLATE_Y + 16, 150, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    // plate
    ctx.fillStyle = "#f4f4f4";
    ctx.beginPath();
    ctx.moveTo(CX - 26, PLATE_Y + 8); ctx.lineTo(CX + 26, PLATE_Y + 8);
    ctx.lineTo(CX + 26, PLATE_Y + 18); ctx.lineTo(CX, PLATE_Y + 26); ctx.lineTo(CX - 26, PLATE_Y + 18);
    ctx.fill();
  }

  function drawZone(ctx, g) {
    var x0 = sx(Z.left, 0), x1 = sx(Z.right, 0);
    var y0 = sy(Z.top, 0), y1 = sy(Z.bot, 0);
    ctx.strokeStyle = "rgba(255,255,255,.75)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255,255,255,.08)";
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // 3x3 grid
    ctx.strokeStyle = "rgba(255,255,255,.18)";
    ctx.lineWidth = 1;
    for (var i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (x1 - x0) * i / 3, y0); ctx.lineTo(x0 + (x1 - x0) * i / 3, y1); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, y0 + (y1 - y0) * i / 3); ctx.lineTo(x1, y0 + (y1 - y0) * i / 3); ctx.stroke();
    }
  }

  function drawBatView(ctx, g) {
    drawBackyard(ctx, g);

    // pitcher on mound
    var mp = persp(F.mound), mgy = groundY(F.mound);
    var pk = g.pitcher();
    var windProg = 0;
    if (g.state === "windup") windProg = 1 - g.windupT / Math.max(0.01, g.windupTotal);
    else if (g.state === "delivery") windProg = 1 - g.deliveryT / Math.max(0.01, g.deliveryTotal || 0.55);
    var wind = Math.sin(windProg * Math.PI) * 4;
    drawKid(ctx, CX + wind, mgy + 2 - Math.sin(windProg * Math.PI) * 3, mp * 2.6, pk);

    drawZone(ctx, g);

    // batter beside the plate
    var bk = g.batter();
    var bx = CX - 95, by = PLATE_Y + 10;
    drawKid(ctx, bx, by, 2.1, bk, { noArms: true });
    // bat
    ctx.save();
    ctx.translate(bx + 10, by - 74);
    var ang = -0.9;                                 // cocked
    if (g.swing) {
      var st = BYB.clamp(g.swing.t / 0.28, 0, 1);
      var load = st < 0.2 ? -0.2 * (1 - st / 0.2) : 0;
      ang = -0.9 + load + Math.sin(st * Math.PI / 2) * 2.65;
    }
    ctx.rotate(ang);
    ctx.strokeStyle = "#c8945a"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(62, -8); ctx.stroke();
    ctx.restore();
    // batter arms toward bat
    ctx.strokeStyle = bk.skin; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(bx - 6, by - 78); ctx.lineTo(bx + 10, by - 74); ctx.stroke();

    // pitch ball
    if (g.state === "pitch" && g.pitch) {
      var p = g.pitch;
      var pos = g.pitchPos(p, p.t);
      if (pos.d >= -2) {
        var pp = persp(Math.max(0, pos.d));
        var bxx = sx(pos.x, Math.max(0, pos.d));
        var byy = sy(pos.z, Math.max(0, pos.d));
        var r = 1.5 + 9.5 * pp;
        // every pitch leaves a trail; specials burn brighter
        var tc = p.spec.trail || 0xffffff;
        var trail = [(tc >> 16) & 255, (tc >> 8) & 255, tc & 255];
        if (p.eagle) trail = [80, 160, 255];
        var baseA = p.spec.special || p.eagle ? 0.5 : 0.28;
        for (var i = 0; i < 5; i++) {
          ctx.fillStyle = "rgba(" + trail[0] + "," + trail[1] + "," + trail[2] + "," +
                          Math.max(0, baseA - i * baseA / 5) + ")";
          var back = g.pitchPos(p, Math.max(0, p.t - 0.02 * (i + 1)));
          ctx.beginPath();
          ctx.arc(sx(back.x, back.d), sy(back.z, back.d), r * (1.2 - i * 0.15), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(bxx, byy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#d33"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(bxx, byy, r * 0.6, -0.6, 0.9); ctx.stroke();
      }
    }

    // batter's swing cursor (2D fallback)
    if (g.playerBatting && g.playerBatting() && !g.walkup && g.slumpT <= 0 &&
        (g.state === "windup" || g.state === "pitch")) {
      var scx = sx(g.batCursor.x, 0), scy = sy(g.batCursor.z, 0);
      ctx.strokeStyle = g.buntStance ? "#4fc3f7" : (g.powerHeld ? "#ff9800" : "#ffd23f");
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(scx, scy, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(scx, scy, 3, 0, Math.PI * 2); ctx.stroke();
    }

    // aiming reticle + pitch picker when player pitches
    if (g.state === "pitchAim") {
      var ax = sx(g.aim.x, 0), ay = sy(g.aim.z, 0);
      ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ax, ay, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax - 18, ay); ctx.lineTo(ax + 18, ay); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax, ay - 18); ctx.lineTo(ax, ay + 18); ctx.stroke();
      drawPitchPicker(ctx, g);
    }
    if (g.state === "windup" || (g.state === "pitch" && g.playerBatting())) {
      drawBatterHelp(ctx, g);
    }
  }

  function drawPitchPicker(ctx, g) {
    var special = g.mojoArmed;
    var keys = special ? ["fireball", "crazyball", "floater"]
                       : ["fastball", "curveball", "screwball", "changeup"];
    var sel = special ? g.specialSel : g.pitchSel;
    var top = special ? 396 : 396;
    ctx.font = "bold 13px 'Trebuchet MS'";
    if (special) {
      ctx.fillStyle = "#ff5722";
      ctx.fillRect(16, top - 34, 152, 28);
      ctx.fillStyle = "#fff";
      ctx.fillText("★ SPECIAL PITCH ★", 26, top - 15);
    }
    keys.forEach(function (k, i) {
      var spec = BYB.PITCHES[k];
      var y = top + i * 34;
      ctx.fillStyle = sel === k ? (special ? "#ff5722" : "#ffd23f") : "rgba(0,0,0,.45)";
      ctx.fillRect(16, y, 152, 28);
      ctx.fillStyle = sel === k ? (special ? "#fff" : "#333") : "#fff";
      ctx.fillText("[" + spec.key + "] " + spec.label, 26, y + 19);
    });
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.font = "12px 'Trebuchet MS'";
    ctx.fillText("Aim with mouse — click to pitch", 16, 540);
    if (g.mojo >= 1) {
      ctx.fillStyle = "#ff9800";
      ctx.font = "bold 12px 'Trebuchet MS'";
      ctx.fillText(special ? "E = back to normal pitches" : "E = SPECIAL PITCH MENU!", 16, 524);
    }
    // fatigue bar
    var fat = BYB.clamp(g.fatigue[g.half === "top" ? 1 : 0], 0, 1);
    ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(16, 552, 132, 10);
    ctx.fillStyle = fat > 0.6 ? "#e74c3c" : "#7ec850";
    ctx.fillRect(16, 552, 132 * (1 - fat), 10);
    ctx.fillStyle = "#fff"; ctx.font = "10px 'Trebuchet MS'";
    ctx.fillText("ARM STRENGTH", 40, 561);
  }

  function drawBatterHelp(ctx, g) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.font = "12px 'Trebuchet MS'";
    ctx.fillText("Aim swing with mouse — SPACE / click = swing  •  SHIFT = power  •  B = bunt", 16, 540);
    if (g.buntStance) {
      ctx.fillStyle = "#4fc3f7";
      ctx.font = "bold 14px 'Trebuchet MS'";
      ctx.fillText("BUNT STANCE (B to cancel)", 16, 482);
    }
    if (g.canSteal && g.canSteal()) {
      ctx.fillStyle = "#4fc3f7";
      ctx.font = "bold 13px 'Trebuchet MS'";
      ctx.fillText("PRESS S TO STEAL!", 16, 558);
    }
    if (g.powerHeld) {
      ctx.fillStyle = "#ff9800";
      ctx.font = "bold 14px 'Trebuchet MS'";
      ctx.fillText("POWER SWING READY", 16, 520);
    }
    var NAMES = { mega: "MEGA BLAST", eagle: "EAGLE EYE", bunt: "CRAZY BUNT" };
    if (g.batSpecialActive) {
      ctx.fillStyle = "#ff5722";
      ctx.font = "bold 14px 'Trebuchet MS'";
      ctx.fillText("★ " + NAMES[g.batSpecialActive] + " ACTIVE! ★", 16, 500);
    } else if (g.batSpecialSel) {
      ctx.fillStyle = "#ffd23f";
      ctx.font = "bold 14px 'Trebuchet MS'";
      ctx.fillText("ARMED: " + NAMES[g.batSpecialSel] + "  (E = next)", 16, 500);
    } else if (g.mojo >= 1) {
      ctx.fillStyle = "#ff9800";
      ctx.font = "bold 13px 'Trebuchet MS'";
      ctx.fillText("E = pick a SPECIAL SWING!", 16, 500);
    }
  }

  // ---------------- field view ----------------
  function drawFieldView(ctx, g) {
    // grass
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, "#6fae51");
    gr.addColorStop(1, "#8ed164");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
    // checkerboard mow pattern
    ctx.fillStyle = "rgba(255,255,255,.045)";
    for (var i = 0; i < 12; i++)
      for (var j = 0; j < 8; j++)
        if ((i + j) % 2 === 0) ctx.fillRect(i * 80, j * 75, 80, 75);

    // fence arc
    ctx.strokeStyle = "#8f6540";
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (var a = -46; a <= 46; a += 2) {
      var rad = a * Math.PI / 180;
      var d = BYB.PHYS.fenceAt(Math.sin(rad), Math.cos(rad));
      var px = fx(Math.sin(rad) * d), py = fy(Math.cos(rad) * d);
      if (a === -46) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // foul lines
    ctx.strokeStyle = "rgba(255,255,255,.8)";
    ctx.lineWidth = 3;
    var lineLen = F.fenceDistLine;
    ctx.beginPath(); ctx.moveTo(fx(0), fy(0));
    ctx.lineTo(fx(Math.sin(Math.PI / 4) * lineLen), fy(Math.cos(Math.PI / 4) * lineLen)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx(0), fy(0));
    ctx.lineTo(fx(-Math.sin(Math.PI / 4) * lineLen), fy(Math.cos(Math.PI / 4) * lineLen)); ctx.stroke();

    // infield dirt
    ctx.fillStyle = "#c49058";
    ctx.beginPath();
    var bd = F.base / Math.SQRT2;
    ctx.moveTo(fx(0), fy(-8));
    ctx.lineTo(fx(bd + 14), fy(bd + 6));
    ctx.lineTo(fx(0), fy(2 * bd + 18));
    ctx.lineTo(fx(-bd - 14), fy(bd + 6));
    ctx.closePath();
    ctx.fill();
    // infield grass diamond
    ctx.fillStyle = "#7cc158";
    ctx.beginPath();
    ctx.moveTo(fx(0), fy(10));
    ctx.lineTo(fx(bd - 9), fy(bd));
    ctx.lineTo(fx(0), fy(2 * bd - 10));
    ctx.lineTo(fx(-bd + 9), fy(bd));
    ctx.closePath();
    ctx.fill();
    // mound + bases
    ctx.fillStyle = "#b5824e";
    ctx.beginPath(); ctx.arc(fx(0), fy(F.mound), 9, 0, Math.PI * 2); ctx.fill();
    for (var bI = 0; bI < 4; bI++) {
      var bxy = BYB.BASES[bI];
      ctx.save();
      ctx.translate(fx(bxy[0]), fy(bxy[1]));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#fff";
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }

    var play = g.play;
    var t = g.liveT || 0;

    // fielders
    var ft = g.fieldingTeam();
    Object.keys(F.positions).forEach(function (pos) {
      var kid = ft.kids[ft.posMap[pos]];
      var p0 = F.positions[pos];
      var px = p0[0], py = p0[1];
      if (play) play.fielderMoves.forEach(function (m) {
        if (m.pos !== pos) return;
        var pr = BYB.clamp((t - m.t0) / Math.max(0.01, m.t1 - m.t0), 0, 1);
        px = m.from[0] + (m.to[0] - m.from[0]) * pr;
        py = m.from[1] + (m.to[1] - m.from[1]) * pr;
      });
      drawDot(ctx, fx(px), fy(py), kid, pos);
    });

    // runners
    if (play) {
      play.runnerMoves.forEach(function (m) {
        var pos = runnerPos(m, t);
        var isOut = m.out && t > m.outT;
        drawDot(ctx, fx(pos[0]), fy(pos[1]), m.kid, null, true, isOut);
      });
    }
    // standing runners not moving this play
    g.bases.forEach(function (r, i) {
      if (!r) return;
      if (play && play.runnerMoves.some(function (m) { return m.kid === r; })) return;
      var bxy = BYB.BASES[i + 1];
      drawDot(ctx, fx(bxy[0]), fy(bxy[1]) - 6, r, null, true, false);
    });

    // squirrel!
    if (play && play.squirrel && t > play.squirrel.t0) {
      var st = Math.min(1, (t - play.squirrel.t0) / 1.8);
      var sqx = play.squirrel.x + st * 60, sqy = play.squirrel.y + st * 30;
      ctx.fillStyle = "#8a5a2b";
      ctx.beginPath();
      ctx.ellipse(fx(sqx), fy(sqy), 7, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx(sqx) - 7, fy(sqy) - 5, 4, 0, Math.PI * 2);   // bushy tail
      ctx.fill();
    }

    // ball
    if (play) {
      var bp = ballPos(play, t);
      if (bp) {
        // shadow
        ctx.fillStyle = "rgba(0,0,0,.25)";
        ctx.beginPath();
        ctx.ellipse(fx(bp.x), fy(bp.y), 4, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.strokeStyle = "#999";
        ctx.beginPath();
        ctx.arc(fx(bp.x), fy(bp.y) - bp.z * FS * 0.55, 4 + Math.min(4, bp.z * 0.06), 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      // OUT / SAFE flashes
      play.events.forEach(function (e) {
        if (e.type === "out" && t > e.t && t < e.t + 0.9) {
          var xy = BYB.BASES[e.base % 4];
          ctx.font = "bold 22px 'Trebuchet MS'";
          ctx.fillStyle = "#ff3b30";
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
          ctx.strokeText("OUT!", fx(xy[0]) + 10, fy(xy[1]) - 12);
          ctx.fillText("OUT!", fx(xy[0]) + 10, fy(xy[1]) - 12);
        }
      });
    }
  }

  function runnerPos(m, t) {
    var pr = BYB.clamp((t - m.t0) / Math.max(0.01, m.t1 - m.t0), 0, 1);
    var total = (m.to - m.from) * F.base;
    var distRun = pr * total;
    var seg = Math.min(m.to - 1, m.from + Math.floor(distRun / F.base));
    var into = distRun - (seg - m.from) * F.base;
    var a = BYB.BASES[seg % 4], b = BYB.BASES[(seg + 1) % 4];
    var f = BYB.clamp(into / F.base, 0, 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  function ballPos(play, t) {
    // throw chain segments override path
    if (play.throwChain) {
      for (var i = play.throwChain.length - 1; i >= 0; i--) {
        var c = play.throwChain[i];
        if (t >= c.t0) {
          var pr = BYB.clamp((t - c.t0) / Math.max(0.01, c.t1 - c.t0), 0, 1);
          var ax = c.from.x !== undefined ? c.from.x : c.from[0];
          var ay = c.from.y !== undefined ? c.from.y : c.from[1];
          var bx = c.to.x !== undefined ? c.to.x : c.to[0];
          var by = c.to.y !== undefined ? c.to.y : c.to[1];
          return { x: ax + (bx - ax) * pr, y: ay + (by - ay) * pr,
                   z: 4 + Math.sin(pr * Math.PI) * 8 };
        }
      }
    }
    // follow the batted-ball path until catch/field event
    var stopT = Infinity;
    play.events.forEach(function (e) {
      if (e.type === "catch" || e.type === "field") stopT = Math.min(stopT, e.t);
    });
    var path = play.ballPath;
    if (!path.length) return null;
    var tt = Math.min(t, stopT);
    if (tt <= path[0].t) return path[0];
    for (var j = 1; j < path.length; j++) {
      if (path[j].t >= tt) {
        var a = path[j - 1], b = path[j];
        var f = (tt - a.t) / Math.max(0.001, b.t - a.t);
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
      }
    }
    return path[path.length - 1];
  }

  function drawDot(ctx, x, y, kid, label, isRunner, isOut) {
    ctx.fillStyle = isOut ? "#888" : kid.shirt;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, isRunner ? 8 : 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = kid.skin;
    ctx.beginPath(); ctx.arc(x, y - 4, 3.5, 0, Math.PI * 2); ctx.fill();
    if (isOut) {
      ctx.strokeStyle = "#ff3b30"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 8); ctx.lineTo(x + 8, y + 8);
      ctx.moveTo(x + 8, y - 8); ctx.lineTo(x - 8, y + 8);
      ctx.stroke();
    }
    ctx.font = "10px 'Trebuchet MS'";
    ctx.fillStyle = "rgba(255,255,255,.9)";
    var txt = label ? kid.nick + " (" + label + ")" : kid.nick;
    ctx.fillText(txt, x - ctx.measureText(txt).width / 2, y + 20);
  }

  // ---------------- HUD ----------------
  function drawHUD(ctx, g) {
    // top scoreboard bar
    ctx.fillStyle = "rgba(20,30,20,.82)";
    roundRect(ctx, 12, 10, 400, 58, 10); ctx.fill();
    ctx.font = "bold 16px 'Trebuchet MS'";
    for (var i = 0; i < 2; i++) {
      var tm = g.teams[i];
      var battingNow = (g.half === "top") === (i === 0);
      ctx.fillStyle = battingNow ? "#ffd23f" : "#ddd";
      ctx.fillText((battingNow ? "▶ " : "   ") + tm.name, 24, 34 + i * 22);
      ctx.fillText(String(g.score(i)), 180, 34 + i * 22);
    }
    // inning
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px 'Trebuchet MS'";
    ctx.fillText((g.half === "top" ? "▲" : "▼") + " " + g.inning, 222, 34);
    // count
    ctx.font = "13px 'Trebuchet MS'";
    ctx.fillStyle = "#9fe870";
    ctx.fillText("B " + g.balls + " – S " + g.strikes, 222, 56);
    // outs dots
    ctx.fillStyle = "#ccc";
    ctx.fillText("OUTS", 300, 34);
    for (var o = 0; o < 3; o++) {
      ctx.beginPath();
      ctx.arc(310 + o * 18, 50, 6, 0, Math.PI * 2);
      ctx.fillStyle = o < g.outs ? "#ff5722" : "rgba(255,255,255,.25)";
      ctx.fill();
    }
    // bases mini-diamond
    var bx0 = 380, by0 = 40;
    [[0, 14], [14, 0], [0, -14]].forEach(function (off, bi) {
      ctx.save();
      ctx.translate(bx0 + off[0], by0 + off[1] - 14 + 14);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = g.bases[bi] ? "#ffd23f" : "rgba(255,255,255,.25)";
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    });

    // batter/pitcher matchup card
    ctx.fillStyle = "rgba(20,30,20,.82)";
    roundRect(ctx, W - 268, 10, 256, 58, 10); ctx.fill();
    ctx.font = "bold 13px 'Trebuchet MS'";
    var b = g.batter(), p = g.pitcher();
    ctx.fillStyle = "#ffd23f";
    ctx.fillText("AT BAT: " + b.nick, W - 256, 30);
    ctx.fillStyle = "#bbb";
    ctx.font = "11px 'Trebuchet MS'";
    ctx.fillText("POW " + b.pow + "  CON " + b.con + "  SPD " + b.spd, W - 256, 45);
    ctx.fillStyle = "#9fe870";
    ctx.fillText("Pitching: " + p.nick + " (PIT " + p.pit + ")", W - 256, 61);

    // mojo meter
    ctx.fillStyle = "rgba(20,30,20,.82)";
    roundRect(ctx, W - 190, H - 46, 178, 34, 8); ctx.fill();
    ctx.fillStyle = "#333";
    ctx.fillRect(W - 180, H - 36, 120, 14);
    var mg = ctx.createLinearGradient(W - 180, 0, W - 60, 0);
    mg.addColorStop(0, "#ffd23f"); mg.addColorStop(1, "#ff5722");
    ctx.fillStyle = mg;
    ctx.fillRect(W - 180, H - 36, 120 * g.mojo, 14);
    ctx.font = "bold 11px 'Trebuchet MS'";
    ctx.fillStyle = "#fff";
    ctx.fillText("MOJO", W - 180, H - 39);
    if (g.mojo >= 1 && !g.mojoArmed) {
      ctx.fillStyle = Math.floor(Date.now() / 300) % 2 ? "#ffd23f" : "#ff5722";
      ctx.fillText("PRESS E!", W - 52, H - 25);
    }

    // commentary ticker
    if (g.commentT > 0 && g.comment) {
      ctx.font = "bold 15px 'Trebuchet MS'";
      var tw = ctx.measureText(g.comment).width;
      ctx.fillStyle = "rgba(20,30,20,.85)";
      roundRect(ctx, W / 2 - tw / 2 - 16, H - 46, tw + 32, 32, 8); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(g.comment, W / 2 - tw / 2, H - 24);
    }

    // radar gun
    if (g.lastPitch && g.lastPitch.ttl > 0 && g.view !== "field") {
      ctx.font = "bold 20px 'Trebuchet MS'";
      var mw = ctx.measureText(g.lastPitch.text).width;
      ctx.fillStyle = "rgba(20,30,20,.8)";
      roundRect(ctx, W / 2 - mw / 2 - 14, 76, mw + 28, 32, 8); ctx.fill();
      ctx.fillStyle = "#9fe870";
      ctx.fillText(g.lastPitch.text, W / 2 - mw / 2, 99);
    }

    // throw-decision menu: pick a base while the play hangs in the air
    if (g.state === "live" && g.play && g.play.decision && g.play.decision.pending &&
        g.liveT >= g.play.gatherT - 0.05) {
      var dec = g.play.decision, opts = g.play.throwOpts;
      ctx.fillStyle = "rgba(20,30,20,.9)";
      roundRect(ctx, W / 2 - 260, H - 128, 520, 104, 14); ctx.fill();
      ctx.fillStyle = "#ffd23f";
      ctx.font = "bold 18px 'Trebuchet MS'";
      ctx.fillText("MAKE THE THROW!", W / 2 - 245, H - 102);
      var labels = ["", "FIRST", "SECOND", "THIRD", "HOME"];
      for (var bI2 = 1; bI2 <= 4; bI2++) {
        var o = opts[bI2];
        var bx2 = W / 2 - 245 + (bI2 - 1) * 125;
        ctx.fillStyle = o && o.canOut ? "#2e7d32" : "rgba(255,255,255,.12)";
        roundRect(ctx, bx2, H - 90, 115, 40, 8); ctx.fill();
        ctx.fillStyle = o && o.canOut ? "#b9f6ca" : "#ddd";
        ctx.font = "bold 14px 'Trebuchet MS'";
        ctx.fillText("[" + bI2 + "] " + labels[bI2], bx2 + 10, H - 72);
        ctx.font = "10px 'Trebuchet MS'";
        ctx.fillText(o && o.canOut ? "OUT!" : (o && o.target ? "close..." : "no play"), bx2 + 10, H - 58);
      }
      // decision clock
      ctx.fillStyle = "#333";
      ctx.fillRect(W / 2 - 245, H - 40, 490, 8);
      ctx.fillStyle = "#ff9800";
      ctx.fillRect(W / 2 - 245, H - 40, 490 * BYB.clamp(dec.timer / 2.4, 0, 1), 8);
    }

    // walk-up card
    if (g.state === "walkup" && g.walkup) {
      var wk = g.walkup.kid;
      var appear = Math.min(1, g.walkup.t / 0.35);
      ctx.save();
      ctx.globalAlpha = appear;
      ctx.fillStyle = "rgba(20,30,20,.88)";
      roundRect(ctx, W / 2 - 240, H - 150, 480, 96, 14); ctx.fill();
      ctx.fillStyle = "#9fe870";
      ctx.font = "bold 13px 'Trebuchet MS'";
      ctx.fillText("NOW BATTING", W / 2 - 220, H - 126);
      ctx.fillStyle = "#ffd23f";
      ctx.font = "bold 30px 'Trebuchet MS'";
      ctx.fillText("“" + wk.nick + "” " + wk.name, W / 2 - 220, H - 94);
      ctx.fillStyle = "#ddd";
      ctx.font = "13px 'Trebuchet MS'";
      var gs = g.statFor(wk);
      var line = "POW " + wk.pow + "  CON " + wk.con + "  SPD " + wk.spd +
                 "    today: " + gs.h + "-for-" + gs.ab + (gs.hr ? ", " + gs.hr + " HR" : "");
      ctx.fillText(line, W / 2 - 220, H - 70);
      ctx.restore();
    }

    // banner
    if (g.state === "banner" && g.banner && g.banner.text) {
      ctx.font = "bold 52px 'Trebuchet MS'";
      var bw = ctx.measureText(g.banner.text).width;
      ctx.fillStyle = "rgba(0,0,0,.45)";
      roundRect(ctx, W / 2 - bw / 2 - 30, 210, bw + 60, g.banner.sub ? 110 : 80, 16); ctx.fill();
      ctx.fillStyle = "#ffd23f";
      ctx.strokeStyle = "#7a3b00"; ctx.lineWidth = 3;
      ctx.strokeText(g.banner.text, W / 2 - bw / 2, 268);
      ctx.fillText(g.banner.text, W / 2 - bw / 2, 268);
      if (g.banner.sub) {
        ctx.font = "16px 'Trebuchet MS'";
        var sw = ctx.measureText(g.banner.sub).width;
        ctx.fillStyle = "#fff";
        ctx.fillText(g.banner.sub, W / 2 - sw / 2, 298);
      }
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawFX(ctx, g) {
    g.fx.forEach(function (f) {
      if (f.type !== "confetti") return;
      if (!f.parts) {
        f.parts = [];
        for (var i = 0; i < 120; i++) f.parts.push({
          x: Math.random() * W, y: -20 - Math.random() * 200,
          vy: 90 + Math.random() * 160, vx: (Math.random() - 0.5) * 60,
          c: BYB.pick(["#ffd23f", "#ff5722", "#4fc3f7", "#9fe870", "#e84393"]),
          r: 3 + Math.random() * 4, spin: Math.random() * 6,
        });
      }
      f.parts.forEach(function (pt) {
        var y = pt.y + pt.vy * f.t, x = pt.x + pt.vx * f.t + Math.sin(f.t * 4 + pt.spin) * 14;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f.t * 5 + pt.spin);
        ctx.fillStyle = pt.c;
        ctx.fillRect(-pt.r, -pt.r / 2, pt.r * 2, pt.r);
        ctx.restore();
      });
    });
  }

  function draw(ctx, g) {
    ctx.save();
    if (g.shake > 0) {
      ctx.translate((Math.random() - 0.5) * g.shake * 18, (Math.random() - 0.5) * g.shake * 18);
    }
    if (g.view === "field") drawFieldView(ctx, g);
    else drawBatView(ctx, g);
    drawFX(ctx, g);
    ctx.restore();
    drawHUD(ctx, g);
  }

  return {
    draw: draw, screenToAim: screenToAim,
    // shared with the 3D renderer
    ballPos: ballPos, runnerPos: runnerPos, drawHUD: drawHUD, drawFX: drawFX,
    drawPitchPicker: drawPitchPicker, drawBatterHelp: drawBatterHelp,
  };
})();
