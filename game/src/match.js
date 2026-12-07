// Match state machine: title → kickoff → play → goal → kickoff … → full-time,
// plus restarts (throw-in, goal kick, corner), the clock, the score, and the
// deterministic demo states the screenshots are taken from.
import {
  PITCH, VIEW_W, VIEW_H, MATCH_SECONDS, FORMATION, TEAMS, PLAYER_R, GK_R,
  WALK_SPEED, SPRINT_SPEED, MAX_STAMINA, SPRINT_DRAIN, STAMINA_REGEN,
  STAMINA_MIN_SPRINT, KICK_SPEED,
} from './config.js';
import { createRandom } from './random.js';
import { createBall, resetBall, stepBall, ballCarrier, nearestToBall, passBall, shootBall, clampToPitch, EVENT_GOAL_RED, EVENT_GOAL_BLUE, EVENT_OUT, EVENT_POST } from './physics.js';
import { ACTION_PASS, ACTION_SHOOT } from './input.js';
import { stepAI, aiShootTarget, aiPassTarget } from './ai.js';
import { createCrowd, stepCrowd } from './crowd.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart';
export const PHASE_FULLTIME = 'fulltime';
export const PHASE_PAUSED = 'paused';

const KICKOFF_WAIT = 1.2; // seconds the kickoff formation holds
const GOAL_WAIT = 2.4; // seconds the GOAL! banner shows
const RESTART_WAIT = 1.0;

function makePlayers(teamKey) {
  const team = TEAMS[teamKey];
  return FORMATION.map((slot, i) => ({
    team: teamKey,
    num: i + 1,
    role: slot.role,
    slot,
    x: 0,
    y: 0,
    face: teamKey === 'red' ? 0 : Math.PI,
    r: slot.role === 'GK' ? GK_R : PLAYER_R,
    stamina: MAX_STAMINA,
    hasBall: false,
    controlled: false,
  }));
}

