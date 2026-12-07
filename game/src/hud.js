// River Derby — the HUD: the scoreboard bar, the match clock, the
// stamina meter, banners, and the title / pause / full-time panels.
// Everything here is text and panels; the pitch itself lives in render.js.

import {
  AWAY,
  CANVAS_H,
  CANVAS_W,
  HOME,
  HUD_H,
  MATCH_SECONDS,
  PITCH_CY,
} from './config.js';
import { clamp } from './random.js';
import { possessionShare, resultText } from './world.js';

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The scoreboard bar across the top: teams, score, clock, match state.
export function drawScoreboard(ctx, world) {
  ctx.fillStyle = '#101a2e';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.fillStyle = '#1d2f52';
  ctx.fillRect(0, HUD_H - 3, CANVAS_W, 3);

  const cx = CANVAS_W / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Home chip.
  ctx.fillStyle = HOME.shirt;
  roundRect(ctx, cx - 352, 12, 188, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText(HOME.name, cx - 258, 33);

  // Away chip.
  ctx.fillStyle = AWAY.shirt;
  roundRect(ctx, cx + 164, 12, 188, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(AWAY.name, cx + 258, 33);

  // Score, big and centred.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(`${world.score.home} — ${world.score.away}`, cx, 32);

  // Clock, right of the score.
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.fillStyle = world.clock <= 15 && world.screen === 'play' ? '#ffb020' : '#dfe8ff';
  ctx.fillText(formatClock(world.clock), cx + 470, 32);
  ctx.font = '12px Arial, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('2:00 MATCH', cx + 470, 54);

  // Small "LIVE" dot while play is live.
  if (world.screen === 'play') {
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    ctx.fillStyle = blink ? '#ff4444' : '#992222';
    ctx.beginPath();
    ctx.arc(cx - 390, 32, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LIVE', cx - 378, 33);
    ctx.textAlign = 'center';
  }
}

// Controlled player's stamina bar, bottom-left, with a label.
export function drawStamina(ctx, world) {
  const p = world.controlled;
  if (!p || world.screen === 'title' || world.screen === 'end') return;
  const x = 24;
  const y = CANVAS_H - 34;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8, 14, 26, 0.72)';
  roundRect(ctx, x - 8, y - 16, 218, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText(`STAMINA  #${p.number}`, x, y);
  const bw = 104;
  const bx = x + 96;
  ctx.fillStyle = '#233252';
  roundRect(ctx, bx, y - 7, bw, 14, 7);
  ctx.fill();
  const frac = clamp(p.stamina / 100, 0, 1);
  ctx.fillStyle = frac > 0.5 ? '#37c978' : frac > 0.25 ? '#ffb020' : '#ff5040';
  if (frac > 0) {
    roundRect(ctx, bx, y - 7, Math.max(8, bw * frac), 14, 7);
    ctx.fill();
  }
}

// Centre-screen banner (GOAL!, KICK OFF!, KICK-IN).
export function drawBanner(ctx, world) {
  if (!world.message) return;
  const { text, sub } = world.message;
  const cy = PITCH_CY - 40;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const big = text === 'GOAL!';
  ctx.font = big ? 'bold 84px Arial, sans-serif' : 'bold 52px Arial, sans-serif';
  const w = ctx.measureText(text).width + 90;
  ctx.fillStyle = big ? 'rgba(217, 38, 38, 0.92)' : 'rgba(16, 26, 46, 0.88)';
  roundRect(ctx, CANVAS_W / 2 - w / 2, cy - 58, w, 116, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, CANVAS_W / 2, cy - 12);
  if (sub) {
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(sub, CANVAS_W / 2, cy + 32);
  }
}

// A dim panel with a title, lines of text, and a prompt — used for the
// title screen, pause, and full time.
export function drawPanel(ctx, title, lines, prompt) {
  const w = 620;
  const h = 110 + lines.length * 34 + (prompt ? 46 : 0);
  const x = CANVAS_W / 2 - w / 2;
  const y = CANVAS_H / 2 - h / 2;
  ctx.fillStyle = 'rgba(10, 18, 34, 0.88)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94d';
  // Long titles (FULL TIME — … WIN) shrink until they fit the panel.
  let titleSize = 44;
  ctx.font = `bold ${titleSize}px Arial, sans-serif`;
  while (ctx.measureText(title).width > w - 44 && titleSize > 28) {
    titleSize -= 2;
    ctx.font = `bold ${titleSize}px Arial, sans-serif`;
  }
  ctx.fillText(title, CANVAS_W / 2, y + 52);
  ctx.fillStyle = '#eef3ff';
  ctx.font = '19px Arial, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_W / 2, y + 108 + i * 34);
  });
  if (prompt) {
    ctx.fillStyle = '#9fe870';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText(prompt, CANVAS_W / 2, y + h - 30);
  }
}

export function drawTitle(ctx) {
  drawPanel(
    ctx,
    'RIVER DERBY',
    [
      'River Reds vs Harbor Blues — a 2-minute match, 5-a-side.',
      'Move: arrows / WASD — or hold the mouse to steer.',
      'Pass: Space or X      Shoot: Shift or Z      Pause: Esc',
      'Passing builds attacks; pressing wins the ball back.',
      'Tired legs run slower — watch the stamina bar.',
    ],
    'Press SPACE or click to kick off',
  );
}

export function drawPaused(ctx) {
  drawPanel(ctx, 'PAUSED', ['Take a breath. The clock is stopped.'], 'Press Esc to resume');
}

export function drawEnd(ctx, world) {
  const passRate = world.stats.passes.home > 0
    ? Math.round((world.stats.passesCompleted.home / world.stats.passes.home) * 100)
    : 0;
  const lines = [
    `${HOME.name}  ${world.score.home} — ${world.score.away}  ${AWAY.name}`,
    '',
    `Shots: ${world.stats.shots.home} — ${world.stats.shots.away}    Passes: ${world.stats.passes.home} (${passRate}% completed)`,
    `Possession: ${possessionShare(world)}% — ${100 - possessionShare(world)}%    Steals: ${world.stats.steals.home}`,
  ];
  drawPanel(ctx, `FULL TIME — ${resultText(world)}`, lines, 'Press R or click to play again');
}

export { MATCH_SECONDS };
