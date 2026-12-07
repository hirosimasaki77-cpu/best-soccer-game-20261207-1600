// Ball and player physics: movement, friction, kicks, goal detection,
// post bounces, and restarts (throw-in, goal kick, corner).
// Pure step functions over the shared state object; no drawing here.
import {
  PITCH, GOAL_H, GOAL_POST_R, BALL_R, BALL_FRICTION, BALL_STOP,
  KICK_SPEED, PASS_SPEED, SHOT_SPEED, PLAYER_R,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_RED = 1;
export const EVENT_GOAL_BLUE = 2;
export const EVENT_OUT = 4;
export const EVENT_POST = 8;

function goalMouth() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL_H / 2, bottom: cy + GOAL_H / 2, cy };
}

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0, // height above the ground (shots rise)
    vz: 0,
    vx: 0,
    vy: 0,
    lastTouch: 'red',
    trail: [],
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail.length = 0;
}

export function kickBall(ball, tx, ty, speed, lift = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift;
  if (lift > 0) ball.z = Math.max(ball.z, 2);
}

export function passBall(ball, from, to) {
  kickBall(ball, to.x, to.y, PASS_SPEED, 0);
  ball.lastTouch = from.team;
}

export function shootBall(ball, from, targetX, targetY, power) {
  // power 0..1: tap = placed shot, hold = power shot that rises.
  const speed = SHOT_SPEED * (0.75 + 0.45 * power);
  kickBall(ball, targetX, targetY, speed, 120 + 260 * power);
  ball.lastTouch = from.team;
}

// Move one player toward a point, clamped to the pitch (GKs stay near goal).
export function movePlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const step = Math.min(dist, speed * dt);
  p.x += (dx / dist) * step;
  p.y += (dy / dist) * step;
  p.face = Math.atan2(dy, dx);
  clampToPitch(p, p.role === 'GK' ? 60 : 4);
}

export function clampToPitch(p, margin) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

// One physics step. Returns an event bitmask.
export function stepBall(ball, players, dt) {
  let events = EVENT_NONE;

  // Integrate.
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const fr = Math.pow(BALL_FRICTION, dt * 60);
  ball.vx *= fr;
  ball.vy *= fr;
  if (Math.hypot(ball.vx, ball.vy) < BALL_STOP) { ball.vx = 0; ball.vy = 0; }

  // Height: rises then falls back to the ground.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt; // gravity
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  // Trail for the "ball reads at speed" look.
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.pop();

  const mouth = goalMouth();
  const speed = Math.hypot(ball.vx, ball.vy);

  // Goal detection: crosses the goal line between the posts.
  if (ball.x - BALL_R <= PITCH.x && ball.y > mouth.top && ball.y < mouth.bottom && ball.vx < 0) {
    return EVENT_GOAL_BLUE; // blue scores in the left (red) goal
  }
  if (ball.x + BALL_R >= PITCH.x + PITCH.w && ball.y > mouth.top && ball.y < mouth.bottom && ball.vx > 0) {
    return EVENT_GOAL_RED; // red scores in the right (blue) goal
  }

  // Post bounces: two posts per goal.
  for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const gy of [mouth.top, mouth.bottom]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + GOAL_POST_R;
      if (d > 0 && d < min && speed > 40) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.75;
          ball.vy *= 0.75;
          ball.x = gx + nx * min;
          ball.y = gy + ny * min;
          events |= EVENT_POST;
        }
      }
    }
  }

  // Outs: crossing a goal line outside the mouth is a goal kick (last touch
  // by the attacker) or a corner (last touch by the defender); crossing a
  // touchline is a throw-in to the team that did not touch last. The ball is
  // left on the line, dead, for match.js to restart.
  if (ball.x - BALL_R <= PITCH.x && ball.vx < 0) {
    ball.x = PITCH.x + BALL_R;
    ball.vx = 0; ball.vy = 0;
    ball.out = { kind: ball.lastTouch === 'blue' ? 'goalkick' : 'corner', team: ball.lastTouch === 'blue' ? 'red' : 'blue' };
    return EVENT_OUT;
  }
  if (ball.x + BALL_R >= PITCH.x + PITCH.w && ball.vx > 0) {
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = 0; ball.vy = 0;
    ball.out = { kind: ball.lastTouch === 'red' ? 'goalkick' : 'corner', team: ball.lastTouch === 'red' ? 'blue' : 'red' };
    return EVENT_OUT;
  }
  if (ball.y - BALL_R <= PITCH.y && ball.vy < 0) {
    ball.y = PITCH.y + BALL_R;
    ball.vx = 0; ball.vy = 0;
    ball.out = { kind: 'throwin', team: ball.lastTouch === 'red' ? 'blue' : 'red' };
    return EVENT_OUT;
  }
  if (ball.y + BALL_R >= PITCH.y + PITCH.h && ball.vy > 0) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vx = 0; ball.vy = 0;
    ball.out = { kind: 'throwin', team: ball.lastTouch === 'red' ? 'blue' : 'red' };
    return EVENT_OUT;
  }

  // Player contact: a player touching a slow ball takes it (dribble nudge);
  // a fast ball is trapped and slowed. Sets lastTouch.
  for (const p of players) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = BALL_R + p.r + 2;
    if (d < min && ball.z < 26) {
      ball.lastTouch = p.team;
      if (speed > 260) {
        // Trap: kill most of the pace, ball stays at the player's feet.
        ball.vx *= 0.25;
        ball.vy *= 0.25;
        const push = min - d;
        ball.x += (dx / (d || 1)) * push;
        ball.y += (dy / (d || 1)) * push;
      } else if (p === p.controlled || p.hasBall) {
        // Dribbling: ball rides just ahead of the carrier.
        const fx = Math.cos(p.face);
        const fy = Math.sin(p.face);
        ball.x = p.x + fx * (p.r + BALL_R + 1);
        ball.y = p.y + fy * (p.r + BALL_R + 1);
        ball.vx = 0;
        ball.vy = 0;
      }
    }
  }

  // Player-player separation so bodies never overlap.
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  return events;
}

// Nearest player to the ball on a team.
export function nearestToBall(players, ball, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (team && p.team !== team) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Who has the ball right now (within control radius), or null.
export function ballCarrier(players, ball) {
  const p = nearestToBall(players, ball, null);
  if (!p) return null;
  const d = Math.hypot(p.x - ball.x, p.y - ball.y);
  return d < p.r + BALL_R + 6 && ball.z < 26 ? p : null;
}

export { KICK_SPEED };
