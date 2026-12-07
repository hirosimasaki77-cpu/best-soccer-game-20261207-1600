// Tuning constants, team definitions and colours for Merapi Derby.
// One clear job: every number the rest of the game reads lives here.
export const VIEW_W = 960;
export const VIEW_H = 600;

// Pitch rectangle (inside the crowd ring).
export const PITCH = { x: 70, y: 64, w: 820, h: 472 };
export const GOAL_W = 26; // goal mouth depth drawn outside the pitch
export const GOAL_H = 150; // goal mouth height
export const GOAL_POST_R = 5;

export const MATCH_SECONDS = 180; // 3:00 clock
export const STEP = 1 / 60;

export const PLAYER_R = 11;
export const GK_R = 12;
export const BALL_R = 7;

export const WALK_SPEED = 165;
export const SPRINT_SPEED = 235;
export const AI_SPEED = 175;
export const GK_SPEED = 200;
export const BALL_FRICTION = 0.985; // per step at 60fps
export const BALL_STOP = 6; // px/s below which the ball rests
export const KICK_SPEED = 420;
export const PASS_SPEED = 380;
export const SHOT_SPEED = 640;
export const MAX_STAMINA = 100;
export const SPRINT_DRAIN = 34; // per second
export const STAMINA_REGEN = 16; // per second
export const STAMINA_MIN_SPRINT = 12; // need this much to sprint

export const TEAMS = {
  red: {
    key: 'red',
    name: 'MERAPI',
    short: 'MER',
    kit: '#d92626',
    trim: '#ffffff',
    gkKit: '#f2b705',
  },
  blue: {
    key: 'blue',
    name: 'SAMUDRA',
    short: 'SAM',
    kit: '#2456d8',
    trim: '#ffffff',
    gkKit: '#19b36b',
  },
};

// 5-a-side formation slots, relative to the pitch, facing +x (red attacks right).
// [x fraction of pitch width, y fraction of pitch height]
export const FORMATION = [
  { role: 'GK', x: 0.06, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.28 },
  { role: 'DF', x: 0.28, y: 0.72 },
  { role: 'MF', x: 0.52, y: 0.38 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const CROWD_COLORS = ['#e8e4d8', '#c94f4f', '#4f7ec9', '#e8b64f', '#7ec94f', '#c97ec9'];
