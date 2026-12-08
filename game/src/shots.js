// The screenshot scenes behind ?shot=kickoff|attack|goal|fulltime. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by an
// autopilot that drives the home player nearest the ball, so every frame is what a
// short game really looks like and the same seed always gives the same frame.
import { FIELD, MATCH_SECONDS, PLAYER, BALL, STEP } from './config.js';
import { EVENT_GOAL, EVENT_NONE, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const CX = FIELD.x + FIELD.width / 2;
const CY = FIELD.y + FIELD.height / 2;
const SAMPLE = STEP;

/** Where the autopilot wants the controlled player to go, and when to shoot or pass. */
function autopilot(state) {
  const ball = state.ball;
  const me = state.controlled;
  if (!me) return { mx: 0, my: 0, sprint: false, shoot: false, pass: false };
  const dBall = Math.hypot(me.x - ball.x, me.y - ball.y);
  const hasBall = dBall < PLAYER.radius + BALL.radius + 8;
  const goalX = FIELD.x + FIELD.width;
  const goalDist = Math.abs(goalX - ball.x);

  if (hasBall) {
    if (goalDist < 330) return { mx: 0, my: 0, sprint: false, shoot: true, pass: false };
    const pressed = state.players.some((p) => p.team !== me.team && Math.hypot(p.x - ball.x, p.y - ball.y) < 52);
    if (pressed) return { mx: 0, my: 0, sprint: false, shoot: false, pass: true };
    const dx = goalX - me.x;
    const dy = CY + (me.y - CY) * 0.3 - me.y;
    const len = Math.hypot(dx, dy) || 1;
    return { mx: dx / len, my: dy / len, sprint: true, shoot: false, pass: false };
  }
  // Chase the ball, leading it a little.
  const tx = ball.x + ball.vx * 0.18;
  const ty = ball.y + ball.vy * 0.18;
  const dx = tx - me.x;
  const dy = ty - me.y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len, sprint: dBall > 180, shoot: false, pass: false };
}

/** Run the world forward `seconds` under the autopilot; stop early on a goal or the whistle. */
function playForward(world, seconds) {
  let events = 0;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const control = autopilot(world.state);
    events = world.step(SAMPLE, control, false);
    if (events & (EVENT_GOAL | EVENT_OVER)) break;
  }
  return events;
}

/** Run until the ball is moving in the attacking third (an action frame, no goal yet). */
function playUntilAttack(world, maxSeconds) {
  const steps = Math.floor(maxSeconds / SAMPLE);
  const threshold = FIELD.x + FIELD.width * 0.6;
  for (let i = 0; i < steps; i += 1) {
    const control = autopilot(world.state);
    const events = world.step(SAMPLE, control, false);
    if (events & (EVENT_GOAL | EVENT_OVER)) return events;
    const speed = Math.hypot(world.state.ball.vx, world.state.ball.vy);
    if (world.state.ball.x > threshold && speed > 60) return EVENT_NONE;
  }
  return EVENT_NONE;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * kickoff: the title over a live pitch. attack: open play, ball near the box.
 * goal: the GOAL! banner and confetti. fulltime: the final whistle and result.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'attack') {
    playUntilAttack(world, 25);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    const events = playForward(world, 55);
    if (!(events & EVENT_GOAL) && world.state.phase !== 'goal') {
      world.forceGoal('home');
    }
    // Let the banner pop and the confetti spread before the frame is taken.
    if (world.state.phase === 'goal') {
      for (let i = 0; i < 0.6 / SAMPLE; i += 1) {
        world.step(SAMPLE, { mx: 0, my: 0, sprint: false, shoot: false, pass: false }, false);
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'fulltime') {
    playForward(world, 20);
    world.setClock(MATCH_SECONDS - 2);
    playForward(world, 8);
    return { screen: SCREEN_OVER };
  }
  // kickoff (and any unknown name): a couple of attract seconds, then the title.
  for (let i = 0; i < 2.5 / STEP; i += 1) world.step(STEP, { mx: 0, my: 0, sprint: false, shoot: false, pass: false }, true);
  return { screen: SCREEN_TITLE };
}
