import { useState, useEffect } from 'react';
import { api } from '../api.js';
import UnplayableForm from './UnplayableForm.jsx';
import PickupForm, { PickedUpCard } from './PickupForm.jsx';
import ClubFields, { EMPTY_LOG, logPayload } from './ClubFields.jsx';
import LieGrid from './LieGrid.jsx';
import { END_LIES, LIE_LABELS, CAT_LABELS, CAT_COLORS, isPuttLie, feetToYards, fmtDist } from '../utils.js';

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

function defaultEndLie(previousShot) {
  if (!previousShot) return 'FAIRWAY';
  if (isPuttLie(previousShot.lie_end)) return 'GREEN';
  return 'FAIRWAY';
}

export default function ShotForm({ hole, previousShot, clubs = [], onSaved, onPickupChanged, onNextHole }) {
  const nextSeq = previousShot ? previousShot.sequence + 1 : 1;

  const [lieStart] = useState('TEE');
  const [distStartRaw, setDistStartRaw] = useState(() =>
    !previousShot && hole.yardage ? String(hole.yardage) : ''
  );

  // 'HOLED' is a UI-only pseudo-lie that means the shot was holed out
  const [lieEnd, setLieEnd] = useState(() => defaultEndLie(previousShot));
  const [distEndRaw, setDistEndRaw] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [unplayable, setUnplayable] = useState(false);
  const [pickingUp, setPickingUp] = useState(false);
  const [clubLog, setClubLog] = useState(null); // null = not logging this shot

  const isHoled = lieEnd === 'HOLED';
  // Relief applies to a ball at rest after a real shot; OB and hazards already
  // add their own penalty, and on the green it would only be clutter.
  const canTakeUnplayable = previousShot && previousShot.category !== 'PENALTY'
    && !['OB', 'HAZARD', 'GREEN'].includes(previousShot.lie_end);

  // Reset all fields when switching holes
  useEffect(() => {
    setDistStartRaw(!previousShot && hole.yardage ? String(hole.yardage) : '');
    setDistEndRaw('');
    setLieEnd(defaultEndLie(previousShot));
    setError(null);
    setUnplayable(false);
    setClubLog(null);
    setPickingUp(false);
  }, [hole.id]);

  // Reset result fields when a new shot is ready on the same hole
  useEffect(() => {
    setDistEndRaw('');
    setLieEnd(defaultEndLie(previousShot));
    setError(null);
    setUnplayable(false);
    setClubLog(null);
    setPickingUp(false);
  }, [previousShot?.id]);

  const effectiveLieStart = previousShot ? previousShot.lie_end : lieStart;
  const effectiveDistStartYards = previousShot
    ? previousShot.dist_end
    : isPuttLie(lieStart) ? feetToYards(distStartRaw) : Number(distStartRaw);

  const hasStart = previousShot ? true : Boolean(distStartRaw);
  // OB: no distance needed — you replay from the original spot
  const needsDist = !isHoled && lieEnd !== 'OB';
  const distEndYards = isPuttLie(lieEnd) ? feetToYards(distEndRaw) : Number(distEndRaw);

  const canLogClub = !isPuttLie(effectiveLieStart);

  const previewCat = hasStart
    ? autoCategory(nextSeq, effectiveLieStart, effectiveDistStartYards, hole.par)
    : null;

  async function save() {
    if (!hasStart) return setError('Enter starting distance.');
    if (needsDist && !distEndRaw) return setError('Enter ending distance.');
    setSaving(true);
    setError(null);
    try {
      const payload = {
        dist_start: effectiveDistStartYards,
        lie_start: effectiveLieStart,
        holed: isHoled ? 1 : 0,
        // OB: store dist_end = dist_start (no progress on the shot itself)
        dist_end: isHoled ? null : lieEnd === 'OB' ? effectiveDistStartYards : distEndYards,
        lie_end: isHoled ? null : lieEnd,
        ...(clubLog && canLogClub ? logPayload(clubLog) : {}),
      };
      const shot = await api.shots.create(hole.id, payload);

      const isPenalty = lieEnd === 'OB' || lieEnd === 'HAZARD';
      if (isPenalty) {
        // OB: stroke + distance — replay from original position
        // HAZARD: 1 stroke penalty — drop near point of entry
        const penaltyStart = lieEnd === 'OB'
          ? { dist: effectiveDistStartYards, lie: effectiveLieStart }
          : { dist: distEndYards, lie: 'ROUGH' };
        const penalty = await api.shots.create(hole.id, {
          dist_start: penaltyStart.dist,
          lie_start: penaltyStart.lie,
          dist_end: penaltyStart.dist,
          lie_end: penaltyStart.lie,
          holed: 0,
          category: 'PENALTY',
        });
        onSaved(shot);
        onSaved(penalty);
      } else {
        onSaved(shot);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (previousShot?.holed) {
    return (
      <div className="card p-3 flex items-center justify-between gap-3">
        <span className="text-sm text-gray-500">Hole complete</span>
        {onNextHole && (
          <button type="button" onClick={onNextHole} className="btn-primary min-h-0 h-11 py-0">
            Next hole →
          </button>
        )}
      </div>
    );
  }

  if (hole.pickup_score != null) {
    return <PickedUpCard key={hole.id} hole={hole} onChanged={onPickupChanged} onNextHole={onNextHole} />;
  }

  if (pickingUp && previousShot) {
    return (
      <PickupForm
        key={previousShot.id}
        hole={hole}
        strokes={nextSeq - 1}
        onChanged={(updated) => { setPickingUp(false); onPickupChanged(updated); }}
        onCancel={() => setPickingUp(false)}
      />
    );
  }

  if (unplayable && canTakeUnplayable) {
    return (
      <UnplayableForm
        key={previousShot.id}
        hole={hole}
        shot={previousShot}
        onSaved={onSaved}
        onCancel={() => setUnplayable(false)}
      />
    );
  }

  const catColors = previewCat ? CAT_COLORS[previewCat] : null;

  return (
    <div className="card p-3 space-y-2">
      <div className="flex items-center gap-2 min-h-[28px]">
        <span className="text-sm font-semibold text-gray-600 whitespace-nowrap">Shot {nextSeq}</span>
        {previewCat && catColors && (
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${catColors.bg} ${catColors.text}`}>
            {CAT_LABELS[previewCat]}
          </span>
        )}
        <span className="ml-auto text-sm text-right font-medium text-gray-800">
          {previousShot
            ? <>from {fmtDist(previousShot.dist_end, previousShot.lie_end)} {LIE_LABELS[previousShot.lie_end]}</>
            : 'from Tee'}
        </span>
      </div>

      {/* Ending lie — location first, distance second */}
      <LieGrid lies={END_LIES} value={lieEnd} onSelect={setLieEnd} allowHoled />

      {clubLog && canLogClub && <ClubFields clubs={clubs} log={clubLog} onChange={setClubLog} />}

      <div className="flex items-end gap-2">
        {!previousShot && (
          <div className="flex-1 min-w-0">
            <label className="label text-xs" htmlFor="start-distance">Start (yards)</label>
            <input
              id="start-distance"
              type="number"
              inputMode="decimal"
              className="input px-3 py-0 text-lg font-semibold"
              placeholder="e.g. 430"
              value={distStartRaw}
              onChange={(e) => setDistStartRaw(e.target.value)}
            />
          </div>
        )}
        {/* Not needed for holed shots or OB (replays from original spot) */}
        {needsDist && (
          <div className="flex-1 min-w-0">
            <label className="label text-xs" htmlFor="end-distance">
              Left to hole {isPuttLie(lieEnd) ? '(feet)' : '(yards)'}
            </label>
            <input
              id="end-distance"
              type="number"
              inputMode="decimal"
              className="input px-3 py-0 text-lg font-semibold"
              placeholder={isPuttLie(lieEnd) ? 'e.g. 8' : 'e.g. 15'}
              value={distEndRaw}
              onChange={(e) => setDistEndRaw(e.target.value)}
            />
          </div>
        )}
        <button
          type="button"
          onClick={save}
          disabled={!hasStart || (needsDist && !distEndRaw) || saving}
          className="btn-primary flex-1 px-2 text-base disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save shot'}
        </button>
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      {(canLogClub || previousShot) && (
        <div className="flex">
          {canLogClub && (
            <button
              type="button"
              onClick={() => setClubLog(clubLog ? null : EMPTY_LOG)}
              className="flex-1 h-8 text-sm font-semibold text-green-700 hover:text-green-800"
            >
              {clubLog ? "Don't log club" : 'Log club'}
            </button>
          )}
          {canTakeUnplayable && (
            <button
              type="button"
              onClick={() => setUnplayable(true)}
              className="flex-1 h-8 text-sm font-semibold text-red-600 hover:text-red-700"
            >
              Take unplayable lie
            </button>
          )}
          {previousShot && (
            <button
              type="button"
              onClick={() => setPickingUp(true)}
              className="flex-1 h-8 text-sm font-semibold text-gray-600 hover:text-gray-800"
            >
              Pick up
            </button>
          )}
        </div>
      )}
    </div>
  );
}
