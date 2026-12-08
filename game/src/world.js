// The match itself: phases, the clock, kickoffs, goals, golden goal and the
// crowd's mood. World owns the state; ai.js decides, physics.js moves.
import {
  BALL_R, GOAL_HALF, MATCH_SECONDS, PITCH, PLAYER_R, STAMINA_MAX, TEAMS, formationSpots,
} from './config.js';
import { applyIntent, decideTeam } from './ai.js';
import { attackedGoal, cageAndGoals, integrateBall, kickBall, passBall, separatePlayers, shootBall, tryTrap } from './physics.js';
import { clamp, mulberry32 } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_END = 'end';

export function createMatch(seed) {
  const rng = mulberry32(seed);
  const world = {
    rng,
    seed,
    time: 0,
    phase: PHASE_TITLE,
    phaseT: 0,
    clock: MATCH_SECONDS,
    goldenGoal: false,
    score: { home: 0, away: 0 },
    lastScorer: null,
    goalFlash: 0,
    crowd: 0.15,
    banner: null,
    bannerT: 0,
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: null, trail: [], heldT: 0 },
    home: null,
    away: null,
    controlled: null,
    sounds: { kick() {}, whistle() {}, cheer() {}, click() {} },
    stats: { passes: 0, shots: 0, tackles: 0 },
  };
  world.home = makeTeam(world, TEAMS.home);
  world.away = makeTeam(world, TEAMS.away);
  resetPositions(world, null);
  return world;
}

function makeTeam(world, def) {
  const spots = formationSpots(def);
  const team = { ...def, players: [] };
  for (let i = 0; i < 5; i += 1) {
    team.players.push({
      team,
      index: i,
      isGoalkeeper: i === 0,
      number: def.numbers[i],
      x: spots[i].x,
      y: spots[i].y,
      anchor: { x: spots[i].x, y: spots[i].y },
      facing: def.attack === 1 ? 0 : Math.PI,
      stamina: STAMINA_MAX,
      intent: { x: 0, y: 0, sprint: false },
      moving: false,
      sprinting: false,
      think: 0,
      lastTackle: -99,
    });
  }
  return team;
}

// Everybody back to formation; the named team (or home) takes the kickoff.
export function resetPositions(world, kickoffTeam) {
  const spotsHome = formationSpots(TEAMS.home);
  const spotsAway = formationSpots(TEAMS.away);
  world.home.players.forEach((p, i) => {
    p.x = spotsHome[i].x;
    p.y = spotsHome[i].y;
    p.stamina = STAMINA_MAX;
    p.intent = { x: 0, y: 0, sprint: false };
  });
  world.away.players.forEach((p, i) => {
    p.x = spotsAway[i].x;
    p.y = spotsAway[i].y;
    p.stamina = STAMINA_MAX;
    p.intent = { x: 0, y: 0, sprint: false };
  });
  const kickoff = kickoffTeam || world.home;
  const striker = kickoff.players[4];
  world.ball.x = PITCH.x + PITCH.w / 2;
  world.ball.y = PITCH.y + PITCH.h / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = striker;
  world.ball.lastTouch = striker;
  world.ball.trail = [];
  world.ball.heldT = 0;
  world.controlled = world.home.players[4];
}

// The whistle blows: title -> countdown -> play.
export function startMatch(world) {
  world.score = { home: 0, away: 0 };
  world.clock = MATCH_SECONDS;
  world.goldenGoal = false;
  world.lastScorer = null;
  resetPositions(world, world.home);
  world.phase = PHASE_COUNTDOWN;
  world.phaseT = 0;
  world.sounds.whistle(false);
}

function endMatch(world) {
  world.phase = PHASE_END;
  world.phaseT = 0;
  const winner = world.score.home === world.score.away ? null
    : world.score.home > world.score.away ? world.home : world.away;
  world.banner = winner ? `${winner.name} WIN${winner === world.home ? '' : 'S'} THE CUP` : 'A DRAW AFTER GOLDEN GOAL';
  world.bannerT = 0;
  world.sounds.whistle(true);
}

function onGoal(world, side) {
  world.score[side] += 1;
  world.lastScorer = side;
  world.goalFlash = 1;
  world.crowd = 1;
  world.phase = PHASE_GOAL;
  world.phaseT = 0;
  world.banner = 'GOOOL!';
  world.bannerT = 0;
  world.sounds.cheer();
  world.sounds.whistle(false);
  if (world.goldenGoal) {
    // Golden goal ends the match as soon as the crowd calms down.
    world.phaseT = 1.6;
  }
}

