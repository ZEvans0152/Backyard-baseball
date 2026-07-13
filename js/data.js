/* Sandlot Sluggers — roster & constants.
 * All characters are original neighborhood kids. Stats are 1–10.
 *   pow: raw power       con: contact / hand-eye
 *   spd: running speed   arm: throwing arm
 *   pit: pitching skill  fld: glove / range
 */
var BYB = window.BYB || (window.BYB = {});

BYB.KIDS = [
  { name: "Maya Torres",    nick: "The Mayor",     pow: 6, con: 9, spd: 7, arm: 6, pit: 8, fld: 8,
    skin: "#c68642", shirt: "#e74c3c",
    blurb: "Knows everyone on the block. Ace pitcher with a curve that breaks like a rumor." },
  { name: "Tommy Grubb",    nick: "Big Rig",       pow: 10, con: 4, spd: 2, arm: 8, pit: 3, fld: 4,
    skin: "#f1c27d", shirt: "#2980b9",
    blurb: "Once hit a ball onto Old Man Petrov's roof. It's still up there." },
  { name: "Jaylen Brooks",  nick: "Jet",           pow: 4, con: 7, spd: 10, arm: 5, pit: 4, fld: 7,
    skin: "#8d5524", shirt: "#f39c12",
    blurb: "Fastest kid in three zip codes. Turns bunts into doubles." },
  { name: "Sofia Marino",   nick: "Sweeper",       pow: 5, con: 8, spd: 6, arm: 7, pit: 9, fld: 7,
    skin: "#ffdbac", shirt: "#8e44ad",
    blurb: "Her changeup has sent whole lineups back to their juice boxes." },
  { name: "Dex Okafor",     nick: "The Professor", pow: 7, con: 8, spd: 4, arm: 7, pit: 7, fld: 9,
    skin: "#6b4423", shirt: "#16a085",
    blurb: "Keeps a notebook on every batter in the league. Terrifyingly prepared." },
  { name: "Ruby Nakamura",  nick: "Rocket",        pow: 8, con: 6, spd: 6, arm: 10, pit: 6, fld: 8,
    skin: "#ffdbac", shirt: "#c0392b",
    blurb: "Threw a kid out at first. From the outfield. On a fly ball." },
  { name: "Petey Kowalski", nick: "Pickles",       pow: 3, con: 9, spd: 5, arm: 4, pit: 5, fld: 6,
    skin: "#f1c27d", shirt: "#27ae60",
    blurb: "Never met a pitch he couldn't foul off. Eats pickles between innings." },
  { name: "Angel Reyes",    nick: "Slick",         pow: 6, con: 6, spd: 8, arm: 6, pit: 6, fld: 10,
    skin: "#c68642", shirt: "#d35400",
    blurb: "The human vacuum cleaner. Nothing gets past the left side with Slick out there." },
  { name: "Bea Winters",    nick: "Stinger",       pow: 9, con: 5, spd: 5, arm: 7, pit: 5, fld: 5,
    skin: "#ffe0bd", shirt: "#2c3e50",
    blurb: "Swings so hard she once spun all the way around. Twice. Then homered." },
  { name: "Marcus Lee",     nick: "Moose",         pow: 8, con: 6, spd: 3, arm: 9, pit: 7, fld: 6,
    skin: "#e0ac69", shirt: "#7f8c8d",
    blurb: "Built like a vending machine. Throws like one fell on you." },
  { name: "Franny O'Dell",  nick: "Freckles",      pow: 4, con: 8, spd: 9, arm: 5, pit: 6, fld: 7,
    skin: "#ffe0bd", shirt: "#e67e22",
    blurb: "Steals bases and also, occasionally, your snacks. Watch your granola bar." },
  { name: "Hugo Fontaine",  nick: "Le Bomb",       pow: 9, con: 4, spd: 4, arm: 6, pit: 4, fld: 4,
    skin: "#f1c27d", shirt: "#9b59b6",
    blurb: "Moved here from Quebec. Calls home runs 'les bombes'. Hits lots of them." },
  { name: "Tasha Green",    nick: "Glove",         pow: 5, con: 7, spd: 7, arm: 8, pit: 8, fld: 9,
    skin: "#8d5524", shirt: "#1abc9c",
    blurb: "Sleeps with her mitt. It has a name. The name is classified." },
  { name: "Ollie Papadakis",nick: "Meatball",      pow: 7, con: 7, spd: 3, arm: 5, pit: 5, fld: 5,
    skin: "#e0ac69", shirt: "#34495e",
    blurb: "Powered entirely by his yiayia's cooking. Dangerous after lunch." },
  { name: "June Castillo",  nick: "Moonshot",      pow: 8, con: 7, spd: 5, arm: 6, pit: 6, fld: 6,
    skin: "#c68642", shirt: "#e84393",
    blurb: "Only hits fly balls. Very high fly balls. Bring a telescope." },
  { name: "Wally Schmidt",  nick: "Walls",         pow: 5, con: 6, spd: 4, arm: 7, pit: 7, fld: 8,
    skin: "#ffe0bd", shirt: "#0984e3",
    blurb: "Best catcher around. Once blocked a wild pitch with his lunchbox." },
  { name: "Nia Diallo",     nick: "Lightning",     pow: 6, con: 7, spd: 9, arm: 6, pit: 7, fld: 7,
    skin: "#6b4423", shirt: "#fdcb6e",
    blurb: "Struck the same spot twice. Then a third time, just to prove a point." },
  { name: "Gus Petrov",     nick: "Gramps",        pow: 7, con: 8, spd: 2, arm: 6, pit: 8, fld: 6,
    skin: "#f1c27d", shirt: "#6c5ce7",
    blurb: "Plays like a 40-year veteran. Complains about his knees. He is eleven." },
];

