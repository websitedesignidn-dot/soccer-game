// River Derby — shared constants for the whole match.
// One place owns every number the game balances on, so tuning the feel
// (speeds, match length, stamina) never means hunting through files.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Top bar (scoreboard) and the stands that frame the pitch.
export const HUD_H = 64;
export const STAND_TOP_H = 40; // crowd band between scoreboard and pitch
export const STAND_BOTTOM_H = 84; // crowd band under the pitch

// The pitch itself, in canvas pixels.
export const PITCH = {
  x: 70,
  y: HUD_H + STAND_TOP_H, // 104
  w: 1140,
  h: 512,
};
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

// Goals: mouth 130 px tall, centred on the pitch middle line, net 26 px deep.
export const GOAL_MOUTH = 130;
export const GOAL_DEPTH = 26;
export const CROSSBAR_Z = 30; // a shot must be below this height to count

// Match rules.
export const MATCH_SECONDS = 120; // two-minute match
export const STEP = 1 / 60;
export const GOAL_CELEBRATION = 2.6; // seconds the GOAL banner stays up

// Bodies.
export const PLAYER_R = 13;
export const BALL_R = 7;

// Movement (px/s). A fresh player runs at base speed; tired legs slow down.
export const PLAYER_BASE_SPEED = 178;
export const GK_BASE_SPEED = 152;
export const PLAYER_ACCEL = 1500;
export const STAMINA_DRAIN = 6; // per second while running hard
export const STAMINA_REGEN = 9; // per second while walking or standing
export const MIN_SPEED_FACTOR = 0.55; // speed factor at zero stamina

// Ball.
export const BALL_FRICTION = 250; // px/s^2 while rolling on the ground
export const BALL_AIR_DRAG = 30;
export const GRAVITY = 540; // px/s^2 on the ball's height
export const PASS_SPEED = 430;
export const SHOOT_SPEED = 570;
export const SHOT_LIFT = 165; // upward speed of a shot, px/s
export const POST_BOUNCE = 0.62; // velocity kept after hitting a post

// Teams.
export const HOME = {
  id: 'home',
  name: 'RIVER REDS',
  short: 'RED',
  shirt: '#d92626',
  trim: '#ffffff',
  shorts: '#7a1010',
  attackDir: 1, // attacks the right-hand goal
};
export const AWAY = {
  id: 'away',
  name: 'HARBOR BLUES',
  short: 'BLU',
  shirt: '#2456d8',
  trim: '#ffffff',
  shorts: '#122a6b',
  attackDir: -1, // attacks the left-hand goal
};

// 5-a-side formations: [role, anchor x fraction, anchor y fraction].
// Anchors are fractions of the pitch, measured from the team's own goal.
export const FORMATION = [
  ['GK', 0.04, 0.5],
  ['DF', 0.26, 0.24],
  ['DF', 0.26, 0.76],
  ['MF', 0.52, 0.5],
  ['FW', 0.74, 0.5],
];

// Where the ball is placed for kick-off, and the kick-off countdown.
export const KICKOFF_HOLD = 0.9; // seconds of stillness after kick-off
