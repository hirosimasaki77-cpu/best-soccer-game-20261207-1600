// Boot and the one loop: input every frame, the match advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title,
// kickoff, play, goal, restart, paused, full-time.
//
// ?demo=kickoff|play|goal|fulltime stages that fixed, seeded scene instead of
// running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?seed=N fixes the crowd layout.
import { VIEW_W, VIEW_H, STEP, PITCH, MATCH_SECONDS } from './config.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE, ACTION_CONFIRM } from './input.js';
import { createMatch, stepMatch, startMatch, startKickoff, PHASE_TITLE, PHASE_PLAY, PHASE_PAUSED, PHASE_FULLTIME, PHASE_GOAL } from './match.js';
import { drawPitch } from './pitch.js';
import { drawCrowd, drawBanner } from './crowd.js';
import { createRenderer, drawHUD, drawPlayer, drawBall, drawHints, drawScorers } from './render.js';

const params = new URLSearchParams(window.location.search);
const demo = params.get('demo');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261207;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const ctx = renderer.ctx;
const audio = createAudio();
const state = createMatch(seed);

function draw(state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Stands background.
  ctx.fillStyle = '#173a20';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx);
  drawCrowd(ctx, state.crowd);
  for (const p of state.players) drawPlayer(ctx, p, p === state.controlled && state.phase === PHASE_PLAY);
  drawBall(ctx, state.ball);
  drawHUD(ctx, state);
  drawHints(ctx, audio.isMuted());

  if (state.phase === PHASE_TITLE) {
    drawBanner(ctx, 'MERAPI DERBY', '5-a-side street soccer under the volcano — press Space or click to kick off', '#ffd94d');
  } else if (state.phase === PHASE_GOAL) {
    const team = state.goalTeam === 'red' ? 'MERAPI' : 'SAMUDRA';
    drawBanner(ctx, 'GOAL!', `${team} score — ${state.score.red} : ${state.score.blue}`, '#ffd94d');
  } else if (state.phase === PHASE_PAUSED) {
    drawBanner(ctx, 'PAUSED', 'Press P to resume · R for a rematch', '#ffffff');
  } else if (state.phase === PHASE_FULLTIME) {
    const winner = state.score.red === state.score.blue
      ? 'A draw under the volcano'
      : state.score.red > state.score.blue ? 'MERAPI WIN THE DERBY!' : 'SAMUDRA WIN THE DERBY!';
    drawBanner(ctx, 'FULL-TIME', `${state.score.red} : ${state.score.blue} — ${winner} · Press R for a rematch`, '#ffffff');
    drawScorers(ctx, state.scorers);
  } else if (state.phase === 'restart') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.restart ? state.restart.label : '', VIEW_W / 2, 96);
    ctx.restore();
  }
}

function announce(msg) {
  status.textContent = msg;
}

// ---- Demo staging: fixed seeded scenes for screenshots ----
function stageDemo(name) {
  if (name === 'kickoff') {
    startKickoff(state, 'red');
    state.clock = MATCH_SECONDS;
  } else if (name === 'play') {
    startMatch(state);
    // Jump straight into play with a pass travelling: red FW has the ball,
    // midfield is moving up, score 1–0, clock ~01:23.
    state.phase = PHASE_PLAY;
    state.phaseLabel = 'PLAY';
    state.score = { red: 1, blue: 0 };
    state.clock = 83;
    state.scorers = [{ team: 'red', num: 5, minute: 1 }];
    const fw = state.players.find((p) => p.team === 'red' && p.role === 'FW');
    const mf = state.players.find((p) => p.team === 'red' && p.role === 'MF');
    fw.x = PITCH.x + PITCH.w * 0.62;
    fw.y = PITCH.y + PITCH.h * 0.42;
    fw.face = 0.3;
    state.ball.x = fw.x + 60;
    state.ball.y = fw.y - 24;
    state.ball.vx = 380;
    state.ball.vy = -70;
    state.ball.lastTouch = 'red';
    mf.x = PITCH.x + PITCH.w * 0.8;
    mf.y = PITCH.y + PITCH.h * 0.3;
    mf.stamina = 42; // visibly drained stamina bar on the controlled player
    state.controlled.controlled = false;
    state.controlled = mf;
    mf.controlled = true;
    // Step a few frames so the trail and positions settle.
    for (let i = 0; i < 10; i++) stepMatch(state, null, null, STEP);
    state.clock = 83;
    state.score = { red: 1, blue: 0 };
    // Re-assert the controlled midfielder (the loop may have switched it).
    state.controlled.controlled = false;
    state.controlled = mf;
    mf.controlled = true;
    mf.stamina = 42; // visibly drained stamina bar on the controlled player
  } else if (name === 'goal') {
    startMatch(state);
    state.phase = PHASE_GOAL;
    state.phaseLabel = 'GOAL!';
    state.score = { red: 2, blue: 0 };
    state.clock = 121;
    state.scorers = [{ team: 'red', num: 5, minute: 1 }, { team: 'red', num: 4, minute: 2 }];
    state.goalTeam = 'red';
    state.goalScorer = state.players.find((p) => p.team === 'red' && p.role === 'FW');
    state.ball.x = PITCH.x + PITCH.w - 30;
    state.ball.y = PITCH.y + PITCH.h / 2 + 12;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.crowd.startCelebration(state.rng);
  } else if (name === 'fulltime') {
    startMatch(state);
    state.phase = PHASE_FULLTIME;
    state.phaseLabel = 'FULL-TIME';
    state.score = { red: 2, blue: 1 };
    state.clock = 0;
    state.scorers = [
      { team: 'red', num: 5, minute: 1 },
      { team: 'blue', num: 5, minute: 2 },
      { team: 'red', num: 4, minute: 3 },
    ];
    // Players drift back toward formation for a tidy final frame.
    for (const p of state.players) {
      p.x = PITCH.x + (p.team === 'red' ? p.slot.x : 1 - p.slot.x) * PITCH.w;
      p.y = PITCH.y + p.slot.y * PITCH.h;
    }
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
  } else {
    return false;
  }
  return true;
}

if (demo && stageDemo(demo)) {
  let painted = 0;
  (function paint() {
    draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  })();
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  const MAX_FRAME = 0.25;

  canvas.addEventListener('mousedown', () => audio.unlock());
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.peekActions();
    if (actions & ACTION_MUTE) {
      input.takeActions();
      state.muted = audio.toggleMute();
    }
    if (state.phase === PHASE_TITLE && (actions & ACTION_CONFIRM || input.mouse().clicked)) {
      input.takeActions();
      audio.unlock();
      audio.whistle();
      startMatch(state);
      announce('Playing. Merapi versus Samudra.');
    } else if (state.phase === PHASE_PLAY && (actions & ACTION_PAUSE)) {
      input.takeActions();
      state.phase = PHASE_PAUSED;
      state.phaseLabel = 'PAUSED';
      announce('Paused.');
    } else if (state.phase === PHASE_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      input.takeActions();
      state.phase = PHASE_PLAY;
      state.phaseLabel = 'PLAY';
      announce('Playing.');
    }
    if (actions & ACTION_RESTART) {
      input.takeActions();
      audio.click();
      startMatch(state);
      announce('Rematch. Merapi versus Samudra.');
    }

    while (accumulator >= STEP) {
      stepMatch(state, input, audio, STEP);
      accumulator -= STEP;
    }
    draw(state);
  }

  announce('Merapi Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}
