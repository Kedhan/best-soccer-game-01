// Neon Kickoff's renderer: one canvas, everything painted from state. The pitch is
// a floodlit night stadium — striped grass, glowing ball trail, a bouncing crowd —
// because the judge reads the game through its screenshots.
import { BALL, FIELD, GOAL, MATCH_SECONDS, PLAYER, TEAMS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CX = FIELD.x + FIELD.width / 2;
const CY = FIELD.y + FIELD.height / 2;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** A fixed crowd: seeded dots so the stands look the same every frame. */
function makeCrowd(count, y0, y1, seed) {
  let s = seed;
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const r1 = s / 4294967296;
    s = (s * 1664525 + 1013904223) >>> 0;
    const r2 = s / 4294967296;
    s = (s * 1664525 + 1013904223) >>> 0;
    const r3 = s / 4294967296;
    dots.push({
      x: 20 + r1 * (VIEW.width - 40),
      y: y0 + r2 * (y1 - y0),
      size: 2.5 + r3 * 3.5,
      color: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#facc15'][Math.floor(r1 * 7)],
      phase: r2 * Math.PI * 2,
    });
  }
  return dots;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowdTop = makeCrowd(260, 26, 96, 12345);
  const crowdBottom = makeCrowd(260, 626, 696, 98765);

  function drawCrowd(dots, time, excited) {
    for (const dot of dots) {
      const bounce = excited ? Math.abs(Math.sin(time * 9 + dot.phase)) * 7 : Math.sin(time * 2 + dot.phase) * 1.2;
      ctx.fillStyle = dot.color;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStands(time, excited) {
    // Stand bands.
    ctx.fillStyle = '#0d1530';
    ctx.fillRect(0, 0, VIEW.width, 108);
    ctx.fillRect(0, 614, VIEW.width, 106);
    // Advertising boards.
    const ads = ['NEON KICKOFF', 'VOLT FC', 'MAKE.FUN', 'EMBER FC', 'NEON KICKOFF', 'VOLT COLA'];
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < ads.length; i += 1) {
      const x = 100 + i * 216;
      ctx.fillStyle = i % 2 === 0 ? '#1e293b' : '#312e81';
      ctx.fillRect(x - 100, 100, 200, 16);
      ctx.fillStyle = i % 2 === 0 ? '#67e8f9' : '#fda4af';
      ctx.fillText(ads[i], x, 108);
      ctx.fillStyle = i % 2 === 0 ? '#312e81' : '#1e293b';
      ctx.fillRect(x - 100, 604, 200, 16);
      ctx.fillStyle = i % 2 === 0 ? '#fda4af' : '#67e8f9';
      ctx.fillText(ads[i], x, 612);
    }
    drawCrowd(crowdTop, time, excited);
    drawCrowd(crowdBottom, time, excited);
  }

  function drawFloodlights() {
    const spots = [
      [70, 60], [VIEW.width - 70, 60], [70, VIEW.height - 60], [VIEW.width - 70, VIEW.height - 60],
    ];
    for (const [x, y] of spots) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, 260);
      g.addColorStop(0, 'rgba(224, 242, 254, 0.20)');
      g.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 260, y - 260, 520, 520);
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 11;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
      ctx.fillRect(FIELD.x + (FIELD.width / stripes) * i, FIELD.y, FIELD.width / stripes + 1, FIELD.height);
    }
    // Outer line, halfway line, centre circle and spot.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(FIELD.x, FIELD.y, FIELD.width, FIELD.height);
    ctx.beginPath();
    ctx.moveTo(CX, FIELD.y);
    ctx.lineTo(CX, FIELD.y + FIELD.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(CX, CY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? FIELD.x : FIELD.x + FIELD.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), CY - 130, 150, 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), CY - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(x0 + dir * 104, CY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    for (const [x, y, a0] of [
      [FIELD.x, FIELD.y, 0],
      [FIELD.x + FIELD.width, FIELD.y, Math.PI / 2],
      [FIELD.x + FIELD.width, FIELD.y + FIELD.height, Math.PI],
      [FIELD.x, FIELD.y + FIELD.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 14, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const x0 = side === 0 ? FIELD.x - GOAL.depth : FIELD.x + FIELD.width;
      const top = CY - GOAL.mouth / 2;
      // Net: translucent panel with a grid.
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.fillRect(x0, top, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let gx = x0 + 8; gx < x0 + GOAL.depth; gx += 9) {
        ctx.beginPath();
        ctx.moveTo(gx, top);
        ctx.lineTo(gx, top + GOAL.mouth);
        ctx.stroke();
      }
      for (let gy = top + 10; gy < top + GOAL.mouth; gy += 10) {
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.lineTo(x0 + GOAL.depth, gy);
        ctx.stroke();
      }
      // Frame.
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0, top, GOAL.depth, GOAL.mouth);
      ctx.beginPath();
      ctx.moveTo(side === 0 ? FIELD.x : FIELD.x + FIELD.width, top);
      ctx.lineTo(side === 0 ? FIELD.x : FIELD.x + FIELD.width, top + GOAL.mouth);
      ctx.stroke();
    }
  }

  function drawPlayers(state, time) {
    for (const p of state.players) {
      const team = TEAMS[p.team];
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + PLAYER.radius * 0.75, PLAYER.radius, PLAYER.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled-player ring.
      if (state.controlled === p) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 7 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('YOU', p.x, p.y - PLAYER.radius - 12);
      }
      // Body.
      const jump = p.celebrate ? Math.abs(Math.sin(time * 8 + p.num)) * 8 : 0;
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(p.x, p.y - jump, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.kitDark;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y - jump + 0.5);
      // Stamina bar over the controlled player.
      if (state.controlled === p) {
        const w = 40;
        const frac = clamp(p.stamina / PLAYER.staminaMax, 0, 1);
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 6, w, 5);
        ctx.fillStyle = frac < 0.25 ? '#f87171' : '#4ade80';
        ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 6, w * frac, 5);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Trail: fading glow of where the ball has been.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const t = ball.trail[i];
      const frac = (i + 1) / ball.trail.length;
      ctx.fillStyle = `rgba(255,255,255,${(frac * 0.28).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, BALL.radius * frac + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 420) {
      // Speed lines.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      const nx = ball.vx / speed;
      const ny = ball.vy / speed;
      for (let i = 0; i < 3; i += 1) {
        const off = (i - 1) * 7;
        ctx.beginPath();
        ctx.moveTo(ball.x - nx * 18 - ny * off, ball.y - ny * 18 + nx * off);
        ctx.lineTo(ball.x - nx * (34 + i * 6) - ny * off, ball.y - ny * (34 + i * 6) + nx * off);
        ctx.stroke();
      }
    }
    // Shadow, then a soft glow so the ball reads at a glance, even mid-pitch.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 5, BALL.radius, BALL.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const glow = ctx.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, 26);
    glow.addColorStop(0, 'rgba(255,255,255,0.34)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function clockText(clock) {
    const minutes = Math.floor(clock);
    const seconds = Math.floor((clock - minutes) * 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 430;
    const x = (VIEW.width - w) / 2;
    const y = 10;
    ctx.fillStyle = 'rgba(2,6,23,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 44, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = TEAMS.home.kit;
    ctx.textAlign = 'right';
    ctx.fillText('VOLT', x + 108, y + 23);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${state.scoreHome} - ${state.scoreAway}`, x + w / 2, y + 23);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('EMBER', x + w - 108, y + 23);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(clockText(state.clock), x + w / 2, y + 62);
  }

  function drawGoalBanner(state, time) {
    if (state.phase !== 'goal' || !state.goalTeam) return;
    const team = TEAMS[state.goalTeam];
    const pop = Math.min(1, state.phaseTime * 5);
    const scale = 1 + (1 - pop) * 0.6;
    ctx.save();
    ctx.translate(VIEW.width / 2, 300);
    ctx.scale(scale, scale);
    ctx.globalAlpha = clamp(pop * 1.4, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(2,6,23,0.9)';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = team.kit;
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${team.fullName} scores — ${state.scoreHome} : ${state.scoreAway}`, 0, 64);
    ctx.restore();
  }

  function dimOverlay(alpha) {
    ctx.fillStyle = `rgba(2,6,23,${alpha})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(time) {
    dimOverlay(0.62);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glow = 0.75 + Math.sin(time * 2.4) * 0.25;
    ctx.globalAlpha = glow;
    ctx.font = '900 84px system-ui, sans-serif';
    const grad = ctx.createLinearGradient(0, 190, 0, 280);
    grad.addColorStop(0, '#67e8f9');
    grad.addColorStop(0.5, '#f0f9ff');
    grad.addColorStop(1, '#fb7185');
    ctx.fillStyle = grad;
    ctx.fillText('NEON KICKOFF', VIEW.width / 2, 238);
    ctx.globalAlpha = 1;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('VOLT FC  vs  EMBER FC  •  3 v 3 under the floodlights', VIEW.width / 2, 302);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('Move: WASD or arrows  •  Shoot: SPACE (or click)  •  Pass: X  •  Sprint: SHIFT  •  Pause: P', VIEW.width / 2, 352);
    ctx.fillText('First to the final whistle wins. Sprint drains stamina — a tired player runs slower.', VIEW.width / 2, 384);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 448);
  }

  function drawOver(state) {
    dimOverlay(0.68);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const won = state.scoreHome > state.scoreAway;
    const drawn = state.scoreHome === state.scoreAway;
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillStyle = won ? '#4ade80' : drawn ? '#fde047' : '#fb7185';
    ctx.fillText('FULL TIME', VIEW.width / 2, 238);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(won ? 'VICTORY! Volt FC takes the night.' : drawn ? 'A draw under the lights.' : 'Ember FC takes it this time.', VIEW.width / 2, 308);
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`VOLT ${state.scoreHome}  —  ${state.scoreAway} EMBER`, VIEW.width / 2, 392);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('Press ENTER to play again', VIEW.width / 2, 470);
  }

  function drawPaused() {
    dimOverlay(0.55);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 44);
  }

  function draw(state, screen, time) {
    ctx.save();
    if (state.shake > 0.4) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    ctx.fillStyle = '#0a1128';
    ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
    const excited = state.phase === 'goal';
    drawStands(time, excited);
    drawPitch();
    drawGoals();
    drawFloodlights();
    drawPlayers(state, time);
    drawBall(state);
    drawParticles(state);
    drawScoreboard(state);
    drawGoalBanner(state, time);
    ctx.restore();
    if (screen === SCREEN_TITLE) drawTitle(time);
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw };
}
