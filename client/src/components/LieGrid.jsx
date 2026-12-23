import { LIE_LABELS } from '../utils.js';

// Compact lie picker: five to a row, so every option fits in two rows.
// 'HOLED' is a UI-only pseudo-lie meaning the shot was holed out.
export default function LieGrid({ lies, value, onSelect, allowHoled = false }) {
  const options = allowHoled ? [...lies, 'HOLED'] : lies;
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {options.map((lie) => (
        <button
          key={lie}
          type="button"
          onClick={() => onSelect(lie)}
          className={`h-11 px-0.5 rounded-lg text-xs font-semibold transition-colors ${
            value !== lie
              ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              : lie === 'HOLED' ? 'bg-green-500 text-white' : 'bg-gray-700 text-white'
          }`}
        >
          {lie === 'HOLED' ? '⛳ Holed' : LIE_LABELS[lie]}
        </button>
      ))}
    </div>
  );
}
