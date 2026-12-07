// Pitch drawing: mowing stripes, white lines, boxes, spots, corner arcs,
// and both goals with a net cross-hatch. One clear job: the field itself.
import { PITCH, GOAL_W, GOAL_H } from './config.js';

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;

  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }

  // Surround (darker green apron).
  ctx.strokeStyle = '#1d6b2c';
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;

  // Touchlines.
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 62, 0, 6.2832);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 3.5, 0, 6.2832);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots, corner arcs.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    // Penalty box: 110 deep, 260 tall.
    ctx.strokeRect(Math.min(gx, gx + dir * 110), cy - 130, 110, 260);
    // Six-yard box: 44 deep, 150 tall.
    ctx.strokeRect(Math.min(gx, gx + dir * 44), cy - 75, 44, 150);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 78, cy, 3.5, 0, 6.2832);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 14, 0, 6.2832);
      ctx.stroke();
    }
  }

  drawGoal(ctx, x, cy, -1); // left goal (red defends)
  drawGoal(ctx, x + w, cy, 1); // right goal (blue defends)
}

function drawGoal(ctx, gx, cy, dir) {
  const top = cy - GOAL_H / 2;
  // Net: white cross-hatch on a dark pocket outside the pitch.
  ctx.fillStyle = '#e9e9e9';
  ctx.fillRect(Math.min(gx, gx + dir * GOAL_W), top, GOAL_W, GOAL_H);
  ctx.strokeStyle = 'rgba(90,90,90,0.55)';
  ctx.lineWidth = 1;
  for (let i = -GOAL_H; i < GOAL_H + GOAL_W; i += 9) {
    ctx.beginPath();
    ctx.moveTo(Math.min(gx, gx + dir * GOAL_W), top + i);
    ctx.lineTo(Math.min(gx, gx + dir * GOAL_W) + GOAL_W, top + i + GOAL_W);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(Math.min(gx, gx + dir * GOAL_W), top + i + GOAL_W);
    ctx.lineTo(Math.min(gx, gx + dir * GOAL_W) + GOAL_W, top + i);
    ctx.stroke();
  }
  // Posts + crossbar in white with a dark edge.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, top);
  ctx.lineTo(gx + dir * GOAL_W, top);
  ctx.lineTo(gx + dir * GOAL_W, top + GOAL_H);
  ctx.lineTo(gx, top + GOAL_H);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(gx, top, 5, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gx, top + GOAL_H, 5, 0, 6.2832);
  ctx.fill();
}