function placeFormation(players, ball, kickoffTeam) {
  for (const p of players) {
    const attackingRight = p.team === 'red';
    const fx = attackingRight ? p.slot.x : 1 - p.slot.x;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + p.slot.y * PITCH.h;
    p.face = attackingRight ? 0 : Math.PI;
    p.stamina = MAX_STAMINA;
    p.hasBall = false;
  }
  resetBall(ball, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  // Kickoff taker stands on the ball.
  const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (taker) {
    taker.x = ball.x - (kickoffTeam === 'red' ? 26 : -26);
    taker.y = ball.y;
    taker.face = kickoffTeam === 'red' ? 0 : Math.PI;
  }
  ball.lastTouch = kickoffTeam;
}

export function createMatch(seed = 20261207) {
  const rng = createRandom(seed);
  const players = [...makePlayers('red'), ...makePlayers('blue')];
  const ball = createBall();
  const crowd = createCrowd(rng);
  const state = {
    phase: PHASE_TITLE,
    phaseLabel: 'TITLE',
    clock: MATCH_SECONDS,
    score: { red: 0, blue: 0 },
    scorers: [],
    goalScorer: null,
    goalTeam: null,
    restart: null, // {kind, team, label}
    phaseTimer: 0,
    time: 0,
    kickoffTeam: 'red',
    controlled: null,
    players,
    ball,
    crowd,
    rng,
    muted: false,
  };
  placeFormation(players, ball, 'red');
  state.controlled = players.find((p) => p.team === 'red' && p.role === 'FW');
  state.controlled.controlled = true;
  return state;
}

function minuteOf(state) {
  return Math.floor((MATCH_SECONDS - state.clock) / 60) + 1;
}

function setPhase(state, phase, label) {
  state.phase = phase;
  state.phaseLabel = label;
  state.phaseTimer = 0;
}

export function startKickoff(state, team) {
  state.kickoffTeam = team;
  placeFormation(state.players, state.ball, team);
  state.controlled.controlled = false;
  state.controlled = state.players.find((p) => p.team === 'red' && p.role === 'FW');
  state.controlled.controlled = true;
  setPhase(state, PHASE_KICKOFF, 'KICK-OFF');
}

export function startMatch(state) {
  state.score = { red: 0, blue: 0 };
  state.scorers = [];
  state.clock = MATCH_SECONDS;
  startKickoff(state, 'red');
}

function doGoal(state, team, scorer, audio) {
  state.score[team] += 1;
  state.goalTeam = team;
  state.goalScorer = scorer;
  state.scorers.push({ team, num: scorer ? scorer.num : 9, minute: minuteOf(state) });
  state.crowd.startCelebration(state.rng);
  if (audio) { audio.cheer(); audio.whistle(); }
  setPhase(state, PHASE_GOAL, 'GOAL!');
}

function doRestart(state, out) {
  const { kind, team } = out;
  const ball = state.ball;
  // Place the ball where the restart is taken from.
  if (kind === 'throwin') {
    // Keep the spot where it crossed, pulled 20px inside.
    ball.x = Math.max(PITCH.x + 24, Math.min(PITCH.x + PITCH.w - 24, ball.x));
    ball.y = Math.max(PITCH.y + 24, Math.min(PITCH.y + PITCH.h - 24, ball.y));
  } else if (kind === 'goalkick') {
    const gx = team === 'red' ? PITCH.x + 90 : PITCH.x + PITCH.w - 90;
    ball.x = gx;
    ball.y = PITCH.y + PITCH.h / 2;
  } else {
    // corner: nearest corner to where it crossed, on the attacking side.
    const attackRight = team === 'red';
    ball.x = attackRight ? PITCH.x + PITCH.w - 18 : PITCH.x + 18;
    ball.y = ball.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 18 : PITCH.y + PITCH.h - 18;
  }
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0; ball.trail.length = 0;
  ball.lastTouch = team;
  // Nearest taker of that team stands on the ball.
  const taker = nearestToBall(state.players, ball, team);
  if (taker) {
    taker.x = ball.x + (team === 'red' ? -24 : 24);
    taker.y = ball.y;
    taker.face = team === 'red' ? 0 : Math.PI;
  }
  state.restart = { kind, team, label: kind === 'throwin' ? 'THROW-IN' : kind === 'goalkick' ? 'GOAL KICK' : 'CORNER' };
  setPhase(state, PHASE_RESTART, state.restart.label);
}

function bestPassTarget(state, from) {
  // Best teammate: forward (toward the enemy goal) and open.
  const forward = from.team === 'red' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const p of state.players) {
    if (p.team !== from.team || p === from || p.role === 'GK') continue;
    const fwd = (p.x - from.x) * forward;
    const nearestOpp = nearestToBall(state.players, p, from.team === 'red' ? 'blue' : 'red');
    const space = nearestOpp ? Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y) : 200;
    const score = fwd * 0.6 + space;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function humanShootTarget(state, mouse) {
  // Click near the enemy goal shoots at it; K shoots at the far corner.
  const goalX = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  const clickedGoal = mouse && Math.abs(mouse.clickX - goalX) < 160 && Math.abs(mouse.clickY - cy) < 130;
  if (clickedGoal) return { x: goalX, y: Math.max(cy - 55, Math.min(cy + 55, mouse.clickY)) };
  const aimY = state.ball.y < cy ? cy + 52 : cy - 52;
  return { x: goalX, y: aimY };
}

// One fixed step of the match. `input` may be null (demo / attract mode).
export function stepMatch(state, input, audio, dt) {
  state.time += dt;
  state.phaseTimer += dt;
  stepCrowd(state.crowd, dt, state.time);

  if (state.phase === PHASE_TITLE) {
    // Attract mode: the ball drifts and the AI plays itself.
    stepAI(state.players, state.ball, dt, null);
    stepBall(state.ball, state.players, dt);
    return;
  }
  if (state.phase === PHASE_PAUSED) return;

  if (state.phase === PHASE_KICKOFF) {
    if (state.phaseTimer >= KICKOFF_WAIT) setPhase(state, PHASE_PLAY, 'PLAY');
    return;
  }

  if (state.phase === PHASE_GOAL) {
    if (state.phaseTimer >= GOAL_WAIT) {
      if (state.clock <= 0) setPhase(state, PHASE_FULLTIME, 'FULL-TIME');
      else startKickoff(state, state.goalTeam === 'red' ? 'blue' : 'red');
    }
    return;
  }

  if (state.phase === PHASE_RESTART) {
    if (state.phaseTimer >= RESTART_WAIT) setPhase(state, PHASE_PLAY, 'PLAY');
    return;
  }

  if (state.phase === PHASE_FULLTIME) return;

  // ---- PHASE_PLAY ----
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    if (audio) audio.whistle(true);
    setPhase(state, PHASE_FULLTIME, 'FULL-TIME');
    return;
  }

  const carrier = ballCarrier(state.players, state.ball);
  for (const p of state.players) p.hasBall = p === carrier;

  // Human control: nearest red outfielder to the ball, or the carrier.
  const human = carrier && carrier.team === 'red'
    ? carrier
    : nearestToBall(state.players, state.ball, 'red');
  if (human && human.role !== 'GK' && human !== state.controlled) {
    state.controlled.controlled = false;
    state.controlled = human;
    human.controlled = true;
  }

  // Human movement + stamina.
  const c = state.controlled;
  if (input && c) {
    const dir = input.direction();
    const wantSprint = input.sprinting() && c.stamina > STAMINA_MIN_SPRINT && (dir.x !== 0 || dir.y !== 0);
    const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
    if (wantSprint) c.stamina = Math.max(0, c.stamina - SPRINT_DRAIN * dt);
    else c.stamina = Math.min(MAX_STAMINA, c.stamina + STAMINA_REGEN * dt);
    if (dir.x !== 0 || dir.y !== 0) {
      c.x += dir.x * speed * dt;
      c.y += dir.y * speed * dt;
      c.face = Math.atan2(dir.y, dir.x);
      clampToPitch(c, 4);
    }
    // Keep the human's facing toward the mouse when idle-ish (aiming).
    if (dir.x === 0 && dir.y === 0) {
      const m = input.mouse();
      if (Math.hypot(m.x - c.x, m.y - c.y) > 60) c.face = Math.atan2(m.y - c.y, m.x - c.x);
    }
  }

  // AI for everyone except the controlled player.
  stepAI(state.players, state.ball, dt, state.controlled);

  // AI blue carrier decisions: shoot or pass.
  const blueCarrier = carrier && carrier.team === 'blue' ? carrier : null;
  if (blueCarrier) {
    const target = aiShootTarget(blueCarrier, state.ball);
    if (target) {
      shootBall(state.ball, blueCarrier, target.x, target.y, 0.4);
      if (audio) audio.kick();
    } else {
      const mate = aiPassTarget(state.players, blueCarrier, state.ball);
      if (mate && state.rng() < 0.02) {
        passBall(state.ball, blueCarrier, mate);
        if (audio) audio.pass();
      }
    }
  }

  // Human actions.
  if (input) {
    const actions = input.takeActions();
    if (carrier && carrier.team === 'red' && carrier === state.controlled) {
      if (actions & ACTION_PASS) {
        const target = bestPassTarget(state, carrier);
        if (target) {
          passBall(state.ball, carrier, target);
          if (audio) audio.pass();
        }
      } else if (actions & ACTION_SHOOT) {
        const m = input.mouse();
        const target = humanShootTarget(state, m);
        shootBall(state.ball, carrier, target.x, target.y, input.shootPower());
        if (audio) audio.kick();
      }
    }
  }

  // Physics + events.
  const events = stepBall(state.ball, state.players, dt);
  if (events & EVENT_POST && audio) audio.post();
  if (events & EVENT_GOAL_RED) doGoal(state, 'red', carrier, audio);
  else if (events & EVENT_GOAL_BLUE) doGoal(state, 'blue', carrier, audio);
  else if (events & EVENT_OUT) doRestart(state, state.ball.out);
}
