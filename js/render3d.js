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
    buildSquirrel();
    return true;
  }

  function mat(color, rough) {
    return new THREE.MeshStandardMaterial({ color: color, roughness: rough === undefined ? 0.9 : rough });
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

  // ---------------- cartoon kids (big heads, tiny bodies) ----------------
  function buildKid(kid) {
    var gp = new THREE.Group();
    var shirt = new THREE.Color(kid.shirt), skin = new THREE.Color(kid.skin);

    var body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.9, 1.1), mat(shirt, 0.9));
    body.position.y = 2.15;
    body.castShadow = true;
    gp.add(body);

    var legs = [];
    [-0.45, 0.45].forEach(function (lx) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.3, 0.55), mat(0x3b3b6d, 0.9));
      leg.geometry.translate(0, -0.65, 0);      // pivot at the hip
      leg.position.set(lx, 1.3, 0);
      leg.castShadow = true;
      gp.add(leg);
      legs.push(leg);
    });

    var arms = [];
    [-1.05, 1.05].forEach(function (ax) {
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.4, 8), mat(skin, 0.9));
      arm.geometry.translate(0, -0.7, 0);       // pivot at the shoulder
      arm.position.set(ax, 3.0, 0);
      arm.castShadow = true;
      gp.add(arm);
      arms.push(arm);
    });

    // the trademark big head
    var head = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), mat(skin, 0.8));
    head.position.y = 4.2;
    head.castShadow = true;
    gp.add(head);
    [-0.38, 0.38].forEach(function (ex) {
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x222222 }));
      eye.position.set(ex, 4.35, -0.92);
      gp.add(eye);
    });
    // cap
    var capTop = new THREE.Mesh(new THREE.SphereGeometry(1.07, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(shirt.clone().multiplyScalar(0.75), 0.9));
    capTop.position.y = 4.35;
    gp.add(capTop);
    var brim = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.9), mat(shirt.clone().multiplyScalar(0.75), 0.9));
    brim.position.set(0, 4.42, -1.25);
    gp.add(brim);

    // bat (shown only while batting)
    var batGroup = new THREE.Group();
    var batMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 3.4, 8), mat(0xc8945a, 0.7));
    batMesh.geometry.translate(0, 1.7, 0);
    batMesh.rotation.z = -0.5;
    batGroup.add(batMesh);
    batGroup.position.set(1.05, 3.1, 0.2);
    batGroup.visible = false;
    gp.add(batGroup);

    gp.userData = { legs: legs, arms: arms, bat: batGroup, head: head, phase: Math.random() * 6 };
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
      // swing: wind the bat around the body with a full follow-through
      var sw = opts.swingT === undefined ? -1 : opts.swingT;
      if (sw >= 0) {
        var f = BYB.clamp(sw / 0.13, 0, 1.45);
        u.bat.rotation.y = -1.3 + f * 3.4;
        gp.rotation.y = opts.facing + f * 0.9;
        u.arms[0].rotation.x = -f * 0.5;
        u.arms[1].rotation.x = -f * 0.5;
        return;
      }
      u.bat.rotation.y = -1.3;
      // stride: front foot lifts as the pitch comes in
      if (opts.stride) {
        u.legs[0].rotation.x = -0.6 * Math.sin(Math.min(1, opts.stride) * Math.PI);
      }
    }
    if (opts.windup !== undefined && opts.windup > 0) {
      // Full delivery: knee comes up, arm winds back over the top, then whips through
      var w = BYB.clamp(opts.windup, 0, 1);
      var kick = Math.sin(Math.min(w, 0.6) / 0.6 * Math.PI);
      u.legs[0].rotation.x = -1.5 * kick;                       // leg kick
      u.legs[1].rotation.x = 0.25 * kick;                       // push off the rubber
      if (w < 0.72) {
        u.arms[1].rotation.x = -0.4 - (w / 0.72) * 2.5;         // wind back over the top
        u.arms[0].rotation.x = 0.5 * (w / 0.72);                // glove arm tucks
      } else {
        var whip = (w - 0.72) / 0.28;
        u.arms[1].rotation.x = -2.9 + whip * 4.3;               // arm whips through
        u.arms[0].rotation.x = 0.5 - whip * 0.9;
      }
      gp.rotation.z = -0.12 * kick;                             // little body lean
    } else {
      gp.rotation.z = 0;
    }
    if (opts.followThru !== undefined) {
      // just after release: arm finishes low, body squares up
      u.arms[1].rotation.x = 1.3 * (1 - opts.followThru);
      u.legs[0].rotation.x = -0.4 * (1 - opts.followThru);
    }
    gp.rotation.y = opts.facing || 0;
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
        if (g.state === "delivery") windup = 1 - g.deliveryT / 0.55;
        if (g.state === "pitch" && g.pitch && g.pitch.t < 0.3) followThru = g.pitch.t / 0.3;
      }
      poseKid(gp, {
        running: moving,
        crouch: pos === "C",
        facing: faceToward(wp, v3(0, 0, 0)),
        windup: windup,
        followThru: followThru,
      });
      if (!isBat) labelKid(gp, kid, pos);
    });

    // batter at the plate (batting view only — during live plays they're a runner)
    if (isBat) {
      var bkid = g.batter();
      var bgp = getKid(bkid);
      bgp.visible = true;
      bgp.position.x = -2.9; bgp.position.z = 0.4;
      poseKid(bgp, {
        bat: true,
        facing: -Math.PI / 2,      // righty: faces across the plate
        swingT: g.swing ? g.swing.t : undefined,
        stride: (g.state === "pitch" && g.pitch) ? g.pitch.t / g.pitch.T * 1.2 : 0,
      });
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

    // camera
    if (isBat) {
      lerpCam(v3(0.4, 6.4, 15.5), v3(0, 2.4, -F.mound), camState.mode !== "bat");
      camState.mode = "bat";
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
