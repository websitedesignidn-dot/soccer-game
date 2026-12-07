// River Derby — the brains: the away team's pressing and build-up, the
// home teammates' support runs, and the goalkeepers. Attacking build-up
// matters more than chasing the ball: the AI passes out of pressure and
// shoots only from a real chance, and its pressers tire like anyone else.

import { PITCH, PITCH_CX, PITCH_CY, PLAYER_R } from './config.js';
import { clamp, dist } from './random.js';
import { ballSpeed } from './ball.js';
import {
  canTrap,
  choosePassTarget,
  doPass,
  doShoot,
  formationSpot,
  moveToward,
  trySteal,
  updateStamina,
} from './players.js';

const DECIDE_EVERY = 0.12; // seconds between AI decisions

export function createAi() {
  return { timer: 0 };
}

// One AI tick for every player that is not human-controlled. dt is the
// fixed step; decisions are re-made every DECIDE_EVERY seconds.
export function stepAi(ai, world, dt) {
  ai.timer -= dt;
  const decide = ai.timer <= 0;
  if (decide) ai.timer = DECIDE_EVERY;
  const { ball, home, away } = world;
  for (const p of home) {
    if (p.controlled) continue;
    stepTeammate(p, world, dt, decide);
  }
  for (const p of away) stepOpponent(p, world, dt, decide);
}

// --- Home teammates (not controlled) ------------------------------------
// They hold their shape, shifted toward the ball, and make runs ahead of
// the carrier instead of crowding it.

