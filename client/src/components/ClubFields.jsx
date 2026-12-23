import { Link } from 'react-router-dom';
import { FINISHES, FINISH_LABELS } from '../utils.js';

export const EMPTY_LOG = { club_id: '', carry: '', finish: '' };

export function logStatus(log) {
  const filled = [log.club_id, log.carry, log.finish].filter((v) => v !== '').length;
  return filled === 0 ? 'empty' : filled === 3 ? 'complete' : 'partial';
}

// API fields for a log: all three, or all null (which stores nothing).
export function logPayload(log) {
  if (logStatus(log) !== 'complete') return { club_id: null, carry: null, finish: null };
  return { club_id: Number(log.club_id), carry: Number(log.carry), finish: log.finish };
}

// Club + carry + finish. A shot counts toward club distances only with all three.
export default function ClubFields({ clubs, log, onChange }) {
  // A retired club stays selectable on a shot that already uses it.
  const options = clubs.filter((c) => !c.retired || String(c.id) === String(log.club_id));
  const set = (field) => (e) => onChange({ ...log, [field]: e.target.value });

  if (!options.length) {
    return (
      <p className="text-sm text-gray-600 rounded-lg bg-gray-50 px-3 py-2">
        Your bag is empty. <Link to="/clubs" className="font-semibold text-green-700 underline">Add your clubs</Link>
      </p>
    );
  }

  return (
    <div className="space-y-2 rounded-lg bg-gray-50 p-2">
      <div className="flex gap-2">
        <select
          aria-label="Club"
          value={log.club_id}
          onChange={set('club_id')}
          className="input flex-1 min-w-0 min-h-0 h-11 px-3 py-0 bg-white"
        >
          <option value="">Club…</option>
          {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.retired ? ' (retired)' : ''}</option>)}
        </select>
        <input
          aria-label="Carry distance (yards)"
          type="number"
          inputMode="decimal"
          placeholder="Carry (yds)"
          value={log.carry}
          onChange={set('carry')}
          className="input flex-1 min-w-0 min-h-0 h-11 px-3 py-0"
        />
      </div>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Where it finished">
        {FINISHES.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={log.finish === f}
            onClick={() => onChange({ ...log, finish: log.finish === f ? '' : f })}
            className={`h-10 px-0.5 rounded-lg text-xs font-semibold transition-colors ${
              log.finish === f ? 'bg-gray-700 text-white' : 'bg-white text-gray-700 border border-gray-200'
            }`}
          >
            {FINISH_LABELS[f]}
          </button>
        ))}
      </div>
      {logStatus(log) === 'partial' && (
        <p className="text-xs text-amber-700">
          Won't be logged yet. Still needed: {[
            log.club_id === '' && 'club',
            log.carry === '' && 'carry',
            log.finish === '' && 'where it finished',
          ].filter(Boolean).join(', ')}.
        </p>
      )}
    </div>
  );
}
