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
  { name: "Ximena Vega",    nick: "X-Ray",         pow: 5, con: 10, spd: 6, arm: 5, pit: 6, fld: 7,
    skin: "#c68642", shirt: "#00b894",
    blurb: "Sees the seams on every pitch. Umpires ask HER what the call was." },
  { name: "Bubba Barnes",   nick: "Boomer",        pow: 9, con: 5, spd: 3, arm: 7, pit: 4, fld: 4,
    skin: "#ffe0bd", shirt: "#d63031",
    blurb: "His practice swings have knocked kids off their bikes. Allegedly." },
  { name: "Izzy Delgado",   nick: "Dizzy",         pow: 4, con: 6, spd: 6, arm: 6, pit: 10, fld: 5,
    skin: "#c68642", shirt: "#e17055",
    blurb: "Nobody knows where her pitches are going. Including her. ESPECIALLY her." },
  { name: "Sam Okonkwo",    nick: "Stretch",       pow: 6, con: 6, spd: 4, arm: 6, pit: 4, fld: 9,
    skin: "#6b4423", shirt: "#0984e3",
    blurb: "Can catch a throw from either zip code without moving his feet." },
  { name: "Lily Chen",      nick: "Laser",         pow: 5, con: 7, spd: 6, arm: 10, pit: 7, fld: 7,
    skin: "#ffdbac", shirt: "#6c5ce7",
    blurb: "Once threw out a runner, a pigeon, and a frisbee. One throw." },
  { name: "Rocco Marchetti",nick: "Pockets",       pow: 6, con: 7, spd: 5, arm: 5, pit: 5, fld: 6,
    skin: "#e0ac69", shirt: "#fdcb6e",
    blurb: "Keeps sunflower seeds, two baseballs, and a sandwich in there. Somewhere." },
  { name: "Priya Anand",    nick: "Blur",          pow: 3, con: 7, spd: 10, arm: 4, pit: 5, fld: 7,
    skin: "#c68642", shirt: "#e84393",
    blurb: "The camera can't find her. Neither can the tag. Fastest kid alive, maybe." },
  { name: "Duke Kowalczyk", nick: "Tank",          pow: 10, con: 5, spd: 1, arm: 8, pit: 3, fld: 3,
    skin: "#ffe0bd", shirt: "#636e72",
    blurb: "Runs like a mailbox. Hits like a wrecking ball with a juice box." },
  { name: "Josie Freeman",  nick: "Wheels",        pow: 4, con: 8, spd: 9, arm: 5, pit: 6, fld: 8,
    skin: "#8d5524", shirt: "#00cec9",
    blurb: "Turned a pop fly into an inside-the-park homer. The fly was caught. Long story." },
  { name: "Theo Lindqvist", nick: "Brains",        pow: 5, con: 8, spd: 4, arm: 6, pit: 8, fld: 7,
    skin: "#ffe0bd", shirt: "#a29bfe",
    blurb: "Calculates launch angles during recess. Brings graph paper to the plate." },
  { name: "Coco Rivera",    nick: "Confetti",      pow: 6, con: 8, spd: 7, arm: 5, pit: 5, fld: 6,
    skin: "#c68642", shirt: "#ff7675",
    blurb: "Celebrates everything. Singles, walks, good weather. The dugout loves her." },
  { name: "Mikey Martinez", nick: "Smalls",        pow: 3, con: 6, spd: 5, arm: 3, pit: 4, fld: 5,
    skin: "#e0ac69", shirt: "#55efc4",
    blurb: "Shortest kid in the league, biggest heart on the block. You kind of have to pick him." },
];

BYB.TEAM_NAMES = ["Sluggers", "Crushers"];
BYB.RIVAL_NAMES = ["Crushers", "Rocket Pops"];

/* Global settings (menu-driven). Rookie mode widens timing/aim windows for the
 * human and makes the CPU a little sloppier. */
BYB.settings = { difficulty: "rookie" };
BYB.diff = function () {
  return BYB.settings.difficulty === "rookie"
    ? { win: 1.3, reach: 1.25, cpuMiss: 1.25, cpuSd: 1.12 }
    : { win: 1.0, reach: 1.0, cpuMiss: 1.0, cpuSd: 1.0 };
};

/* Deterministic hair color per kid (shows under the cap). */
BYB.hairFor = function (kid) {
  var colors = ["#2d2118", "#4a2f1b", "#6b4423", "#997950", "#c99755", "#8a2f1b", "#1a1a1a"];
  var h = 0;
  for (var i = 0; i < kid.name.length; i++) h = (h * 31 + kid.name.charCodeAt(i)) >>> 0;
  return colors[h % colors.length];
};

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
/* windT = delivery length (s); style shapes the 3D windup; trail colors the streak. */
BYB.PITCHES = {
  fastball:  { label: "Fastball",  key: "1", velo: 1.00, breakX: 0.0,  breakY: 0.0,  zig: 0, arc: 0, wobble: 0.12, windT: 0.5,  style: "power",  trail: 0xffffff },
  curveball: { label: "Curveball", key: "2", velo: 0.84, breakX: -1.1, breakY: -1.4, zig: 0, arc: 0, wobble: 0.2,  windT: 0.78, style: "loop",   trail: 0x7fc4ff },
  screwball: { label: "Screwball", key: "3", velo: 0.86, breakX: 1.1,  breakY: -0.6, zig: 0, arc: 0, wobble: 0.2,  windT: 0.68, style: "loop",   trail: 0xffd27f },
  changeup:  { label: "Changeup",  key: "4", velo: 0.70, breakX: -0.3, breakY: -1.0, zig: 0, arc: 0, wobble: 0.3,  windT: 0.72, style: "off",    trail: 0xc9a0ff },
  // ---- mojo specials ----
  fireball:  { label: "FIREBALL",       key: "1", velo: 1.28, breakX: 0.0, breakY: -0.3, zig: 0,   arc: 0,   wobble: 0.4, windT: 0.85, style: "power", trail: 0xff6a00, special: true, fx: "fire" },
  crazyball: { label: "CRAZY BALL",     key: "2", velo: 0.82, breakX: 0.0, breakY: -0.6, zig: 1.5, arc: 0,   wobble: 0.5, windT: 0.7,  style: "wild",  trail: 0xff44dd, special: true, fx: "rainbow" },
  floater:   { label: "SLO-MO FLOATER", key: "3", velo: 0.48, breakX: 0.3, breakY: -1.6, zig: 0.4, arc: 2.2, wobble: 0.5, windT: 0.95, style: "moon",  trail: 0xbfe8ff, special: true, fx: "sparkle" },
};

BYB.rand = function (a, b) { return a + Math.random() * (b - a); };
BYB.gauss = function () {  // ~N(0,1)
  var s = 0;
  for (var i = 0; i < 6; i++) s += Math.random();
  return (s - 3) / Math.sqrt(0.5);
};
BYB.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
BYB.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
