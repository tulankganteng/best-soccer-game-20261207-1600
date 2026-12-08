// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh match for a fixed number of steps, with the
// AI steering every player (including the would-be human), so the frame is
// what a short game really looks like and the same seed always gives the same
// frame. Goal and end scenes stop the moment the event they show happens,
// never after the match has moved on.
import { PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createMatch, startMatch, stepMatch } from './world.js';
import { STEP } from './config.js';

const START_STEPS = Math.floor(4 / STEP);
const PLAY_STEPS = Math.floor(26 / STEP);
const MAX_GOAL_STEPS = Math.floor(420 / STEP);
const MAX_END_STEPS = Math.floor(900 / STEP);
const CELEBRATION_STEPS = Math.floor(0.8 / STEP);

function runSteps(world, steps, stopOn) {
  for (let i = 0; i < steps; i += 1) {
    stepMatch(world, STEP, null, true);
    if (stopOn && world.phase === stopOn) return true;
    if (world.phase === PHASE_END) return false;
  }
  return false;
}

function freshWorld(seed, sounds, crowdSeats) {
  const fresh = createMatch(seed);
  fresh.sounds = sounds;
  fresh.crowdSeats = crowdSeats;
  return fresh;
}

/**
 * Set `world` to the named scene and return the world and phase to draw.
 * Unknown names are the title scene.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    startMatch(world);
    runSteps(world, PLAY_STEPS);
    if (world.phase !== PHASE_PLAY) {
      const fresh = freshWorld(world.seed, world.sounds, world.crowdSeats);
      startMatch(fresh);
      runSteps(fresh, Math.floor(14 / STEP));
      return { world: fresh, phase: PHASE_PLAY };
    }
    return { world, phase: PHASE_PLAY };
  }
  if (name === 'goal') {
    // Play until the first goal, then freeze 0.8s into the celebration, while
    // the banner is up and the crowd is jumping.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const candidate = attempt === 0 ? world : freshWorld(world.seed + 7 + attempt, world.sounds, world.crowdSeats);
      startMatch(candidate);
      if (runSteps(candidate, MAX_GOAL_STEPS, PHASE_GOAL)) {
        runSteps(candidate, CELEBRATION_STEPS);
        return { world: candidate, phase: PHASE_GOAL };
      }
      if (candidate.phase === PHASE_END && (candidate.score.home > 0 || candidate.score.away > 0)) {
        // The match ended after goals but the celebration was missed: replay
        // from the same seed is deterministic, so a new seed is the way on.
        continue;
      }
    }
    // No goal fell in three matches: show mid-match play instead of faking one.
    const fresh = freshWorld(world.seed + 21, world.sounds, world.crowdSeats);
    startMatch(fresh);
    runSteps(fresh, PLAY_STEPS);
    return { world: fresh, phase: PHASE_PLAY };
  }
  if (name === 'end') {
    startMatch(world);
    runSteps(world, MAX_END_STEPS);
    return { world, phase: PHASE_END };
  }
  runSteps(world, START_STEPS);
  return { world, phase: PHASE_TITLE };
}
