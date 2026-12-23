export function fmtSG(val) {
  if (val == null) return '—';
  const n = Number(val);
  return (n >= 0 ? '+' : '') + n.toFixed(2);
}

export function sgClass(val) {
  const n = Number(val);
  if (n > 0.05) return 'sg-positive';
  if (n < -0.05) return 'sg-negative';
  return 'sg-neutral';
}

// Convert a putt distance input (in feet) to yards for the API
export function feetToYards(feet) {
  return Number(feet) / 3;
}

// Convert yards back to feet for display
export function yardsToFeet(yards) {
  return Math.round(Number(yards) * 3);
}

export function isPuttLie(lie) {
  return lie === 'GREEN' || lie === 'FRINGE';
}

// Format distance for display given lie
export function fmtDist(yards, lie) {
  if (!yards && yards !== 0) return '—';
  if (isPuttLie(lie)) {
    return `${yardsToFeet(yards)} ft`;
  }
  return `${Math.round(yards)} yd`;
}

export const LIES = ['TEE', 'FAIRWAY', 'ROUGH', 'SAND', 'RECOVERY', 'FRINGE', 'GREEN', 'OB', 'HAZARD'];

// Ending lie options shown in shot forms (excludes TEE, includes penalty positions)
export const END_LIES = ['FAIRWAY', 'ROUGH', 'SAND', 'RECOVERY', 'FRINGE', 'GREEN', 'OB', 'HAZARD'];

export const LIE_LABELS = {
  TEE: 'Tee',
  FAIRWAY: 'Fairway',
  ROUGH: 'Rough',
  SAND: 'Sand',
  RECOVERY: 'Recovery',
  FRINGE: 'Fringe',
  GREEN: 'Green',
  OB: 'OB',
  HAZARD: 'Hazard',
};

export const CAT_LABELS = { OTT: 'Off the Tee', APP: 'Approach', ARG: 'Around Green', PUTT: 'Putting', PENALTY: 'Penalty' };
export const CAT_COLORS = {
  OTT:     { bg: 'bg-blue-100',   text: 'text-blue-700',   bar: '#3b82f6' },
  APP:     { bg: 'bg-purple-100', text: 'text-purple-700', bar: '#a855f7' },
  ARG:     { bg: 'bg-orange-100', text: 'text-orange-700', bar: '#f97316' },
  PUTT:    { bg: 'bg-teal-100',   text: 'text-teal-700',   bar: '#14b8a6' },
  PENALTY: { bg: 'bg-red-100',    text: 'text-red-700',    bar: '#ef4444' },
};

// Lies you can take unplayable relief onto (Rule 19).
export const RELIEF_LIES = ['FAIRWAY', 'ROUGH', 'SAND', 'RECOVERY', 'FRINGE'];

// The shot that caused the penalty at shots[idx]: the nearest one before it
// that isn't itself a PENALTY row (relief can cost two strokes).
export function penalizedShot(shots, idx) {
  for (let i = idx - 1; i >= 0; i--) {
    if (shots[i].category !== 'PENALTY') return shots[i];
  }
  return null;
}

// Where a logged shot finished relative to the target. Mirrors server/clubs.js.
export const FINISHES = ['SHORT', 'LEFT', 'TARGET', 'RIGHT', 'LONG'];
export const FINISH_LABELS = { SHORT: 'Short', LEFT: 'Left', TARGET: 'On target', RIGHT: 'Right', LONG: 'Long' };
