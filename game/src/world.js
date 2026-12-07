// River Derby — the match: screens, the clock, kick-offs, goals,
// kick-ins, stats, and who the human controls. The clock runs only
// while the match is actually being played — never on the title screen,
// never while paused, never during a goal celebration.

import {
  AWAY,
  FORMATION,
  GOAL_CELEBRATION,
  HOME,
  KICKOFF_HOLD,
  MATCH_SECONDS,
  PITCH,
  PITCH_CX,
  PITCH_CY,
  PLAYER_R,
} from './config.js';
import { clamp } from './random.js';
import { createBall, isTrappable, placeKickIn, resetBall, stepBall } from './ball.js';
import { createCrowd, excite, stepCrowd } from './crowd.js';
import { createAi, stepAi } from './ai.js';
import {
  ACTION_CONFIRM,
  ACTION_PASS,
  ACTION_PAUSE,
  ACTION_RESTART,
  ACTION_SHOOT,
  readDirection,
  takeActions,
  takeClick,
} from './input.js';
import {
  canTrap,
  choosePassTarget,
  createPlayer,
  doPass,
  doShoot,
  formationSpot,
  moveToward,
  trySteal,
  updateStamina,
} from './players.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_END = 'end';

export function createWorld(random) {
  const world = {
    random,
    screen: SCREEN_TITLE,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      passesCompleted: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
      steals: { home: 0, away: 0 },
    },
    ball: createBall(),
    crowd: createCrowd(random),
    ai: createAi(),
    home: [],
    away: [],
    controlled: null,
    message: null, // { text, sub, until }
    celebration: 0,
    kickoffHold: 0,
    lastScorer: null,
    over: false,
  };
  buildTeams(world);
  placeKickoff(world, 'home');
  return world;
}

function buildTeams(world) {
  let number = 1;
  for (const [role, fx, fy] of FORMATION) {
    world.home.push(createPlayer(HOME, role, fx, fy, number));
    number += 1;
  }
  number = 1;
  for (const [role, fx, fy] of FORMATION) {
    world.away.push(createPlayer(AWAY, role, fx, fy, number));
    number += 1;
  }
}

// Put both teams on their formation spots and the ball at the centre.
// kickoffTeam owns the ball from the centre spot.
export function placeKickoff(world, kickoffTeam) {
  for (const p of world.home) {
    const spot = formationSpot(p, PITCH.w, PITCH.h, 1);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.faceX = 1;
    p.faceY = 0;
  }
  for (const p of world.away) {
    const spot = formationSpot(p, PITCH.w, PITCH.h, -1);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.faceX = -1;
    p.faceY = 0;
  }
  resetBall(world.ball, PITCH_CX, PITCH_CY);
  const fw = world[kickoffTeam].find((p) => p.role === 'FW');
  world.ball.owner = fw;
  world.ball.lastTouch = kickoffTeam;
  world.kickoffHold = KICKOFF_HOLD;
  pickControlled(world);
}

// The human controls the home outfielder nearest the ball — or the home
// carrier when the home team has it.
export function pickControlled(world) {
  const { ball } = world;
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'GK') {
    setControlled(world, ball.owner);
    return;
  }
  let best = null;
  let bestD = Infinity;
  for (const p of world.home) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  setControlled(world, best);
}

function setControlled(world, player) {
  if (world.controlled) world.controlled.controlled = false;
  world.controlled = player;
  if (player) player.controlled = true;
}

function showMessage(world, text, sub, seconds) {
  world.message = { text, sub, t: seconds };
}

// Start a fresh match from the title or end screen.
export function startMatch(world) {
  world.score = { home: 0, away: 0 };
  world.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    passesCompleted: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
    steals: { home: 0, away: 0 },
  };
  world.clock = MATCH_SECONDS;
  world.over = false;
  world.celebration = 0;
  placeKickoff(world, 'home');
  world.screen = SCREEN_PLAY;
  showMessage(world, 'KICK OFF!', 'River Reds vs Harbor Blues', 1.6);
}

