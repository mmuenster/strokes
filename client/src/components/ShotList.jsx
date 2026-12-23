import { fmtSG, sgClass, fmtDist, CAT_COLORS, LIE_LABELS, FINISH_LABELS, penalizedShot } from '../utils.js';
import { api } from '../api.js';
import ShotEditForm from './ShotEditForm.jsx';

export default function ShotList({ shots, hole, clubs = [], editingId, onEditingChange: setEditingId, onDeleted, onEdited }) {
  if (!shots.length) {
    return null;
  }

  async function del(shot) {
    if (!confirm(`Delete shot ${shot.sequence}?`)) return;
    await api.shots.delete(shot.id);
    setEditingId(null);
    onDeleted(shot.id);
  }

  return (
    <div className="card py-0 px-3 divide-y divide-gray-100">
      {shots.map((shot, idx) => {
        const colors = CAT_COLORS[shot.category];
        const club = shot.club_id && clubs.find((c) => c.id === shot.club_id);
        const isEditing = editingId === shot.id;
        const offender = shot.category === 'PENALTY' ? penalizedShot(shots, idx) : null;
        const isUnplayable = offender && !['OB', 'HAZARD'].includes(offender.lie_end);

        return (
          <div key={shot.id}>
            <div className="flex items-center gap-1.5 min-h-[36px]">
              <span className="w-3 flex-shrink-0 text-xs font-bold text-gray-500">{shot.sequence}</span>
              <span className={`w-11 flex-shrink-0 text-center text-[11px] font-semibold py-0.5 rounded-full ${colors.bg} ${colors.text}`}>
                {shot.category === 'PENALTY' ? 'PEN' : shot.category}
              </span>
              <span className="flex-1 min-w-0 text-xs leading-tight text-gray-600">
                {shot.category === 'PENALTY'
                  ? isUnplayable
                    ? `Unplayable → ${fmtDist(shot.dist_end, shot.lie_end)} ${LIE_LABELS[shot.lie_end] ?? ''}`
                    : `Penalty stroke → ${fmtDist(shot.dist_end, shot.lie_end)} ${LIE_LABELS[shot.lie_end] ?? ''}`
                  : <>
                      {fmtDist(shot.dist_start, shot.lie_start)} {LIE_LABELS[shot.lie_start]}
                      {shot.holed
                        ? ' → Holed!'
                        : ` → ${fmtDist(shot.dist_end, shot.lie_end)} ${LIE_LABELS[shot.lie_end] ?? ''}`}
                    </>
                }
                {club && (
                  <span className="block text-[11px] text-green-700">
                    {club.name} · {Math.round(shot.carry)} carry · {FINISH_LABELS[shot.finish]}
                  </span>
                )}
              </span>
              {shot.category === 'PENALTY' ? (
                <span className="text-[11px] text-gray-500 whitespace-nowrap">
                  SG on shot {offender?.sequence ?? shot.sequence - 1}
                </span>
              ) : (
                <span className={`text-sm font-bold ${sgClass(shot.sg)}`}>{fmtSG(shot.sg)}</span>
              )}
              <div className="flex flex-shrink-0 -mr-1.5">
                <button
                  onClick={() => setEditingId(isEditing ? null : shot.id)}
                  className={`h-9 w-9 text-sm rounded-lg transition-colors flex items-center justify-center ${
                    isEditing
                      ? 'bg-green-100 text-green-700'
                      : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                  aria-label="Edit shot"
                >
                  ✎
                </button>
                <button
                  onClick={() => del(shot)}
                  className="h-9 w-9 text-lg leading-none rounded-lg text-red-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition-colors"
                  aria-label="Delete shot"
                >
                  ×
                </button>
              </div>
            </div>

            {/* Inline edit form */}
            {isEditing && (
              <ShotEditForm
                shot={shot}
                hole={hole}
                clubs={clubs}
                isFirstShot={idx === 0}
                onSaved={(updated) => {
                  setEditingId(null);
                  onEdited(updated);
                }}
                onCancel={() => setEditingId(null)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
