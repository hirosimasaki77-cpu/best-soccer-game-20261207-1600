// Drawing the match itself: players, the ball (height + shadow + trail),
// and the HUD scoreboard, clock, stamina and hints. One clear job: paint.
import { VIEW_W, VIEW_H, PITCH, TEAMS, BALL_R } from './config.js';
import { roundRect } from './crowd.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { ctx, canvas };
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHUD(ctx, state) {
  // Scoreboard bar, top centre: MERAPI 0 – 0 SAMUDRA + clock + title.
  const bw = 430;
  const bh = 52;
  const bx = VIEW_W / 2 - bw / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 10, 0.82)';
  roundRect(ctx, bx, 6, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = TEAMS.red.kit;
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText('MERAPI', bx + 62, 24);
  ctx.fillStyle = TEAMS.blue.kit;
  ctx.fillText('SAMUDRA', bx + bw - 62, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(`${state.score.red} – ${state.score.blue}`, VIEW_W / 2, 24);
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(fmtClock(state.clock), VIEW_W / 2, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('MERAPI DERBY', bx + 62, 46);
  ctx.fillText(state.phaseLabel, bx + bw - 62, 46);
  ctx.restore();
}

export function drawPlayer(ctx, p, isControlled) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 4, p.r, p.r * 0.55, 0, 0, 6.2832);
  ctx.fill();

  // Controlled-player ring + arrow.
  if (isControlled) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 5, 0, 6.2832);
    ctx.stroke();
    const ax = p.x + Math.cos(p.face) * (p.r + 12);
    const ay = p.y + Math.sin(p.face) * (p.r + 12);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(p.face) * 7, ay + Math.sin(p.face) * 7);
    ctx.lineTo(ax + Math.cos(p.face + 2.5) * 6, ay + Math.sin(p.face + 2.5) * 6);
    ctx.lineTo(ax + Math.cos(p.face - 2.5) * 6, ay + Math.sin(p.face - 2.5) * 6);
    ctx.closePath();
    ctx.fill();
  }

  // Body: kit circle with dark edge, shirt number, facing tick.
  ctx.fillStyle = p.role === 'GK' ? team.gkKit : team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, 6.2832);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.face) * (p.r - 2), p.y + Math.sin(p.face) * (p.r - 2));
  ctx.lineTo(p.x + Math.cos(p.face) * (p.r + 4), p.y + Math.sin(p.face) * (p.r + 4));
  ctx.stroke();

  // Stamina bar under the controlled player.
  if (isControlled) {
    const w = 34;
    const frac = Math.max(0, p.stamina / 100);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, p.x - w / 2, p.y + p.r + 7, w, 5, 2);
    ctx.fill();
    ctx.fillStyle = frac > 0.3 ? '#7ee081' : '#ff9d4d';
    roundRect(ctx, p.x - w / 2, p.y + p.r + 7, w * frac, 5, 2);
    ctx.fill();
  }
}

export function drawBall(ctx, ball) {
  // Motion trail so the ball reads at speed.
  for (let i = ball.trail.length - 1; i >= 1; i--) {
    const t = ball.trail[i];
    const alpha = 0.28 * (1 - i / ball.trail.length);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_R * (1 - i / ball.trail.length * 0.4), 0, 6.2832);
    ctx.fill();
  }
  // Ground shadow stays on the ground while the ball rises.
  const lift = ball.z || 0;
  const shadowScale = Math.max(0.45, 1 - lift / 260);
  ctx.fillStyle = `rgba(0,0,0,${(0.32 * shadowScale).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_R * shadowScale + 2, (BALL_R * shadowScale + 2) * 0.5, 0, 0, 6.2832);
  ctx.fill();

  // The ball itself, lifted by z, white with black patches.
  const bx = ball.x;
  const by = ball.y - lift * 0.45;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, 6.2832);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(bx, by, 2.6, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - 4.4, by - 2.5, 1.8, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + 4.2, by + 2.8, 1.8, 0, 6.2832);
  ctx.fill();
}

export function drawHints(ctx, muted) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(
    'WASD / arrows move · Shift sprint · Space pass · K / click shoot · P pause · R rematch · M mute' +
      (muted ? ' · MUTED' : ''),
    VIEW_W / 2,
    VIEW_H - 8,
  );
  ctx.restore();
}

export function drawScorers(ctx, scorers) {
  if (!scorers.length) return;
  ctx.save();
  ctx.font = '14px Arial, sans-serif';
  const lines = scorers.map((s) => `${s.team === 'red' ? 'MERAPI' : 'SAMUDRA'} — #${s.num} ${s.minute}'`);
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 28;
  const h = lines.length * 18 + 14;
  // Dark pill behind the list so it reads over the pitch.
  ctx.fillStyle = 'rgba(8, 12, 8, 0.72)';
  roundRect(ctx, VIEW_W / 2 - w / 2, 284, w, h, 9);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  // Just below the full-time banner (which ends at y=268).
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 292 + i * 18));
  ctx.restore();
}
