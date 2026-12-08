// The ball and the bodies: dribbling, passing, shooting, tackling and the
// cage walls that keep a street match flowing. Pure motion, no decisions.
import {
  BALL_FRICTION, BALL_R, GOAL_DEPTH, GOAL_HALF, PASS_SPEED, PITCH,
  PLAYER_R, SHOT_SPEED, TACKLE_RANGE, TRAP_SPEED,
} from './config.js';
import { clamp, dist, range } from './random.js';

export function goalLineX(teamAttackingRight) {
  return teamAttackingRight ? PITCH.x + PITCH.w : PITCH.x;
}

// The mouth a team attacks: its centre and the line it must cross.
export function attackedGoal(team) {
  const right = team.attack === 1;
  return { x: goalLineX(right), y: PITCH.y + PITCH.h / 2, right };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// A boot sends the ball loose with a speed, a direction and a little lift so
// a hard shot visibly rises off the grass.
export function kickBall(ball, fromX, fromY, toX, toY, speed, lift) {
  const d = Math.max(1, dist(fromX, fromY, toX, toY));
  ball.vx = ((toX - fromX) / d) * speed;
  ball.vy = ((toY - fromY) / d) * speed;
  ball.z = 0;
  ball.vz = lift || 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.trail = [];
}

export function passBall(world, from, toX, toY) {
  kickBall(world.ball, from.x, from.y, toX, toY, PASS_SPEED, 40);
  world.ball.lastTouch = from;
  world.stats.passes += 1;
  world.sounds.kick();
}

export function shootBall(world, from) {
  const goal = attackedGoal(from.team);
  // Aim for a corner: a shot down the middle is the keeper's ball.
  const side = world.rng() < 0.5 ? -1 : 1;
  const aimY = goal.y + side * range(world.rng, 45, GOAL_HALF - 14);
  kickBall(world.ball, from.x, from.y, goal.x, aimY, SHOT_SPEED, 150);
  world.ball.lastTouch = from;
  world.stats.shots += 1;
  world.sounds.kick();
}

// The ball rolls, slows, rises and falls; its shadow stays on the grass.
export function integrateBall(ball, dt) {
  const decay = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 520 * dt; // gravity pulls a lifted ball back down
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  ball.spin += ballSpeed(ball) * dt * 0.02;
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();
}

// A loose ball that rolls into a player is trapped when it is slow enough to
// control, and deflected when it arrives too hot.
export function tryTrap(world, player) {
  const ball = world.ball;
  if (ball.owner || ball.z > 26) return false;
  if (dist(ball.x, ball.y, player.x, player.y) > PLAYER_R + BALL_R + 3) return false;
  if (ballSpeed(ball) > TRAP_SPEED) {
    // A rocket deflects off the body instead of sticking.
    const d = Math.max(1, dist(ball.x, ball.y, player.x, player.y));
    ball.vx = ((ball.x - player.x) / d) * 240;
    ball.vy = ((ball.y - player.y) / d) * 240;
    return false;
  }
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = player;
  ball.heldT = 0;
  return true;
}

// A defender shoulder-to-shoulder with the carrier can nick the ball away.
export function tryTackle(world, defender, carrier) {
  if (world.ball.owner !== carrier) return false;
  if (dist(defender.x, defender.y, carrier.x, carrier.y) > TACKLE_RANGE) return false;
  if (world.time - (defender.lastTackle || -99) < 0.9) return false;
  defender.lastTackle = world.time;
  if (world.rng() < 0.45) {
    const away = defender.team === world.home ? world.away : world.home;
    const mate = nearestMate(world, defender, away);
    kickBall(world.ball, carrier.x, carrier.y, mate.x, mate.y, PASS_SPEED * 0.7, 30);
    world.ball.lastTouch = defender;
    world.stats.tackles += 1;
    world.sounds.kick();
    return true;
  }
  return false;
}

export function nearestMate(world, player, team) {
  let best = null;
  let bestD = Infinity;
  for (const mate of team.players) {
    if (mate === player) continue;
    const d = dist(mate.x, mate.y, player.x, player.y);
    if (d < bestD) {
      bestD = d;
      best = mate;
    }
  }
  return best;
}

// The cage: the ball bounces off every wall except the goal mouths, where a
// crossing line is a goal. Returns 'home' | 'away' | null when a goal is scored.
export function cageAndGoals(world) {
  const ball = world.ball;
  const p = PITCH;
  const cy = p.y + p.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL_HALF - BALL_R;
  // Left line: the goal the away team attacks, so a crossing there is theirs.
  if (ball.x - BALL_R < p.x) {
    if (inMouth && ball.vx < 0) return 'away';
    ball.x = p.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL_R > p.x + p.w) {
    if (inMouth && ball.vx > 0) return 'home';
    ball.x = p.x + p.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL_R < p.y) {
    ball.y = p.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_R > p.y + p.h) {
    ball.y = p.y + p.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // Goal posts: the mouth's edges bounce the ball.
  for (const gx of [p.x, p.x + p.w]) {
    for (const py of [cy - GOAL_HALF, cy + GOAL_HALF]) {
      const d = dist(ball.x, ball.y, gx, py);
      if (d < BALL_R + 4 && d > 0.01) {
        ball.x = gx + ((ball.x - gx) / d) * (BALL_R + 4);
        ball.y = py + ((ball.y - py) / d) * (BALL_R + 4);
        const sp = ballSpeed(ball) * 0.6;
        ball.vx = ((ball.x - gx) / (BALL_R + 4)) * sp;
        ball.vy = ((ball.y - py) / (BALL_R + 4)) * sp;
      }
    }
  }
  return null;
}

// Players never overlap: a soft push keeps bodies apart.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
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
  for (const player of players) {
    player.x = clamp(player.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
    player.y = clamp(player.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  }
}

export function goalDepthX(right) {
  return right ? PITCH.x + PITCH.w + GOAL_DEPTH : PITCH.x - GOAL_DEPTH;
}
