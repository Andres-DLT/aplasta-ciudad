// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html).
// Units: distances in world units (one building block is 2 wide), times in seconds.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  shake: { value: 1, min: 0, max: 1, step: 0.1 },                 // camera shake strength; 0 is a calm camera

  // ---- the round
  roundTime: { value: 240, min: 60, max: 600, step: 10 },         // seconds on the clock
  winPercent: { value: 90, min: 50, max: 100, step: 1 },          // % of the city's blocks that must fall to win
  crumbleFrac: { value: 0.2, min: 0, max: 0.5, step: 0.05 },      // a building with this fraction left finishes falling by itself
  crumbleDelay: { value: 0.9, min: 0.2, max: 3, step: 0.1 },      // seconds before the last of a building goes

  // ---- the monster
  monsterHp: { value: 100, min: 20, max: 300, step: 5 },          // health
  walkSpeed: { value: 12, min: 4, max: 24, step: 0.5 },           // units per second
  turnRate: { value: 4.5, min: 1, max: 12, step: 0.5 },           // radians per second toward the way you walk
  punchTime: { value: 0.42, min: 0.2, max: 1, step: 0.02 },       // seconds for a whole punch
  punchReach: { value: 7, min: 3, max: 14, step: 0.5 },         // how far ahead the fist lands
  punchRadius: { value: 3.8, min: 2, max: 8, step: 0.2 },         // size of the blow
  punchHeight: { value: 6, min: 1, max: 10, step: 0.5 },          // height of the blow above the ground
  punchDamage: { value: 2, min: 1, max: 6, step: 1 },             // brick has 3 hp, wood and glass 1
  stompTime: { value: 0.65, min: 0.3, max: 1.2, step: 0.05 },     // seconds for a whole stomp
  stompCooldown: { value: 1.2, min: 0.4, max: 4, step: 0.1 },     // seconds before the next stomp
  stompRadius: { value: 8, min: 4, max: 18, step: 0.5 },         // shockwave radius on the ground
  stompMaxHeight: { value: 4, min: 2, max: 12, step: 0.5 },       // how high up a building the shockwave bites
  stompDamage: { value: 1, min: 1, max: 4, step: 1 },             // damage to each block it reaches
  breathPitch: { value: -0.6, min: -1.2, max: 0, step: 0.05 },        // how far the flame points down when there is nothing in the air to aim at, radians
  breathTankDamage: { value: 5, min: 1, max: 12, step: 0.5 },     // damage per second to a tank in the flame
  hitPause: { value: 0.05, min: 0, max: 0.2, step: 0.01 },        // seconds the game holds still on a heavy hit
  breathCost: { value: 26, min: 5, max: 80, step: 1 },            // fury spent per second of fire
  breathRange: { value: 20, min: 6, max: 30, step: 1 },           // how far the flame reaches
  breathAngle: { value: 0.55, min: 0.15, max: 1.2, step: 0.05 },  // half-width of the flame, radians
  breathGlassTime: { value: 0.8, min: 0.2, max: 3, step: 0.1 },   // seconds of flame to shatter glass
  breathHeliDamage: { value: 6, min: 1, max: 12, step: 0.5 },   // damage per second to a helicopter in the flame
  rageStart: { value: 45, min: 0, max: 100, step: 5 },            // fury at the start (of 100)
  rageGain: { value: 0.35, min: 0, max: 3, step: 0.1 },            // fury gained per block that falls
  healBase: { value: 2, min: 0, max: 10, step: 0.5 },             // % health back for a whole building down
  healPerBlock: { value: 0.06, min: 0, max: 0.3, step: 0.01 },    // plus this per block the building had
  healMax: { value: 12, min: 2, max: 40, step: 1 },               // cap on that
  rayGain: { value: 0.55, min: 0.1, max: 3, step: 0.05 },         // beam charge (of 100) per block you bring down
  rayRange: { value: 72, min: 30, max: 140, step: 2 },            // how far the beam reaches
  rayWidth: { value: 4.4, min: 2, max: 10, step: 0.2 },           // half-width of the street it clears
  rayTime: { value: 1.0, min: 0.5, max: 2, step: 0.05 },          // seconds for the whole beam, wind-up included

  // ---- fire
  burnTime: { value: 5.5, min: 2, max: 15, step: 0.5 },           // seconds a wooden block burns before it falls
  spreadRadius: { value: 5.4, min: 2, max: 10, step: 0.2 },       // how far fire jumps between wooden blocks
  spreadChance: { value: 0.45, min: 0.05, max: 1, step: 0.05 },   // chance a neighbour catches, every half second
  burnInside: { value: 2.6, min: 1, max: 12, step: 0.2 },         // seconds a brick or glass block burns from within before it falls
  climbChance: { value: 0.46, min: 0, max: 1, step: 0.02 },       // chance it climbs to the floor above, every half second
  brickHeat: { value: 0.4, min: 0.1, max: 3, step: 0.1 },         // seconds of the monster's fire for brick to catch
  lavaMelt: { value: 0.5, min: 0, max: 3, step: 0.05 },           // what a pool of lava takes from a ground-floor block every 0.4 s (brick has 3)
  tankBlast: { value: 9, min: 4, max: 16, step: 0.5 },            // radius of a fuel tank blast

  // ---- score
  pointsSoldier: { value: 25, min: 1, max: 200, step: 1 },
  pointsTank: { value: 150, min: 10, max: 600, step: 10 },
  pointsHeli: { value: 250, min: 10, max: 800, step: 10 },
  pointsFuel: { value: 60, min: 5, max: 300, step: 5 },
  rageSoldier: { value: 1.5, min: 0, max: 10, step: 0.5 },        // fury gained per soldier, tank and helicopter brought down
  rageTank: { value: 10, min: 0, max: 40, step: 1 },
  rageHeli: { value: 15, min: 0, max: 40, step: 1 },
  pointsWood: { value: 8, min: 1, max: 100, step: 1 },            // points per wooden block
  pointsBrick: { value: 20, min: 1, max: 100, step: 1 },          // per brick block
  pointsGlass: { value: 12, min: 1, max: 100, step: 1 },          // per glass block
  buildingBonus: { value: 6, min: 0, max: 30, step: 1 },          // bonus per block of a building brought down
  comboWindow: { value: 2.4, min: 0.5, max: 6, step: 0.1 },       // seconds to keep the chain going
  comboStep: { value: 14, min: 4, max: 60, step: 1 },             // blocks per +1 on the multiplier
  comboMax: { value: 8, min: 2, max: 20, step: 1 },               // highest multiplier

  // ---- the army: waves start at these times and come back busier
  soldierStart: { value: 25, min: 5, max: 120, step: 5 },         // first soldiers
  soldierEvery: { value: 22, min: 8, max: 60, step: 1 },          // seconds between groups
  soldierGroup: { value: 6, min: 2, max: 16, step: 1 },           // soldiers in the first group (+2 every other wave)
  soldierMax: { value: 26, min: 6, max: 40, step: 1 },            // alive at once
  soldierHp: { value: 1, min: 1, max: 4, step: 1 },
  soldierSpeed: { value: 6.5, min: 2, max: 14, step: 0.5 },       // units per second
  soldierRange: { value: 26, min: 10, max: 50, step: 1 },         // they stop and shoot from here
  soldierFire: { value: 1.4, min: 0.4, max: 5, step: 0.1 },       // seconds between shots
  soldierDamage: { value: 0.35, min: 0.05, max: 3, step: 0.05 },  // health lost per hit
  tankStart: { value: 60, min: 20, max: 200, step: 5 },          // first tank
  tankEvery: { value: 30, min: 10, max: 90, step: 1 },            // seconds between tanks
  tankMax: { value: 3, min: 1, max: 6, step: 1 },                 // alive at once (the final wave adds more)
  tankHp: { value: 7, min: 2, max: 20, step: 1 },
  tankSpeed: { value: 4.2, min: 1, max: 10, step: 0.2 },          // units per second
  tankRange: { value: 38, min: 15, max: 60, step: 1 },            // it stops and fires from here
  tankFire: { value: 3.4, min: 1.2, max: 8, step: 0.1 },          // seconds between shells
  tankWarn: { value: 1.1, min: 0.5, max: 2.5, step: 0.1 },        // seconds the red mark shows before the shell lands
  tankSplash: { value: 5.5, min: 2, max: 10, step: 0.5 },         // radius of the blast on the mark
  tankDamage: { value: 15, min: 2, max: 40, step: 1 },            // health lost per shell
  heliStart: { value: 120, min: 40, max: 220, step: 5 },          // first helicopter
  heliEvery: { value: 38, min: 15, max: 90, step: 1 },            // seconds between helicopters
  heliMax: { value: 2, min: 1, max: 4, step: 1 },                 // alive at once (the final wave adds more)
  heliHp: { value: 4, min: 1, max: 12, step: 0.5 },
  heliSpeed: { value: 22, min: 10, max: 50, step: 1 },            // units per second on a pass
  heliWarn: { value: 1.4, min: 0.6, max: 3, step: 0.1 },          // seconds the red line shows before the pass
  heliDamage: { value: 3, min: 0.5, max: 12, step: 0.5 },         // health lost per rocket that lands on you
  finalWave: { value: 180, min: 60, max: 300, step: 5 },          // seconds: the last, biggest wave
  jetEvery: { value: 24, min: 8, max: 80, step: 1 },              // seconds between bombing runs, from alert 3 on
  jetWarn: { value: 1.7, min: 0.8, max: 3.5, step: 0.1 },         // seconds the red line shows before the jet arrives
  jetSpeed: { value: 95, min: 40, max: 160, step: 5 },            // units per second
  jetSplash: { value: 5, min: 2, max: 9, step: 0.5 },             // radius of each bomb
  jetDamage: { value: 9, min: 1, max: 30, step: 1 },              // health lost per bomb that lands on you

  // ---- the boss at the end of each campaign level (its health and attacks are in campaign.js)
  bossPunchMult: { value: 4, min: 1, max: 10, step: 0.5 },        // a punch on the boss does this many times its damage to blocks
  bossStompDamage: { value: 9, min: 1, max: 30, step: 1 },        // a stomp that reaches the boss
  bossSpecialDps: { value: 16, min: 2, max: 60, step: 1 },        // the special, per second, on the boss
  bossRayDamage: { value: 70, min: 10, max: 200, step: 5 },       // the beam on the boss
  pointsBoss: { value: 2500, min: 100, max: 10000, step: 100 },   // times the boss's number (1 to 5)

  // ---- VS: monster against monster (players.js)
  vsPunchMult: { value: 2, min: 0.5, max: 8, step: 0.5 },       // a punch on the other monster does this many times its damage to blocks
  vsStompDamage: { value: 7, min: 1, max: 30, step: 1 },          // a stomp that reaches the other monster
  vsRayDamage: { value: 26, min: 5, max: 80, step: 1 },           // the beam on the other monster

  // ---- the camera
  camDist: { value: 44, min: 20, max: 70, step: 1 },              // distance behind the monster
  camPitch: { value: 0.55, min: 0.25, max: 1.15, step: 0.05 },    // height of the view, radians above the ground
  camFov: { value: 60, min: 40, max: 85, step: 1 },               // degrees
  touchCam: { value: 1, min: 0.3, max: 3, step: 0.1 },            // how fast a thumb or a gamepad's right stick turns the camera

  // ---- the look
  fireLight: { value: 1, min: 0, max: 2, step: 0.1 },             // how strongly fires, the breath and explosions light the city
  stepShake: { value: 0.14, min: 0, max: 0.6, step: 0.02 },       // the camera's jolt at each footstep
};
