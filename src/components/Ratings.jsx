import { RATING_STYLES } from '../lib/ratings';

export function RatingChip({ rating, children }) {
  const style = RATING_STYLES[rating];
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap"
      style={{ backgroundColor: style.chipBg, color: style.chipFg }}
    >
      {children ?? style.label}
    </span>
  );
}

const LEGEND = [
  { key: 'calledD', label: 'Not up, safe or called' },
  { key: 'likelyD', label: 'Likely' },
  { key: 'leanD', label: 'Lean' },
  { key: 'tossup', label: 'Toss-up' }
];

export function RatingLegend({ thresholds }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#5C5046]">
      {LEGEND.map(item => {
        const d = RATING_STYLES[item.key];
        const r = RATING_STYLES[item.key.replace(/D$/, 'R')];
        return (
          <span key={item.key} className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: d.bar }} />
            {item.key !== 'tossup' && (
              <span className="w-2.5 h-2.5 rounded-sm -ml-1" style={{ backgroundColor: r.bar }} />
            )}
            {item.label}
          </span>
        );
      })}
      <span className="text-[#8A7B6E]">
        Toss-up: poll lead within {thresholds.tossup}× the margin of error. Lean: within {thresholds.lean}×.
      </span>
    </div>
  );
}

export function SeatBar({ summary }) {
  const { counts, totalSeats, demHoldovers, gopHoldovers, demMajorityTarget, accounted } = summary;
  const segments = [
    { key: 'settledD', seats: demHoldovers + counts.calledD, style: RATING_STYLES.calledD, title: 'Democratic seats not up, safe or called' },
    { key: 'likelyD', seats: counts.likelyD, style: RATING_STYLES.likelyD, title: 'Likely D' },
    { key: 'leanD', seats: counts.leanD, style: RATING_STYLES.leanD, title: 'Lean D' },
    { key: 'tossup', seats: counts.tossup, style: RATING_STYLES.tossup, title: 'Toss-up' },
    { key: 'unrated', seats: Math.max(0, totalSeats - accounted), style: { bar: '#EFE6D8', fg: '#8A7B6E' }, title: 'Not accounted for in baseline or polls' },
    { key: 'leanR', seats: counts.leanR, style: RATING_STYLES.leanR, title: 'Lean R' },
    { key: 'likelyR', seats: counts.likelyR, style: RATING_STYLES.likelyR, title: 'Likely R' },
    { key: 'settledR', seats: gopHoldovers + counts.calledR, style: RATING_STYLES.calledR, title: 'Republican seats not up, safe or called' }
  ].filter(s => s.seats > 0);

  const scale = Math.max(totalSeats, accounted);
  const markerLeft = (demMajorityTarget / scale) * 100;

  return (
    <div>
      <div className="relative">
        <div className="flex h-8 rounded-lg overflow-hidden">
          {segments.map(s => {
            const width = (s.seats / scale) * 100;
            return (
              <div
                key={s.key}
                title={`${s.title}: ${s.seats}`}
                style={{ width: `${width}%`, backgroundColor: s.style.bar, color: s.style.fg }}
                className="h-full flex items-center justify-center text-xs font-mono font-bold transition-all duration-500"
              >
                {width >= 3.5 ? s.seats : ''}
              </div>
            );
          })}
        </div>
        <div
          className="absolute -top-1 -bottom-1 w-0.5 bg-[#2C2523]"
          style={{ left: `${markerLeft}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="relative h-5 text-[11px] font-mono text-[#5C5046]">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${markerLeft}%` }}>
          {demMajorityTarget} for majority
        </span>
      </div>
    </div>
  );
}
