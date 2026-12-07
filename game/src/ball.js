// River Derby — the ball: position, height, velocity, and everything
// that happens to it between kicks: rolling friction, rising shots,
// post bounces, goals, and going out of play.

import {
  BALL_AIR_DRAG,
  BALL_FRICTION,
  BALL_R,
  GRAVITY,
  PITCH,
  POST_BOUNCE,
} from './config.js';
import { clamp } from './random.js';
import {
  crossedGoalLine,
  goalPosts,
  nearestEdgePoint,
  outOfBoundsSide,
} from './pitch.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0, // height above the ground; 0 means rolling
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null, // 'home' | 'away' | null — decides kick-ins
    passTarget: null, // player the current pass is meant for
    prevX: PITCH.x + PITCH.w / 2,
    prevY: PITCH.y + PITCH.h / 2,
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.passTarget = null;
  ball.prevX = x;
  ball.prevY = y;
}

// Kick the ball in a direction: speed in px/s, lift in px/s of height.
export function kick(ball, angle, speed, lift, team) {
  ball.owner = null;
  ball.passTarget = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.lastTouch = team;
}

// Stick the ball to a dribbling player's feet.
export function dribble(ball, player) {
  ball.owner = player;
  ball.x = player.x + player.faceX * (BALL_R + 10);
  ball.y = player.y + player.faceY * (BALL_R + 10);
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.prevX = ball.x;
  ball.prevY = ball.y;
}

// One fixed step of ball physics. Returns an event object:
// { goal: 'home'|'away'|null, out: 'top'|'bottom'|'left'|'right'|null }.
export function stepBall(ball, dt) {
  const event = { goal: null, out: null };
  if (ball.owner) {
    dribble(ball, ball.owner);
    return event;
  }
  ball.prevX = ball.x;
  ball.prevY = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= GRAVITY * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      // A hard landing bounces a little; a soft one settles.
      ball.vz = ball.vz < -120 ? -ball.vz * 0.32 : 0;
    }
  }
  // Friction: rolling slows fast, a ball in the air barely slows.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const drag = (ball.z > 0 ? BALL_AIR_DRAG : BALL_FRICTION) * dt;
    const next = Math.max(0, speed - drag);
    ball.vx *= next / speed;
    ball.vy *= next / speed;
  }
  // Posts: reflect the velocity around the post's normal, keep some pace.
  for (const post of goalPosts()) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const hitR = BALL_R + 4;
    if (d > 0 && d < hitR && ball.z < 34) {
      const nx = dx / d;
      const ny = dy / d;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * POST_BOUNCE;
        ball.vy = (ball.vy - 2 * dot * ny) * POST_BOUNCE;
        ball.x = post.x + nx * hitR;
        ball.y = post.y + ny * hitR;
      }
    }
  }
  // Goal? Out of play? (Goal is checked first: a ball in the net is not out.)
  event.goal = crossedGoalLine(ball.prevX, ball.x, ball.y, ball.z);
  if (!event.goal) event.out = outOfBoundsSide(ball.x, ball.y);
  return event;
}

// The ball has left the pitch: put it back at the edge for a kick-in.
// Returns the spot it was placed at.
export function placeKickIn(ball) {
  const spot = nearestEdgePoint(ball.x, ball.y);
  ball.x = spot.x;
  ball.y = spot.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.passTarget = null;
  ball.prevX = ball.x;
  ball.prevY = ball.y;
  return spot;
}

// How fast the ball is travelling across the ground right now.
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// A loose ball is slow enough to trap when it is this slow.
export function isTrappable(ball) {
  return ball.z < 12 && ballSpeed(ball) < 190;
}

export { clamp };
