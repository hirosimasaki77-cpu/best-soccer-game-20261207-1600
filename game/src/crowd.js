// The crowd: dots ringing the pitch who jump and wave on a goal, plus
// confetti particles and the GOAL! banner. One clear job: celebration.
import { VIEW_W, VIEW_H, PITCH, CROWD_COLORS } from './config.js';

export function createCrowd(rng) {
  const dots = [];
  const ring = 26; // distance from the pitch edge to the crowd ring
  // Top and bottom stands.
  for (let x = PITCH.x - 10; x <= PITCH.x + PITCH.w + 10; x += 18) {
    dots.push({ x, y: PITCH.y - ring, c: pick(rng), phase: rng() * 6.28, jump: 0 });
    dots.push({ x, y: PITCH.y + PITCH.h + ring, c: pick(rng), phase: rng() * 6.28, jump: 0 });
  }
  // Side stands (skip the goal mouths so the nets stay visible).
  const cy = PITCH.y + PITCH.h / 2;
  for (let y = PITCH.y + 10; y <= PITCH.y + PITCH.h - 10; y += 18) {
    if (Math.abs(y - cy) > 95) {
      dots.push({ x: PITCH.x - ring, y, c: pick(rng), phase: rng() * 6.28, jump: 0 });
      dots.push({ x: PITCH.x + PITCH.w + ring, y, c: pick(rng), phase: rng() * 6.28, jump: 0 });
    }
  }
  function pick(r) { return CROWD_COLORS[Math.floor(r() * CROWD_COLORS.length)]; }
  return {
    dots,
    celebrate: 0, // seconds of celebration left
    confetti: [],
    startCelebration(rng2) {
      this.celebrate = 2.2;
      for (const d of dots) d.jump = 0.6 + rng2() * 0.9;
      for (let i = 0; i < 130; i++) {
        this.confetti.push({
          x: VIEW_W / 2 + (rng2() - 0.5) * 420,
          y: 60 + rng2() * 60,
          vx: (rng2() - 0.5) * 90,
          vy: 60 + rng2() * 130,
          c: pick(rng2),
          s: 3 + rng2() * 4,
          rot: rng2() * 6.28,
          vr: (rng2() - 0.5) * 8,
        });
      }
    },
  };
}

export function stepCrowd(crowd, dt, time) {
  if (crowd.celebrate > 0) crowd.celebrate -= dt;
  for (const d of crowd.dots) {
    if (d.jump > 0) d.jump = Math.max(0, d.jump - dt);
  }
  for (const c of crowd.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.y < VIEW_H + 10);
  crowd._time = time;
}

export function drawCrowd(ctx, crowd) {
  const t = crowd._time || 0;
  for (const d of crowd.dots) {
    // Idle sway; a big jump while celebrating.
    const jump = d.jump > 0 ? Math.sin(d.jump * 9) * 7 * d.jump : Math.sin(t * 2 + d.phase) * 1.2;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - Math.max(0, jump), 3.4, 0, 6.2832);
    ctx.fill();
  }
  for (const c of crowd.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    ctx.restore();
  }
}

// Big centre banner, used for GOAL! and the title / full-time cards.
export function drawBanner(ctx, title, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px Arial, sans-serif';
  const titleW = ctx.measureText(title).width;
  ctx.font = 'bold 20px Arial, sans-serif';
  const subW = sub ? ctx.measureText(sub).width : 0;
  const bw = Math.max(520, Math.ceil(Math.max(titleW, subW)) + 80);
  const bh = sub ? 118 : 88;
  ctx.fillStyle = 'rgba(8, 12, 8, 0.72)';
  roundRect(ctx, VIEW_W / 2 - bw / 2, 150, bw, bh, 16);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText(title, VIEW_W / 2, 150 + (sub ? 62 : 60));
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText(sub, VIEW_W / 2, 150 + 96);
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
