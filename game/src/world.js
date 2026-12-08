// Neon Kickoff's world: the match state, the ball physics, both teams' AI, the
// clock, stamina and the rules. Nothing here draws or listens to keys; render.js
// paints state, main.js feeds it input, shots.js steers it for screenshots.
import { BALL, FIELD, GOAL, MATCH_SECONDS, GOAL_CELEBRATION, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_WHISTLE = 8;
export const EVENT_PASS = 16;

const CX = FIELD.x + FIELD.width / 2;
const CY = FIELD.y + FIELD.height / 2;
const GOAL_TOP = CY - GOAL.mouth / 2;
const GOAL_BOTTOM = CY + GOAL.mouth / 2;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a player stands at kickoff, by team and slot. */
function formation(team, slot) {
  const dir = TEAMS[team].attacks;
  const left = FIELD.x;
  const right = FIELD.x + FIELD.width;
  if (slot === 0) return { x: dir === 1 ? left + 34 : right - 34, y: CY }; // keeper
  if (slot === 1) return { x: dir === 1 ? left + 330 : right - 330, y: CY - 118 };
  return { x: dir === 1 ? left + 430 : right - 430, y: CY + 118 };
}

function makePlayer(team, slot, num) {
  const spot = formation(team, slot);
  return {
    team,
    role: slot === 0 ? 'keeper' : 'field',
    num,
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    kickCd: 0,
    celebrate: 0,
  };
}

export function createWorld(random) {
  const state = {
    clock: 0,
    scoreHome: 0,
    scoreAway: 0,
    phase: 'play',
    phaseTime: 0,
    players: [],
    ball: { x: CX, y: CY, vx: 0, vy: 0, trail: [], lastTouch: 'home' },
    particles: [],
    shake: 0,
    goalTeam: null,
    controlled: null,
  };

  function resetPositions() {
    state.players = [
      makePlayer('home', 0, 1),
      makePlayer('home', 1, 7),
      makePlayer('home', 2, 10),
      makePlayer('away', 0, 1),
      makePlayer('away', 1, 9),
      makePlayer('away', 2, 11),
    ];
    state.ball.x = CX;
    state.ball.y = CY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail = [];
  }

  function reset() {
    state.clock = 0;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.phase = 'play';
    state.phaseTime = 0;
    state.goalTeam = null;
    state.particles = [];
    state.shake = 0;
    resetPositions();
  }

  function goalX(team) {
    return TEAMS[team].attacks === 1 ? FIELD.x + FIELD.width : FIELD.x;
  }

  function ownGoalX(team) {
    return TEAMS[team].attacks === 1 ? FIELD.x : FIELD.x + FIELD.width;
  }

  function nearestToBall(team, role) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team) continue;
      if (role && p.role !== role) continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** The player the human drives: the home outfielder nearest the ball. */
  function pickControlled() {
    state.controlled = nearestToBall('home', 'field');
  }

  function spawnKickSparks(x, y, color) {
    for (let i = 0; i < 10; i += 1) {
      const a = random.next() * Math.PI * 2;
      const sp = 120 + random.next() * 260;
      state.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        life: 0.45, maxLife: 0.45,
        color: random.pick([color, '#ffffff', '#fde047']),
        size: 2 + random.next() * 3,
        gravity: 500,
      });
    }
  }

  function spawnGoalConfetti(x, y, color) {
    for (let i = 0; i < 110; i += 1) {
      const a = random.next() * Math.PI * 2;
      const sp = 90 + random.next() * 420;
      state.particles.push({
        x: x + random.range(-30, 30),
        y: y + random.range(-40, 40),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 180,
        life: 1.1 + random.next() * 0.7, maxLife: 1.8,
        color: random.pick([color, '#ffffff', '#fde047', '#f472b6', '#a78bfa']),
        size: 3 + random.next() * 4,
        gravity: 620,
      });
    }
  }

  /** Steer a player toward a point at up to `speed`, with acceleration. */
  function seek(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      player.vx *= Math.max(0, 1 - 8 * dt);
      player.vy *= Math.max(0, 1 - 8 * dt);
      return;
    }
    const want = speed;
    player.vx += (dx / d) * PLAYER.accel * dt;
    player.vy += (dy / d) * PLAYER.accel * dt;
    const sp = Math.hypot(player.vx, player.vy);
    if (sp > want) {
      player.vx = (player.vx / sp) * want;
      player.vy = (player.vy / sp) * want;
    }
  }

  function speedOf(player, sprinting) {
    let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
    if (player.stamina < PLAYER.tiredAt) speed *= 0.72;
    return speed;
  }

  function tickStamina(player, sprinting, dt) {
    if (sprinting && player.stamina > 0) {
      player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    } else {
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    }
  }

  function kickBall(player, tx, ty, power) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / d) * power;
    state.ball.vy = (dy / d) * power;
    state.ball.lastTouch = player.team;
    player.kickCd = PLAYER.kickCooldown;
    spawnKickSparks(state.ball.x, state.ball.y, TEAMS[player.team].kit);
    state.shake = Math.max(state.shake, 3);
  }

  function shootAtGoal(player) {
    const gx = goalX(player.team);
    const aimY = CY + (player.y - CY) * 0.12 + random.range(-26, 26);
    kickBall(player, gx, aimY, PLAYER.kickPower);
  }

  function passToMate(player) {
    const mates = state.players.filter((p) => p.team === player.team && p !== player);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const forward = (mate.x - player.x) * TEAMS[player.team].attacks;
      const open = Math.min(...state.players.filter((p) => p.team !== player.team).map((p) => dist(mate.x, mate.y, p.x, p.y)));
      const score = forward * 0.6 + open * 1.4 + random.next() * 40;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return false;
    kickBall(player, best.x + best.vx * 0.25, best.y + best.vy * 0.25, PLAYER.passPower);
    return true;
  }

  /** The carrier's team, or null when the ball is loose. */
  function carrierTeam() {
    for (const p of state.players) {
      if (dist(p.x, p.y, state.ball.x, state.ball.y) < PLAYER.radius + BALL.radius + 3) return p.team;
    }
    return null;
  }

  function moveAi(player, dt) {
    const ball = state.ball;
    const carrier = carrierTeam();
    const gx = goalX(player.team);
    const ogx = ownGoalX(player.team);

    if (player.role === 'keeper') {
      // Guard the line, tracking the ball, and clear it when it arrives.
      const tx = ogx + (TEAMS[player.team].attacks === 1 ? 26 : -26);
      const ty = clamp(ball.y, GOAL_TOP + 14, GOAL_BOTTOM - 14);
      seek(player, tx, ty, PLAYER.speed * 0.92, dt);
      if (dist(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 4 && player.kickCd <= 0) {
        passToMate(player);
        return EVENT_PASS;
      }
      return EVENT_NONE;
    }

    const isCarrier = carrier === player.team && nearestToBall(player.team, 'field') === player;
    if (carrier === player.team) {
      if (isCarrier) {
        // Dribble at the goal; shoot when close, pass when pressed.
        const goalDist = Math.abs(gx - ball.x);
        const pressed = state.players.some((p) => p.team !== player.team && dist(p.x, p.y, ball.x, ball.y) < 46);
        if (goalDist < 330 && player.kickCd <= 0) {
          shootAtGoal(player);
          return EVENT_KICK;
        }
        if (pressed && player.kickCd <= 0 && random.next() < 0.5) {
          if (passToMate(player)) return EVENT_PASS;
        }
        seek(player, gx, CY + (player.y - CY) * 0.35, speedOf(player, true), dt);
        return EVENT_NONE;
      }
      // Support run: get ahead of the ball, into space.
      seek(player, ball.x + TEAMS[player.team].attacks * 190, CY + (player.y > CY ? 130 : -130), PLAYER.speed * 0.85, dt);
      return EVENT_NONE;
    }

    // Defending: nearest chases, the other drops goal-side.
    const chaser = nearestToBall(player.team, 'field');
    if (player === chaser) {
      seek(player, ball.x, ball.y, speedOf(player, true), dt);
    } else {
      seek(player, (ball.x + ogx) / 2, clamp(ball.y, GOAL_TOP - 60, GOAL_BOTTOM + 60), PLAYER.speed * 0.85, dt);
    }
    return EVENT_NONE;
  }

  function movePlayer(player, dt) {
    player.x = clamp(player.x + player.vx * dt, FIELD.x - GOAL.depth, FIELD.x + FIELD.width + GOAL.depth);
    player.y = clamp(player.y + player.vy * dt, FIELD.y + 8, FIELD.y + FIELD.height - 8);
    if (player.kickCd > 0) player.kickCd -= dt;
  }

  function moveBall(dt) {
    const ball = state.ball;
    const drag = Math.exp(-BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > BALL.maxSpeed) {
      ball.vx = (ball.vx / sp) * BALL.maxSpeed;
      ball.vy = (ball.vy / sp) * BALL.maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();

    // Top and bottom boards: the ball stays in play.
    if (ball.y < FIELD.y + BALL.radius) {
      ball.y = FIELD.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.72;
    }
    if (ball.y > FIELD.y + FIELD.height - BALL.radius) {
      ball.y = FIELD.y + FIELD.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.72;
    }
  }

  /** Push the ball when a player runs into it; the nearest player owns the dribble. */
  function dribble() {
    const ball = state.ball;
    let owner = null;
    let bestD = Infinity;
    for (const p of state.players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        owner = p;
      }
    }
    if (!owner || bestD > PLAYER.radius + BALL.radius + 2) return;
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const playerSpeed = Math.hypot(owner.vx, owner.vy);
    if (ballSpeed < playerSpeed * 1.15 + 30) {
      ball.vx = owner.vx * BALL.dribblePush;
      ball.vy = owner.vy * BALL.dribblePush;
      ball.lastTouch = owner.team;
      // Keep the ball glued just ahead of the carrier.
      const d = Math.hypot(ball.x - owner.x, ball.y - owner.y) || 1;
      const want = PLAYER.radius + BALL.radius - 2;
      ball.x = owner.x + ((ball.x - owner.x) / d) * want;
      ball.y = owner.y + ((ball.y - owner.y) / d) * want;
    }
  }

  function checkGoal() {
    const ball = state.ball;
    const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
    if (!inMouth) return null;
    if (ball.x < FIELD.x - GOAL.depth + 4) return 'away'; // Ember attacks left: ball in left goal
    if (ball.x > FIELD.x + FIELD.width + GOAL.depth - 4) return 'home';
    return null;
  }

  function onGoal(team) {
    if (team === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    state.phase = 'goal';
    state.phaseTime = 0;
    state.goalTeam = team;
    const gx = team === 'home' ? FIELD.x + FIELD.width : FIELD.x;
    spawnGoalConfetti(gx, CY, TEAMS[team].kit);
    state.shake = 9;
    state.ball.vx = 0;
    state.ball.vy = 0;
    for (const p of state.players) {
      p.vx = 0;
      p.vy = 0;
      p.celebrate = p.team === team ? 1 : 0;
    }
  }

  function kickoff() {
    resetPositions();
    state.phase = 'play';
    state.phaseTime = 0;
    state.goalTeam = null;
    state.ball.trail = [];
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 26 * dt);
  }

  /**
   * Advance the match one fixed step. `control` drives the home player nearest the
   * ball ({mx, my, sprint, shoot, pass}); `demo` runs an attract mode with no clock.
   */
  function step(dt, control, demo) {
    let events = EVENT_NONE;
    if (state.phase === 'over') {
      updateParticles(dt);
      return events;
    }
    if (state.phase === 'goal') {
      state.phaseTime += dt;
      updateParticles(dt);
      if (state.phaseTime >= GOAL_CELEBRATION) kickoff();
      return events;
    }
    if (demo) {
      // Attract mode behind the title: everyone holds formation, the ball rests.
      for (const p of state.players) {
        seek(p, p.homeX, p.homeY, PLAYER.speed * 0.4, dt);
        movePlayer(p, dt);
      }
      updateParticles(dt);
      return events;
    }

    if (!demo) {
      state.clock += dt;
      if (state.clock >= MATCH_SECONDS) {
        state.clock = MATCH_SECONDS;
        state.phase = 'over';
        state.phaseTime = 0;
        state.ball.vx = 0;
        state.ball.vy = 0;
        return EVENT_OVER | EVENT_WHISTLE;
      }
    }

    pickControlled();
    const controlled = state.controlled;

    for (const p of state.players) {
      if (p === controlled) {
        const sprinting = Boolean(control && control.sprint) && p.stamina > 0;
        tickStamina(p, sprinting, dt);
        const speed = speedOf(p, sprinting);
        const mx = control ? control.mx : 0;
        const my = control ? control.my : 0;
        p.vx += mx * PLAYER.accel * dt;
        p.vy += my * PLAYER.accel * dt;
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > speed) {
          p.vx = (p.vx / sp) * speed;
          p.vy = (p.vy / sp) * speed;
        }
        if (control && control.shoot && p.kickCd <= 0 && dist(p.x, p.y, state.ball.x, state.ball.y) < PLAYER.radius + BALL.radius + 14) {
          shootAtGoal(p);
          events |= EVENT_KICK;
        } else if (control && control.pass && p.kickCd <= 0 && dist(p.x, p.y, state.ball.x, state.ball.y) < PLAYER.radius + BALL.radius + 14) {
          if (passToMate(p)) events |= EVENT_PASS;
        }
      } else {
        tickStamina(p, false, dt);
        events |= moveAi(p, dt);
      }
      movePlayer(p, dt);
    }

    dribble();
    moveBall(dt);

    // The goal frame: behind the line, outside the mouth, the ball bounces back.
    const ball = state.ball;
    if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
      // Inside the mouth's height: let it travel into the net.
    } else {
      if (ball.x < FIELD.x + BALL.radius) {
        ball.x = FIELD.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.7;
      }
      if (ball.x > FIELD.x + FIELD.width - BALL.radius) {
        ball.x = FIELD.x + FIELD.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      }
    }
    const scored = checkGoal();
    if (scored) {
      onGoal(scored);
      events |= EVENT_GOAL;
    }
    updateParticles(dt);
    return events;
  }

  return {
    state,
    reset,
    step,
    /** Stage a goal for a screenshot when the autopilot could not score one. */
    forceGoal(team) {
      state.ball.x = team === 'home' ? FIELD.x + FIELD.width + GOAL.depth - 8 : FIELD.x - GOAL.depth + 8;
      state.ball.y = CY;
      onGoal(team);
    },
    /** Jump the clock for the full-time screenshot. */
    setClock(seconds) {
      state.clock = seconds;
    },
    goalInfo() {
      return { top: GOAL_TOP, bottom: GOAL_BOTTOM };
    },
  };
}
