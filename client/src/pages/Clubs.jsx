import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { FINISHES, FINISH_LABELS } from '../utils.js';

const STANDARD = [
  'Driver', '3 wood', '5 wood', '7 wood', '3 hybrid', '4 hybrid', '5 hybrid',
  '3 iron', '4 iron', '5 iron', '6 iron', '7 iron', '8 iron', '9 iron',
  'PW', 'GW', 'SW', 'LW',
];
const EARLY = 10; // below this many shots a club's numbers are still settling

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const rank = (name) => STANDARD.findIndex((s) => sameName(s, name));

function ClubCard({ club, next }) {
  const { count, typical, shortest, longest, finishes } = club.stats;
  const gap = next ? Math.round(typical - next.stats.typical) : null;
  return (
    <>
      <div className="card p-3">
        <div className="flex items-baseline gap-2">
          <span className="font-bold text-gray-900">{club.name}</span>
          <span className="text-xs text-gray-500">
            {count} {count === 1 ? 'shot' : 'shots'}{count < EARLY ? ' · early' : ''}
          </span>
          <span className="ml-auto text-xl font-bold text-gray-900">{Math.round(typical)}</span>
          <span className="text-xs text-gray-500">yds</span>
        </div>
        <div className="flex items-end justify-between gap-3 mt-1.5">
          <span className="text-xs text-gray-600 whitespace-nowrap">
            {count > 1 ? `${Math.round(shortest)}–${Math.round(longest)} yds` : ''}
          </span>
          <div className="grid grid-cols-5 gap-1 flex-1 max-w-[270px]">
            {FINISHES.map((f) => {
              const share = finishes[f] / count;
              return (
                <div
                  key={f}
                  className={`rounded text-center leading-tight py-0.5 ${
                    !finishes[f] ? 'bg-gray-50 text-gray-500'
                      : f === 'TARGET' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  <div className="text-[10px]">{FINISH_LABELS[f]}</div>
                  <div className="text-xs font-bold">{Math.round(share * 100)}%</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {gap != null && (
        <div className={`text-center text-xs ${gap >= 20 || gap <= 5 ? 'font-semibold text-amber-700' : 'text-gray-500'}`}>
          {gap} yd gap{gap >= 20 ? ' — big jump' : gap <= 5 ? ' — nearly the same' : ''}
        </div>
      )}
    </>
  );
}

export default function Clubs() {
  const navigate = useNavigate();
  const [clubs, setClubs] = useState(null);
  const [editing, setEditing] = useState(false);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.clubs.list()
      .then((list) => { setClubs(list); setEditing(!list.some((c) => !c.retired)); })
      .catch((e) => setError(e.message));
  }, []);

  // Every change runs one at a time, then reloads the bag from the server.
  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setClubs(await api.clubs.list());
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!clubs) {
    return <div className="text-center py-20 text-gray-500">{error ?? 'Loading…'}</div>;
  }

  const bag = clubs.filter((c) => !c.retired);
  const retired = clubs.filter((c) => c.retired);
  const available = STANDARD.filter((s) => !bag.some((c) => sameName(c.name, s)));
  const tracked = bag.filter((c) => c.stats.count).sort((a, b) => b.stats.typical - a.stats.typical);
  const untracked = bag.filter((c) => !c.stats.count);

  // Slot a standard club in ahead of the first shorter one; others go last.
  function add(name) {
    return run(async () => {
      const club = await api.clubs.create({ name, sort: bag.length });
      const r = rank(name);
      const at = r < 0 ? -1 : bag.findIndex((c) => rank(c.name) > r);
      const ids = bag.map((c) => c.id);
      ids.splice(at < 0 ? ids.length : at, 0, club.id);
      await api.clubs.reorder(ids);
    });
  }

  function move(i, by) {
    const ids = bag.map((c) => c.id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    run(() => api.clubs.reorder(ids));
  }

  function remove(club) {
    const question = club.stats.count
      ? `Retire ${club.name}? Its ${club.stats.count} logged shots are kept.`
      : `Remove ${club.name} from your bag?`;
    if (confirm(question)) run(() => api.clubs.delete(club.id));
  }

  async function addCustom(e) {
    e.preventDefault();
    if (custom.trim() && await add(custom.trim())) setCustom('');
  }

  const small = 'h-9 w-9 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30';

  return (
    <div className="max-w-lg mx-auto px-3 py-2 space-y-3">
      <div className="flex items-center gap-1">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2 min-h-0 h-10 w-10 text-lg" aria-label="Back">←</button>
        <h1 className="flex-1 font-bold text-gray-900">{editing ? 'My Bag' : 'Club Distances'}</h1>
        {bag.length > 0 && (
          <button onClick={() => setEditing(!editing)} className="btn-secondary text-sm px-3 py-0 min-h-0 h-10">
            {editing ? 'Done' : 'Edit bag'}
          </button>
        )}
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      {editing ? (
        <>
          {bag.length > 0 && (
            <div className="card py-0 px-3 divide-y divide-gray-100">
              {bag.map((c, i) => (
                <div key={c.id} className="flex items-center min-h-[40px]">
                  <span className="flex-1 text-sm font-medium text-gray-800">{c.name}</span>
                  <button className={small} disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${c.name} up`}>↑</button>
                  <button className={small} disabled={busy || i === bag.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${c.name} down`}>↓</button>
                  <button className={`${small} text-red-500`} disabled={busy} onClick={() => remove(c)} aria-label={`Remove ${c.name}`}>×</button>
                </div>
              ))}
            </div>
          )}
          <div className="card p-3 space-y-2">
            <h2 className="text-sm font-semibold text-gray-700">Tap to add</h2>
            <div className="grid grid-cols-4 gap-1.5">
              {available.map((name) => (
                <button key={name} disabled={busy} onClick={() => add(name)}
                  className="h-10 rounded-lg bg-gray-100 text-xs font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-60">
                  {name}
                </button>
              ))}
            </div>
            <form onSubmit={addCustom} className="flex gap-2">
              <input
                aria-label="Other club"
                className="input flex-1 min-w-0 min-h-0 h-11 px-3 py-0"
                placeholder="Other, e.g. 56°"
                maxLength={20}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
              />
              <button type="submit" disabled={busy || !custom.trim()} className="btn-primary min-h-0 h-11 py-0 disabled:opacity-50">Add</button>
            </form>
          </div>
          {retired.length > 0 && (
            <div className="card p-3">
              <h2 className="text-sm font-semibold text-gray-700">Retired</h2>
              {retired.map((c) => (
                <div key={c.id} className="flex items-center min-h-[40px] text-sm text-gray-600">
                  <span className="flex-1">{c.name} · {c.stats.count} shots{c.stats.count > 0 && `, ${Math.round(c.stats.typical)} yds`}</span>
                  <button disabled={busy} onClick={() => run(() => api.clubs.restore(c.id))} className="h-9 px-2 font-semibold text-green-700">Restore</button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-xs text-gray-600 px-1">Typical carry, from the shots you chose to log.</p>
          {tracked.length === 0 ? (
            <div className="card text-sm text-gray-600">
              No shots logged yet. When you enter a shot, tap <b>Log club</b> and add the club, carry and where it finished.
            </div>
          ) : (
            <div className="space-y-1.5">
              {tracked.map((c, i) => <ClubCard key={c.id} club={c} next={tracked[i + 1]} />)}
            </div>
          )}
          {tracked.length > 0 && untracked.length > 0 && (
            <p className="text-xs text-gray-600 px-1">No shots yet: {untracked.map((c) => c.name).join(', ')}</p>
          )}
        </>
      )}
    </div>
  );
}
