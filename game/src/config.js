// Neon Kickoff: every number the game runs on lives here, so tuning is one file.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

// The pitch, centred, with stands above and below it.
export const FIELD = { x: 90, y: 118, width: 1100, height: 484 };
export const GOAL = { mouth: 150, depth: 34 };

// A match lasts 90 real seconds; the clock shows it as 90 match minutes.
export const MATCH_SECONDS = 90;
export const GOAL_CELEBRATION = 2.6;

export const PLAYER = {
  radius: 16,
  speed: 238,
  sprintSpeed: 328,
  accel: 2600,
  staminaMax: 100,
  sprintDrain: 30,
  staminaRegen: 13,
  tiredAt: 25,
  kickPower: 760,
  passPower: 560,
  kickCooldown: 0.35,
};

export const BALL = {
  radius: 9,
  friction: 0.4,
  maxSpeed: 980,
  dribblePush: 1.06,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'VOLT',
    fullName: 'Volt FC',
    kit: '#22d3ee',
    kitDark: '#0e7490',
    trim: '#f0f9ff',
    attacks: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'EMBER',
    fullName: 'Ember FC',
    kit: '#fb7185',
    kitDark: '#9f1239',
    trim: '#fff1f2',
    attacks: -1, // attacks the left-hand goal
  },
};

export const BEST_KEY = 'neon-kickoff-best';
export const LIVES_UNUSED = 0;