function stepTeammate(p, world, dt, decide) {
  const { ball } = world;
  const carrier = ball.owner;
  let tx;
  let ty;
  if (p.role === 'GK') {
    goalkeeperTarget(p, world);
    tx = p.targetX;
    ty = p.targetY;
  } else if (ball.passTarget === p) {
    // A pass is coming to us: run onto the ball's path to take it.
    tx = ball.x + ball.vx * 0.12;
    ty = ball.y + ball.vy * 0.12;
  } else if (carrier && carrier.team === 'home') {
    // Our team has the ball: push up, spread out, offer a passing lane.
    const spot = formationSpot(p, PITCH.w, PITCH.h, 1);
    const push = carrier === p ? 0 : 60;
    tx = clamp(spot.x + push + (ball.x - PITCH_CX) * 0.18, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    ty = clamp(spot.y + (ball.y - PITCH_CY) * 0.22, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  } else if (carrier && carrier.team === 'away') {
    // Defending: the closest home outfielder presses the carrier (the
    // human is not the whole defence); the rest fall back between
    // the ball and our goal.
    if (isClosest(p, world.home, carrier.x, carrier.y)) {
      const hard = moveToward(p, carrier.x - p.x, carrier.y - p.y, dt);
      updateStamina(p, hard, dt);
      if (trySteal(p, carrier, dt)) stealBall(world, p);
      return;
    }
    const spot = formationSpot(p, PITCH.w, PITCH.h, 1);
    tx = clamp(spot.x * 0.7 + ball.x * 0.3, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    ty = clamp(spot.y + (ball.y - PITCH_CY) * 0.25, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  } else {
    // No carrier: hold shape, shifted toward the ball.
    const spot = formationSpot(p, PITCH.w, PITCH.h, 1);
    tx = clamp(spot.x + (ball.x - PITCH_CX) * 0.18, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    ty = clamp(spot.y + (ball.y - PITCH_CY) * 0.22, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  }
  // Chase a loose ball only if we are the closest home outfielder.
  if (!carrier && ball.z < 12 && isClosest(p, world.home, ball.x, ball.y)) {
    tx = ball.x;
    ty = ball.y;
  }
  const hard = moveToward(p, tx - p.x, ty - p.y, dt);
  updateStamina(p, hard, dt);
  if (decide && !carrier && canTrap(p, ball)) trapBall(world, p);
}

// --- Away team -----------------------------------------------------------
// Two nearest outfielders press the carrier; the rest hold a line and
// mark. With the ball, they build up: dribble, pass out of pressure,
// shoot only from range.

function stepOpponent(p, world, dt, decide) {
  const { ball, away, home } = world;
  const carrier = ball.owner;
  if (p.role === 'GK') {
    goalkeeperTarget(p, world);
    const hard = moveToward(p, p.targetX - p.x, p.targetY - p.y, dt);
    updateStamina(p, hard, dt);
    return;
  }
  if (carrier && carrier.team === 'away') {
    stepAttacker(p, world, dt, decide, carrier);
    return;
  }
  if (!carrier && ball.z < 12) {
    // Loose ball: the closest away player goes for it, the rest hold shape.
    if (isClosest(p, away, ball.x, ball.y)) {
      const hard = moveToward(p, ball.x - p.x, ball.y - p.y, dt);
      updateStamina(p, hard, dt);
      if (decide && canTrap(p, ball)) trapBall(world, p);
      return;
    }
  }
  if (carrier && carrier.team === 'home') {
    stepPresser(p, world, dt, decide, carrier);
    return;
  }
  // No carrier and not chasing: hold formation, shifted toward the ball.
  const spot = formationSpot(p, PITCH.w, PITCH.h, -1);
  const tx = clamp(spot.x + (ball.x - PITCH_CX) * 0.2, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  const ty = clamp(spot.y + (ball.y - PITCH_CY) * 0.22, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  const hard = moveToward(p, tx - p.x, ty - p.y, dt);
  updateStamina(p, hard, dt);
}

function stepAttacker(p, world, dt, decide, carrier) {
  const { ball, away } = world;
  if (p === carrier) {
    // Dribble at the home goal; pass if a defender closes in, shoot
    // from inside 320 px of the goal.
    const goalX = PITCH.x;
    const dGoal = dist(p.x, p.y, goalX, PITCH_CY);
    const nearestFoe = nearestFoeDistance(p, world.home);
    if (decide) {
      if (dGoal < 320 && Math.abs(p.y - PITCH_CY) < 190) {
        doShoot(ball, p, world.random);
        world.stats.shots.away += 1;
      } else if (nearestFoe < 46) {
        const mate = choosePassTarget(p, away);
        if (mate) {
          doPass(ball, p, mate);
          world.stats.passes.away += 1;
        }
      }
    }
    const hard = moveToward(p, goalX - p.x, (PITCH_CY - p.y) * 0.4, dt);
    updateStamina(p, hard, dt);
    return;
  }
  // Support: run ahead of the carrier toward the home goal.
  const tx = clamp(p.x + -70 + (ball.x - p.x) * 0.3, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  const ty = clamp(formationSpot(p, PITCH.w, PITCH.h, -1).y + (ball.y - PITCH_CY) * 0.25, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  const hard = moveToward(p, tx - p.x, ty - p.y, dt);
  updateStamina(p, hard, dt);
}

function stepPresser(p, world, dt, decide, carrier) {
  const { away } = world;
  // The two closest outfielders press; everyone else marks a lane.
  const rank = pressRank(p, away, carrier);
  let tx;
  let ty;
  if (rank < 2) {
    tx = carrier.x;
    ty = carrier.y;
  } else {
    const spot = formationSpot(p, PITCH.w, PITCH.h, -1);
    tx = clamp(spot.x + (carrier.x - PITCH_CX) * 0.25, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    ty = clamp(spot.y + (carrier.y - PITCH_CY) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  }
  const hard = moveToward(p, tx - p.x, ty - p.y, dt);
  updateStamina(p, hard, dt);
  if (rank < 2 && trySteal(p, carrier, dt)) {
    stealBall(world, p);
  }
}

// --- Goalkeepers ---------------------------------------------------------
// Stay on the line tracking the ball's height, step out when the ball
// comes close and slow.

function goalkeeperTarget(p, world) {
  const { ball } = world;
  const ownGoalX = p.teamDef.attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  const rush = ball.z < 10 && dist(ball.x, ball.y, ownGoalX, PITCH_CY) < 240
    && ballSpeed(ball) < 260;
  const out = rush ? 46 : 14;
  p.targetX = ownGoalX + p.teamDef.attackDir * out;
  p.targetY = clamp(ball.y, PITCH_CY - 62, PITCH_CY + 62);
}

// --- Shared helpers ------------------------------------------------------

function isClosest(p, team, x, y) {
  for (const mate of team) {
    if (mate === p || mate.role === 'GK') continue;
    if (dist(mate.x, mate.y, x, y) < dist(p.x, p.y, x, y)) return false;
  }
  return true;
}

function nearestFoeDistance(p, foes) {
  let best = Infinity;
  for (const foe of foes) best = Math.min(best, dist(p.x, p.y, foe.x, foe.y));
  return best;
}

// How many teammates are closer to the carrier than p (0 = closest).
function pressRank(p, team, carrier) {
  let rank = 0;
  for (const mate of team) {
    if (mate === p || mate.role === 'GK') continue;
    if (dist(mate.x, mate.y, carrier.x, carrier.y) < dist(p.x, p.y, carrier.x, carrier.y)) rank += 1;
  }
  return rank;
}

function trapBall(world, p) {
  world.ball.owner = p;
  world.ball.lastTouch = p.team;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
}

function stealBall(world, defender) {
  const { ball } = world;
  const carrier = ball.owner;
  if (!carrier) return;
  // The ball pops loose toward the defender's own half.
  ball.owner = null;
  ball.lastTouch = defender.team;
  const angle = Math.atan2(defender.y - carrier.y, defender.x - carrier.x)
    + (world.random() - 0.5) * 0.9;
  ball.vx = Math.cos(angle) * 190;
  ball.vy = Math.sin(angle) * 190;
  ball.vz = 0;
  ball.passTarget = null;
  trapBall(world, defender);
}

export { PLAYER_R };
