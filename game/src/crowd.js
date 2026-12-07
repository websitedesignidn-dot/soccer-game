// River Derby — the crowd: dots in the stands that watch the match and
// jump when a goal goes in. Excitement rises on goals and big shots and
// fades back to a murmur.

import { CANVAS_W, HUD_H, PITCH, STAND_BOTTOM_H, STAND_TOP_H } from './config.js';

const CROWD_COLORS = ['#f2c14e', '#e4572e', '#5bc0eb', '#f6f7f7', '#9bc53d', '#f28482', '#84a59d', '#e9c46a'];

export function createCrowd(random) {
  const dots = [];
  const bands = [
    { y0: HUD_H + 4, y1: HUD_H + STAND_TOP_H - 4 },
    { y0: PITCH.y + PITCH.h + 4, y1: PITCH.y + PITCH.h + STAND_BOTTOM_H - 4 },
  ];
  for (const band of bands) {
    const rows = Math.max(2, Math.floor((band.y1 - band.y0) / 11));
    const cols = Math.floor(CANVAS_W / 13);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dots.push({
          x: 8 + c * 13 + random() * 6,
          y: band.y0 + 5 + r * 11 + random() * 4,
          r: 2.6 + random() * 1.6,
          color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
          phase: random() * Math.PI * 2,
          speed: 6 + random() * 5,
        });
      }
    }
  }
  return { dots, excitement: 0.15, time: 0 };
}

// A goal (or a shot on target) lifts the crowd; the level decays on its own.
export function excite(crowd, amount) {
  crowd.excitement = Math.min(1, crowd.excitement + amount);
}

export function stepCrowd(crowd, dt) {
  crowd.time += dt;
  crowd.excitement = Math.max(0.12, crowd.excitement - dt * 0.22);
}

// How high this dot is jumping right now: a wave that travels along the
// stand when the crowd is excited.
export function dotJump(dot, crowd) {
  const wave = Math.sin(crowd.time * dot.speed + dot.phase + dot.x * 0.012);
  return wave * crowd.excitement * 7;
}
