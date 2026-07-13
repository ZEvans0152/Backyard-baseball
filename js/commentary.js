/* Playful play-by-play lines. {B}=batter, {P}=pitcher, {F}=fielder. */
var BYB = window.BYB || (window.BYB = {});

BYB.LINES = {
  homer: [
    "{B} CRUSHES it! That ball is visiting another neighborhood!",
    "GOODBYE BASEBALL! {B} just rearranged someone's flower bed!",
    "{B} went full moonshot! Somebody check on the Hendersons' garage!",
    "That's a LES BOMBES! {B} is trotting like a superstar!",
  ],
  triple: [
    "{B} is FLYING — that's a triple! Someone tell their legs to slow down!",
    "Off the fence! {B} slides into third in a cloud of dust and glory!",
  ],
  double: [
    "{B} splits the gap! Standing double, easy money!",
    "That one rolled all the way to the tomato garden — {B} takes two!",
  ],
  single: [
    "{B} pokes one through! Base hit!",
    "Clean single for {B}. Textbook. Well, comic-book.",
    "{B} finds a hole! The scorekeeper (it's a dog) approves.",
  ],
  flyout: [
    "{F} camps under it... and squeezes it! What a grab!",
    "Skied to {F}, who barely had to move. Routine city.",
    "{B} got under that one. {F} says thanks for the souvenir!",
  ],
  groundout: [
    "Chopper to {F} — scooped and fired! {B} is out by a backpack length!",
    "{F} gobbles it up. {B} ran hard, but arithmetic wins again.",
  ],
  doubleplay: [
    "TWO! {F} turns the double play — that's the ol' 6-4-3 lemonade special!",
    "Twin killing! {F} just ruined a whole inning with one flick of the wrist!",
  ],
  strikeout: [
    "{P} pulls the string — {B} swings at a ghost! Strike three!",
    "Frozen! {B} watches strike three float by. Ouch.",
    "{B} goes down swinging! {P} is dealing today!",
    "Have a seat, {B}! That's the K special from {P}!",
  ],
  walk: [
    "{P} can't find the plate — {B} strolls to first with a free pass.",
    "Ball four! {B} takes the scenic route to first base.",
  ],
  foul: [
    "Fouled off! {B} stays alive.",
    "Spoiled it! That one's in the blackberry bushes.",
    "{B} fights it off. Someone go get that ball. Not it!",
  ],
  sacfly: [
    "Deep enough! The runner tags and scores — sac fly for {B}!",
  ],
  inning: [
    "That'll do it for the inning. Snack break!",
    "Three outs! Everybody switch sides — loser carries the equipment bag.",
  ],
  mojoBat: [
    "{B} is JUICED UP! Special swing locked in — somebody hide the windows!",
    "Uh oh. {B} has that look. The special swing is ON.",
  ],
  mojoPitch: [
    "{P}'s arm is glowing! Something special is coming to the plate!",
    "{P} reaches deep into the bag of tricks — batter, good luck!",
  ],
  hbp: [ "Oof, {B} wears one! Take your base, champ. Walk it off." ],
  stealGood: [
    "{F} takes off... SAFE! Swiped it clean!",
    "They never saw it coming — {F} steals the base and waves hello!",
    "GONE! {F} was halfway there before the pitcher even blinked!",
  ],
  stealBad: [
    "{F} goes... and gets THROWN OUT by a mile! Bold. Very bold.",
    "Caught stealing! {F} slides into a tag that was waiting with lemonade.",
  ],
  error: [
    "{F} BOOTS it! The ball, the glove, the dignity — all on the ground!",
    "Right off {F}'s glove! The scorekeeper dog is howling — E for everyone!",
    "{F} played that like it was a live raccoon. Everybody's safe!",
    "Clank! {F}'s glove turned to a frying pan on that one!",
  ],
  squirrel: [
    "A SQUIRREL has the ball! A squirrel! Play on, apparently!",
    "Squirrel on the field! It's got the ball and zero respect for the rules!",
    "The squirrel strikes again! Extra bases for everybody, courtesy of nature!",
  ],
  walkup: [
    "Now batting... {B}! The crowd of nine kids and one dog goes wild!",
    "Here comes {B}, doing the walk-up walk. Very professional.",
    "{B} steps in, taps the plate, adjusts the helmet. All business.",
    "Stepping up: {B}! Somebody's little brother is chanting the name already.",
    "{B} digs in. The pitcher does not look impressed. The pitcher should be.",
  ],
  walkupClutch: [
    "{B} steps in with the game on the line. Juice boxes are DOWN.",
    "Big spot for {B} here. The whole block is watching from the fence!",
    "Pressure? {B} eats pressure for after-school snack. Supposedly.",
  ],
  homerDeep: [
    "{B} DEMOLISHED that one — {D} feet! Somebody's dad is getting a new windshield!",
    "{D} feet of pure backyard legend from {B}! That ball has a passport now!",
    "MOONSHOT! {B} sends it {D} feet! The squirrel didn't even chase that one!",
  ],
  wallBall: [
    "CLANG! Off the fence! The neighbors definitely heard that one!",
    "That one dented the fence! Mr. Petrov is going to write a letter!",
  ],
  firstPitch: [
    "And we're underway at the sandlot! Play ball!",
  ],
  twoOutRally: [
    "Two down — {B} is the last hope this inning!",
  ],
  basesLoaded: [
    "Bases are LOADED, everybody! Grand salami on the menu?",
  ],
  fullCount: [
    "Full count! Somebody's about to be a hero or a headline.",
  ],
};

BYB.say = function (key, ctx) {
  var line = BYB.pick(BYB.LINES[key] || ["..."]);
  return line.replace(/\{B\}/g, ctx.B || "the batter")
             .replace(/\{P\}/g, ctx.P || "the pitcher")
             .replace(/\{F\}/g, ctx.F || "the fielder")
             .replace(/\{D\}/g, ctx.D || "a lot of");
};
