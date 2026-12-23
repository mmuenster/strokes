import { useState, useEffect } from 'react';
import { api } from '../api.js';

// Ends a hole that wasn't finished, at a score the player chooses. No shots are
// invented for it, so strokes gained stays as it was when the ball was lifted.
export default function PickupForm({ hole, strokes, onChanged, onCancel }) {
  const [score, setScore] = useState('');
  const [suggested, setSuggested] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Only a starting point: never overwrite something already typed, and the
  // form works without it.
  useEffect(() => {
    let stale = false;
    api.holes.suggestPickup(hole.id).then((r) => {
      if (stale) return;
      setSuggested(r.suggested);
      setScore((typed) => typed || String(r.suggested));
    }).catch(() => {});
    return () => { stale = true; };
  }, [hole.id]);

  async function save() {
    const n = Number(score);
    if (!Number.isInteger(n) || n < 1 || n > 20) return setError('Enter a score from 1 to 20.');
    setSaving(true);
    setError(null);
    try {
      onChanged(await api.holes.pickUp(hole.id, n));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="card p-3 space-y-2">
      <div className="flex items-center gap-2 min-h-[28px]">
        <span className="text-sm font-semibold text-gray-600">Pick up</span>
        <span className="ml-auto text-sm text-right font-medium text-gray-800">
          {strokes} {strokes === 1 ? 'stroke' : 'strokes'} so far
        </span>
      </div>

      <div className="flex items-center gap-2">
        <label className="flex-1 text-sm font-medium text-gray-700" htmlFor="pickup-score">
          Score for hole {hole.number}
        </label>
        <input
          id="pickup-score"
          type="number"
          inputMode="numeric"
          className="input w-28 px-3 py-0 text-lg font-semibold"
          value={score}
          onChange={(e) => setScore(e.target.value)}
        />
      </div>
      <p className="text-xs text-gray-500">
        {suggested != null && `${suggested} is the likely score from here. `}
        Strokes gained counts only the shots you hit.
      </p>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={!score || saving} className="btn-primary flex-1 text-base disabled:opacity-50">
          {saving ? 'Saving…' : 'Save score'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className="btn-secondary text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}

export function PickedUpCard({ hole, onChanged, onNextHole }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function undo() {
    setSaving(true);
    setError(null);
    try {
      onChanged(await api.holes.undoPickup(hole.id));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="card p-3 space-y-2">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-sm text-gray-600">
          Picked up · score <strong className="text-gray-900">{hole.pickup_score}</strong>
        </span>
        <button type="button" onClick={undo} disabled={saving} className="btn-ghost min-h-0 h-11 py-0 px-3 text-sm">
          Undo
        </button>
        {onNextHole && (
          <button type="button" onClick={onNextHole} className="btn-primary min-h-0 h-11 py-0">
            Next hole →
          </button>
        )}
      </div>
      {error && <p className="text-red-600 text-sm">{error}</p>}
    </div>
  );
}
