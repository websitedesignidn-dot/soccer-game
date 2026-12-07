// River Derby — boot and the one loop. The world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), input is
// read every frame, and the renderer paints what is there. The game
// moves between five screens: title, play, paused, goal, and full time.
//
// ?seed=N fixes the crowd and the AI's dice. ?shot=cover|pass|goal|end
// (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, SCREEN_END, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, draw } from './render.js';
import { stageShot } from './shots.js';
import { createSound, playCheer, playKick, playWhistle } from './sound.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// A handle for automated play-tests: read the match state, drive the
// ball, and watch the clock without touching the game's own code.
window.__soccer = { world, STEP };

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  stageShot(name, world);
  let painted = 0;
  function paint() {
    draw(renderer, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const beforeScreen = world.screen;
    const beforeOwner = world.ball.owner;
    // stepWorld handles every screen itself: it advances the match only
    // on play, and consumes input (start / pause / restart) on the rest.
    // Break after one step on title/end so the loop never spins there.
    while (accumulator >= STEP) {
      stepWorld(world, input, STEP);
      accumulator -= STEP;
      if (world.screen === SCREEN_TITLE || world.screen === SCREEN_END) break;
    }
    if (world.screen === SCREEN_END) accumulator = 0;
    // Sounds on the transitions the world just made.
    if (beforeScreen === SCREEN_TITLE && world.screen === SCREEN_PLAY) {
      playWhistle(sound, false);
      announce('Playing. River Reds versus Harbor Blues.');
    }
    if (beforeScreen === SCREEN_PLAY && world.screen === SCREEN_GOAL) {
      playCheer(sound);
      announce(`Goal! ${world.score.home} to ${world.score.away}.`);
    }
    if (beforeScreen === SCREEN_PLAY && world.screen === SCREEN_END) {
      playWhistle(sound, true);
      announce(`Full time. ${world.score.home} to ${world.score.away}.`);
    }
    // A kick is a ball that was owned at the start of the frame and is
    // suddenly flying loose.
    const speed = Math.hypot(world.ball.vx, world.ball.vy);
    if (beforeOwner && !world.ball.owner && speed > 300) {
      playKick(sound);
    }
    draw(renderer, world);
  }

  // Leaving the tab pauses a running game rather than letting the
  // clock run down unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.screen === SCREEN_PLAY) {
      world.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('River Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

export { SCREEN_END, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE };
