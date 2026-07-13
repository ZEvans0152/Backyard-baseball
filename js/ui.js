/* DOM overlays: main menu, schoolyard draft, season hub, game-over screen. */
var BYB = window.BYB || (window.BYB = {});

BYB.UI = (function () {
  var innings = 3;
  var mode = "quick";           // "quick" | "season"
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
    document.querySelectorAll(".diff-opt").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".diff-opt").forEach(function (x) { x.classList.remove("selected"); });
        b.classList.add("selected");
        BYB.settings.difficulty = b.dataset.diff;
      });
    });

    $("btn-play").addEventListener("click", function () {
      BYB.SFX.ding();
      mode = "quick";
      $("menu").classList.add("hidden");
      showDraft();
    });
    $("btn-season").addEventListener("click", function () {
      BYB.SFX.ding();
      mode = "season";
      BYB.Season.clear();
      $("menu").classList.add("hidden");
      showDraft();
    });
    $("btn-continue").addEventListener("click", function () {
      BYB.SFX.ding();
      mode = "season";
      $("menu").classList.add("hidden");
      showSeasonHub();
    });
    $("btn-next-game").addEventListener("click", function () {
      var next = BYB.Season.nextGame();
      if (!next) return;
      BYB.SFX.ding();
      $("season").classList.add("hidden");
      onGameStart(next.myKids, next.oppKids, next.innings,
                  { homeName: next.oppName, season: true, champ: next.champ,
                    pitcherName: next.pitcherName });
    });
    $("btn-edit-lineup").addEventListener("click", function () {
      var s = BYB.Season.get();
      if (!s) return;
      $("season").classList.add("hidden");
      var order = (s.myOrder || s.myTeam).map(BYB.Season.kidByName);
      showLineupEditor(order, s.myPitcher, function (names, pName) {
        BYB.Season.setLineup(names, pName);
        showSeasonHub();
      });
    });
    $("btn-abandon").addEventListener("click", function () {
      BYB.Season.clear();
      $("season").classList.add("hidden");
      $("menu").classList.remove("hidden");
      refreshContinue();
    });
    $("btn-again").addEventListener("click", function () {
      if (mode === "season" && BYB.Season.get()) {
        $("gameover").classList.add("hidden");
        showSeasonHub();
      } else {
        location.reload();
      }
    });
    refreshContinue();
  }

  function refreshContinue() {
    var saved = BYB.Season.load();
    $("btn-continue").classList.toggle("hidden", !saved || saved.done);
  }

  // ---------- draft ----------
  function showDraft() {
    var pool = BYB.KIDS.slice();
    var mine = [], theirs = [];
    var draftEl = $("draft"), poolEl = $("draft-pool");
    draftEl.classList.remove("hidden");
    poolEl.innerHTML = "";
    $("draft-sub").textContent = mode === "season"
      ? "Pick your 9 for the whole season. The rival squads form from who's left."
      : "Pick your squad. The Crushers' captain picks after you. 9 kids each.";
    $("cpu-team-name").textContent = mode === "season" ? "Rival captains are waiting..." : "Crushers";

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
        ? "Squad is set!" : "SCHOOLYARD DRAFT — your pick! (" + (9 - mine.length) + " left)";
    }

    function cpuPick() {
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
      if (mode === "quick" && theirs.length < 9) cpuPick();
      refresh();
      if (mine.length >= 9) {
        setTimeout(function () {
          draftEl.classList.add("hidden");
          if (mode === "season") {
            BYB.Season.newSeason(mine, innings);
            var s = BYB.Season.get();
            showLineupEditor(mine, s.myPitcher, function (names, pName) {
              BYB.Season.setLineup(names, pName);
              showSeasonHub();
            });
          } else {
            var bestArm = mine.slice().sort(function (a, b) { return b.pit - a.pit; })[0];
            showLineupEditor(mine, bestArm.name, function (names, pName) {
              var ordered = names.map(BYB.Season.kidByName);
              onGameStart(ordered, theirs, innings, { pitcherName: pName });
            });
          }
        }, 700);
      }
    }

    refresh();
  }

  // ---------- lineup editor ----------
  function showLineupEditor(kids, pitcherName, done) {
    var el = $("lineup"), rowsEl = $("lineup-rows");
    el.classList.remove("hidden");
    var order = kids.slice();
    var pitcher = pitcherName || order[0].name;

    function render() {
      rowsEl.innerHTML = "";
      order.forEach(function (k, i) {
        var row = document.createElement("div");
        row.className = "lu-row";
        row.innerHTML =
          '<span class="lu-ord">' + (i + 1) + '</span>' +
          '<span class="lu-name">“' + k.nick + '” ' + k.name + '</span>' +
          '<span class="lu-stats">POW ' + k.pow + ' CON ' + k.con + ' SPD ' + k.spd + ' PIT ' + k.pit + '</span>';
        var up = document.createElement("button");
        up.textContent = "▲";
        up.disabled = i === 0;
        up.addEventListener("click", function () {
          order.splice(i - 1, 0, order.splice(i, 1)[0]);
          render();
        });
        var down = document.createElement("button");
        down.textContent = "▼";
        down.disabled = i === order.length - 1;
        down.addEventListener("click", function () {
          order.splice(i + 1, 0, order.splice(i, 1)[0]);
          render();
        });
        var p = document.createElement("button");
        p.className = "lu-pitch" + (pitcher === k.name ? " on" : "");
        p.textContent = pitcher === k.name ? "⚾ PITCHER" : "⚾";
        p.title = "Make " + k.nick + " the starting pitcher";
        p.addEventListener("click", function () { pitcher = k.name; render(); });
        row.appendChild(up); row.appendChild(down); row.appendChild(p);
        rowsEl.appendChild(row);
      });
    }
    render();

    $("btn-lineup-done").onclick = function () {
      BYB.SFX.ding();
      el.classList.add("hidden");
      done(order.map(function (k) { return k.name; }), pitcher);
    };
  }

  // ---------- season hub ----------
  function showSeasonHub() {
    var s = BYB.Season.load();
    if (!s) { $("menu").classList.remove("hidden"); return; }
    var el = $("season");
    el.classList.remove("hidden");

    $("season-title").textContent = s.done
      ? (s.champion ? "🏆 BACKYARD CHAMPIONS! 🏆" : "SEASON OVER — get 'em next summer")
      : "SEASON — Game " + (s.gameIndex + 1) + " of " + s.schedule.length;

    // standings
    var rows = [["Sluggers (you)", s.w, s.l]].concat(
      s.rivals.map(function (r) { return [r.name, r.w, r.l]; }));
    rows.sort(function (a, b) { return b[1] - a[1]; });
    $("season-standings").innerHTML =
      "<table><tr><th>Team</th><th>W</th><th>L</th></tr>" +
      rows.map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td><td>" + r[2] + "</td></tr>"; }).join("") +
      "</table>";

    // schedule
    $("season-schedule").innerHTML = s.schedule.map(function (gm, i) {
      var tag = gm.champ ? '<span class="champ-tag">CHAMPIONSHIP</span>' : "Game " + (i + 1);
      if (gm.played) {
        var res = gm.my > gm.their
          ? '<span class="win">W ' + gm.my + "–" + gm.their + "</span>"
          : '<span class="loss">L ' + gm.my + "–" + gm.their + "</span>";
        return '<div class="sched-line">' + tag + " vs " + gm.oppName + " — " + res + "</div>";
      }
      var opp = gm.champ ? "the top rival" : s.rivals[gm.opp].name;
      var now = i === s.gameIndex ? " ← next" : "";
      return '<div class="sched-line">' + tag + " vs " + opp + now + "</div>";
    }).join("");

    // batting stats for your team, best average first
    var lines = s.myTeam.map(function (name) {
      var k = BYB.Season.kidByName(name);
      var st = s.stats[name] || { ab: 0, h: 0, hr: 0, rbi: 0, r: 0, sb: 0 };
      return { nick: k ? k.nick : name, st: st };
    }).sort(function (a, b) {
      return (b.st.ab ? b.st.h / b.st.ab : 0) - (a.st.ab ? a.st.h / a.st.ab : 0);
    });
    $("season-stats").innerHTML =
      "<table><tr><th>Player</th><th>AB</th><th>H</th><th>HR</th><th>RBI</th><th>R</th><th>SB</th><th>AVG</th></tr>" +
      lines.map(function (L) {
        return "<tr><td>" + L.nick + "</td><td>" + L.st.ab + "</td><td>" + L.st.h + "</td><td>" +
               L.st.hr + "</td><td>" + L.st.rbi + "</td><td>" + L.st.r + "</td><td>" + L.st.sb +
               "</td><td>" + BYB.Season.avg(L.st) + "</td></tr>";
      }).join("") +
      "</table>";

    var next = BYB.Season.nextGame();
    $("btn-next-game").style.display = s.done ? "none" : "";
    if (next) {
      $("btn-next-game").textContent = next.champ
        ? "🏆 CHAMPIONSHIP vs " + next.oppName + "!"
        : "PLAY GAME " + (next.index + 1) + ": vs " + next.oppName;
    }
  }

  // ---------- game over ----------
  function showGameOver(game) {
    if (mode === "season") BYB.Season.recordGame(game);

    var el = $("gameover");
    el.classList.remove("hidden");
    var s0 = game.score(0), s1 = game.score(1);
    var won = s0 > s1;
    $("go-title").textContent = won ? "YOU WIN!" : (s0 === s1 ? "TIE GAME?!" : "TOUGH LOSS");
    $("go-title").style.color = won ? "#ffd23f" : "#eee";
    $("go-score").innerHTML =
      game.teams[0].name + " <b>" + s0 + "</b> — <b>" + s1 + "</b> " + game.teams[1].name;

    // MVP: best batting line across both teams
    var mvp = null, mvpScore = -1, mvpLine = "";
    Object.keys(game.stats).forEach(function (name) {
      var st = game.stats[name];
      var sc = st.h + st.hr * 2 + st.rbi + st.r * 0.5 + st.sb * 0.5 + st.pk * 0.7;
      if (sc > mvpScore) {
        mvpScore = sc; mvp = name;
        mvpLine = st.h + "-for-" + st.ab +
                  (st.hr ? ", " + st.hr + " HR" : "") +
                  (st.rbi ? ", " + st.rbi + " RBI" : "") +
                  (st.pk ? ", " + st.pk + " K pitching" : "");
      }
    });

    var t0 = game.teams[0], t1 = game.teams[1];
    $("go-stats").innerHTML =
      "Line score: " + t0.name + " [" + t0.runs.join(" ") + "] · " + t1.name + " [" + t1.runs.join(" ") + "]<br>" +
      "Hits — " + t0.name + ": " + t0.hits + " (" + t0.homers + " HR) · " +
      t1.name + ": " + t1.hits + " (" + t1.homers + " HR)<br>" +
      (mvp && mvpScore > 0 ? "⭐ Player of the game: <b>" + mvp + "</b> (" + mvpLine + ")<br>" : "") +
      (mode === "season"
        ? "<br>Stats saved to your season."
        : (won ? "<br>The other team carries the equipment bag home. Sweet victory!"
               : "<br>Double or nothing tomorrow after school?"));
    $("btn-again").textContent = mode === "season" ? "BACK TO SEASON" : "PLAY AGAIN";
    if (won) BYB.SFX.cheer(true); else BYB.SFX.groan();
  }

  return { init: init, showGameOver: showGameOver, showSeasonHub: showSeasonHub };
})();
