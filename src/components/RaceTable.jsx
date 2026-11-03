import { useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { POLL_CLOSING_WAVES } from '../data/elections';
import {
  RATING_ORDER,
  closeOrder,
  formatMargin,
  hasReturns,
  isSeatRace,
  parseMoe,
  pollMargin,
  rateRace,
  returnsMargin
} from '../lib/ratings';
import { RatingChip } from './Ratings';

const CHAMBERS = [
  { id: 'ALL', label: 'All' },
  { id: 'senate', label: 'Senate' },
  { id: 'governors', label: 'Governors' },
  { id: 'house', label: 'House' }
];
const CHAMBER_TAG = { senate: 'SEN', house: 'HSE', governors: 'GOV' };

export default function RaceTable({ races, thresholds, onCheckRace }) {
  const [chamber, setChamber] = useState('ALL');
  const [wave, setWave] = useState('ALL');

  const rows = useMemo(() => {
    return races
      .filter(r => (chamber === 'ALL' || r.chamber === chamber) && (wave === 'ALL' || r.pollCloseWave === wave))
      .map(r => ({
        ...r,
        rating: isSeatRace(r) ? rateRace(r, thresholds) : null,
        margin: pollMargin(r)
      }))
      .sort((a, b) => {
        const ra = a.rating ? RATING_ORDER.indexOf(a.rating) : RATING_ORDER.length;
        const rb = b.rating ? RATING_ORDER.indexOf(b.rating) : RATING_ORDER.length;
        // Toss-ups first, then by how settled the race is.
        const pa = a.rating === 'tossup' ? -1 : Math.abs(ra - 3);
        const pb = b.rating === 'tossup' ? -1 : Math.abs(rb - 3);
        return pa - pb || ra - rb || closeOrder(a) - closeOrder(b);
      });
  }, [races, thresholds, chamber, wave]);

  return (
    <section className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl shadow-sm overflow-hidden">
      <div className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[#D8CBB8]">
        <div>
          <h2 className="text-base font-bold text-[#2C2523]">All tracked races</h2>
          <p className="text-xs text-[#5C5046]">Closest races first. Hover a pollster for its sample and source.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center bg-[#EAE0D5] p-0.5 rounded-lg border border-[#D8CBB8]">
            {CHAMBERS.map(c => (
              <button
                key={c.id}
                onClick={() => setChamber(c.id)}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  chamber === c.id ? 'bg-[#FAF6F0] text-[#2C2523] shadow-xs' : 'text-[#5C5046] hover:text-[#2C2523]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <label className="inline-flex items-center gap-1.5 text-[#5C5046]">
            Polls close
            <select
              value={wave}
              onChange={e => setWave(e.target.value)}
              className="bg-[#F5EFE6] border border-[#D8CBB8] rounded-md px-2 py-1 text-[#2C2523] cursor-pointer"
            >
              {POLL_CLOSING_WAVES.map(w => (
                <option key={w.id} value={w.id}>
                  {w.id === 'ALL' ? 'Any time' : `${w.label} (${w.states})`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="p-8 text-center text-sm text-[#5C5046]">No tracked races match these filters.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[720px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-[#8A7B6E] border-b border-[#E2D7C5]">
                <th className="py-2.5 px-5 font-semibold">Race</th>
                <th className="py-2.5 px-3 font-semibold">Rating</th>
                <th className="py-2.5 px-3 font-semibold">Poll</th>
                <th className="py-2.5 px-3 font-semibold">Lead</th>
                <th className="py-2.5 px-3 font-semibold">Closes</th>
                <th className="py-2.5 px-3 font-semibold">Returns</th>
                <th className="py-2.5 px-5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2D7C5]">
              {rows.map(race => {
                const liveMargin = returnsMargin(race);
                return (
                  <tr key={race.id} className="hover:bg-[#F5EFE6]">
                    <td className="py-2.5 px-5">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-[#8A7B6E] w-7">{CHAMBER_TAG[race.chamber]}</span>
                        <span className="font-semibold text-[#2C2523]">{race.raceLabel}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      {race.rating ? (
                        <RatingChip rating={race.rating} />
                      ) : (
                        <span className="text-[11px] text-[#8A7B6E]">Benchmark</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#5C5046]">
                      <span className="text-[#2B546E] font-semibold">{race.demCandidate}</span> {race.demPollPct}% ·{' '}
                      <span className="text-[#9E3F32] font-semibold">{race.gopCandidate}</span> {race.gopPollPct}%
                      <div
                        className="text-[11px] text-[#8A7B6E] truncate max-w-[260px]"
                        title={`${race.pollster} · ${race.sampleSize} · ${race.moe}`}
                      >
                        {race.pollster}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs whitespace-nowrap">
                      <span className="font-bold" style={{ color: race.margin > 0 ? '#2B546E' : race.margin < 0 ? '#9E3F32' : '#5C5046' }}>
                        {formatMargin(race.margin)}
                      </span>{' '}
                      {/\d/.test(race.moe) && <span className="text-[#8A7B6E]">±{parseMoe(race.moe)}</span>}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#5C5046] whitespace-nowrap">{race.pollCloseWave}</td>
                    <td className="py-2.5 px-3 font-mono text-xs whitespace-nowrap">
                      {race.calledWinner ? (
                        <span className="font-bold text-[#3B6E52]">Called {race.calledWinner === 'DEM' ? 'D' : 'R'}</span>
                      ) : hasReturns(race) ? (
                        <span className="text-[#2C2523]">
                          {liveMargin === null ? 'No votes' : formatMargin(liveMargin)} · {Math.round(race.reportingPct)}% in
                        </span>
                      ) : (
                        <span className="text-[#8A7B6E]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        {race.sourceUrl && (
                          <a
                            href={race.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Poll source"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#3B6E8C] hover:bg-[#EAE0D5]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span className="sr-only">Poll source for {race.raceLabel}</span>
                          </a>
                        )}
                        {isSeatRace(race) && (
                          <button
                            onClick={() => onCheckRace(race)}
                            title="Check civicAPI for returns"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#5C5046] hover:bg-[#EAE0D5] cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span className="sr-only">Check returns for {race.raceLabel}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
