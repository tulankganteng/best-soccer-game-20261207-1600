// Everything the eye sees: floodlit stands and a jumping crowd, a striped
// pitch with marked areas, readable kits, a ball that reads at speed, and a
// scoreboard with a clock. All drawn in code; no image assets.
import {
  BALL_R, GOAL_DEPTH, GOAL_HALF, HUD_H, PITCH, PLAYER_R, VIEW_H, VIEW_W,
} from './config.js';
import { PHASE_COUNTDOWN, PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, clockText, scoreText } from './world.js';
import { ballSpeed } from './physics.js';

const CROWD_COLORS = ['#ffd23f', '#ff8a5c', '#7ec8ff', '#ffffff', '#ff6b9d', '#9dff6b'];

export function makeCrowd(rng, count) {
  const crowd = [];
  for (let i = 0; i < count; i += 1) {
    // Seats ring the pitch on all four sides, denser along the long sides.
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) { x = PITCH.x + rng() * PITCH.w; y = 78 + rng() * 12; }
    else if (side === 1) { x = PITCH.x + rng() * PITCH.w; y = PITCH.y + PITCH.h + 14 + rng() * 22; }
    else if (side === 2) { x = 14 + rng() * 70; y = PITCH.y + rng() * PITCH.h; }
    else { x = PITCH.x + PITCH.w + 16 + rng() * 70; y = PITCH.y + rng() * PITCH.h; }
    crowd.push({ x, y, color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], phase: rng() * Math.PI * 2 });
  }
  return crowd;
}

function drawCrowd(ctx, world) {
  for (const fan of world.crowdSeats) {
    const jump = world.crowd * 7 * Math.max(0, Math.sin(world.time * 9 + fan.phase));
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const p = PITCH;
  // Mowing stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#35a04e' : '#2f9448';
    ctx.fillRect(p.x + (p.w / 10) * i, p.y, p.w / 10, p.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(p.x + p.w / 2, p.y);
  ctx.lineTo(p.x + p.w / 2, p.y + p.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const left of [true, false]) {
    const bx = left ? p.x : p.x + p.w - 150;
    ctx.strokeRect(bx, p.y + p.h / 2 - 130, 150, 260);
    const sx = left ? p.x + 56 : p.x + p.w - 56;
    ctx.strokeRect(left ? p.x : p.x + p.w - 56, p.y + p.h / 2 - 66, 56, 132);
    ctx.beginPath();
    ctx.arc(sx, p.y + p.h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    const arcX = left ? p.x + 150 : p.x + p.w - 150;
    ctx.beginPath();
    ctx.arc(arcX, p.y + p.h / 2, 62, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [p.x, p.y, 0, Math.PI / 2], [p.x + p.w, p.y, Math.PI / 2, Math.PI],
    [p.x + p.w, p.y + p.h, Math.PI, Math.PI * 1.5], [p.x, p.y + p.h, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a1);
    ctx.stroke();
  }
}

function drawGoal(ctx, right) {
  const p = PITCH;
  const cy = p.y + p.h / 2;
  const x0 = right ? p.x + p.w : p.x - GOAL_DEPTH;
  // Net: a pale mesh behind the mouth.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x0, cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0 + (GOAL_DEPTH / 5) * i, cy - GOAL_HALF);
    ctx.lineTo(x0 + (GOAL_DEPTH / 5) * i, cy + GOAL_HALF);
    ctx.stroke();
  }
  for (let i = 1; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0, cy - GOAL_HALF + (GOAL_HALF * 2 / 8) * i);
    ctx.lineTo(x0 + GOAL_DEPTH, cy - GOAL_HALF + (GOAL_HALF * 2 / 8) * i);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0 + (right ? GOAL_DEPTH : 0), cy - GOAL_HALF);
  ctx.lineTo(x0 + (right ? 0 : GOAL_DEPTH), cy - GOAL_HALF);
  ctx.lineTo(x0 + (right ? 0 : GOAL_DEPTH), cy + GOAL_HALF);
  ctx.lineTo(x0 + (right ? GOAL_DEPTH : 0), cy + GOAL_HALF);
  ctx.stroke();
}

function drawPlayer(ctx, world, player) {
  const team = player.team;
  const controlled = world.controlled === player;
  // Stamina ring for the player you steer.
  if (controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_R + 6, -Math.PI / 2, -Math.PI / 2 + (player.stamina / 100) * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    ctx.beginPath();
    ctx.arc(player.x, player.y - PLAYER_R - 14, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body: team colour, dark outline, trim ring.
  ctx.fillStyle = team.color;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_R - 4, 0, Math.PI * 2);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(player.facing) * (PLAYER_R - 2), player.y + Math.sin(player.facing) * (PLAYER_R - 2));
  ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER_R + 5), player.y + Math.sin(player.facing) * (PLAYER_R + 5));
  ctx.stroke();
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const speed = ballSpeed(ball);
  // Motion trail so a fast ball reads at speed.
  if (speed > 300) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const trail = ball.trail;
    if (trail.length > 1) {
      ctx.moveTo(trail[0].x, trail[0].y);
      for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }
  // Shadow stays on the grass; the ball rises above it when shot.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_R * (1 - ball.z / 300), BALL_R * 0.5 * (1 - ball.z / 300), 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.45;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Patches spin with the ball.
  ctx.fillStyle = '#1a1a1a';
  const a = ball.spin;
  for (let i = 0; i < 3; i += 1) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(ang) * 4, by + Math.sin(ang) * 4, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, world) {
  ctx.fillStyle = '#0d1b2e';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  ctx.textBaseline = 'middle';
  // Left: the cup name.
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SENJA CUP', 24, HUD_H / 2);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '13px sans-serif';
  ctx.fillText('5-a-side street soccer', 24, HUD_H / 2 + 20);
  // Centre: the score.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${world.home.short}  ${scoreText(world)}  ${world.away.short}`, VIEW_W / 2, HUD_H / 2 - 2);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '12px sans-serif';
  ctx.fillText(`${world.home.full}  vs  ${world.away.full}`, VIEW_W / 2, HUD_H / 2 + 20);
  // Right: the clock.
  ctx.textAlign = 'right';
  ctx.fillStyle = world.goldenGoal ? '#ff5c5c' : '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(world.phase === PHASE_END ? 'FT' : clockText(world), VIEW_W - 24, HUD_H / 2 - 2);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '12px sans-serif';
  ctx.fillText(world.goldenGoal ? 'golden goal' : 'match clock', VIEW_W - 24, HUD_H / 2 + 20);
}

