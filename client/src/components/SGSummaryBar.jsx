import { fmtSG, sgClass, CAT_COLORS } from '../utils.js';

export default function SGSummaryBar({ sg }) {
  const cells = [
    { label: 'SG', key: 'total', bg: 'bg-white border border-gray-200', text: 'text-gray-500' },
    ...['OTT', 'APP', 'ARG', 'PUTT'].map((cat) => ({ label: cat, key: cat.toLowerCase(), ...CAT_COLORS[cat] })),
  ];

  return (
    <div className="grid grid-cols-5 gap-1.5" aria-label="Strokes gained">
      {cells.map(({ label, key, bg, text }) => {
        const val = sg?.[key] ?? 0;
        return (
          <div key={key} className={`rounded-lg py-1 text-center leading-tight ${bg}`}>
            <div className={`text-[10px] font-medium ${text}`}>{label}</div>
            <div className={`text-sm font-bold ${sgClass(val)}`}>{fmtSG(val)}</div>
          </div>
        );
      })}
    </div>
  );
}
