import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ShotForm from './ShotForm.jsx';
import { computeStats } from '../roundStats.js';

vi.mock('../api.js', () => ({
  api: { shots: { create: vi.fn() } },
}));

import { api } from '../api.js';

beforeEach(() => {
  api.shots.create.mockReset();
  api.shots.create.mockImplementation(async (holeId, body) => ({ id: 99, hole_id: holeId, sequence: 4, sg: 0, ...body }));
});

const hole = { id: 1, par: 4, yardage: 339 };
const inBunker = {
  id: 3, sequence: 3, category: 'APP', dist_start: 120, lie_start: 'ROUGH', dist_end: 15, lie_end: 'SAND', holed: 0,
};

function open(previousShot = inBunker) {
  const onSaved = vi.fn();
  render(<ShotForm hole={hole} previousShot={previousShot} onSaved={onSaved} />);
  fireEvent.click(screen.getByText('Take unplayable lie'));
  return onSaved;
}

describe('taking an unplayable lie', () => {
  it('records a one-stroke drop in the bunker', async () => {
    const onSaved = open();
    fireEvent.change(screen.getByLabelText(/Drop distance/), { target: { value: '17' } });
    fireEvent.click(screen.getByText('Add 1 penalty stroke'));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(api.shots.create.mock.calls).toEqual([[1, {
      category: 'PENALTY', dist_start: 15, lie_start: 'SAND', dist_end: 17, lie_end: 'SAND', holed: 0,
    }]]);
  });

  it('records two strokes when dropping outside the bunker', async () => {
    const onSaved = open();
    fireEvent.click(screen.getByText('Rough'));
    fireEvent.change(screen.getByLabelText(/Drop distance/), { target: { value: '30' } });
    fireEvent.click(screen.getByText('Add 2 penalty strokes'));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(2));
    expect(api.shots.create.mock.calls[1][1]).toMatchObject({
      category: 'PENALTY', dist_start: 30, lie_start: 'ROUGH', dist_end: 30, lie_end: 'ROUGH',
    });
  });

  it('replays from the previous spot for one stroke, even from a bunker', async () => {
    const onSaved = open();
    fireEvent.click(screen.getByText('Replay from 120 yd Rough'));
    fireEvent.click(screen.getByText('Add 1 penalty stroke'));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(api.shots.create.mock.calls[0][1]).toMatchObject({ dist_end: 120, lie_end: 'ROUGH' });
  });

  it('is not offered on the tee or straight after a penalty', () => {
    const { rerender } = render(<ShotForm hole={hole} previousShot={null} onSaved={vi.fn()} />);
    expect(screen.queryByText('Take unplayable lie')).toBeNull();
    rerender(<ShotForm hole={hole} previousShot={{ ...inBunker, category: 'PENALTY' }} onSaved={vi.fn()} />);
    expect(screen.queryByText('Take unplayable lie')).toBeNull();
  });
});

describe('computeStats with an unplayable lie', () => {
  it('counts one incident and does not count the penalty as a sand shot', () => {
    const drop = { ...inBunker, category: 'PENALTY', dist_start: 15, lie_start: 'SAND' };
    const stats = computeStats({ holes: [{ par: 4, shots: [
      { ...inBunker, sequence: 1 },
      { ...drop, sequence: 2, dist_end: 30, lie_end: 'ROUGH' },
      { ...drop, sequence: 3, dist_start: 30, lie_start: 'ROUGH', dist_end: 30, lie_end: 'ROUGH' },
    ] }] });
    expect(stats.penalties).toMatchObject({ unplayable: 1, total: 2, ob: 0, hazard: 0 });
    expect(stats.sandDetail.total).toBe(0);
  });
});