BYB.TEAM_NAMES = ["Sluggers", "Crushers"];

/* Field geometry (Little-League-ish backyard, feet).
 * Coordinates: home plate at (0,0), +y toward center field, +x toward right field. */
BYB.FIELD = {
  mound: 46,            // pitching distance
  base: 60,             // base path length
  fenceDist: 195,       // center field fence
  fenceDistLine: 165,   // down the lines
  fenceHeight: 6,
  positions: {          // default defensive spots [x, y]
    P:  [0, 46],  C:  [0, -5],
    "1B": [48, 44], "2B": [26, 76], SS: [-26, 76], "3B": [-48, 44],
    LF: [-72, 138], CF: [0, 158], RF: [72, 138],
  },
};

BYB.BASES = (function () {
  var b = BYB.FIELD.base, d = b / Math.SQRT2;
  return [ [0, 0], [d, d], [0, 2 * d], [-d, d] ];   // home, 1st, 2nd, 3rd
})();

/* Strike zone at the plate (feet). */
BYB.ZONE = { left: -0.85, right: 0.85, bot: 1.4, top: 3.4 };

/* The full arsenal. breakX/breakY bend the path toward the plate; zig adds an
 * S-wiggle on the way in; arc floats the whole flight. Specials cost a full
 * mojo meter and get their own visual effects (fx). */
BYB.PITCHES = {
  fastball:  { label: "Fastball",  key: "1", velo: 1.00, breakX: 0.0,  breakY: 0.0,  zig: 0,   arc: 0,   wobble: 0.12 },
  curveball: { label: "Curveball", key: "2", velo: 0.84, breakX: -1.1, breakY: -1.4, zig: 0,   arc: 0,   wobble: 0.2 },
  screwball: { label: "Screwball", key: "3", velo: 0.86, breakX: 1.1,  breakY: -0.6, zig: 0,   arc: 0,   wobble: 0.2 },
  changeup:  { label: "Changeup",  key: "4", velo: 0.70, breakX: -0.3, breakY: -1.0, zig: 0,   arc: 0,   wobble: 0.3 },
  // ---- mojo specials ----
  fireball:  { label: "FIREBALL",       key: "1", velo: 1.28, breakX: 0.0, breakY: -0.3, zig: 0,   arc: 0,   wobble: 0.4, special: true, fx: "fire" },
  crazyball: { label: "CRAZY BALL",     key: "2", velo: 0.82, breakX: 0.0, breakY: -0.6, zig: 1.5, arc: 0,   wobble: 0.5, special: true, fx: "rainbow" },
  floater:   { label: "SLO-MO FLOATER", key: "3", velo: 0.48, breakX: 0.3, breakY: -1.6, zig: 0.4, arc: 2.2, wobble: 0.5, special: true, fx: "sparkle" },
};

BYB.rand = function (a, b) { return a + Math.random() * (b - a); };
BYB.gauss = function () {  // ~N(0,1)
  var s = 0;
  for (var i = 0; i < 6; i++) s += Math.random();
  return (s - 3) / Math.sqrt(0.5);
};
BYB.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
BYB.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
