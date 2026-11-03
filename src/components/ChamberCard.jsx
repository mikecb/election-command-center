import { AlertTriangle, RefreshCw } from 'lucide-react';
import {
  RATING_ORDER,
  chamberHeadline,
  closeOrder,
  formatMargin,
  hasReturns,
  majorityTargets,
  parseMoe,
  returnsMargin,
  shortRaceLabel
} from '../lib/ratings';
import { RatingChip, SeatBar } from './Ratings';

const STRIP_RANGE = 10;
const toStrip = v => 50 + (Math.max(-STRIP_RANGE, Math.min(STRIP_RANGE, v)) / STRIP_RANGE) * 50;

function TossupRow({ race, onCheckRace }) {
  const moe = parseMoe(race.moe);
  const margin = race.margin;
  const marginColor = margin > 0 ? '#2B546E' : margin < 0 ? '#9E3F32' : '#5C5046';
  const live = hasReturns(race);
  const liveMargin = returnsMargin(race);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[150px_84px_minmax(0,1fr)_96px_auto] items-center gap-x-4 gap-y-1 py-2.5 border-t border-[#E2D7C5] text-sm">
      <div className="min-w-0">
        <div className="font-semibold text-[#2C2523] truncate">{race.state}</div>
        <div className="text-[11px] text-[#8A7B6E] truncate sm:hidden">
          Closes {race.pollCloseWave} · {race.pollster}
        </div>
      </div>
      <span className="hidden sm:block text-xs font-mono text-[#5C5046]">{race.pollCloseWave}</span>
      <div
        className="hidden sm:block relative h-4"
        title={`${race.demCandidate} ${race.demPollPct}% · ${race.gopCandidate} ${race.gopPollPct}% · ${race.pollster}`}
      >
        <div className="absolute top-1/2 left-0 right-0 h-px bg-[#D8CBB8]" />
        <div
          className="absolute top-0.5 bottom-0.5 rounded-sm bg-[#D8CBB8]/80"
          style={{ left: `${toStrip(margin - moe)}%`, width: `${toStrip(margin + moe) - toStrip(margin - moe)}%` }}
        />
        <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#8A7B6E]" />
        <div
          className="absolute top-0.5 w-3 h-3 rounded-full -translate-x-1/2 ring-2 ring-[#FAF6F0]"
          style={{ left: `${toStrip(margin)}%`, backgroundColor: marginColor }}
        />
      </div>
      <span className="text-right font-mono text-xs whitespace-nowrap">
        <span className="font-bold" style={{ color: marginColor }}>
          {formatMargin(margin)}
        </span>{' '}
        <span className="text-[#8A7B6E]">±{moe}</span>
      </span>
      <button
        onClick={() => onCheckRace(race)}
        title="Check civicAPI for returns in this race"
        className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-md text-[#5C5046] hover:bg-[#EAE0D5] cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span className="sr-only">Check returns for {race.raceLabel}</span>
      </button>
      {live && (
        <div className="col-span-full sm:col-start-3 text-[11px] font-mono text-[#3B6E52]">
          Returns: {liveMargin === null ? 'no votes yet' : formatMargin(liveMargin)} ·{' '}
          {Math.round(race.reportingPct)}% in
        </div>
      )}
    </div>
  );
}

export default function ChamberCard({ summary, onCheckRace, prominent = false }) {
  const [demSentence, gopSentence] = chamberHeadline(summary);
  const tossups = summary.rated
    .filter(r => r.rating === 'tossup')
    .sort((a, b) => closeOrder(a) - closeOrder(b) || Math.abs(a.margin) - Math.abs(b.margin));
  const settled = summary.rated
    .filter(r => r.rating !== 'tossup')
    .sort(
      (a, b) =>
        RATING_ORDER.indexOf(a.rating) - RATING_ORDER.indexOf(b.rating) ||
        Math.abs(b.margin) - Math.abs(a.margin)
    );
  const seatsMismatch = summary.accounted !== summary.totalSeats;

  return (
    <article className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className={`${prominent ? 'text-xl' : 'text-lg'} font-bold text-[#2C2523]`}>{summary.name}</h3>
        <span className="text-xs text-[#5C5046]">{majorityTargets(summary)}</span>
      </div>

      <div className={prominent ? 'grid grid-cols-1 xl:grid-cols-2 gap-x-10 gap-y-4' : 'flex flex-col gap-4'}>
        <div className="flex flex-col gap-4">
          <div className={`space-y-1 text-[#2C2523] ${prominent ? 'text-base' : 'text-sm'} leading-relaxed`}>
            <p>{demSentence}</p>
            <p>{gopSentence}</p>
            {summary.called > 0 && (
              <p className="text-sm text-[#3B6E52] font-semibold">
                {summary.called} of {summary.rated.length} tracked races called.
              </p>
            )}
          </div>
          <SeatBar summary={summary} />
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[11px] font-mono">
            <span className="text-[#2B546E]">
              D: {summary.dSettled} safe + {summary.counts.likelyD} likely + {summary.counts.leanD} lean ={' '}
              <strong>{summary.dWithLeans}</strong>
            </span>
            <span className="text-[#9E3F32]">
              R: {summary.rSettled} safe + {summary.counts.likelyR} likely + {summary.counts.leanR} lean ={' '}
              <strong>{summary.rWithLeans}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {tossups.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[#5C5046] pb-1">
                Toss-ups to watch, by poll close
              </div>
              {tossups.map(race => (
                <TossupRow key={race.id} race={race} onCheckRace={onCheckRace} />
              ))}
            </div>
          )}

          {settled.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[#5C5046] pb-2">
                Leaning, likely and called
              </div>
              <div className="flex flex-wrap gap-1.5">
                {settled.map(race => (
                  <span key={race.id} title={`${race.raceLabel} · ${race.pollster}`}>
                    <RatingChip rating={race.rating}>
                      {shortRaceLabel(race)}{' '}
                      {race.calledWinner ? 'called' : formatMargin(race.margin)}
                      {race.rating.startsWith('lean') ? ' lean' : ''}
                    </RatingChip>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-auto pt-3 border-t border-[#E2D7C5] text-[11px] text-[#8A7B6E] space-y-1">
        <p>
          {summary.rated.length} of {summary.racesOnBallot} races on the ballot have polls here. The rest are
          counted in the safe baseline.
        </p>
        {seatsMismatch && (
          <p className="flex items-center gap-1 text-[#8C5E24]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            Seats add up to {summary.accounted} of {summary.totalSeats}. Check the safe/holdover baseline.
          </p>
        )}
      </div>
    </article>
  );
}
