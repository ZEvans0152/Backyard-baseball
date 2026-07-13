/* DOM overlays: main menu, schoolyard draft, game-over screen. */
var BYB = window.BYB || (window.BYB = {});

BYB.UI = (function () {
  var innings = 3;
  var onGameStart = null;

  function $(id) { return document.getElementById(id); }

  function init(startGameCb) {
    onGameStart = startGameCb;
    document.querySelectorAll(".inning-opt").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".inning-opt").forEach(function (x) { x.classList.remove("selected"); });
        b.classList.add("selected");
        innings = parseInt(b.dataset.inn, 10);
      });
    });
    document.querySelectorAll(".announcer-opt").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".announcer-opt").forEach(function (x) { x.classList.remove("selected"); });
        b.classList.add("selected");
        BYB.SFX.tts = b.dataset.tts === "1";
      });
    });
    $("btn-play").addEventListener("click", function () {
      BYB.SFX.ding();
      $("menu").classList.add("hidden");
      showDraft();
    });
    $("btn-again").addEventListener("click", function () {
      location.reload();
    });
  }

  // ---------- draft ----------
  function showDraft() {
    var pool = BYB.KIDS.slice();
    var mine = [], theirs = [];
    var draftEl = $("draft"), poolEl = $("draft-pool");
    draftEl.classList.remove("hidden");
    poolEl.innerHTML = "";

    var cards = pool.map(function (kid, i) {
      var el = document.createElement("div");
      el.className = "kid-card";
      el.innerHTML =
        '<div class="kid-face" style="background:' + kid.skin + '; border-color:' + kid.shirt + '"></div>' +
        '<div class="kid-name">' + kid.name + "</div>" +
        '<div class="kid-nick">“' + kid.nick + "”</div>" +
        '<div class="kid-stats">POW ' + kid.pow + " · CON " + kid.con + " · SPD " + kid.spd +
        "<br>ARM " + kid.arm + " · PIT " + kid.pit + " · FLD " + kid.fld + "</div>" +
        '<div class="kid-blurb">' + kid.blurb + "</div>";
      el.addEventListener("click", function () { pickKid(i); });
      poolEl.appendChild(el);
      return el;
    });

    var taken = {};

    function refresh() {
      $("my-team").innerHTML = mine.map(function (k) { return "<li>" + k.nick + " — " + k.name + "</li>"; }).join("");
      $("cpu-team").innerHTML = theirs.map(function (k) { return "<li>" + k.nick + " — " + k.name + "</li>"; }).join("");
      $("draft-title").textContent = mine.length >= 9
        ? "Squads are set!" : "SCHOOLYARD DRAFT — your pick! (" + (9 - mine.length) + " left)";
    }

    function cpuPick() {
      // CPU captain grabs the best overall kid left
      var bi = -1, bs = -1;
      pool.forEach(function (k, i) {
        if (taken[i]) return;
        var s = k.pow + k.con + k.spd * 0.7 + k.pit * 1.2 + k.fld + k.arm * 0.6 + Math.random() * 3;
        if (s > bs) { bs = s; bi = i; }
      });
      if (bi >= 0) {
        taken[bi] = true;
        theirs.push(pool[bi]);
        cards[bi].classList.add("taken");
      }
    }

    function pickKid(i) {
      if (taken[i] || mine.length >= 9) return;
      taken[i] = true;
      mine.push(pool[i]);
      cards[i].classList.add("taken");
      BYB.SFX.ding();
      if (theirs.length < 9) cpuPick();
      refresh();
      if (mine.length >= 9) {
        setTimeout(function () {
          draftEl.classList.add("hidden");
          onGameStart(mine, theirs, innings);
        }, 700);
      }
    }

    // CPU lost the coin flip: you pick first
    refresh();
  }

  // ---------- game over ----------
  function showGameOver(game) {
    var el = $("gameover");
    el.classList.remove("hidden");
    var s0 = game.score(0), s1 = game.score(1);
    var won = s0 > s1;
    $("go-title").textContent = won ? "YOU WIN!" : (s0 === s1 ? "TIE GAME?!" : "TOUGH LOSS");
    $("go-title").style.color = won ? "#ffd23f" : "#eee";
    $("go-score").innerHTML =
      game.teams[0].name + " <b>" + s0 + "</b> — <b>" + s1 + "</b> " + game.teams[1].name;
    var t0 = game.teams[0], t1 = game.teams[1];
    $("go-stats").innerHTML =
      "Line score: " + t0.name + " [" + t0.runs.join(" ") + "] · " + t1.name + " [" + t1.runs.join(" ") + "]<br>" +
      "Hits — " + t0.name + ": " + t0.hits + " (" + t0.homers + " HR) · " +
      t1.name + ": " + t1.hits + " (" + t1.homers + " HR)<br>" +
      "Strikeouts thrown — you: " + t0.ks + " · them: " + t1.ks +
      (won ? "<br><br>The Crushers have to carry the equipment bag home. Sweet victory!"
           : "<br><br>Double or nothing tomorrow after school?");
    if (won) BYB.SFX.cheer(true); else BYB.SFX.groan();
  }

  return { init: init, showGameOver: showGameOver };
})();
