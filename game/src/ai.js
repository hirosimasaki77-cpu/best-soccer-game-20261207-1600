// Opponent pressing/marking, teammate support runs, and goalkeeper
// positioning + dives. One clear job: decide where each AI player runs.
import { PITCH, AI_SPEED, GK_SPEED, BALL_R } from './config.js';
import { movePlayer, nearestToBall } from './physics.js';

// Formation slot for a player, mirrored for blue (they attack left).
export function formationSpot(p, ball) {
  const attackingRight = p.team === 'red';
  const fx = attackingRight ? p.slot.x : 1 - p.slot.x;
  // Slots shift toward the ball a little so the shape stays compact.
  const shift = 0.14;
  const bx = (ball.x - (PITCH.x + PITCH.w / 2)) / PITCH.w;
  const by = (ball.y - (PITCH.y + PITCH.h / 2)) / PITCH.h;
  return {
    x: PITCH.x + (fx + bx * shift) * PITCH.w,
    y: PITCH.y + (p.slot.y + by * shift) * PITCH.h,
  };
}

// Goalkeeper target: on the line between the ball and the centre of his goal,
// a step off the line, plus a dive burst when a shot is close.
export function gkSpot(p, ball) {
  const ownGoalX = p.team === 'red' ? PITCH.x : PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  const dx = ball.x - ownGoalX;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy) || 1;
  // Stand ~34px off the line toward the ball.
  const t = Math.min(1, 34 / dist);
  return {
    x: ownGoalX + dx * t,
    y: cy + dy * t,
  };
}

export function stepAI(players, ball, dt, controlled) {
  const carrier = nearestToBall(players, ball, null);
  const carrierTeam = carrier ? carrier.team : ball.lastTouch;

  for (const p of players) {
    if (p === controlled) continue; // the human drives this one
    if (p.role === 'GK') {
      const spot = gkSpot(p, ball);
      // Dive: a fast ball heading at our goal gets a burst toward its line.
      const ownGoalX = p.team === 'red' ? PITCH.x : PITCH.x + PITCH.w;
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const headingAtGoal = p.team === 'red' ? ball.vx < -260 : ball.vx > 260;
      const nearGoal = Math.abs(ball.x - ownGoalX) < 260;
      if (ballSpeed > 260 && headingAtGoal && nearGoal && ball.z < 40) {
        // Rush the ball's predicted y at the goal line.
        const t = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
        const yAtGoal = ball.y + ball.vy * t;
        movePlayer(p, p.x, yAtGoal, GK_SPEED * 1.9, dt);
      } else {
        movePlayer(p, spot.x, spot.y, GK_SPEED, dt);
      }
      continue;
    }

    if (carrierTeam !== p.team) {
      // Defending: nearest outfielder presses the carrier, the rest mark
      // their formation spot shifted toward the ball.
      const presser = nearestToBall(players, ball, p.team);
      if (p === presser) {
        movePlayer(p, ball.x, ball.y, AI_SPEED * 1.12, dt);
      } else {
        const spot = formationSpot(p, ball);
        movePlayer(p, spot.x, spot.y, AI_SPEED * 0.85, dt);
      }
    } else {
      // Attacking: the carrier's teammates spread out to offer passing lanes.
      if (p === carrier) {
        // The AI carrier dribbles toward the opposing goal.
        const goalX = p.team === 'red' ? PITCH.x + PITCH.w : PITCH.x;
        const cy = PITCH.y + PITCH.h / 2;
        movePlayer(p, goalX, cy + (p.y - cy) * 0.6, AI_SPEED * 0.9, dt);
      } else {
        const spot = formationSpot(p, ball);
        // Push up: attacking spots lean 12% toward the enemy goal.
        const lean = p.team === 'red' ? 0.12 : -0.12;
        movePlayer(p, spot.x + lean * PITCH.w, spot.y, AI_SPEED * 0.9, dt);
      }
    }
  }
}

// AI shooting decision: when a blue carrier is close to the red goal with a
// lane, shoot. Returns a target point or null.
export function aiShootTarget(carrier, ball) {
  if (!carrier || carrier.team !== 'blue') return null;
  const goalX = PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const dist = Math.hypot(ball.x - goalX, ball.y - cy);
  if (dist > 300) return null;
  // Aim at the far corner from the goalkeeper.
  const aimY = ball.y < cy ? cy + 52 : cy - 52;
  return { x: goalX, y: aimY };
}

// AI passing decision: a blue carrier under pressure passes to a teammate
// further up the pitch. Returns the teammate or null.
export function aiPassTarget(players, carrier, ball) {
  if (!carrier || carrier.team !== 'blue') return null;
  const presser = nearestToBall(players, ball, 'red');
  const pressure = presser ? Math.hypot(presser.x - ball.x, presser.y - ball.y) : 999;
  if (pressure > 70) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== 'blue' || p === carrier || p.role === 'GK') continue;
    // Prefer teammates further left (toward the red goal) and open.
    const forward = (ball.x - p.x) / 10;
    const nearestRed = nearestToBall(players, { x: p.x, y: p.y }, 'red');
    const space = nearestRed ? Math.hypot(nearestRed.x - p.x, nearestRed.y - p.y) : 200;
    const score = forward + space * 0.4;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

export { BALL_R };
