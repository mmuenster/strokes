import { useState } from 'react';
import { api } from '../api.js';
import LieGrid from './LieGrid.jsx';
import { LIE_LABELS, RELIEF_LIES, isPuttLie, feetToYards, fmtDist } from '../utils.js';

// Records unplayable-lie relief (Rule 19) for `shot`, whose resting place stays
// as entered. Each penalty stroke is a PENALTY row; the server charges them, and
// the change of position, to `shot`.
export default function UnplayableForm({ hole, shot, onSaved, onCancel }) {
  const inBunker = shot.lie_end === 'SAND';

  const [replay, setReplay] = useState(false);
  const [lie, setLie] = useState(inBunker ? 'SAND' : 'ROUGH');
  const [distRaw, setDistRaw] = useState(String(Math.round(shot.dist_end)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // From a bunker, dropping outside it (back on the line) costs an extra stroke.
  const strokes = inBunker && !replay && lie !== 'SAND' ? 2 : 1;

  function selectLie(next) {
    // Feet and yards share this input, so don't carry a number across units.
    if (isPuttLie(next) !== isPuttLie(lie)) setDistRaw('');
    setLie(next);
  }

  async function save() {
    if (!replay && !(Number(distRaw) > 0)) return setError('Enter the distance from the drop to the hole.');
    setSaving(true);
    setError(null);
    const drop = replay
      ? { dist: shot.dist_start, lie: shot.lie_start }
      : { dist: isPuttLie(lie) ? feetToYards(distRaw) : Number(distRaw), lie };
    try {
      const saved = [];
      for (let i = 0; i < strokes; i++) {
        saved.push(await api.shots.create(hole.id, {
          dist_start: i === 0 ? shot.dist_end : drop.dist,
          lie_start: i === 0 ? shot.lie_end : drop.lie,
          dist_end: drop.dist,
          lie_end: drop.lie,
          holed: 0,
          category: 'PENALTY',
        }));
      }
      saved.forEach(onSaved);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const choice = (active) => `h-11 px-1 rounded-lg text-xs font-semibold transition-colors ${
    active ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
  }`;

  return (
    <div className="card p-3 space-y-2">
      <div className="flex items-center gap-2 min-h-[28px]">
        <span className="text-sm font-semibold text-gray-600 whitespace-nowrap">Unplayable lie</span>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap bg-red-100 text-red-700">
          +{strokes} {strokes === 1 ? 'stroke' : 'strokes'}
        </span>
        <span className="ml-auto text-sm text-right font-medium text-gray-800">
          at {fmtDist(shot.dist_end, shot.lie_end)} {LIE_LABELS[shot.lie_end]}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => setReplay(false)} className={choice(!replay)}>
          Drop
        </button>
        <button type="button" onClick={() => setReplay(true)} className={choice(replay)}>
          Replay from {fmtDist(shot.dist_start, shot.lie_start)} {LIE_LABELS[shot.lie_start]}
        </button>
      </div>

      {!replay && (
        <>
          <LieGrid lies={RELIEF_LIES} value={lie} onSelect={selectLie} />
          {inBunker && (
            <p className="text-xs text-gray-500">
              {strokes === 2
                ? 'Dropping outside the bunker costs two penalty strokes.'
                : 'Dropping in the bunker costs one penalty stroke.'}
            </p>
          )}
          <div className="flex items-center gap-2">
            <label className="flex-1 text-sm font-medium text-gray-700" htmlFor="drop-distance">
              Drop distance to hole {isPuttLie(lie) ? '(feet)' : '(yards)'}
            </label>
            <input
              id="drop-distance"
              type="number"
              inputMode="decimal"
              className="input w-28 px-3 py-0 text-lg font-semibold"
              value={distRaw}
              onChange={(e) => setDistRaw(e.target.value)}
            />
          </div>
        </>
      )}

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1 text-base">
          {saving ? 'Saving…' : `Add ${strokes} penalty ${strokes === 1 ? 'stroke' : 'strokes'}`}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className="btn-secondary text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}