function drawBanner(ctx, world) {
  if (!world.banner || world.bannerT > 2.4) return;
  const alpha = world.bannerT < 0.2 ? world.bannerT / 0.2 : world.bannerT > 2.0 ? (2.4 - world.bannerT) / 0.4 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = 'rgba(13,27,46,0.85)';
  const w = 560;
  const h = 84;
  ctx.fillRect(VIEW_W / 2 - w / 2, 250, w, h);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.strokeRect(VIEW_W / 2 - w / 2, 250, w, h);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.banner, VIEW_W / 2, 293);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,20,32,0.72)';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('SENJA CUP', VIEW_W / 2, 230);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Senja FC  vs  Ombak FC — 5-a-side street soccer under the floodlights', VIEW_W / 2, 300);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '19px sans-serif';
  ctx.fillText('Move: WASD / arrows   •   Pass: Space or click   •   Shoot: X   •   Sprint: Shift   •   Mute: M', VIEW_W / 2, 360);
  ctx.fillText('First to lead when the 3-minute clock runs out takes the cup. A draw goes to golden goal.', VIEW_W / 2, 392);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.fillStyle = `rgba(255,210,63,${pulse})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 470);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '15px sans-serif';
  ctx.fillText('Passing, pressing, shooting and stamina reward shaping a move — not chasing the ball.', VIEW_W / 2, 520);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(10,20,32,0.78)';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 230);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`${world.home.full}  ${scoreText(world)}  ${world.away.full}`, VIEW_W / 2, 310);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '22px sans-serif';
  ctx.fillText(world.banner || '', VIEW_W / 2, 370);
  ctx.fillText(`Passes ${world.stats.passes}  •  Shots ${world.stats.shots}  •  Tackles ${world.stats.tackles}`, VIEW_W / 2, 410);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.fillStyle = `rgba(255,210,63,${pulse})`;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER to play again', VIEW_W / 2, 480);
}

function drawCountdown(ctx, world) {
  const n = 3 - Math.floor(world.phaseT / 0.6);
  if (n < 1) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(13,27,46,0.8)';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 330, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(String(n), VIEW_W / 2, 332);
}

function drawHints(ctx, world) {
  if (world.phase !== PHASE_PLAY) return;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD move   •   Space pass   •   X shoot   •   Shift sprint   •   M mute', 16, VIEW_H - 12);
  if (world.controlled) {
    ctx.textAlign = 'right';
    ctx.fillText(`You: #${world.controlled.number} ${world.controlled.team.name}`, VIEW_W - 16, VIEW_H - 12);
  }
}

export function drawWorld(ctx, world) {
  // Night stands.
  ctx.fillStyle = '#0a1420';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight glow.
  const glow = ctx.createRadialGradient(VIEW_W / 2, 360, 80, VIEW_W / 2, 360, 620);
  glow.addColorStop(0, 'rgba(255,240,180,0.10)');
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoal(ctx, false);
  drawGoal(ctx, true);
  const players = [...world.home.players, ...world.away.players].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, world, player);
  drawBall(ctx, world);
  // Goal flash: the frame blooms white when the ball crosses the line.
  if (world.goalFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${world.goalFlash * 0.25})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawHud(ctx, world);
  drawHints(ctx, world);
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE_COUNTDOWN) drawCountdown(ctx, world);
  if (world.phase === PHASE_END) drawEnd(ctx, world);
  if (world.phase === PHASE_GOAL || (world.phase === PHASE_PLAY && world.banner)) drawBanner(ctx, world);
}
