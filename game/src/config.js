// Senja Cup: every number that shapes the match. One place to tune the pitch,
// the teams, the clock and the feel of the ball.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 64;
export const STEP = 1 / 60;

// The pitch sits inside the stands; the cage walls keep the ball in play.
export const PITCH = { x: 120, y: 96, w: 1040, h: 520 };
export const GOAL_HALF = 70; // goal mouth is 140 tall, centred on the pitch
export const GOAL_DEPTH = 26;

// A 3-minute match; a draw goes to golden goal, first goal wins.
export const MATCH_SECONDS = 180;

export const PLAYER_R = 13;
export const BALL_R = 8;
export const WALK_SPEED = 175;
export const SPRINT_SPEED = 255;
export const GK_SPEED = 200;
export const BALL_FRICTION = 1.15; // exponential decay per second
export const PASS_SPEED = 640;
export const SHOT_SPEED = 860;
export const SHOT_RANGE = 300;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 24; // per second while sprinting
export const STAMINA_REGEN = 15; // per second while not sprinting
export const TACKLE_RANGE = 22;
export const TRAP_SPEED = 420; // a ball faster than this is deflected, not trapped

export const TEAMS = {
  home: {
    name: 'SENJA',
    short: 'SEN',
    full: 'Senja FC',
    color: '#e8491d',
    trim: '#ffd23f',
    dark: '#8f2a0c',
    attack: 1, // attacks the right-hand goal
    numbers: [1, 4, 5, 9, 10],
  },
  away: {
    name: 'OMBAK',
    short: 'OMB',
    full: 'Ombak FC',
    color: '#1f6fd6',
    trim: '#ffffff',
    dark: '#0f3d80',
    attack: -1, // attacks the left-hand goal
    numbers: [1, 2, 3, 7, 11],
  },
};

// Kickoff spots: goalkeeper, two defenders, two forwards (from the team's own half).
export function formationSpots(team) {
  const p = PITCH;
  const dir = team.attack;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const own = dir === 1 ? p.x : p.x + p.w;
  const gkX = own + dir * -14;
  return [
    { x: gkX, y: cy },
    { x: cx - dir * 260, y: cy - 150 },
    { x: cx - dir * 260, y: cy + 150 },
    { x: cx - dir * 90, y: cy - 110 },
    { x: cx - dir * 90, y: cy + 110 },
  ];
}
