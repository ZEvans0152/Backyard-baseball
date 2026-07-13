/* Bootstrap: renderer selection (3D with 2D fallback), game loop, input wiring. */
(function () {
  var glCanvas = document.getElementById("gl");
  var hudCanvas = document.getElementById("game");
  var hudCtx = hudCanvas.getContext("2d");
  var game = null;
  var last = 0;
  var overShown = false;

  // Try WebGL first; fall back to the classic 2D renderer
  var use3d = false;
  try {
    use3d = !!(window.THREE && BYB.Render3D.init(glCanvas));
  } catch (e) { use3d = false; }
  if (!use3d) {
    glCanvas.style.display = "none";
    hudCanvas.style.background = "#7ec850";
  }

  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    if (game) {
      game.update(dt);
      if (use3d) {
        hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
        BYB.Render3D.draw(game, dt, hudCtx);
        if (game.state === "pitchAim") BYB.Render.drawPitchPicker(hudCtx, game);
        if (game.state === "windup" || (game.state === "pitch" && game.playerBatting())) {
          BYB.Render.drawBatterHelp(hudCtx, game);
        }
        BYB.Render.drawFX(hudCtx, game);
        BYB.Render.drawHUD(hudCtx, game);
      } else {
        BYB.Render.draw(hudCtx, game);
      }
      if (game.state === "over" && !overShown) {
        overShown = true;
        setTimeout(function () { BYB.UI.showGameOver(game); }, 900);
      }
    } else {
      hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
      if (!use3d) {
        hudCtx.fillStyle = "#2f6d31";
        hudCtx.fillRect(0, 0, hudCanvas.width, hudCanvas.height);
      }
    }
    requestAnimationFrame(loop);
  }

  function startGame(mine, theirs, innings, opts) {
    game = new BYB.Game(mine, theirs, innings, opts || {});
    window.__game = game;   // handy for debugging
    overShown = false;
    game.start();
  }

  BYB.UI.init(startGame);
  requestAnimationFrame(loop);

  // ---------- input ----------
  function canvasXY(e) {
    var r = hudCanvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (hudCanvas.width / r.width),
      y: (e.clientY - r.top) * (hudCanvas.height / r.height),
    };
  }

  hudCanvas.addEventListener("mousemove", function (e) {
    if (!game) return;
    var m = canvasXY(e);
    var aim = use3d ? BYB.Render3D.screenToAim(m.x, m.y) : BYB.Render.screenToAim(m.x, m.y);
    if (!aim) return;
    if (game.state === "pitchAim") game.aim = aim;
    else if (game.playerBatting() && (game.state === "windup" || game.state === "pitch")) {
      game.batCursor = aim;    // aim the swing
    }
  });

  hudCanvas.addEventListener("mousedown", function (e) {
    if (!game) return;
    if (game.state === "pitchAim") game.throwPlayerPitch();
    else if (game.state === "pitch" && game.playerBatting()) game.playerSwing();
  });

  window.addEventListener("keydown", function (e) {
    if (!game) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (game.state === "pitch" && game.playerBatting()) game.playerSwing();
    }
    if (e.key === "Shift") game.powerHeld = true;
    if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") {
      if (game.state === "live") game.chooseThrow(parseInt(e.key, 10));
      else game.selectPitch(e.key);
    }
    if (e.key === "e" || e.key === "E") game.armMojo();
    if (e.key === "s" || e.key === "S") game.attemptSteal();
    if (e.key === "b" || e.key === "B") game.toggleBunt();
  });

  window.addEventListener("keyup", function (e) {
    if (!game) return;
    if (e.key === "Shift") game.powerHeld = false;
  });
})();
