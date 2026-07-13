/* Season mode: a 6-game schedule against two rival squads plus a championship
 * game, with cumulative player stats persisted in localStorage. */
var BYB = window.BYB || (window.BYB = {});

BYB.Season = (function () {
  var KEY = "byb-season-v1";
  var state = null;

  function kidByName(name) {
    for (var i = 0; i < BYB.KIDS.length; i++) if (BYB.KIDS[i].name === name) return BYB.KIDS[i];
    return null;
  }

  function overall(k) {
    return k.pow + k.con + k.spd * 0.7 + k.pit * 1.2 + k.fld + k.arm * 0.6;
  }

  function blankStats() {
    return { g: 0, pa: 0, ab: 0, h: 0, d2: 0, d3: 0, hr: 0, rbi: 0, r: 0,
             bb: 0, so: 0, sb: 0, cs: 0, po: 0, pk: 0, pbb: 0, ph: 0, pr: 0 };
  }

  function newSeason(myKids, innings) {
    var taken = {};
    myKids.forEach(function (k) { taken[k.name] = true; });
    var rest = BYB.KIDS.filter(function (k) { return !taken[k.name]; })
                       .sort(function (a, b) { return overall(b) - overall(a); });
    // rivals alternate picks from the leftover pool, best first
    var rivalKids = [[], []];
    for (var i = 0; i < 18 && i < rest.length; i++) rivalKids[i % 2].push(rest[i]);
    var bestArm = myKids.slice().sort(function (a, b) { return b.pit - a.pit; })[0];
    state = {
      innings: innings || 3,
      myTeam: myKids.map(function (k) { return k.name; }),
      myOrder: myKids.map(function (k) { return k.name; }),
      myPitcher: bestArm.name,
      rivals: [
        { name: BYB.RIVAL_NAMES[0], kids: rivalKids[0].map(function (k) { return k.name; }), w: 0, l: 0 },
        { name: BYB.RIVAL_NAMES[1], kids: rivalKids[1].map(function (k) { return k.name; }), w: 0, l: 0 },
      ],
      schedule: [],
      gameIndex: 0,
      w: 0, l: 0,
      stats: {},
      done: false, champion: false,
    };
    for (var gI = 0; gI < 6; gI++) {
      state.schedule.push({ opp: gI % 2, played: false, my: 0, their: 0, champ: false });
    }
    state.schedule.push({ opp: -1, played: false, my: 0, their: 0, champ: true });
    save();
    return state;
  }

  function championOpp() {
    // the tougher rival (more wins against you) gets the title game
    return state.rivals[0].w >= state.rivals[1].w ? 0 : 1;
  }

  function nextGame() {
    if (!state || state.done) return null;
    var g = state.schedule[state.gameIndex];
    if (!g) return null;
    var oppIdx = g.champ ? championOpp() : g.opp;
    var order = state.myOrder && state.myOrder.length === 9 ? state.myOrder : state.myTeam;
    return {
      index: state.gameIndex,
      champ: g.champ,
      oppName: state.rivals[oppIdx].name,
      oppKids: state.rivals[oppIdx].kids.map(kidByName),
      myKids: order.map(kidByName),
      pitcherName: state.myPitcher,
      innings: state.innings,
    };
  }

  function setLineup(orderNames, pitcherName) {
    if (!state) return;
    state.myOrder = orderNames.slice();
    state.myPitcher = pitcherName;
    save();
  }

  function statFor(name) {
    if (!state.stats[name]) state.stats[name] = blankStats();
    return state.stats[name];
  }

  function recordGame(game) {
    if (!state || state.done) return;
    var entry = state.schedule[state.gameIndex];
    var oppIdx = entry.champ ? championOpp() : entry.opp;
    entry.played = true;
    entry.oppName = state.rivals[oppIdx].name;
    entry.my = game.score(0);
    entry.their = game.score(1);
    var won = entry.my > entry.their;
    if (won) { state.w++; state.rivals[oppIdx].l++; }
    else { state.l++; state.rivals[oppIdx].w++; }
    // merge per-player game stats
    Object.keys(game.stats || {}).forEach(function (name) {
      var src = game.stats[name], dst = statFor(name);
      dst.g++;
      Object.keys(src).forEach(function (k) { if (k in dst && k !== "g") dst[k] += src[k]; });
    });
    if (entry.champ) {
      state.done = true;
      state.champion = won;
    }
    state.gameIndex++;
    save();
  }

  function avg(s) {
    return s.ab > 0 ? (s.h / s.ab).toFixed(3).replace(/^0/, "") : "—";
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  function load() {
    if (state) return state;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) state = JSON.parse(raw);
    } catch (e) { state = null; }
    return state;
  }
  function clear() {
    state = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* ok */ }
  }

  return {
    newSeason: newSeason, load: load, clear: clear, save: save,
    nextGame: nextGame, recordGame: recordGame, avg: avg, setLineup: setLineup,
    get: function () { return state; },
    kidByName: kidByName,
  };
})();
