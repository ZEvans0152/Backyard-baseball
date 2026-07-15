/* 3D renderer (Three.js). World mapping from the physics frame:
 *   physics: x lateral (+ = right field), y toward center field, z = height
 *   three:   x = phys.x, y = phys.z (up), z = -phys.y (center field is -z)
 * The 2D renderer stays as a fallback; HUD/banners/confetti are drawn on the
 * transparent 2D canvas stacked above the WebGL one. */
var BYB = window.BYB || (window.BYB = {});

BYB.Render3D = (function () {
  var W = 960, H = 600;
  var F = BYB.FIELD, Z = BYB.ZONE;
  var renderer, scene, camera;
  var ball, ballGlow, zoneGroup, reticle, squirrelMesh;
  var scoreboardCanvas, scoreboardCtx, scoreboardTexture;
  var kidCache = {};        // kid.name -> mesh group
  var labelList = [];       // {x, y, text} projected each frame for the HUD canvas
  var camState = { mode: "bat", pos: null, look: null };

  function v3(x, y, z) { return new THREE.Vector3(x, y, z); }
  function toWorld(px, py, pz) { return v3(px, pz, -py); }   // phys -> three

  // ---------------- scene construction ----------------
  function init(canvas) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    } catch (e) { return false; }
    if (!renderer) return false;
    renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x74c7ef);
    scene.fog = new THREE.Fog(0xbfe6f5, 320, 900);

    camera = new THREE.PerspectiveCamera(50, W / H, 0.5, 1200);

    // lights
    scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x4e7a35, 0.85));
    var sun = new THREE.DirectionalLight(0xfff2cc, 0.95);
    sun.position.set(120, 170, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
    sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
    sun.shadow.camera.far = 600;
    var tgt = new THREE.Object3D(); tgt.position.set(0, 0, -90);
    scene.add(tgt); sun.target = tgt;
    scene.add(sun);

    buildField();
    buildSky();

    // ball (comically slightly oversized, like a good backyard game)
    ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    ball.castShadow = true;
    scene.add(ball);
    ballGlow = new THREE.PointLight(0xff6a00, 0, 18);
    ball.add(ballGlow);

    buildZone();
    buildReticle();
    buildSwingRing();
    buildBatFlip();
    buildTrail();
    buildSquirrel();
    return true;
  }

  // fading streak behind every pitch, colored by pitch type
  var trailBalls = [];
  function buildTrail() {
    for (var i = 0; i < 9; i++) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
      m.visible = false;
      scene.add(m);
      trailBalls.push(m);
    }
  }
  function updateTrail(g) {
    var show = g.state === "pitch" && g.pitch && g.pitch.t > 0.02;
    trailBalls.forEach(function (m, i) {
      if (!show) { m.visible = false; return; }
      var p = g.pitch;
      var tt = Math.max(0, p.t - (i + 1) * 0.017);
      var pos = g.pitchPos(p, tt);
      m.visible = true;
      m.position.copy(toWorld(pos.x, pos.d, pos.z));
      var s = 1 - i / 10;
      m.scale.set(s, s, s);
      if (p.spec.fx === "rainbow") m.material.color.setHSL(((performance.now() / 300) + i * 0.1) % 1, 1, 0.6);
      else m.material.color.setHex(p.spec.trail || 0xffffff);
      m.material.opacity = (p.spec.special ? 0.55 : 0.3) * (1 - i / 9);
    });
  }

  function mat(color, rough) {
    return new THREE.MeshStandardMaterial({ color: color, roughness: rough === undefined ? 0.9 : rough });
  }

  function kidHash(kid) {
    var h = 0;
    for (var i = 0; i < kid.name.length; i++) h = (h * 33 + kid.name.charCodeAt(i)) >>> 0;
    return h;
  }

  function kidNumber(kid) {
    var n = 0;
    for (var i = 0; i < kid.name.length; i++) n = (n * 17 + kid.name.charCodeAt(i)) % 99;
    return String(n + 1);
  }

  function kidLook(kid) {
    var h = kidHash(kid);
    return {
      headW: 0.76 + (h % 4) * 0.035,
      headH: 1.02 + ((h >> 2) % 4) * 0.035,
      nose: 1.1 + ((h >> 4) % 3) * 0.12,
      eyeGap: 0.26 + ((h >> 6) % 3) * 0.025,
      smile: ((h >> 8) % 3) - 1
    };
  }

  function makeJerseyPatch(kid) {
    var c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    var ctx = c.getContext("2d");
    ctx.fillStyle = kid.shirt; ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(64, 126); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.font = "bold 58px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(kidNumber(kid), 64, 68);
    var tex = new THREE.CanvasTexture(c);
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  }

  // The scoreboard is a live canvas texture: real score, inning, hits, and count.
  function updateScoreboard(g) {
    if (!scoreboardCtx) return;
    var ctx = scoreboardCtx, c = scoreboardCanvas;
    ctx.fillStyle = "#173b2a"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#e7d99a"; ctx.lineWidth = 10; ctx.strokeRect(10, 10, c.width - 20, c.height - 20);
    ctx.fillStyle = "#ffd23f"; ctx.font = "bold 42px Arial"; ctx.textAlign = "center";
    ctx.fillText("SANDLOT FIELD", c.width / 2, 52);
    ctx.fillStyle = "#f2f0d8"; ctx.font = "bold 24px Arial";
    ctx.fillText("INN", 86, 104); ctx.fillText("R", 202, 104); ctx.fillText("H", 278, 104); ctx.fillText("E", 354, 104);
    ctx.fillStyle = "#9fe870"; ctx.font = "bold 26px Arial";
    ctx.fillText((g.half === "top" ? "TOP" : "BOT") + " " + g.inning, 86, 146);
    for (var row = 0; row < 2; row++) {
      var tm = g.teams[row];
      var y = 140 + row * 44;
      ctx.fillStyle = "#f2f0d8"; ctx.font = "bold 18px Arial"; ctx.textAlign = "right";
      ctx.fillText((row === 0 ? "GUEST" : "HOME"), 462, y + 8);
      ctx.textAlign = "center"; ctx.font = "bold 28px Arial"; ctx.fillStyle = "#101f18";
      ctx.fillRect(174, y - 24, 54, 34); ctx.fillRect(250, y - 24, 54, 34); ctx.fillRect(326, y - 24, 54, 34);
      ctx.fillStyle = "#f8f1c6";
      ctx.fillText(String(g.score(row)), 201, y + 4);
      ctx.fillText(String(tm.hits || 0), 277, y + 4);
      ctx.fillText("0", 353, y + 4);
    }
    ctx.fillStyle = "#f2f0d8"; ctx.font = "bold 18px Arial"; ctx.textAlign = "left";
    ctx.fillText("B " + g.balls + "  S " + g.strikes + "  O " + g.outs, 38, 220);
    if (scoreboardTexture) scoreboardTexture.needsUpdate = true;
  }

  function makeScoreboardMaterial() {
    scoreboardCanvas = document.createElement("canvas");
    scoreboardCanvas.width = 512; scoreboardCanvas.height = 256;
    scoreboardCtx = scoreboardCanvas.getContext("2d");
    scoreboardTexture = new THREE.CanvasTexture(scoreboardCanvas);
    return new THREE.MeshBasicMaterial({ map: scoreboardTexture });
  }

  function buildField() {
    // lawn with mowing stripes via a generated texture
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var g2 = c.getContext("2d");
    for (var i = 0; i < 8; i++) {
      g2.fillStyle = i % 2 ? "#79b95a" : "#86ca63";
      g2.fillRect(0, i * 32, 256, 32);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    var lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(1000, 1000),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0, -150);
    lawn.receiveShadow = true;
    scene.add(lawn);

    // infield dirt diamond (shape coords match the physics frame: +y toward CF)
    var bd = F.base / Math.SQRT2;
    var shape = new THREE.Shape();
    shape.moveTo(0, -10);
    shape.lineTo(bd + 16, bd + 6);
    shape.lineTo(0, 2 * bd + 22);
    shape.lineTo(-bd - 16, bd + 6);
    shape.closePath();
    var dirt = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(0xc49058, 1));
    dirt.rotation.x = -Math.PI / 2;
    dirt.position.y = 0.04;
    dirt.receiveShadow = true;
    scene.add(dirt);

    // infield grass inside the dirt
    var gshape = new THREE.Shape();
    gshape.moveTo(0, 9);
    gshape.lineTo(bd - 10, bd);
    gshape.lineTo(0, 2 * bd - 8);
    gshape.lineTo(-bd + 10, bd);
    gshape.closePath();
    var ig = new THREE.Mesh(new THREE.ShapeGeometry(gshape), mat(0x7cc158, 1));
    ig.rotation.x = -Math.PI / 2;
    ig.position.y = 0.08;
    ig.receiveShadow = true;
    scene.add(ig);

    // warning track adds a more ballpark-like boundary inside the fence
    var trackShape = new THREE.Shape();
    for (var ta = -45; ta <= 45; ta += 3) {
      var tr = ta * Math.PI / 180;
      var td = BYB.PHYS.fenceAt(Math.sin(tr), Math.cos(tr)) - 8;
      var tx = Math.sin(tr) * td, ty = Math.cos(tr) * td;
      if (ta === -45) trackShape.moveTo(tx, ty); else trackShape.lineTo(tx, ty);
    }
    for (var ia = 45; ia >= -45; ia -= 3) {
      var ir = ia * Math.PI / 180;
      var idd = BYB.PHYS.fenceAt(Math.sin(ir), Math.cos(ir)) - 24;
      trackShape.lineTo(Math.sin(ir) * idd, Math.cos(ir) * idd);
    }
    trackShape.closePath();
    var warningTrack = new THREE.Mesh(new THREE.ShapeGeometry(trackShape), mat(0xb77743, 1));
    warningTrack.rotation.x = -Math.PI / 2;
    warningTrack.position.y = 0.07;
    warningTrack.receiveShadow = true;
    scene.add(warningTrack);

    // batter's boxes
    [[-3.2, -1.1], [3.2, -1.1]].forEach(function (bb) {
      var box = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(2.6, 0.05, 5.8)),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
      box.position.copy(toWorld(bb[0], bb[1], 0.11));
      scene.add(box);
    });

    // mound + rubber
    var mound = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 10), mat(0xb5824e, 1));
    mound.scale.y = 0.12;
    mound.position.set(0, 0, -F.mound);
    mound.receiveShadow = true;
    scene.add(mound);

    // bases + home plate
    for (var b = 1; b < 4; b++) {
      var xy = BYB.BASES[b];
      var bag = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 2.4), mat(0xffffff, 0.6));
      bag.position.copy(toWorld(xy[0], xy[1], 0.25));
      bag.rotation.y = Math.PI / 4;
      bag.castShadow = true;
      scene.add(bag);
    }
    var plate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.15, 2.2), mat(0xf4f4f4, 0.6));
    plate.position.set(0, 0.1, 0);
    scene.add(plate);

    // foul lines (thin white boxes)
    [-1, 1].forEach(function (s) {
      var len = F.fenceDistLine;
      var line = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, len), mat(0xffffff, 0.8));
      line.position.copy(toWorld(s * Math.sin(Math.PI / 4) * len / 2, Math.cos(Math.PI / 4) * len / 2, 0.05));
      line.rotation.y = -s * Math.PI / 4;
      scene.add(line);
    });

    // wooden outfield fence following fenceAt(), with posts and a yellow top rail
    var fenceMat = mat(0x9a6b42, 0.95);
    var railMat = mat(0xffd23f, 0.6);
    for (var a = -45; a < 45; a += 3) {
      var r0 = a * Math.PI / 180, r1 = (a + 3) * Math.PI / 180;
      var d0 = BYB.PHYS.fenceAt(Math.sin(r0), Math.cos(r0));
      var d1 = BYB.PHYS.fenceAt(Math.sin(r1), Math.cos(r1));
      var p0 = toWorld(Math.sin(r0) * d0, Math.cos(r0) * d0, 0);
      var p1 = toWorld(Math.sin(r1) * d1, Math.cos(r1) * d1, 0);
      var mid = p0.clone().lerp(p1, 0.5);
      var segLen = p0.distanceTo(p1);
      // align the box's long (x) axis with the segment direction
      var segRot = Math.atan2(-(p1.z - p0.z), p1.x - p0.x);
      var wall = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.4, F.fenceHeight, 0.8), fenceMat);
      wall.position.set(mid.x, F.fenceHeight / 2, mid.z);
      wall.rotation.y = segRot;
      wall.castShadow = true;
      scene.add(wall);
      var rail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.4, 0.5, 1.0), railMat);
      rail.position.set(mid.x, F.fenceHeight + 0.25, mid.z);
      rail.rotation.y = segRot;
      scene.add(rail);
      if (a % 9 === 0) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.9, F.fenceHeight + 1, 0.9), mat(0x7a5230, 1));
        post.position.set(p0.x, (F.fenceHeight + 1) / 2, p0.z);
        scene.add(post);
      }
    }

    buildDugout(-82, 18, 1);
    buildDugout(82, 18, -1);
    buildBleachers(-118, -18, -0.28);
    buildBleachers(118, -18, 0.28);
    buildScoreboard(0, -214);
    buildFoulPole(-1);
    buildFoulPole(1);

    // neighborhood beyond the fence: houses, trees, a doghouse
    house(-150, -260, 0xd98e73); house(-60, -300, 0x8ea9c9);
    house(60, -300, 0xc9b78e); house(150, -260, 0x9cc98e);
    house(-230, -180, 0xbf8ec9); house(230, -180, 0x8ec9b1);
    tree(-105, -245); tree(110, -250); tree(-215, -120); tree(215, -120); tree(0, -320);
    var dh = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 8), mat(0xb05030, 0.9));
    dh.position.set(-190, 3, -60);
    scene.add(dh);
    var dhRoof = new THREE.Mesh(new THREE.ConeGeometry(7, 4, 4), mat(0x7d4a3a, 0.9));
    dhRoof.position.set(-190, 8, -60);
    dhRoof.rotation.y = Math.PI / 4;
    scene.add(dhRoof);
  }

  function buildDugout(x, z, side) {
    var base = new THREE.Mesh(new THREE.BoxGeometry(46, 6, 14), mat(0x5f7f43, 0.85));
    base.position.set(x, 3, z);
    base.rotation.y = side * 0.12;
    base.castShadow = true;
    scene.add(base);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(50, 1.2, 16), mat(0x3f5f35, 0.8));
    roof.position.set(x, 7, z); roof.rotation.y = side * 0.12; roof.castShadow = true; scene.add(roof);
    for (var i = -1; i <= 1; i++) {
      var rail = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 14, 8), mat(0xd8d8d8, 0.55));
      rail.position.set(x + i * 14, 4.2, z - side * 7);
      rail.rotation.x = Math.PI / 2;
      rail.castShadow = true;
      scene.add(rail);
    }
  }

  function buildBleachers(x, z, yaw) {
    var metal = mat(0xb7c4c7, 0.45);
    for (var r = 0; r < 4; r++) {
      var bench = new THREE.Mesh(new THREE.BoxGeometry(58, 0.6, 2.4), metal);
      bench.position.set(x, 1.2 + r * 2.2, z - r * 3.2);
      bench.rotation.y = yaw;
      bench.castShadow = true;
      scene.add(bench);
    }
    var crowdColors = [0xe74c3c, 0x2980b9, 0xf39c12, 0x8e44ad, 0x16a085, 0xffffff];
    for (var c = 0; c < 12; c++) {
      var fan = new THREE.Group();
      var shirt = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), mat(crowdColors[c % crowdColors.length], 0.85));
      shirt.scale.set(0.9, 1.1, 0.55); shirt.position.y = 1.2; fan.add(shirt);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), mat(0xf1c27d, 0.82));
      head.position.y = 2.65; fan.add(head);
      fan.position.set(x - 24 + c * 4.4, 2.0 + (c % 3) * 1.9, z - 2.5 - (c % 3) * 3.1);
      fan.rotation.y = yaw;
      fan.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
      scene.add(fan);
    }
    for (var f = -1; f <= 1; f += 2) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(2, 9, 1), metal);
      rail.position.set(x + f * 31, 4.5, z - 5);
      scene.add(rail);
    }
  }

  function buildScoreboard(x, z) {
    var posts = mat(0x4b3a2b, 0.8);
    [-14, 14].forEach(function (px) {
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 24, 8), posts);
      post.position.set(x + px, 12, z); post.castShadow = true; scene.add(post);
    });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(48, 24), makeScoreboardMaterial());
    board.position.set(x, 25, z + 1.2);
    board.castShadow = true;
    scene.add(board);
  }

  function buildFoulPole(side) {
    var d = BYB.PHYS.fenceAt(side * Math.sin(Math.PI / 4), Math.cos(Math.PI / 4));
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 42, 10), mat(0xffd23f, 0.45));
    pole.position.copy(toWorld(side * Math.sin(Math.PI / 4) * d, Math.cos(Math.PI / 4) * d, 21));
    pole.castShadow = true;
    scene.add(pole);
    var screen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 18, 10), mat(0xffd23f, 0.55));
    screen.position.copy(toWorld(side * Math.sin(Math.PI / 4) * d - side * 2, Math.cos(Math.PI / 4) * d + 2, 28));
    screen.rotation.y = side * Math.PI / 4;
    scene.add(screen);
  }

  function house(x, z, color) {
    var w = 55, h = 30, d = 40;
    var body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, 0.95));
    body.position.set(x, h / 2, z);
    body.castShadow = true;
    scene.add(body);
    var roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.75, 18, 4), mat(0x7d4a3a, 0.95));
    roof.position.set(x, h + 9, z);
    roof.rotation.y = Math.PI / 4;
    scene.add(roof);
    for (var i = -1; i <= 1; i += 2) {
      var win = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 1),
        new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0x665c33 }));
      win.position.set(x + i * 14, h * 0.55, z + d / 2 + 0.6);
      scene.add(win);
    }
  }

  function tree(x, z) {
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 14, 8), mat(0x6d4c2f, 1));
    trunk.position.set(x, 7, z);
    trunk.castShadow = true;
    scene.add(trunk);
    [[0, 18, 0, 9], [-6, 14, 2, 6], [6, 14, -2, 6], [0, 14, 6, 6]].forEach(function (s) {
      var puff = new THREE.Mesh(new THREE.SphereGeometry(s[3], 10, 8), mat(0x3e7c3a, 1));
      puff.position.set(x + s[0], s[1], z + s[2]);
      puff.castShadow = true;
      scene.add(puff);
    });
  }

  function buildSky() {
    var sunBall = new THREE.Mesh(new THREE.SphereGeometry(18, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe680, fog: false }));
    sunBall.position.set(220, 210, -520);
    scene.add(sunBall);
    for (var i = 0; i < 8; i++) {
      var cl = new THREE.Mesh(new THREE.SphereGeometry(14 + Math.random() * 12, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false }));
      cl.scale.y = 0.45;
      cl.position.set(-360 + i * 105 + Math.random() * 40, 150 + Math.random() * 70, -480 - Math.random() * 80);
      scene.add(cl);
    }
  }

  function buildZone() {
    zoneGroup = new THREE.Group();
    var w = Z.right - Z.left, h = Z.top - Z.bot;
    var pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
    zoneGroup.add(pane);
    var edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false }));
    edges.renderOrder = 10;
    zoneGroup.add(edges);
    // 3x3 grid
    var gridGeo = new THREE.BufferGeometry();
    var pts = [];
    for (var i = 1; i < 3; i++) {
      pts.push(Z.left + w * i / 3 - (Z.left + w / 2), -h / 2, 0, Z.left + w * i / 3 - (Z.left + w / 2), h / 2, 0);
      pts.push(-w / 2, Z.bot + h * i / 3 - (Z.bot + h / 2), 0, w / 2, Z.bot + h * i / 3 - (Z.bot + h / 2), 0);
    }
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    zoneGroup.add(new THREE.LineSegments(gridGeo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })));
    zoneGroup.position.set(0, (Z.bot + Z.top) / 2, 0);
    scene.add(zoneGroup);
  }

  function buildReticle() {
    reticle = new THREE.Group();
    var rm = new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false });
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 8, 24), rm);
    ring.renderOrder = 11;
    reticle.add(ring);
    var dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), rm);
    dot.renderOrder = 11;
    reticle.add(dot);
    scene.add(reticle);
  }

  var swingRing, batFlip;
  function buildSwingRing() {
    swingRing = new THREE.Group();
    swingRing.ringMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true, opacity: 0.95 });
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 26), swingRing.ringMat);
    ring.renderOrder = 12;
    swingRing.add(ring);
    var inner = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12), swingRing.ringMat);
    inner.renderOrder = 12;
    swingRing.add(inner);
    swingRing.visible = false;
    scene.add(swingRing);
  }

  function buildBatFlip() {
    batFlip = new THREE.Group();
    var b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.23, 3.3, 8), mat(0xc8945a, 0.7));
    b.geometry.translate(0, 1.65, 0);
    batFlip.add(b);
    batFlip.visible = false;
    scene.add(batFlip);
  }

  // celebratory fireworks: pooled particles, spawned per "fireworks" fx
  var fwPool = [], fwActive = [];
  var FW_COLORS = [0xffd23f, 0xff5722, 0x4fc3f7, 0x9fe870, 0xe84393];
  function fwGet() {
    var p = fwPool.pop();
    if (!p) {
      p = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      scene.add(p);
    }
    p.visible = true;
    return p;
  }
  function spawnBurst() {
    var cx = BYB.rand(-70, 70), cy = BYB.rand(38, 65), cz = BYB.rand(-150, -80);
    var color = BYB.pick(FW_COLORS);
    for (var i = 0; i < 14; i++) {
      var m = fwGet();
      m.material.color.setHex(color);
      m.material.opacity = 1;
      m.position.set(cx, cy, cz);
      var th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI;
      var sp = BYB.rand(9, 22);
      fwActive.push({
        mesh: m, life: 1.15,
        vx: Math.sin(ph) * Math.cos(th) * sp,
        vy: Math.cos(ph) * sp * 0.8 + 4,
        vz: Math.sin(ph) * Math.sin(th) * sp,
      });
    }
    BYB.SFX.pop();
  }
  function updateFireworks(g, dt) {
    g.fx.forEach(function (f) {
      if (f.type !== "fireworks") return;
      if (f._bursts === undefined) f._bursts = 0;
      while (f._bursts < 4 && f.t > f._bursts * 0.45) { spawnBurst(); f._bursts++; }
    });
    for (var i = fwActive.length - 1; i >= 0; i--) {
      var p = fwActive[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        fwPool.push(p.mesh);
        fwActive.splice(i, 1);
        continue;
      }
      p.vy -= 22 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.material.opacity = Math.max(0, p.life / 1.15);
    }
  }

  function buildSquirrel() {
    squirrelMesh = new THREE.Group();
    var body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), mat(0x8a5a2b, 1));
    body.scale.set(1.4, 0.8, 0.8);
    squirrelMesh.add(body);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), mat(0x8a5a2b, 1));
    head.position.set(1.2, 0.4, 0);
    squirrelMesh.add(head);
    var tail = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), mat(0x9a6b3b, 1));
    tail.scale.set(1.6, 0.5, 0.5);
    tail.position.set(-1.4, 0.8, 0);
    tail.rotation.z = 0.7;
    squirrelMesh.add(tail);
    squirrelMesh.visible = false;
    scene.add(squirrelMesh);
  }

  // ---------------- human-styled kids: individual faces, longer limbs, gloves & shoes ----------------
  function buildKid(kid) {
    var gp = new THREE.Group();
    var shirtC = new THREE.Color(kid.shirt), skinC = new THREE.Color(kid.skin);
    var darkC = shirtC.clone().multiplyScalar(0.68);
    var hairC = new THREE.Color(BYB.hairFor(kid));
    var look = kidLook(kid);

    // legs: pants + sock stripe + cleats, pivoting at the hip
    var legs = [];
    [-0.45, 0.45].forEach(function (lx) {
      var leg = new THREE.Group();
      var pant = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 1.05, 10), mat(0x3b3b6d, 0.9));
      pant.position.y = -0.52; leg.add(pant);
      var sock = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.42, 10), mat(0xf0f0f0, 0.9));
      sock.position.y = -1.25; leg.add(sock);
      var shoe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.74), mat(0x2b2b2b, 0.75));
      shoe.position.set(0, -1.52, -0.16); leg.add(shoe);
      leg.position.set(lx, 1.48, 0);
      leg.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
      gp.add(leg); legs.push(leg);
    });

    // torso: rounded jersey with a real number panel, belt and undershirt collar
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 2.0, 18), mat(shirtC, 0.85));
    body.position.y = 2.48; body.castShadow = true; gp.add(body);
    var jersey = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.05), makeJerseyPatch(kid));
    jersey.position.set(0, 2.52, -0.69);
    gp.add(jersey);
    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 18), mat(0xf4f4f4, 0.8));
    collar.position.set(0, 3.47, -0.04); collar.rotation.x = Math.PI / 2; gp.add(collar);
    var belt = new THREE.Mesh(new THREE.CylinderGeometry(0.89, 0.89, 0.16, 16), mat(0x33261a, 0.8));
    belt.position.y = 1.5; gp.add(belt);

    // arms: short sleeve + forearm + hand (+ glove on the off hand), shoulder pivot
    var arms = [], glove = null;
    [-1, 1].forEach(function (side) {
      var arm = new THREE.Group();
      var sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.5, 8), mat(darkC, 0.85));
      sleeve.position.y = -0.25; arm.add(sleeve);
      var cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.225, 0.08, 8), mat(0xf4f4f4, 0.8));
      cuff.position.y = -0.52; arm.add(cuff);
      var fore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.85, 8), mat(skinC, 0.85));
      fore.position.y = -0.98; arm.add(fore);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), mat(skinC, 0.85));
      hand.position.y = -1.52; arm.add(hand);
      if (side < 0) {
        glove = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mat(0x8a5a2b, 0.9));
        glove.scale.set(1, 1.15, 0.6);
        glove.position.y = -1.58;
        arm.add(glove);
      }
      arm.position.set(side * 0.9, 3.25, 0);
      arm.rotation.z = side * -0.14;
      arm.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
      gp.add(arm); arms.push(arm);
    });

    // neck + individualized face details: narrower heads, ears, nose, eyes, brows, mouth.
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.36, 10), mat(skinC, 0.85));
    neck.position.y = 3.52; gp.add(neck);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.82, 22, 16), mat(skinC, 0.72));
    head.scale.set(look.headW, look.headH, 0.76);
    head.position.y = 4.42; head.castShadow = true; gp.add(head);
    [-0.68, 0.68].forEach(function (ex) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(skinC, 0.78));
      ear.scale.set(0.5, 1, 0.3); ear.position.set(ex * look.headW / 0.76, 4.4, -0.04); gp.add(ear);
    });
    var nose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mat(skinC, 0.72));
    nose.scale.set(0.7, 0.95, look.nose); nose.position.set(0, 4.42, -0.66); gp.add(nose);
    [-1, 1].forEach(function (side) {
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0x1c1c1c }));
      eye.position.set(side * look.eyeGap, 4.55, -0.64); gp.add(eye);
      var brow = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.035, 0.025),
        new THREE.MeshBasicMaterial({ color: hairC }));
      brow.position.set(side * look.eyeGap, 4.67, -0.65);
      brow.rotation.z = side * 0.12; gp.add(brow);
    });
    var smile = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 14, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x7a3b2e }));
    smile.position.set(0, 4.19, -0.66);
    smile.rotation.set(look.smile < 0 ? 0.2 : -0.22, 0, Math.PI);
    gp.add(smile);
    // hair peeking out under the cap
    var hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 14, 6, 0, Math.PI * 2, Math.PI * 0.34, Math.PI * 0.18),
      mat(hairC, 0.95));
    hair.position.y = 4.42;
    gp.add(hair);
    // cap + brim
    var capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.38),
      mat(darkC, 0.9));
    capTop.position.y = 4.50;
    gp.add(capTop);
    var button = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), mat(0xffffff, 0.8));
    button.position.y = 5.32;
    gp.add(button);
    var brim = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 0.85), mat(darkC, 0.9));
    brim.position.set(0, 4.72, -0.93);
    brim.rotation.x = 0.12;
    gp.add(brim);

    // bat: barrel + knob (shown only while batting)
    var batGroup = new THREE.Group();
    var batMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.23, 3.3, 8), mat(0xc8945a, 0.7));
    batMesh.geometry.translate(0, 1.65, 0);
    batMesh.rotation.z = -0.5;
    batGroup.add(batMesh);
    var knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(0xa87840, 0.7));
    batGroup.add(knob);
    batGroup.position.set(0.96, 3.24, 0.18);
    batGroup.visible = false;
    gp.add(batGroup);

    gp.userData = { legs: legs, arms: arms, bat: batGroup, head: head,
                    glove: glove, smile: smile, phase: Math.random() * 6 };
    return gp;
  }

  function getKid(kid) {
    if (!kidCache[kid.name]) {
      kidCache[kid.name] = buildKid(kid);
      scene.add(kidCache[kid.name]);
    }
    return kidCache[kid.name];
  }

  function poseKid(gp, opts) {
    var u = gp.userData;
    var t = performance.now() / 1000 + u.phase;
    u.arms[0].rotation.set(0, 0, 0.15);
    u.arms[1].rotation.set(0, 0, -0.15);
    u.legs[0].rotation.set(0, 0, 0);
    u.legs[1].rotation.set(0, 0, 0);
    u.bat.rotation.set(0, 0, 0);
    if (u.glove) u.glove.visible = !!opts.glove;
    gp.rotation.x = 0;

    // struck out: head hangs, bat drags, slow trudge
    if (opts.slump) {
      gp.rotation.x = 0.18;
      u.arms[0].rotation.x = 0.5;
      u.arms[1].rotation.x = 0.5;
      u.legs[0].rotation.x = 0; u.legs[1].rotation.x = 0;
      u.bat.visible = true;
      u.bat.rotation.y = -0.3;
      gp.position.y = -0.1;
      gp.rotation.y = opts.facing || Math.PI;
      return;
    }
    if (opts.running) {
      var s = Math.sin(t * 11);
      u.legs[0].rotation.x = s * 0.9;
      u.legs[1].rotation.x = -s * 0.9;
      u.arms[0].rotation.x = -s * 0.8;
      u.arms[1].rotation.x = s * 0.8;
      gp.position.y = Math.abs(Math.sin(t * 11)) * 0.25;
    } else if (opts.hop) {
      gp.position.y = Math.abs(Math.sin(t * 6)) * 0.9;
      u.legs[0].rotation.x = 0; u.legs[1].rotation.x = 0;
    } else {
      u.legs[0].rotation.x = 0; u.legs[1].rotation.x = 0;
      gp.position.y = Math.sin(t * 2.2) * 0.06;               // idle bob
    }
    if (opts.crouch) { gp.scale.set(1, 0.72, 1); } else gp.scale.set(1, 1, 1);
    u.bat.visible = !!opts.bat;
    if (opts.bat) {
      // swing: load, stride, rotate through contact, then finish high over the shoulder.
      var sw = opts.swingT === undefined ? -1 : opts.swingT;
      if (sw >= 0) {
        var f = BYB.clamp(sw / 0.28, 0, 1);
        var ease = f < 0.55 ? (f / 0.55) : 1;
        var finish = f <= 0.55 ? 0 : (f - 0.55) / 0.45;
        u.bat.rotation.set(-0.25 + finish * 0.65, -1.25 + ease * 2.75, -0.25 + finish * 1.15);
        gp.rotation.y = opts.facing + ease * 0.55 + finish * 0.35;
        gp.rotation.z = -0.06 + finish * 0.18;
        u.arms[0].rotation.x = -0.25 - ease * 0.35;
        u.arms[1].rotation.x = -0.35 - ease * 0.45;
        u.legs[0].rotation.x = -0.35 * Math.sin(Math.min(1, f * 1.6) * Math.PI);
        u.legs[1].rotation.z = 0.12 * finish;
        return;
      }
      u.bat.rotation.set(-0.18, -1.25, -0.22);
      // stride: front foot lifts and plants as the pitch arrives.
      if (opts.stride) {
        var st = BYB.clamp(opts.stride, 0, 1);
        u.legs[0].rotation.x = -0.38 * Math.sin(st * Math.PI);
        gp.rotation.z = -0.04 * Math.sin(st * Math.PI);
      }
    }
    if (opts.windup !== undefined && opts.windup > 0) {
      // Full delivery: balance point, stride, arm-cock, release, and follow-through.
      var w = BYB.clamp(opts.windup, 0, 1);
      var style = opts.windupStyle || "power";
      var legLift = Math.sin(BYB.clamp(w / 0.45, 0, 1) * Math.PI);
      var stride = BYB.clamp((w - 0.35) / 0.4, 0, 1);
      var release = BYB.clamp((w - 0.68) / 0.22, 0, 1);
      if (style === "moon") legLift *= 1.15;
      if (style === "off") { stride *= 0.75; release *= 0.85; }
      u.legs[0].rotation.x = -1.15 * legLift + 0.65 * stride;
      u.legs[1].rotation.x = 0.18 * legLift - 0.5 * stride;
      u.arms[1].rotation.x = -0.55 - 1.75 * stride + 3.0 * release;
      u.arms[1].rotation.z = -0.2 - 0.4 * stride + 0.55 * release;
      u.arms[0].rotation.x = 0.35 * stride - 0.85 * release;
      u.arms[0].rotation.z = 0.2 + 0.35 * stride;
      if (style === "loop" || style === "wild") {
        u.arms[1].rotation.y = Math.sin(w * Math.PI * 2) * (style === "wild" ? 0.55 : 0.32);
        u.arms[0].rotation.y = -Math.sin(w * Math.PI) * 0.25;
      }
      if (style === "moon") u.head.rotation.x = -0.22 * Math.sin(w * Math.PI);
      gp.rotation.z = -0.08 * legLift + 0.2 * release;
      gp.rotation.y = (opts.facing || 0) - 0.12 * stride + 0.22 * release;
    } else {
      gp.rotation.z = 0;
      if (u.head) u.head.rotation.x = 0;
    }
    if (opts.followThru !== undefined) {
      // just after release: throwing arm finishes across the body and plant leg absorbs weight.
      var ft = BYB.clamp(opts.followThru, 0, 1);
      u.arms[1].rotation.x = 1.15 - ft * 0.75;
      u.arms[1].rotation.z = 0.5 - ft * 0.25;
      u.arms[0].rotation.x = -0.55 + ft * 0.35;
      u.legs[0].rotation.x = 0.25 - ft * 0.4;
      gp.rotation.z = 0.16 * (1 - ft);
    }
    if (!(opts.windup !== undefined && opts.windup > 0)) gp.rotation.y = opts.facing || 0;
  }

  // rotation.y that makes a kid's face (local -z) point from `from` toward `to`
  function faceToward(from, to) {
    return Math.atan2(-(to.x - from.x), -(to.z - from.z));
  }

  // ---------------- cameras ----------------
  function lerpCam(pos, look, snap) {
    if (!camState.pos || snap) {
      camState.pos = pos.clone();
      camState.look = look.clone();
    } else {
      camState.pos.lerp(pos, 0.06);
      camState.look.lerp(look, 0.08);
    }
    camera.position.copy(camState.pos);
    camera.lookAt(camState.look);
  }

  // ---------------- main draw ----------------
  function draw(g, dt, hudCtx) {
    labelList.length = 0;
    var isBat = g.view !== "field";
    zoneGroup.visible = isBat;
    reticle.visible = g.state === "pitchAim";
    squirrelMesh.visible = false;
    updateScoreboard(g);

    // hide everyone, then place the kids that are on the field
    Object.keys(kidCache).forEach(function (k) { kidCache[k].visible = false; });

    var ft = g.fieldingTeam(), bt = g.battingTeam();
    var play = g.play, t = g.liveT || 0;

    // fielders (always placed; they're visible in the batting view distance too)
    Object.keys(F.positions).forEach(function (pos) {
      var kid = ft.kids[ft.posMap[pos]];
      var gp = getKid(kid);
      gp.visible = true;
      var p0 = F.positions[pos];
      var px = p0[0], py = p0[1], moving = false;
      if (play) play.fielderMoves.forEach(function (m) {
        if (m.pos !== pos) return;
        var pr = BYB.clamp((t - m.t0) / Math.max(0.01, m.t1 - m.t0), 0, 1);
        px = m.from[0] + (m.to[0] - m.from[0]) * pr;
        py = m.from[1] + (m.to[1] - m.from[1]) * pr;
        moving = pr > 0 && pr < 1;
      });
      // in the batting view, tuck the catcher off to the side so the camera sees the zone
      if (pos === "C" && isBat) { px = 3.2; py = -7.5; }
      var wp = toWorld(px, py, 0);
      gp.position.x = wp.x; gp.position.z = wp.z;
      var isPitcher = pos === "P";
      var windup, followThru;
      if (isPitcher) {
        // real delivery progress: CPU windup timer or the player's click-to-release
        if (g.state === "windup") windup = 1 - g.windupT / Math.max(0.01, g.windupTotal);
        if (g.state === "delivery") windup = 1 - g.deliveryT / Math.max(0.01, g.deliveryTotal || 0.55);
        if (g.state === "pitch" && g.pitch && g.pitch.t < 0.3) followThru = g.pitch.t / 0.3;
      }
      poseKid(gp, {
        running: moving,
        crouch: pos === "C",
        glove: true,
        facing: faceToward(wp, v3(0, 0, 0)),
        windup: windup,
        windupStyle: g.windupType ? BYB.PITCHES[g.windupType].style : "power",
        followThru: followThru,
      });
      if (!isBat) labelKid(gp, kid, pos);
    });

    // batter at the plate (batting view only — during live plays they're a runner)
    if (isBat) {
      var slumping = g.slumpT > 0 && g.slumpKid;
      var bkid = g.walkup ? g.walkup.kid : (slumping ? g.slumpKid : g.batter());
      var bgp = getKid(bkid);
      bgp.visible = true;
      if (g.state === "walkup" && g.walkup) {
        // the walk-up: kid strolls in from the on-deck circle
        var pr = Math.min(1, g.walkup.t / (g.walkup.dur * 0.75));
        var ease = pr * (2 - pr);
        bgp.position.x = -10 + (-2.9 + 10) * ease;
        bgp.position.z = 5 + (0.4 - 5) * ease;
        poseKid(bgp, {
          running: pr < 0.97,
          bat: pr >= 0.97,
          facing: pr < 0.97 ? faceToward(bgp.position, v3(-2.9, 0, 0.4)) : -Math.PI / 2,
        });
      } else {
        bgp.position.x = -2.9; bgp.position.z = 0.4;
        poseKid(bgp, {
          bat: !slumping,
          slump: !!slumping,
          facing: slumping ? Math.PI * 0.8 : -Math.PI / 2,
          swingT: g.swing ? g.swing.t : undefined,
          stride: (g.state === "pitch" && g.pitch) ? g.pitch.t / g.pitch.T * 1.2 : 0,
        });
      }
    }

    // runners
    if (play) {
      play.runnerMoves.forEach(function (m) {
        var pos = BYB.Render.runnerPos(m, t);
        var ahead = BYB.Render.runnerPos(m, t + 0.08);
        var gp = getKid(m.kid);
        gp.visible = true;
        var wp = toWorld(pos[0], pos[1], 0);
        var wpA = toWorld(ahead[0], ahead[1], 0);
        gp.position.x = wp.x; gp.position.z = wp.z;
        var done = t >= m.t1;
        poseKid(gp, {
          running: !done,
          hop: done && play.type === "homer",
          facing: done ? Math.PI : faceToward(wp, wpA),
        });
        if (m.out && t > m.outT) labelKid(gp, m.kid, null, "OUT!", "#ff3b30");
        else if (!isBat) labelKid(gp, m.kid);
      });
    }
    // standing runners
    g.bases.forEach(function (r, i) {
      if (!r) return;
      if (play && play.runnerMoves.some(function (m) { return m.kid === r; })) return;
      var gp = getKid(r);
      gp.visible = true;
      var xy = BYB.BASES[i + 1];
      var wp = toWorld(xy[0], xy[1], 0);
      gp.position.x = wp.x + 1.2; gp.position.z = wp.z + 1.2;
      poseKid(gp, { facing: Math.PI });
      if (!isBat) labelKid(gp, r);
    });

    // ball
    ball.visible = false;
    ballGlow.intensity = 0;
    if (g.state === "pitch" && g.pitch) {
      var pp = g.pitchPos(g.pitch, g.pitch.t);
      if (pp.d >= -1) {
        ball.visible = true;
        ball.position.copy(toWorld(pp.x, pp.d, pp.z));
        var fx = g.pitch.spec.fx;
        if (fx === "fire") {
          ballGlow.intensity = 2.4;
          ballGlow.color.setHex(0xff6a00);
          ball.material.emissive.setHex(0xff5500);
        } else if (fx === "rainbow") {
          ballGlow.intensity = 2.0;
          ballGlow.color.setHSL((performance.now() / 400) % 1, 1, 0.55);
          ball.material.emissive.copy(ballGlow.color);
        } else if (fx === "sparkle") {
          ballGlow.intensity = 1.6;
          ballGlow.color.setHex(0xbfe8ff);
          ball.material.emissive.setHex(0x88bbee);
        } else if (g.pitch.eagle) {
          ballGlow.intensity = 1.4;
          ballGlow.color.setHex(0x3377ff);
          ball.material.emissive.setHex(0x2255cc);
        } else {
          ball.material.emissive.setHex(0x000000);
        }
      }
    } else if (play) {
      var bp = BYB.Render.ballPos(play, t);
      if (bp) {
        ball.visible = true;
        ball.position.copy(toWorld(bp.x, bp.y, Math.max(0.3, bp.z)));
        ball.material.emissive = new THREE.Color(0x000000);
      }
    }

    // squirrel dash
    if (play && play.squirrel && t > play.squirrel.t0) {
      squirrelMesh.visible = true;
      var st = Math.min(1, (t - play.squirrel.t0) / 1.8);
      var wp2 = toWorld(play.squirrel.x + st * 60, play.squirrel.y + st * 30, 0);
      squirrelMesh.position.set(wp2.x, 0.7 + Math.abs(Math.sin(st * 26)) * 0.7, wp2.z);
      squirrelMesh.rotation.y = -0.5;
    }

    // aim reticle
    if (reticle.visible) reticle.position.set(g.aim.x, g.aim.z, 0.1);

    // batter's swing cursor: yellow normally, orange for power, blue for bunt, red for mega
    var showRing = isBat && g.playerBatting() && !g.walkup && g.slumpT <= 0 &&
                   (g.state === "windup" || g.state === "pitch");
    swingRing.visible = showRing;
    if (showRing) {
      swingRing.position.set(g.batCursor.x, g.batCursor.z, 0.08);
      swingRing.ringMat.color.setHex(
        g.batSpecialActive === "mega" ? 0xff3322 :
        g.buntStance ? 0x4fc3f7 :
        g.powerHeld ? 0xff9800 : 0xffd23f);
    }

    // bat flip on a homer, right off the swing
    batFlip.visible = false;
    if (play && play.type === "homer" && t < 1.3) {
      batFlip.visible = true;
      batFlip.position.set(-2 + t * 3, 2.5 + t * 7 - t * t * 4.5, 0.5 - t * 2);
      batFlip.rotation.set(t * 9, t * 2, t * 7);
    }

    updateFireworks(g, dt || 0.016);
    updateTrail(g);

    // camera
    if (isBat) {
      if (g.state === "walkup" && g.walkup) {
        // camera waits near the plate, facing the incoming batter
        var bk = getKid(g.walkup.kid);
        lerpCam(v3(bk.position.x + 9.5, 5.2, bk.position.z - 7),
                v3(bk.position.x, 3.6, bk.position.z),
                camState.mode !== "walkup");
        camState.mode = "walkup";
      } else {
        lerpCam(v3(0.4, 6.4, 15.5), v3(0, 2.4, -F.mound), camState.mode !== "bat");
        camState.mode = "bat";
      }
    } else {
      var look = v3(0, 0, -70);
      var pos = v3(0, 92, 78);
      if (play && play.type === "homer" && ball.visible) {
        // chase-cam drama for dingers
        pos = v3(ball.position.x * 0.6, Math.max(30, ball.position.y + 14), ball.position.z + 55);
        look = ball.position.clone();
      }
      lerpCam(pos, look, camState.mode !== "field");
      camState.mode = "field";
    }

    // screen shake
    if (g.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * g.shake * 2.2;
      camera.position.y += (Math.random() - 0.5) * g.shake * 2.2;
    }

    renderer.render(scene, camera);

    // projected name labels drawn crisply on the HUD canvas
    if (hudCtx) {
      hudCtx.font = "bold 11px 'Trebuchet MS'";
      labelList.forEach(function (L) {
        hudCtx.fillStyle = "rgba(20,30,20,.65)";
        var w = hudCtx.measureText(L.text).width;
        hudCtx.fillRect(L.x - w / 2 - 3, L.y - 10, w + 6, 14);
        hudCtx.fillStyle = L.color || "#fff";
        hudCtx.fillText(L.text, L.x - w / 2, L.y + 1);
      });
    }
  }

  function labelKid(gp, kid, pos, override, color) {
    var v = gp.position.clone();
    v.y += 6.2;
    v.project(camera);
    if (v.z > 1) return;
    labelList.push({
      x: (v.x + 1) / 2 * W,
      y: (1 - v.y) / 2 * H,
      text: override || (pos ? kid.nick + " (" + pos + ")" : kid.nick),
      color: color,
    });
  }

  // mouse -> strike-zone plane (three z=0)
  var raycaster = new THREE.Raycaster();
  var aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  function screenToAim(mx, my) {
    var ndc = new THREE.Vector2((mx / W) * 2 - 1, -(my / H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    var hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(aimPlane, hit)) {
      return { x: BYB.clamp(hit.x, -2.2, 2.2), z: BYB.clamp(hit.y, 0.4, 4.6) };
    }
    return null;
  }

  return { init: init, draw: draw, screenToAim: screenToAim };
})();
