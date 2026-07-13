/* Bootstrap: canvas loop and input wiring. */
(function () {
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var game = null;
  var last = 0;
  var overShown = false;

  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    if (game) {
      game.update(dt);
      BYB.Render.draw(ctx, game);
      if (game.state === "over" && !overShown) {
        overShown = true;
        setTimeout(function () { BYB.UI.showGameOver(game); }, 900);
      }
    } else {
      ctx.fillStyle = "#2f6d31";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(loop);
  }

  function startGame(mine, theirs, innings) {
    game = new BYB.Game(mine, theirs, innings);
    window.__game = game;   // handy for debugging
    overShown = false;
    game.start();
  }

  BYB.UI.init(startGame);
  requestAnimationFrame(loop);

  // ---------- input ----------
  function canvasXY(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  }

  canvas.addEventListener("mousemove", function (e) {
    if (!game || game.state !== "pitchAim") return;
    var m = canvasXY(e);
    game.aim = BYB.Render.screenToAim(m.x, m.y);
  });

  canvas.addEventListener("mousedown", function (e) {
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
    if (e.key === "1" || e.key === "2" || e.key === "3") game.selectPitch(e.key);
    if (e.key === "e" || e.key === "E") game.armMojo();
  });

  window.addEventListener("keyup", function (e) {
    if (!game) return;
    if (e.key === "Shift") game.powerHeld = false;
  });
})();
