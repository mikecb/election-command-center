import { ExternalLink } from 'lucide-react';
import { RATING_STYLES, formatMargin, majorityTargets, pollMargin, shortRaceLabel } from '../lib/ratings';
import { RatingChip } from './Ratings';

function CalledSeats({ calls, summary }) {
  const { totalSeats, demMajorityTarget, gopMajorityTarget } = summary;
  const called = calls.dem + calls.gop + calls.other;
  const markerLeft = (demMajorityTarget / totalSeats) * 100;

  if (called === 0) {
    return <p className="text-xs text-[#5C5046]">No House races called yet.</p>;
  }

  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-[#5C5046] pb-1.5">
        Called so far: {called} of {totalSeats}
      </div>
      <div className="relative">
        <div className="flex h-6 rounded-lg overflow-hidden bg-[#EFE6D8] text-[11px] font-mono font-bold">
          <div
            className="h-full flex items-center justify-center transition-all duration-500"
            style={{ width: `${(calls.dem / totalSeats) * 100}%`, backgroundColor: RATING_STYLES.calledD.bar, color: RATING_STYLES.calledD.fg }}
          >
            {calls.dem >= 15 ? calls.dem : ''}
          </div>
          <div className="h-full flex-1" />
          <div
            className="h-full flex items-center justify-center transition-all duration-500"
            style={{ width: `${(calls.gop / totalSeats) * 100}%`, backgroundColor: RATING_STYLES.calledR.bar, color: RATING_STYLES.calledR.fg }}
          >
            {calls.gop >= 15 ? calls.gop : ''}
          </div>
        </div>
        <div className="absolute -top-1 -bottom-1 w-0.5 bg-[#2C2523]" style={{ left: `${markerLeft}%` }} aria-hidden="true" />
      </div>
      <p className="mt-1.5 text-[11px] font-mono text-[#5C5046]">
        D {calls.dem} called, {Math.max(0, demMajorityTarget - calls.dem)} more for {demMajorityTarget} · R {calls.gop}{' '}
        called, {Math.max(0, gopMajorityTarget - calls.gop)} more for {gopMajorityTarget}
        {calls.other > 0 ? ` · ${calls.other} other` : ''}
      </p>
    </div>
  );
}

export default function HouseCard({ summary, genericBallots, calls }) {
  const { demPreElectionTotal, gopPreElectionTotal, demMajorityTarget, gopMajorityTarget, totalSeats } = summary;
  const demNeed = Math.max(0, demMajorityTarget - demPreElectionTotal);
  const gopCushion = gopPreElectionTotal - gopMajorityTarget;
  const markerLeft = (demMajorityTarget / totalSeats) * 100;

  return (
    <article className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg font-bold text-[#2C2523]">{summary.name}</h3>
        <span className="text-xs text-[#5C5046]">{majorityTargets(summary)}</span>
      </div>

      <div className="space-y-1 text-sm text-[#2C2523] leading-relaxed">
        <p>
          Democrats need a net gain of {demNeed} seat{demNeed === 1 ? '' : 's'} ({demPreElectionTotal} → {demMajorityTarget}).
        </p>
        <p>
          {gopCushion >= 0
            ? `Republicans hold ${gopPreElectionTotal} and can lose ${gopCushion} and keep control.`
            : `Republicans hold ${gopPreElectionTotal}, ${-gopCushion} short of a majority.`}
        </p>
      </div>

      <div>
        <div className="relative">
          <div className="flex h-8 rounded-lg overflow-hidden text-xs font-mono font-bold">
            <div
              className="h-full flex items-center justify-center"
              style={{ width: `${(demPreElectionTotal / totalSeats) * 100}%`, backgroundColor: RATING_STYLES.likelyD.bar, color: RATING_STYLES.likelyD.fg }}
            >
              {demPreElectionTotal} D
            </div>
            <div className="h-full flex-1 bg-[#EFE6D8]" />
            <div
              className="h-full flex items-center justify-center"
              style={{ width: `${(gopPreElectionTotal / totalSeats) * 100}%`, backgroundColor: RATING_STYLES.likelyR.bar, color: RATING_STYLES.likelyR.fg }}
            >
              {gopPreElectionTotal} R
            </div>
          </div>
          <div className="absolute -top-1 -bottom-1 w-0.5 bg-[#2C2523]" style={{ left: `${markerLeft}%` }} aria-hidden="true" />
        </div>
        <div className="relative h-5 text-[11px] font-mono text-[#5C5046]">
          <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${markerLeft}%` }}>
            {demMajorityTarget} for majority
          </span>
        </div>
        <p className="text-[11px] text-[#8A7B6E]">Current House before the election.</p>
      </div>

      {calls && <CalledSeats calls={calls} summary={summary} />}

      <div>
        <div className="text-xs font-bold uppercase tracking-wide text-[#5C5046] pb-1">Generic ballot</div>
        {genericBallots.map(race => {
          const margin = pollMargin(race);
          return (
            <div key={race.id} className="flex items-center justify-between gap-3 py-2 border-t border-[#E2D7C5] text-sm">
              <div className="min-w-0">
                <div className="font-semibold text-[#2C2523] truncate">{race.state === 'National' ? 'National' : race.state}</div>
                <div className="text-[11px] text-[#8A7B6E] truncate">
                  {race.pollster}
                  {race.sourceUrl && (
                    <a href={race.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex align-[-1px] text-[#3B6E8C]">
                      <ExternalLink className="w-3 h-3" />
                      <span className="sr-only">Source</span>
                    </a>
                  )}
                </div>
              </div>
              <span className="font-mono text-xs whitespace-nowrap">
                <span className="font-bold" style={{ color: margin > 0 ? '#2B546E' : '#9E3F32' }}>
                  {formatMargin(margin)}
                </span>{' '}
                <span className="text-[#8A7B6E]">
                  {race.demPollPct}–{race.gopPollPct}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {summary.rated.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-[#5C5046] pb-2">Districts with polls</div>
          <div className="flex flex-wrap gap-1.5">
            {summary.rated.map(race => (
              <RatingChip key={race.id} rating={race.rating}>
                {shortRaceLabel(race)} {race.calledWinner ? 'called' : formatMargin(race.margin)}
              </RatingChip>
            ))}
          </div>
        </div>
      )}

      <p className="mt-auto pt-3 border-t border-[#E2D7C5] text-[11px] text-[#8A7B6E]">
        A seat projection needs district polls. Add districts in Manage polls with the chamber set to House and
        they'll be rated here.
      </p>
    </article>
  );
}