// One fixed step. Input is only read here, in the world, so the title
// screen can never advance the clock.
export function stepWorld(world, input, dt) {
  stepCrowd(world.crowd, dt);
  if (world.message) {
    world.message.t -= dt;
    if (world.message.t <= 0) world.message = null;
  }
  const actions = takeActions(input);
  const click = takeClick(input);

  if (world.screen === SCREEN_TITLE) {
    if (actions & ACTION_CONFIRM || click) startMatch(world);
    return;
  }
  if (world.screen === SCREEN_END) {
    if (actions & (ACTION_RESTART | ACTION_CONFIRM) || click) startMatch(world);
    return;
  }
  if (world.screen === SCREEN_PAUSED) {
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) world.screen = SCREEN_PLAY;
    return;
  }
  if (world.screen === SCREEN_GOAL) {
    world.celebration -= dt;
    if (world.celebration <= 0) {
      placeKickoff(world, world.lastScorer === 'home' ? 'away' : 'home');
      world.screen = SCREEN_PLAY;
    }
    return;
  }

  // SCREEN_PLAY from here on.
  if (actions & ACTION_PAUSE) {
    world.screen = SCREEN_PAUSED;
    return;
  }
  if (world.kickoffHold > 0) world.kickoffHold -= dt;

  // The clock runs only while play is live.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.over = true;
    world.screen = SCREEN_END;
    return;
  }

  const { ball } = world;
  pickControlled(world);
  const ctrl = world.controlled;

  // Human movement + actions.
  if (ctrl && world.kickoffHold <= 0) {
    const dir = readDirection(input, ctrl);
    const hard = moveToward(ctrl, dir.dx, dir.dy, dt);
    updateStamina(ctrl, hard, dt);
    if (ball.owner === ctrl && ctrl.kickCooldown <= 0) {
      if (actions & ACTION_PASS) {
        const mates = world.home.filter((p) => p !== ctrl);
        const target = choosePassTarget(ctrl, mates);
        if (target) {
          doPass(ball, ctrl, target);
          world.stats.passes.home += 1;
        }
      } else if (actions & ACTION_SHOOT) {
        doShoot(ball, ctrl, world.random);
        world.stats.shots.home += 1;
        excite(world.crowd, 0.25);
      }
    }
    // Tackle: run into the away carrier and win it back.
    if (ball.owner && ball.owner.team === 'away') {
      if (trySteal(ctrl, ball.owner, dt)) {
        stealBy(world, ctrl);
      }
    }
  }

  // AI for everyone else, then the ball — both frozen during the short
  // kick-off hold so nobody charges the taker before the whistle.
  if (world.kickoffHold <= 0) stepAi(world.ai, world, dt);
  const event = stepBall(ball, dt);
  separatePlayers(world);
  tryTraps(world);
  tryGoalkeeperSave(world);

  // Possession time accrues to whoever holds the ball.
  if (ball.owner) world.stats.possession[ball.owner.team] += dt;

  if (event.goal) {
    onGoal(world, event.goal);
    return;
  }
  if (event.out) {
    onOutOfBounds(world, event.out);
  }
}

function stealBy(world, defender) {
  const { ball } = world;
  const carrier = ball.owner;
  if (!carrier) return;
  ball.owner = null;
  ball.lastTouch = defender.team;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.passTarget = null;
  ball.owner = defender;
  world.stats.steals[defender.team] += 1;
}

function separatePlayers(world) {
  const all = [...world.home, ...world.away];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// A loose ball is trapped by the nearest player in reach. The intended
// receiver of a pass traps it first-time even while it is still fast;
// anyone else needs the ball slow. A pass that reaches its intended
// receiver counts as completed.
function tryTraps(world) {
  const { ball } = world;
  if (ball.owner || ball.z >= 12) return;
  if (ball.passTarget) {
    const target = ball.passTarget;
    if (Math.hypot(target.x - ball.x, target.y - ball.y) < PLAYER_R + 16) {
      world.stats.passesCompleted[target.team] += 1;
      ball.owner = target;
      ball.lastTouch = target.team;
      ball.passTarget = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      return;
    }
  }
  if (!isTrappable(ball)) return;
  let best = null;
  let bestD = Infinity;
  for (const p of [...world.home, ...world.away]) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PLAYER_R + 16 && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (!best) return;
  ball.owner = best;
  ball.lastTouch = best.team;
  ball.passTarget = null;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

// A goalkeeper catches a ball that crosses their reach low enough —
// checked along the ball's last step, so fast shots cannot tunnel past.
function tryGoalkeeperSave(world) {
  const { ball } = world;
  if (ball.owner || ball.z > 26) return;
  for (const gk of [...world.home, ...world.away].filter((p) => p.role === 'GK')) {
    const px = ball.prevX;
    const py = ball.prevY;
    const dx = ball.x - px;
    const dy = ball.y - py;
    const len2 = dx * dx + dy * dy;
    let t = 0;
    if (len2 > 0) {
      t = clamp(((gk.x - px) * dx + (gk.y - py) * dy) / len2, 0, 1);
    }
    const cx = px + dx * t;
    const cy = py + dy * t;
    if (Math.hypot(gk.x - cx, gk.y - cy) < PLAYER_R + 12) {
      ball.owner = gk;
      ball.lastTouch = gk.team;
      ball.passTarget = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      excite(world.crowd, 0.15);
      return;
    }
  }
}

function onGoal(world, team) {
  world.score[team] += 1;
  world.lastScorer = team;
  const name = team === 'home' ? HOME.name : AWAY.name;
  showMessage(world, 'GOAL!', `${name} score — ${world.score.home} : ${world.score.away}`, GOAL_CELEBRATION);
  excite(world.crowd, 1);
  world.celebration = GOAL_CELEBRATION;
  world.screen = SCREEN_GOAL;
}

function onOutOfBounds(world, side) {
  const { ball } = world;
  // The team that did NOT touch it last takes the kick-in.
  const taker = ball.lastTouch === 'home' ? 'away' : 'home';
  const spot = placeKickIn(ball);
  void side;
  void spot;
  const mates = world[taker];
  let nearest = mates[0];
  let bestD = Infinity;
  for (const p of mates) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      nearest = p;
    }
  }
  ball.owner = nearest;
  ball.lastTouch = taker;
  ball.passTarget = null;
  world.kickoffHold = 0.5;
  showMessage(world, 'KICK-IN', taker === 'home' ? 'River Reds ball' : 'Harbor Blues ball', 1.2);
}

// Final result text for the end screen.
export function resultText(world) {
  if (world.score.home > world.score.away) return 'RIVER REDS WIN';
  if (world.score.home < world.score.away) return 'HARBOR BLUES WIN';
  return 'DRAW';
}

// Possession share as a percentage for the end screen.
export function possessionShare(world) {
  const h = world.stats.possession.home;
  const a = world.stats.possession.away;
  const total = h + a;
  if (total <= 0) return 50;
  return Math.round((h / total) * 100);
}
