import { useState } from 'react';
import { api } from '../api.js';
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

  const choice = (active) => `py-2.5 px-1 rounded-xl text-xs font-semibold transition-colors ${
    active ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
  }`;

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-600">Unplayable lie</span>
        <span className="text-xs font-semibold px-2 py-1 rounded-full bg-red-100 text-red-700">
          +{strokes} {strokes === 1 ? 'stroke' : 'strokes'}
        </span>
      </div>

      <div className="rounded-xl bg-gray-50 px-3 py-2.5 text-sm">
        <span className="text-gray-400 text-xs block mb-0.5">Ball at rest</span>
        <span className="font-medium text-gray-800">
          {fmtDist(shot.dist_end, shot.lie_end)} · {LIE_LABELS[shot.lie_end]}
        </span>
      </div>

      <div>
        <label className="label">Relief</label>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={() => setReplay(false)} className={choice(!replay)}>
            Drop
          </button>
          <button type="button" onClick={() => setReplay(true)} className={choice(replay)}>
            Replay from {fmtDist(shot.dist_start, shot.lie_start)} {LIE_LABELS[shot.lie_start]}
          </button>
        </div>
      </div>

      {!replay && (
        <>
          <div>
            <label className="label">Drop location</label>
            <div className="grid grid-cols-3 gap-1.5">
              {RELIEF_LIES.map((l) => (
                <button key={l} type="button" onClick={() => selectLie(l)} className={choice(lie === l)}>
                  {LIE_LABELS[l]}
                </button>
              ))}
            </div>
            {inBunker && (
              <p className="text-xs text-gray-500 mt-2">
                {strokes === 2
                  ? 'Dropping outside the bunker costs two penalty strokes.'
                  : 'Dropping in the bunker costs one penalty stroke.'}
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="drop-distance">
              Drop distance to hole {isPuttLie(lie) ? '(feet)' : '(yards)'}
            </label>
            <input
              id="drop-distance"
              type="number"
              inputMode="decimal"
              className="input text-lg font-semibold"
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
