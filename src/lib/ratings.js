import { POLL_CLOSING_WAVES } from '../data/elections';

// A race is a toss-up when the poll lead is within `tossup` x MoE,
// leans when it is within `lean` x MoE, and is likely beyond that.
export const DEFAULT_THRESHOLDS = { tossup: 1, lean: 2 };

export const RATING_ORDER = ['calledD', 'likelyD', 'leanD', 'tossup', 'leanR', 'likelyR', 'calledR'];

export const RATING_STYLES = {
  calledD: { label: 'Called D', bar: '#244A61', fg: '#FFFFFF', chipBg: '#244A61', chipFg: '#FFFFFF' },
  likelyD: { label: 'Likely D', bar: '#3B6E8C', fg: '#FFFFFF', chipBg: '#E3EEF4', chipFg: '#2B546E' },
  leanD: { label: 'Lean D', bar: '#A9C8DB', fg: '#1D3B4D', chipBg: '#F0F5F9', chipFg: '#3B6E8C' },
  tossup: { label: 'Toss-up', bar: '#D8CBB8', fg: '#5C5046', chipBg: '#EFE6D8', chipFg: '#5C5046' },
  leanR: { label: 'Lean R', bar: '#E2B5AE', fg: '#521E17', chipBg: '#FBF1EF', chipFg: '#9E3F32' },
  likelyR: { label: 'Likely R', bar: '#B85446', fg: '#FFFFFF', chipBg: '#F6E6E4', chipFg: '#9E3F32' },
  calledR: { label: 'Called R', bar: '#8A3A2F', fg: '#FFFFFF', chipBg: '#8A3A2F', chipFg: '#FFFFFF' }
};

const FALLBACK_MOE = 3.5;

export function parseMoe(moe) {
  const n = parseFloat(String(moe ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : FALLBACK_MOE;
}

// Generic-ballot benchmarks describe the environment, not a seat.
export function isSeatRace(race) {
  return race.kind !== 'generic';
}

export function pollMargin(race) {
  return (race.demPollPct || 0) - (race.gopPollPct || 0);
}

export function formatMargin(margin) {
  const rounded = Math.round(Math.abs(margin) * 10) / 10;
  if (rounded === 0) return 'Tied';
  return `${margin > 0 ? 'D' : 'R'}+${rounded}`;
}

export function returnsMargin(race) {
  const total = (race.demVotes || 0) + (race.gopVotes || 0);
  if (!total) return null;
  return ((race.demVotes - race.gopVotes) / total) * 100;
}

export function hasReturns(race) {
  return (race.reportingPct || 0) > 0 || (race.demVotes || 0) + (race.gopVotes || 0) > 0;
}

export function shortRaceLabel(race) {
  return race.raceLabel.split(' ')[0];
}

// Key into civicAPI `region_results`: "oh" for a state race, "pa-07" for a district.
export function civicRegionKey(race) {
  return (race.regionKey || shortRaceLabel(race)).trim().toLowerCase();
}

export function majorityTargets(base) {
  return base.demMajorityTarget === base.gopMajorityTarget
    ? `${base.demMajorityTarget} for a majority`
    : `${base.demMajorityTarget} for Democrats · ${base.gopMajorityTarget} for Republicans (VP breaks ties)`;
}

export function closeOrder(race) {
  const idx = POLL_CLOSING_WAVES.findIndex(w => w.id === race.pollCloseWave);
  return idx === -1 ? POLL_CLOSING_WAVES.length : idx;
}

export function rateRace(race, thresholds = DEFAULT_THRESHOLDS) {
  if (race.calledWinner === 'DEM') return 'calledD';
  if (race.calledWinner === 'GOP') return 'calledR';
  const margin = pollMargin(race);
  const abs = Math.abs(margin);
  const moe = parseMoe(race.moe);
  if (abs <= thresholds.tossup * moe) return 'tossup';
  const side = margin > 0 ? 'D' : 'R';
  return `${abs <= thresholds.lean * moe ? 'lean' : 'likely'}${side}`;
}

export function summarizeChamber(chamberKey, base, races, thresholds) {
  const rated = races
    .filter(r => r.chamber === chamberKey && isSeatRace(r))
    .map(r => ({ ...r, rating: rateRace(r, thresholds), margin: pollMargin(r) }));

  const counts = Object.fromEntries(RATING_ORDER.map(k => [k, 0]));
  rated.forEach(r => {
    counts[r.rating] += 1;
  });

  const dSettled = base.demHoldovers + counts.calledD;
  const rSettled = base.gopHoldovers + counts.calledR;
  const dWithLeans = dSettled + counts.likelyD + counts.leanD;
  const rWithLeans = rSettled + counts.likelyR + counts.leanR;

  return {
    ...base,
    chamberKey,
    rated,
    counts,
    dSettled,
    rSettled,
    dWithLeans,
    rWithLeans,
    tossups: counts.tossup,
    called: counts.calledD + counts.calledR,
    accounted: dWithLeans + rWithLeans + counts.tossup
  };
}

function sideSentence(party, withLeans, target, tossups) {
  if (withLeans >= target) {
    return `${party} reach ${withLeans} with leaning races, enough for the ${target} they need.`;
  }
  const need = target - withLeans;
  if (tossups === 0) {
    return `${party} are at ${withLeans}, ${need} short of ${target}, and no tracked race is a toss-up.`;
  }
  if (need <= tossups) {
    return `${party} are at ${withLeans} if leaning races hold and need ${need} of ${tossups} toss-up${tossups === 1 ? '' : 's'} for ${target}.`;
  }
  return `${party} are at ${withLeans}. Even all ${tossups} toss-ups leave them ${need - tossups} short of ${target}.`;
}

export function chamberHeadline(summary) {
  return [
    sideSentence('Democrats', summary.dWithLeans, summary.demMajorityTarget, summary.tossups),
    sideSentence('Republicans', summary.rWithLeans, summary.gopMajorityTarget, summary.tossups)
  ];
}
