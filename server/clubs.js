// Club distance tracking. A shot counts only when the golfer logged all three of
// club, carry and finish — by choice, so the numbers describe good shots.

// Where the ball finished relative to the target.
export const FINISHES = ['SHORT', 'LEFT', 'TARGET', 'RIGHT', 'LONG'];
export const MAX_CARRY = 400;

// Read the club log from a request body. Returns
//   { log: undefined }  body doesn't mention it (leave any existing log alone)
//   { log: null }       explicitly cleared
//   { log: {...} }      complete and valid
//   { error }           partial or invalid
export function parseClubLog(body) {
  const { club_id, carry, finish } = body;
  const values = [club_id, carry, finish];
  if (values.every((v) => v === undefined)) return { log: undefined };
  if (values.every((v) => v == null)) return { log: null };
  if (values.some((v) => v == null || v === '')) {
    return { error: 'club, carry and finish are all needed to log a club' };
  }
  const id = Number(club_id);
  const yards = Number(carry);
  if (!Number.isInteger(id)) return { error: 'invalid club' };
  if (!(yards > 0 && yards <= MAX_CARRY)) return { error: `carry must be between 1 and ${MAX_CARRY} yards` };
  if (!FINISHES.includes(finish)) return { error: 'invalid finish' };
  return { log: { club_id: id, carry: yards, finish } };
}

// Summary of one club's logged shots. `typical` is the median, so a single
// outlier doesn't move it much.
export function clubStats(shots) {
  const finishes = Object.fromEntries(FINISHES.map((f) => [f, 0]));
  for (const s of shots) finishes[s.finish]++;
  if (!shots.length) return { count: 0, typical: null, shortest: null, longest: null, finishes };
  const carries = shots.map((s) => Number(s.carry)).sort((a, b) => a - b);
  const mid = carries.length >> 1;
  const typical = carries.length % 2 ? carries[mid] : (carries[mid - 1] + carries[mid]) / 2;
  return { count: carries.length, typical, shortest: carries[0], longest: carries[carries.length - 1], finishes };
}
