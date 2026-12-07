// River Derby — the painter: stands and crowd, the striped pitch with
// its marked areas, the goals with nets, the players, and the ball with
// its shadow. The HUD (scoreboard, banners, panels) lives in hud.js.

import {
  AWAY,
  BALL_R,
  CANVAS_H,
  CANVAS_W,
  GOAL_DEPTH,
  GOAL_MOUTH,
  HOME,
  HUD_H,
  PITCH,
  PITCH_CX,
  PITCH_CY,
  PLAYER_R,
  STAND_BOTTOM_H,
  STAND_TOP_H,
} from './config.js';
import { clamp } from './random.js';
import { dotJump } from './crowd.js';
import { drawBanner, drawEnd, drawPaused, drawScoreboard, drawStamina, drawTitle } from './hud.js';
import { SCREEN_END, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

export function draw(renderer, world) {
  const { ctx } = renderer;
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawStamina(ctx, world);
  drawBanner(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx);
  else if (world.screen === SCREEN_PAUSED) drawPaused(ctx);
  else if (world.screen === SCREEN_END) drawEnd(ctx, world);
}

// The stands: dark bands top and bottom, filled with crowd dots.
function drawStands(ctx, world) {
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#16233d';
  ctx.fillRect(0, HUD_H, CANVAS_W, STAND_TOP_H);
  ctx.fillRect(0, PITCH.y + PITCH.h, CANVAS_W, STAND_BOTTOM_H);
  // Stand rails.
  ctx.fillStyle = '#2a3c60';
  ctx.fillRect(0, HUD_H + STAND_TOP_H - 4, CANVAS_W, 4);
  ctx.fillRect(0, PITCH.y + PITCH.h, CANVAS_W, 4);
  drawCrowd(ctx, world);
}

function drawCrowd(ctx, world) {
  const { crowd } = world;
  for (const dot of crowd.dots) {
    const jump = dotJump(dot, crowd);
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The pitch: mowing stripes, boundary, halfway line, centre circle and
// spot, penalty boxes, penalty arcs, and corner arcs.
function drawPitch(ctx) {
  const stripeW = PITCH.w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  const boxW = 150;
  const boxH = 260;
  const sixW = 62;
  const sixH = 150;
  for (const side of [0, 1]) {
    const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - boxW;
    ctx.strokeRect(bx, PITCH_CY - boxH / 2, boxW, boxH);
    const sx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - sixW;
    ctx.strokeRect(sx, PITCH_CY - sixH / 2, sixW, sixH);
    // Penalty spot + arc.
    const spotX = side === 0 ? PITCH.x + 104 : PITCH.x + PITCH.w - 104;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const arcX = side === 0 ? PITCH.x + boxW : PITCH.x + PITCH.w - boxW;
    ctx.arc(arcX, PITCH_CY, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  ctx.lineWidth = 2;
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

// Goals: white posts and a net that sticks out beyond each goal line.
function drawGoals(ctx) {
  const top = PITCH_CY - GOAL_MOUTH / 2;
  const bottom = PITCH_CY + GOAL_MOUTH / 2;
  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    const netX = lineX + dir * GOAL_DEPTH;
    // Net: faint grid.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(lineX, netX), top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= GOAL_DEPTH; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(lineX + dir * gx, top);
      ctx.lineTo(lineX + dir * gx, bottom);
      ctx.stroke();
    }
    for (let gy = top; gy <= bottom; gy += 10) {
      ctx.beginPath();
      ctx.moveTo(Math.min(lineX, netX), gy);
      ctx.lineTo(Math.max(lineX, netX), gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(netX, top);
    ctx.lineTo(netX, bottom);
    ctx.lineTo(lineX, bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const py of [top, bottom]) {
      ctx.beginPath();
      ctx.arc(lineX, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Players: shirt circle, darker shorts arc, number, facing tick. The
// controlled player gets a white ring; the carrier gets a small marker.
function drawPlayers(ctx, world) {
  const all = [...world.away, ...world.home]; // away first: home draws on top
  for (const p of all) {
    const team = p.teamDef;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Shorts hint: lower arc in the shorts colour.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 5, PLAYER_R - 4, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.fill();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_R + 4), p.y + p.faceY * (PLAYER_R + 4));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y - 1);
    // Controlled ring.
    if (p.controlled && world.screen !== SCREEN_TITLE && world.screen !== SCREEN_END) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      // Stamina arc under the controlled player: green to red.
      const frac = clamp(p.stamina / 100, 0, 1);
      ctx.strokeStyle = frac > 0.5 ? '#37c978' : frac > 0.25 ? '#ffb020' : '#ff5040';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 9, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
    // Ball carrier marker.
    if (world.ball.owner === p) {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 12);
      ctx.lineTo(p.x - 5, p.y - PLAYER_R - 20);
      ctx.lineTo(p.x + 5, p.y - PLAYER_R - 20);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// The ball: a shadow on the ground, then the ball itself, bigger the
// higher it flies — so a rising shot reads at a glance.
function drawBall(ctx, world) {
  const { ball } = world;
  const groundY = ball.y;
  const scale = 1 + ball.z / 260;
  // Shadow: shrinks and fades as the ball rises.
  const shadowR = BALL_R * (1 + ball.z / 400);
  ctx.fillStyle = `rgba(0,0,0,${clamp(0.35 - ball.z / 900, 0.08, 0.35)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, groundY + 4, shadowR, shadowR * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball.
  const by = ball.y - ball.z;
  ctx.fillStyle = '#f8f8f8';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches, so the ball reads while it moves fast.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R * scale * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - BALL_R * scale * 0.55, by - BALL_R * scale * 0.4, BALL_R * scale * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + BALL_R * scale * 0.55, by + BALL_R * scale * 0.35, BALL_R * scale * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

export { AWAY, HOME, CANVAS_H, SCREEN_GOAL, SCREEN_PLAY };
