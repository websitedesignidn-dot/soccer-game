// River Derby — staged scenes for the screenshots. Each shot builds a
// real match state out of the same world the game plays in, then the
// renderer paints it: no mock-ups, no drawn-on extras. The four shots
// are the cover, a pass against a set defence, a goal with the crowd
// on its feet, and the full-time screen.

import { PITCH, PITCH_CX, PITCH_CY } from './config.js';
import { placeKickoff } from './world.js';
import { excite } from './crowd.js';

function setClock(world, seconds) {
  world.clock = seconds;
}

function setScore(world, home, away) {
  world.score = { home, away };
}

// Arrange the outfielders into an attacking shape: home pushing up the
// right, away holding a line in front of their goal.
function attackingShape(world) {
  const [gkH, df1H, df2H, mfH, fwH] = world.home;
  const [gkA, df1A, df2A, mfA, fwA] = world.away;
  const set = (p, x, y) => {
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
  };
  set(gkH, PITCH.x + 60, PITCH_CY);
  set(df1H, PITCH.x + 330, PITCH_CY - 150);
  set(df2H, PITCH.x + 330, PITCH_CY + 150);
  set(mfH, PITCH.x + 640, PITCH_CY + 40);
  set(fwH, PITCH.x + 920, PITCH_CY - 30);
  set(gkA, PITCH.x + PITCH.w - 60, PITCH_CY);
  set(df1A, PITCH.x + PITCH.w - 260, PITCH_CY - 120);
  set(df2A, PITCH.x + PITCH.w - 260, PITCH_CY + 110);
  set(mfA, PITCH.x + PITCH.w - 430, PITCH_CY - 60);
  set(fwA, PITCH.x + PITCH.w - 560, PITCH_CY + 90);
  return { fwH, mfH, df1A, df2A, gkA };
}

export function stageShot(name, world) {
  if (name === 'cover') {
    world.screen = 'play';
    setClock(world, 84); // 01:24 left
    setScore(world, 0, 0);
    placeKickoff(world, 'home');
    const { fwH } = attackingShape(world);
    // The home forward has the ball on the edge of the box, the keeper
    // set, the scoreboard and clock legible above. The ball is placed at
    // the forward's feet here: staged shots paint without stepping, so
    // the dribble follow that normally puts it there never runs.
    world.ball.owner = fwH;
    world.ball.lastTouch = 'home';
    world.ball.x = fwH.x + 23;
    world.ball.y = fwH.y;
    world.ball.prevX = world.ball.x;
    world.ball.prevY = world.ball.y;
    world.controlled = fwH;
    fwH.controlled = true;
    world.crowd.excitement = 0.45;
    return { screen: 'play', best: 0 };
  }
  if (name === 'pass') {
    world.screen = 'play';
    setClock(world, 47); // 00:47 left
    setScore(world, 1, 0);
    placeKickoff(world, 'home');
    const { mfH, fwH } = attackingShape(world);
    // A ground pass is travelling from midfield to the forward, with
    // the away line set between the ball and the goal.
    world.ball.owner = null;
    world.ball.x = mfH.x + 130;
    world.ball.y = mfH.y - 20;
    world.ball.z = 0;
    const angle = Math.atan2(fwH.y - world.ball.y, fwH.x - world.ball.x);
    world.ball.vx = Math.cos(angle) * 430;
    world.ball.vy = Math.sin(angle) * 430;
    world.ball.vz = 0;
    world.ball.lastTouch = 'home';
    world.ball.passTarget = fwH;
    world.ball.prevX = world.ball.x;
    world.ball.prevY = world.ball.y;
    world.controlled = fwH;
    fwH.controlled = true;
    world.stats.passes.home = 6;
    world.stats.passesCompleted.home = 5;
    world.crowd.excitement = 0.5;
    return { screen: 'play', best: 0 };
  }
  if (name === 'goal') {
    world.screen = 'goal';
    setClock(world, 31); // 00:31 left
    setScore(world, 2, 0);
    placeKickoff(world, 'home');
    attackingShape(world);
    // The ball is in the right-hand net, the GOAL banner is up, and
    // the crowd is on its feet.
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.w + 14;
    world.ball.y = PITCH_CY + 10;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.ball.lastTouch = 'home';
    world.ball.prevX = PITCH.x + PITCH.w - 4;
    world.ball.prevY = PITCH_CY + 10;
    world.message = { text: 'GOAL!', sub: 'RIVER REDS score — 2 : 0', t: 99 };
    world.celebration = 2.6;
    world.lastScorer = 'home';
    excite(world.crowd, 1);
    return { screen: 'goal', best: 0 };
  }
  if (name === 'end') {
    world.screen = 'end';
    setClock(world, 0);
    setScore(world, 2, 1);
    placeKickoff(world, 'home');
    attackingShape(world);
    world.stats.shots = { home: 9, away: 6 };
    world.stats.passes = { home: 14, away: 11 };
    world.stats.passesCompleted = { home: 11, away: 8 };
    world.stats.possession = { home: 68, away: 52 };
    world.stats.steals = { home: 5, away: 3 };
    world.over = true;
    return { screen: 'end', best: 0 };
  }
  return { screen: 'play', best: 0 };
}

export { PITCH_CX, PITCH_CY };
