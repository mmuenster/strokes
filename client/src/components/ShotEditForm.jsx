import { useState, useEffect } from 'react';
import { api } from '../api.js';
import ClubFields, { EMPTY_LOG, logPayload } from './ClubFields.jsx';
import LieGrid from './LieGrid.jsx';
import { END_LIES, LIE_LABELS, CAT_COLORS, RELIEF_LIES, isPuttLie, feetToYards, fmtDist } from '../utils.js';

// Mirrors server/sg.js::autoCategory — keep in sync.
// FRINGE is treated identically to GREEN throughout (see getCurve in
// server/baseline.js and isPuttLie below) — a shot from the fringe is
// scored against the putting baseline, entered/displayed in feet, and
// categorized as a putt, the same as one from the green.
function autoCategory(sequence, lieStart, distYards, holePar) {
  if (lieStart === 'TEE' && holePar >= 4) return 'OTT';
  if (lieStart === 'GREEN' || lieStart === 'FRINGE') return 'PUTT';
  if (distYards <= 30 && lieStart !== 'TEE') return 'ARG';
  return 'APP';
}

export default function ShotEditForm({ shot, hole, clubs = [], isFirstShot, onSaved, onCancel }) {
  const [lieStart] = useState(isFirstShot ? 'TEE' : shot.lie_start);
  const [distStartRaw, setDistStartRaw] = useState(
    isPuttLie(shot.lie_start)
      ? String(Math.round(shot.dist_start * 3))
      : String(Math.round(shot.dist_start))
  );

  const [holed, setHoled] = useState(Boolean(shot.holed));
  const [lieEnd, setLieEnd] = useState(shot.lie_end ?? 'FAIRWAY');
  const [distEndRaw, setDistEndRaw] = useState(
    shot.dist_end != null
      ? isPuttLie(shot.lie_end ?? '')
        ? String(Math.round(shot.dist_end * 3))
        : String(Math.round(shot.dist_end))
      : ''
  );

  const [clubLog, setClubLog] = useState(shot.club_id
    ? { club_id: String(shot.club_id), carry: String(shot.carry), finish: shot.finish }
    : null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // The active button in the lie grid: 'HOLED' if holed, else the current lieEnd
  const activeLie = holed ? 'HOLED' : lieEnd;

  function selectLie(lie) {
    if (lie === 'HOLED') {
      setHoled(true);
    } else {
      setHoled(false);
      setLieEnd(lie);
    }
  }

  const distStartYards = isPuttLie(lieStart) ? feetToYards(distStartRaw) : Number(distStartRaw);
  const distEndYards = isPuttLie(lieEnd) ? feetToYards(distEndRaw) : Number(distEndRaw);
  const isPenalty = shot.category === 'PENALTY';
  const previewCat = isPenalty ? 'PENALTY' : autoCategory(shot.sequence, lieStart, distStartYards, hole.par);
  const catColors = CAT_COLORS[previewCat];

  const canLogClub = !isPenalty && !isPuttLie(lieStart);

  const needsDist = !holed && lieEnd !== 'OB';

  async function save() {
    if (isFirstShot && !distStartRaw) return setError('Enter starting distance.');
    if (needsDist && !distEndRaw) return setError('Enter ending distance.');
    setSaving(true);
    setError(null);
    try {
      const payload = {
        holed: holed ? 1 : 0,
        dist_end: holed ? null : lieEnd === 'OB' ? distStartYards : distEndYards,
        lie_end: holed ? null : lieEnd,
        ...(canLogClub ? logPayload(clubLog ?? EMPTY_LOG) : {}),
      };
      // Only the first shot's starting distance is editable here — for
      // continuation shots dist_start is linked to the previous shot's
      // dist_end and must not be overwritten with a rounded round-trip value.
      if (isFirstShot) {
        payload.dist_start = distStartYards;
        payload.lie_start = lieStart;
      }
      const updated = await api.shots.update(shot.id, payload);
      onSaved(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2 pb-2">
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>
          {isPenalty ? 'Drop location' : 'Ending location'}
          {!isFirstShot && <> · from {fmtDist(shot.dist_start, shot.lie_start)} {LIE_LABELS[shot.lie_start]}</>}
        </span>
        <span className={`font-semibold px-2 py-0.5 rounded-full ${catColors.bg} ${catColors.text}`}>
          {previewCat}
        </span>
      </div>

      <LieGrid
        lies={isPenalty ? RELIEF_LIES : END_LIES}
        value={activeLie}
        onSelect={selectLie}
        allowHoled={!isPenalty}
      />

      {(isFirstShot || needsDist) && (
        <div className="flex gap-2">
          {/* Later shots start where the previous one ended, so only the first is editable */}
          {isFirstShot && (
            <div className="flex-1 min-w-0">
              <label className="label text-xs" htmlFor="edit-start">Start (yards)</label>
              <input
                id="edit-start"
                type="number"
                inputMode="decimal"
                className="input px-3 py-0"
                value={distStartRaw}
                onChange={(e) => setDistStartRaw(e.target.value)}
              />
            </div>
          )}
          {needsDist && (
            <div className="flex-1 min-w-0">
              <label className="label text-xs" htmlFor="edit-end">
                Left to hole {isPuttLie(lieEnd) ? '(feet)' : '(yards)'}
              </label>
              <input
                id="edit-end"
                type="number"
                inputMode="decimal"
                className="input px-3 py-0"
                value={distEndRaw}
                onChange={(e) => setDistEndRaw(e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      {canLogClub && (
        <>
          {clubLog && <ClubFields clubs={clubs} log={clubLog} onChange={setClubLog} />}
          <button
            type="button"
            onClick={() => setClubLog(clubLog ? null : EMPTY_LOG)}
            className="block w-full h-8 text-sm font-semibold text-green-700 hover:text-green-800"
          >
            {clubLog ? "Don't log club" : 'Log club'}
          </button>
        </>
      )}

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1 min-h-0 h-11 py-0 text-sm">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" onClick={onCancel} className="btn-secondary min-h-0 h-11 py-0 text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}
