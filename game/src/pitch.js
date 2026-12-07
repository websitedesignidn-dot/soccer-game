// River Derby — the pitch: its geometry, its lines, and the questions
// the ball asks it every step: "did I cross a line, hit a post, or score?"

import {
  BALL_R,
  CROSSBAR_Z,
  GOAL_DEPTH,
  GOAL_MOUTH,
  PITCH,
  PITCH_CX,
  PITCH_CY,
} from './config.js';
import { clamp } from './random.js';

// The two goal mouths, as { top, bottom } in canvas y.
export function goalMouth() {
  return { top: PITCH_CY - GOAL_MOUTH / 2, bottom: PITCH_CY + GOAL_MOUTH / 2 };
}

// The four posts, as points the ball can bounce off.
export function goalPosts() {
  const { top, bottom } = goalMouth();
  return [
    { x: PITCH.x, y: top },
    { x: PITCH.x, y: bottom },
    { x: PITCH.x + PITCH.w, y: top },
    { x: PITCH.x + PITCH.w, y: bottom },
  ];
}

// Is (x, y) inside the goal mouth opening of the given side?
// side -1 is the left goal (home defends it), +1 the right goal.
export function inMouth(x, y, side) {
  const { top, bottom } = goalMouth();
  const onLine = side < 0 ? x <= PITCH.x : x >= PITCH.x + PITCH.w;
  return onLine && y > top && y < bottom;
}

// Did the ball just cross a goal line inside the mouth, low enough to
// count? Returns 'home' when the ball entered the right-hand goal (the
// home team attacks right), 'away' for the left-hand goal, else null.
export function crossedGoalLine(prevX, x, y, z) {
  if (z >= CROSSBAR_Z) return null;
  const { top, bottom } = goalMouth();
  if (y <= top || y >= bottom) return null;
  if (prevX <= PITCH.x + PITCH.w && x > PITCH.x + PITCH.w) return 'home';
  if (prevX >= PITCH.x && x < PITCH.x) return 'away';
  return null;
}

// Where the ball left the pitch: 'top' | 'bottom' | 'left' | 'right' or
// null while it is still inside (a goal mouth crossing is not "out").
export function outOfBoundsSide(x, y) {
  if (y < PITCH.y) return 'top';
  if (y > PITCH.y + PITCH.h) return 'bottom';
  const { top, bottom } = goalMouth();
  const inMouthY = y > top && y < bottom;
  if (x < PITCH.x && !inMouthY) return 'left';
  if (x > PITCH.x + PITCH.w && !inMouthY) return 'right';
  return null;
}

// Clamp a point to the nearest spot inside the pitch (used for kick-ins).
export function clampToPitch(x, y) {
  return {
    x: clamp(x, PITCH.x + BALL_R, PITCH.x + PITCH.w - BALL_R),
    y: clamp(y, PITCH.y + BALL_R, PITCH.y + PITCH.h - BALL_R),
  };
}

// The nearest point on the pitch edge to (x, y), for placing a kick-in.
export function nearestEdgePoint(x, y) {
  const cx = clamp(x, PITCH.x, PITCH.x + PITCH.w);
  const cy = clamp(y, PITCH.y, PITCH.y + PITCH.h);
  // If the point is already inside, it left through the closest edge.
  if (x >= PITCH.x && x <= PITCH.x + PITCH.w && y >= PITCH.y && y <= PITCH.y + PITCH.h) {
    const dl = x - PITCH.x;
    const dr = PITCH.x + PITCH.w - x;
    const dt = y - PITCH.y;
    const db = PITCH.y + PITCH.h - y;
    const m = Math.min(dl, dr, dt, db);
    if (m === dl) return { x: PITCH.x + BALL_R, y };
    if (m === dr) return { x: PITCH.x + PITCH.w - BALL_R, y };
    if (m === dt) return { x, y: PITCH.y + BALL_R };
    return { x, y: PITCH.y + PITCH.h - BALL_R };
  }
  return { x: cx, y: cy };
}

// Penalty-box rectangles, for the goalkeeper's patrol area and the
// shooting-range check.
export function penaltyBox(teamAttackDir) {
  const boxW = 150;
  const boxH = 260;
  if (teamAttackDir > 0) {
    // Home attacks right: its box is on the right.
    return { x: PITCH.x + PITCH.w - boxW, y: PITCH_CY - boxH / 2, w: boxW, h: boxH };
  }
  return { x: PITCH.x, y: PITCH_CY - boxH / 2, w: boxW, h: boxH };
}

export { PITCH, PITCH_CX, PITCH_CY, GOAL_DEPTH };
