// River Derby — the players: who they are, how they move, how tired
// they get, and the three things a player can do with the ball:
// dribble it, pass it, or shoot it.

import {
  GK_BASE_SPEED,
  MIN_SPEED_FACTOR,
  PASS_SPEED,
  PITCH,
  PLAYER_ACCEL,
  PLAYER_BASE_SPEED,
  PLAYER_R,
  SHOOT_SPEED,
  SHOT_LIFT,
  STAMINA_DRAIN,
  STAMINA_REGEN,
} from './config.js';
import { clamp, dist } from './random.js';
import { kick } from './ball.js';

export const ROLE_GK = 'GK';

// (Teams are built in world.js, which owns the team table and the
// kick-off layout; this file owns the per-player logic.)

export function createPlayer(team, role, anchorX, anchorY, number) {
  return {
    team: team.id,
    teamDef: team,
    role,
    number,
    anchorX, // formation anchor, pitch fractions from own goal
    anchorY,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team.attackDir,
    faceY: 0,
    stamina: 100,
    kickCooldown: 0,
    stealTimer: 0,
    controlled: false,
    // AI scratch state, reset by ai.js each decision tick.
    targetX: 0,
    targetY: 0,
    wantPass: false,
    wantShoot: false,
  };
}

// Where a player stands at kick-off, from the formation anchor.
export function formationSpot(player, pitchW, pitchH, attackDir) {
  const fromOwnGoal = player.anchorX;
  const fx = attackDir > 0 ? fromOwnGoal : 1 - fromOwnGoal;
  return {
    x: PITCH.x + fx * pitchW,
    y: PITCH.y + player.anchorY * pitchH,
  };
}

// Speed right now: tired legs run slower, goalkeepers a touch slower.
export function currentMaxSpeed(player) {
  const base = player.role === ROLE_GK ? GK_BASE_SPEED : PLAYER_BASE_SPEED;
  const factor = MIN_SPEED_FACTOR + (1 - MIN_SPEED_FACTOR) * (player.stamina / 100);
  return base * factor;
}

// Steer toward a desired velocity, capped by the player's current max
// speed. Returns true when the player is running hard (for stamina).
export function moveToward(player, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  const max = currentMaxSpeed(player);
  let wantX = 0;
  let wantY = 0;
  if (len > 0.001) {
    wantX = (dx / len) * max;
    wantY = (dy / len) * max;
  }
  player.vx += clamp(wantX - player.vx, -PLAYER_ACCEL * dt, PLAYER_ACCEL * dt);
  player.vy += clamp(wantY - player.vy, -PLAYER_ACCEL * dt, PLAYER_ACCEL * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Players stay on the pitch; goalkeepers stay near their own box.
  player.x = clamp(player.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  player.y = clamp(player.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  if (player.role === ROLE_GK) {
    // A goalkeeper never strays far from the goal they defend.
    const ownGoalX = player.teamDef.attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
    const minX = Math.min(ownGoalX, ownGoalX + player.teamDef.attackDir * 130);
    const maxX = Math.max(ownGoalX, ownGoalX + player.teamDef.attackDir * 130);
    player.x = clamp(player.x, minX, maxX);
  }
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 1) {
    player.faceX = player.vx / speed;
    player.faceY = player.vy / speed;
  }
  return speed > max * 0.82;
}

// Stamina: running hard drains it, easing off restores it.
export function updateStamina(player, runningHard, dt) {
  if (runningHard) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
  else player.stamina = Math.min(100, player.stamina + STAMINA_REGEN * dt);
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
}

// Pass to the best teammate: the one most in the direction the passer
// is moving (or facing), weighted by distance. Returns the receiver.
export function choosePassTarget(passer, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer || mate.role === ROLE_GK) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 520) continue;
    // Alignment with the passer's movement/facing, 1 = straight ahead.
    const align = (dx * passer.faceX + dy * passer.faceY) / d;
    const score = align * 2 - d / 520 + (mate.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Play the pass: lead the receiver a little so the ball meets their run.
export function doPass(ball, passer, receiver) {
  const lead = 0.35;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const angle = Math.atan2(ty - passer.y, tx - passer.x);
  kick(ball, angle, PASS_SPEED, 0, passer.team);
  // Set after kick(): kick() clears the pass target.
  ball.passTarget = receiver;
  passer.kickCooldown = 0.35;
  return receiver;
}

// Shoot at the opponent's goal. The aim point slides up or down the
// mouth with the shooter's facing, so aiming matters.
export function doShoot(ball, shooter, random) {
  const goalX = shooter.teamDef.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const mouthTop = PITCH.y + PITCH.h / 2 - 65;
  const aimY = PITCH.y + PITCH.h / 2 + shooter.faceY * 46 + (random() - 0.5) * 18;
  const clampedAimY = clamp(aimY, mouthTop + 8, mouthTop + 130 - 8);
  const angle = Math.atan2(clampedAimY - shooter.y, goalX - shooter.x);
  const power = SHOOT_SPEED * (0.85 + (shooter.stamina / 100) * 0.15);
  kick(ball, angle, power, SHOT_LIFT * (0.8 + random() * 0.5), shooter.team);
  shooter.kickCooldown = 0.5;
}

// Can this player trap a loose ball right now?
export function canTrap(player, ball) {
  if (ball.owner) return false;
  return dist(player.x, player.y, ball.x, ball.y) < PLAYER_R + 14;
}

// A defender standing on the ball carrier steals it after a short press.
export function trySteal(defender, carrier, dt) {
  if (!carrier) return false;
  const d = dist(defender.x, defender.y, carrier.x, carrier.y);
  if (d < PLAYER_R + 16) {
    defender.stealTimer += dt;
    if (defender.stealTimer > 0.38) {
      defender.stealTimer = 0;
      return true;
    }
  } else {
    defender.stealTimer = 0;
  }
  return false;
}
