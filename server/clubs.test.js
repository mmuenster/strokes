import { describe, it, expect } from 'vitest';
import { parseClubLog, clubStats } from './clubs.js';

describe('parseClubLog', () => {
  it('accepts a complete log', () => {
    expect(parseClubLog({ club_id: '7', carry: '152', finish: 'TARGET' }))
      .toEqual({ log: { club_id: 7, carry: 152, finish: 'TARGET' } });
  });

  it('tells "not mentioned" apart from "cleared"', () => {
    expect(parseClubLog({}).log).toBeUndefined();
    expect(parseClubLog({ club_id: null, carry: null, finish: null }).log).toBeNull();
  });

  it('rejects partial and invalid logs', () => {
    expect(parseClubLog({ club_id: 7, finish: 'LEFT' }).error).toBeTruthy();
    expect(parseClubLog({ club_id: 7, carry: 150, finish: null }).error).toBeTruthy();
    expect(parseClubLog({ club_id: 7, carry: 0, finish: 'LEFT' }).error).toBeTruthy();
    expect(parseClubLog({ club_id: 7, carry: 4000, finish: 'LEFT' }).error).toBeTruthy();
    expect(parseClubLog({ club_id: 7, carry: 150, finish: 'UP' }).error).toBeTruthy();
  });
});

describe('clubStats', () => {
  it('uses the median, so one outlier barely matters', () => {
    const s = clubStats([
      { carry: 150, finish: 'TARGET' }, { carry: 154, finish: 'RIGHT' },
      { carry: 152, finish: 'TARGET' }, { carry: 90, finish: 'SHORT' },
    ]);
    expect(s).toMatchObject({ count: 4, typical: 151, shortest: 90, longest: 154 });
    expect(s.finishes).toEqual({ SHORT: 1, LEFT: 0, TARGET: 2, RIGHT: 1, LONG: 0 });
  });

  it('handles a club with no shots', () => {
    expect(clubStats([])).toMatchObject({ count: 0, typical: null });
  });
});
