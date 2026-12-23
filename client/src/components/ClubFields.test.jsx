import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ShotForm from './ShotForm.jsx';

vi.mock('../api.js', () => ({ api: { shots: { create: vi.fn() } } }));
import { api } from '../api.js';

beforeEach(() => {
  api.shots.create.mockReset();
  api.shots.create.mockImplementation(async (holeId, body) => ({ id: 9, hole_id: holeId, sequence: 2, sg: 0, ...body }));
});

const clubs = [{ id: 7, name: '7 iron', retired: 0 }, { id: 8, name: 'Old driver', retired: 1 }];
const previousShot = { id: 1, sequence: 1, category: 'OTT', dist_start: 390, lie_start: 'TEE', dist_end: 150, lie_end: 'FAIRWAY' };

function setup(prev = previousShot) {
  render(<ShotForm hole={{ id: 1, par: 4 }} previousShot={prev} clubs={clubs} onSaved={vi.fn()} />);
}
async function save() {
  fireEvent.change(screen.getByLabelText(/Left to hole/), { target: { value: '5' } });
  fireEvent.click(screen.getByText('Save shot'));
  await waitFor(() => expect(api.shots.create).toHaveBeenCalled());
  return api.shots.create.mock.calls[0][1];
}

describe('logging a club', () => {
  it('sends club, carry and finish when all three are entered', async () => {
    setup();
    fireEvent.click(screen.getByText('Log club'));
    expect(screen.queryByText(/Old driver/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Club'), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText(/Carry/), { target: { value: '148' } });
    expect(screen.getByText(/Still needed: where it finished/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('On target'));
    expect(screen.queryByText(/Still needed/)).toBeNull();
    expect(await save()).toMatchObject({ club_id: 7, carry: 148, finish: 'TARGET' });
  });

  it('still saves the shot, unlogged, when an entry is missing', async () => {
    setup();
    fireEvent.click(screen.getByText('Log club'));
    fireEvent.change(screen.getByLabelText('Club'), { target: { value: '7' } });
    expect(await save()).toMatchObject({ dist_end: 5, club_id: null, carry: null, finish: null });
  });

  it('is not offered for putts', () => {
    setup({ ...previousShot, dist_end: 3, lie_end: 'GREEN' });
    expect(screen.queryByText('Log club')).toBeNull();
  });
});
