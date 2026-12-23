import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ShotForm from './ShotForm.jsx';
import { computeStats } from '../roundStats.js';

vi.mock('../api.js', () => ({
  api: { holes: { suggestPickup: vi.fn(), pickUp: vi.fn(), undoPickup: vi.fn() } },
}));

import { api } from '../api.js';

const hole = { id: 1, number: 10, par: 4, yardage: 451, pickup_score: null };
const last = { id: 5, sequence: 5, category: 'PENALTY', dist_start: 230, lie_start: 'FAIRWAY', dist_end: 230, lie_end: 'FAIRWAY', holed: 0 };

beforeEach(() => {
  api.holes.suggestPickup.mockReset().mockResolvedValue({ suggested: 9 });
  api.holes.pickUp.mockReset().mockImplementation(async (id, score) => ({ ...hole, pickup_score: score }));
  api.holes.undoPickup.mockReset().mockResolvedValue(hole);
});

describe('picking up', () => {
  it('starts from the suggestion and logs the score typed over it', async () => {
    const onPickupChanged = vi.fn();
    render(<ShotForm hole={hole} previousShot={last} onPickupChanged={onPickupChanged} />);
    fireEvent.click(screen.getByText('Pick up'));
    const input = screen.getByLabelText('Score for hole 10');
    await waitFor(() => expect(input.value).toBe('9'));

    fireEvent.change(input, { target: { value: '7' } });
    fireEvent.click(screen.getByText('Save score'));
    await waitFor(() => expect(onPickupChanged).toHaveBeenCalledWith({ ...hole, pickup_score: 7 }));
    expect(api.holes.pickUp).toHaveBeenCalledWith(1, 7);
  });

  it('still takes a score when no suggestion loads', async () => {
    api.holes.suggestPickup.mockRejectedValue(new Error('offline'));
    const onPickupChanged = vi.fn();
    render(<ShotForm hole={hole} previousShot={last} onPickupChanged={onPickupChanged} />);
    fireEvent.click(screen.getByText('Pick up'));
    fireEvent.change(screen.getByLabelText('Score for hole 10'), { target: { value: '8' } });
    fireEvent.click(screen.getByText('Save score'));
    await waitFor(() => expect(onPickupChanged).toHaveBeenCalled());
  });

  it('returns to shot entry after saving and undoing', async () => {
    function Page() {
      const [h, setH] = useState(hole);
      return <ShotForm hole={h} previousShot={last} onPickupChanged={setH} />;
    }
    render(<Page />);
    fireEvent.click(screen.getByText('Pick up'));
    fireEvent.change(screen.getByLabelText('Score for hole 10'), { target: { value: '8' } });
    fireEvent.click(screen.getByText('Save score'));
    fireEvent.click(await screen.findByText('Undo'));
    expect(await screen.findByText('Save shot')).toBeTruthy();
  });

  it('is not offered before the first shot', () => {
    render(<ShotForm hole={hole} previousShot={null} />);
    expect(screen.queryByText('Pick up')).toBeNull();
  });

  it('shows the logged score and can be undone', async () => {
    const onPickupChanged = vi.fn();
    render(<ShotForm hole={{ ...hole, pickup_score: 9 }} previousShot={last} onPickupChanged={onPickupChanged} />);
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.queryByText('Save shot')).toBeNull();
    fireEvent.click(screen.getByText('Undo'));
    await waitFor(() => expect(onPickupChanged).toHaveBeenCalledWith(hole));
  });
});

describe('picked-up holes in round stats', () => {
  const putt = (sequence, holed) => ({ sequence, category: 'PUTT', dist_start: 5, lie_start: 'GREEN', dist_end: holed ? null : 1, lie_end: holed ? null : 'GREEN', holed, sg: 0 });
  const finished = { par: 3, pickup_score: null, shots: [
    { sequence: 1, category: 'APP', dist_start: 150, lie_start: 'TEE', dist_end: 5, lie_end: 'GREEN', holed: 0, sg: 0 }, putt(2, 0), putt(3, 1)] };
  const pickedUp = { ...hole, pickup_score: 9, shots: [last] };

  it('counts the entered score but leaves putting averages alone', () => {
    const stats = computeStats({ holes: [finished, pickedUp] });
    expect(stats.totalStrokes).toBe(12);
    expect(stats.scoring.triplePlus).toBe(1);
    expect(stats.pickedUp).toBe(1);
    expect(stats.putting).toMatchObject({ avgPerHole: '2.00', holes: 1, totalPutts: 2 });
    expect(stats.gir).toEqual({ hit: 1, attempted: 2 });
    expect(stats.scrambling).toEqual({ made: 0, attempted: 1 });
  });

  it('copes with a round where every hole was picked up', () => {
    expect(computeStats({ holes: [pickedUp] }).putting.avgPerHole).toBe('—');
  });
});
