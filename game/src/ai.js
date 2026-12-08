// The brains of both teams: a carrier who dribbles, passes when pressed and
// shoots when the goal is open, teammates who find space, defenders who press
// and cover, and a goalkeeper who guards the line and dives at danger.
import {
  GK_SPEED, GOAL_HALF, PITCH, SHOT_RANGE, SPRINT_SPEED, WALK_SPEED,
} from './config.js';
import { attackedGoal, nearestMate, passBall, shootBall, tryTackle } from './physics.js';
import { clamp, dist, range } from './random.js';

// How open a teammate is: forward progress plus distance from the nearest
// opponent. The carrier picks the best of it.
function openness(world, from, mate, goalX) {
  let nearest = Infinity;
  const foes = from.team === world.home ? world.away.players : world.home.players;
  for (const foe of foes) nearest = Math.min(nearest, dist(mate.x, mate.y, foe.x, foe.y));
  const forward = (mate.x - from.x) * (goalX > from.x ? 1 : -1);
  return forward * 0.6 + nearest * 1.4;
}

function bestPassTarget(world, carrier) {
  const goal = attackedGoal(carrier.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of carrier.team.players) {
    if (mate === carrier || mate.isGoalkeeper) continue;
    const score = openness(world, carrier, mate, goal.x);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function nearestFoe(world, player) {
  const foes = player.team === world.home ? world.away.players : world.home.players;
  let best = null;
  let bestD = Infinity;
  for (const foe of foes) {
    const d = dist(foe.x, foe.y, player.x, player.y);
    if (d < bestD) {
      bestD = d;
      best = foe;
    }
  }
  return { foe: best, d: bestD };
}

// The carrier's decision each step: shoot when close and settled, pass when
// pressed, otherwise dribble at the goal. Decisions come slowly enough that
// a match reads like soccer, not pinball.
function carrierBrain(world, carrier, dt) {
  const goal = attackedGoal(carrier.team);
  const goalDist = dist(carrier.x, carrier.y, goal.x, goal.y);
  const { d: foeDist } = nearestFoe(world, carrier);
  carrier.think -= dt;
  if (carrier.think <= 0) {
    carrier.think = 0.5 + world.rng() * 0.3;
    if (goalDist < 260 && Math.abs(carrier.y - goal.y) < 160 && world.ball.heldT > 0.4) {
      shootBall(world, carrier);
      return { x: 0, y: 0, sprint: false };
    }
    if (foeDist < 34) {
      const target = bestPassTarget(world, carrier);
      if (target) {
        const tx = target.x + range(world.rng, -18, 18);
        const ty = target.y + range(world.rng, -18, 18);
        passBall(world, carrier, tx, ty);
        return { x: 0, y: 0, sprint: false };
      }
    }
  }
  const dx = goal.x - carrier.x;
  const dy = (goal.y - carrier.y) * 0.6;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, sprint: foeDist > 90 };
}

// A teammate without the ball drifts to open grass on the goal side.
function supportBrain(world, player) {
  const team = player.team;
  const ball = world.ball;
  const hasBall = ball.owner && ball.owner.team === team;
  const dir = team.attack;
  const anchor = player.anchor;
  // A loose ball is chased by the nearest player of each team, not ignored.
  if (!ball.owner) {
    const t = clamp((player.x - ball.x) / (ball.vx || 1), 0, 0.9);
    const ix = ball.x + ball.vx * t;
    const iy = ball.y + ball.vy * t;
    let nearest = true;
    for (const mate of team.players) {
      if (mate === player || mate.isGoalkeeper) continue;
      if (dist(mate.x, mate.y, ix, iy) < dist(player.x, player.y, ix, iy)) nearest = false;
    }
    if (nearest) return moveToward(player, ix, iy, true);
  }
  let tx = anchor.x;
  let ty = anchor.y;
  if (hasBall) {
    // Push up and wide: give the carrier a lane to pass into.
    tx = anchor.x + dir * 130;
    ty = anchor.y + (player.y < PITCH.y + PITCH.h / 2 ? -70 : 70);
    if (ball.owner === player) return { x: 0, y: 0, sprint: false };
  } else {
    // Without the ball, drop goal-side of the play and stay compact.
    tx = anchor.x - dir * 60;
  }
  return moveToward(player, tx, ty, false);
}

// The nearest defender hunts the carrier; the rest cover the goal side.
function defendBrain(world, player) {
  const ball = world.ball;
  const carrier = ball.owner;
  const team = player.team;
  if (!carrier || carrier.team === team) return supportBrain(world, player);
  const mates = team.players.filter((p) => !p.isGoalkeeper);
  const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
  if (sorted[0] === player) {
    tryTackle(world, player, carrier);
    return moveToward(player, carrier.x, carrier.y, true);
  }
  // Cover: sit between the carrier and our goal.
  const goal = attackedGoal(team === world.home ? world.away : world.home);
  const gx = goal.x;
  const gy = goal.y;
  const tx = carrier.x + (gx - carrier.x) * 0.35 + (player.anchor.x - carrier.x) * 0.15;
  const ty = carrier.y + (gy - carrier.y) * 0.35 + (player.anchor.y - carrier.y) * 0.15;
  return moveToward(player, tx, ty, false);
}

// The keeper lives on the line, tracks the ball, and rushes a loose ball
// that drops close to the goal. His positioning is never perfect: a slow
// drift in his read of the ball's line leaves the corners open.
function keeperBrain(world, keeper) {
  const ball = world.ball;
  const own = keeper.team.attack === 1 ? PITCH.x : PITCH.x + PITCH.w;
  const lineX = own + (keeper.team.attack === 1 ? 16 : -16);
  const cy = PITCH.y + PITCH.h / 2;
  keeper.errT = (keeper.errT || 0) - 1 / 60;
  if (keeper.errT <= 0) {
    keeper.errT = 0.4 + world.rng() * 0.5;
    keeper.err = (world.rng() - 0.5) * 56;
  }
  if (!ball.owner && dist(ball.x, ball.y, keeper.x, keeper.y) < 170 && Math.abs(ball.x - own) < 200) {
    return moveToward(keeper, ball.x, ball.y, true);
  }
  const targetY = clamp(ball.y + (keeper.err || 0), cy - GOAL_HALF + 20, cy + GOAL_HALF - 20);
  const dive = ball.owner && ball.owner.team !== keeper.team && dist(ball.x, ball.y, keeper.x, keeper.y) < 130;
  return moveToward(keeper, lineX, targetY, dive);
}

export function moveToward(player, tx, ty, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return { x: 0, y: 0, sprint: false };
  return { x: dx / len, y: dy / len, sprint };
}

// One decision per outfield player per step; the keeper decides for itself.
export function decideTeam(world, team, dt, humanPlayer) {
  const ball = world.ball;
  for (const player of team.players) {
    if (player.isGoalkeeper) {
      player.intent = keeperBrain(world, player);
      continue;
    }
    if (player === humanPlayer) continue; // the human (or nobody) steers this one
    if (ball.owner === player) player.intent = carrierBrain(world, player, dt);
    else if (ball.owner && ball.owner.team === team) player.intent = supportBrain(world, player);
    else player.intent = defendBrain(world, player);
  }
}

export function applyIntent(player, dt) {
  const intent = player.intent || { x: 0, y: 0, sprint: false };
  const sprinting = intent.sprint && player.stamina > 8 && (intent.x !== 0 || intent.y !== 0);
  const speed = player.isGoalkeeper ? GK_SPEED : sprinting ? SPRINT_SPEED : WALK_SPEED;
  const staminaUse = sprinting ? -1 : 1;
  player.stamina = clamp(player.stamina + (staminaUse > 0 ? 15 : -24) * dt, 0, 100);
  if (player.stamina <= 0) player.stamina = 0;
  const len = Math.hypot(intent.x, intent.y) || 1;
  player.x += (intent.x / len) * speed * dt * (intent.x || intent.y ? 1 : 0);
  player.y += (intent.y / len) * speed * dt * (intent.x || intent.y ? 1 : 0);
  if (intent.x !== 0 || intent.y !== 0) player.facing = Math.atan2(intent.y, intent.x);
  player.moving = intent.x !== 0 || intent.y !== 0;
  player.sprinting = sprinting;
}