// The human steers the home player nearest the ball; control follows the play.
function updateControl(world) {
  if (world.phase !== PHASE_PLAY) return;
  const ball = world.ball;
  let best = world.controlled;
  let bestD = Infinity;
  for (const player of world.home.players) {
    if (player.isGoalkeeper) continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  // Switch only when the ball changes feet or the new nearest is clearly closer.
  if (ball.owner && ball.owner.team === world.home && ball.owner !== world.controlled) {
    world.controlled = ball.owner;
  } else if (!ball.owner && best !== world.controlled && bestD < 130) {
    world.controlled = best;
  }
}

// Human intent from keys and mouse: steer, sprint, pass, shoot.
export function humanIntent(world, input) {
  const player = world.controlled;
  if (!player) return;
  const steer = input.steer();
  const len = Math.hypot(steer.x, steer.y) || 1;
  player.intent = {
    x: steer.x / len,
    y: steer.y / len,
    sprint: input.held('ShiftLeft') || input.held('ShiftRight'),
  };
  if (world.ball.owner !== player) return;
  if (input.hit('Space')) {
    const target = bestHumanPass(world, player);
    if (target) passBall(world, player, target.x, target.y);
  }
  if (input.hit('KeyX')) shootBall(world, player);
  if (input.mouse.clicked) {
    const goal = attackedGoal(player.team);
    const nearGoal = Math.abs(input.mouse.clickX - goal.x) < 90 && Math.abs(input.mouse.clickY - goal.y) < GOAL_HALF + 40;
    if (nearGoal) shootBall(world, player);
    else passBall(world, player, input.mouse.clickX, input.mouse.clickY);
  }
}

function bestHumanPass(world, player) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of player.team.players) {
    if (mate === player || mate.isGoalkeeper) continue;
    const forward = (mate.x - player.x) * player.team.attack;
    const d = Math.hypot(mate.x - player.x, mate.y - player.y);
    const score = forward * 0.8 - d * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function stepMatch(world, dt, input, autopilot) {
  world.time += dt;
  world.goalFlash = Math.max(0, world.goalFlash - dt * 0.5);
  world.crowd = Math.max(0.15, world.crowd - dt * 0.12);
  world.bannerT += dt;

  if (world.phase === PHASE_TITLE || world.phase === PHASE_END) {
    // The pitch idles behind the screens: a gentle sway, no match.
    idleSway(world, dt);
    return;
  }

  if (world.phase === PHASE_COUNTDOWN) {
    world.phaseT += dt;
    if (world.phaseT > 1.8) {
      world.phase = PHASE_PLAY;
      world.phaseT = 0;
      world.banner = null;
    }
    return;
  }

  if (world.phase === PHASE_GOAL) {
    world.phaseT += dt;
    // The ball is dead while the crowd celebrates; players drift back.
    driftBack(world, dt);
    const hold = world.goldenGoal ? 2.2 : 2.6;
    if (world.phaseT > hold) {
      if (world.goldenGoal) {
        endMatch(world);
        return;
      }
      const conceding = world.lastScorer === 'home' ? world.away : world.home;
      resetPositions(world, conceding);
      world.phase = PHASE_COUNTDOWN;
      world.phaseT = 0;
      world.banner = null;
    }
    return;
  }

  // PHASE_PLAY
  if (!world.goldenGoal) {
    world.clock -= dt;
    if (world.clock <= 0) {
      world.clock = 0;
      if (world.score.home === world.score.away) {
        world.goldenGoal = true;
        world.banner = 'GOLDEN GOAL — NEXT GOAL WINS';
        world.bannerT = 0;
        world.sounds.whistle(false);
      } else {
        endMatch(world);
        return;
      }
    }
  }

  updateControl(world);
  if (autopilot) {
    // Screenshot mode: the AI steers the would-be human too.
    world.controlled = null;
  } else if (input) {
    humanIntent(world, input);
  }

  decideTeam(world, world.home, dt, autopilot ? null : world.controlled);
  decideTeam(world, world.away, dt, null);
  const all = [...world.home.players, ...world.away.players];
  for (const player of all) applyIntent(player, dt);
  separatePlayers(all);

  const ball = world.ball;
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its carrier's feet.
    ball.heldT += dt;
    const carrier = ball.owner;
    ball.x = carrier.x + Math.cos(carrier.facing) * (PLAYER_R + BALL_R - 2);
    ball.y = carrier.y + Math.sin(carrier.facing) * (PLAYER_R + BALL_R - 2);
    ball.z = 0;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 7) ball.trail.shift();
  } else {
    ball.heldT = 0;
    integrateBall(ball, dt);
    for (const player of all) tryTrap(world, player);
    const goal = cageAndGoals(world);
    if (goal) onGoal(world, goal);
  }
}

function idleSway(world, dt) {
  // Players shuffle on the spot behind the title and full-time screens.
  for (const player of [...world.home.players, ...world.away.players]) {
    player.y += Math.sin(world.time * 1.5 + player.index * 1.7) * 2 * dt;
  }
}

function driftBack(world, dt) {
  for (const player of [...world.home.players, ...world.away.players]) {
    const dx = player.anchor.x - player.x;
    const dy = player.anchor.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      player.x += (dx / d) * 40 * dt;
      player.y += (dy / d) * 40 * dt;
    }
  }
  const ball = world.ball;
  if (!ball.owner) integrateBall(ball, dt);
}

export function clockText(world) {
  if (world.goldenGoal) return 'GG';
  const s = Math.max(0, Math.ceil(world.clock));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function scoreText(world) {
  return `${world.score.home} – ${world.score.away}`;
}
