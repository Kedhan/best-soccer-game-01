// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=kickoff|attack|goal|fulltime (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_PASS, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_PASS, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.click();
    announce('Playing. Volt FC versus Ember FC. First to the final whistle wins.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const s = world.state;
    announce(`Full time. Volt ${s.scoreHome}, Ember ${s.scoreAway}. Press Enter to play again.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function playSounds(events) {
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_PASS) audio.pass();
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle(false);
      const s = world.state;
      announce(`Goal! ${s.scoreHome} - ${s.scoreAway}.`);
    }
    if (events & EVENT_WHISTLE) audio.whistle(true);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      const dir = input.direction();
      let firstStep = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const control = {
          mx: dir.x,
          my: dir.y,
          sprint: input.sprint(),
          shoot: firstStep && Boolean(actions & ACTION_SHOOT),
          pass: firstStep && Boolean(actions & ACTION_PASS),
        };
        playSounds(world.step(STEP, control, false));
        accumulator -= STEP;
        firstStep = false;
      }
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE) {
        // Attract mode: the pitch lives behind the title.
        world.step(STEP, { mx: 0, my: 0, sprint: false, shoot: false, pass: false }, true);
      }
    }
    renderer.draw(world.state, screen, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Kickoff. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
