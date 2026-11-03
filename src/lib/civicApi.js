import { PARTY_COLOR_PALETTE } from '../data/elections';

// ==========================================
// HELPER: NORMALIZE CIVICAPI V2 PAYLOAD
// ==========================================
export function normalizeCivicApiPayload(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const rawCandidates = Array.isArray(payload.candidates)
    ? payload.candidates
    : Array.isArray(payload.results)
    ? payload.results
    : [];

  if (rawCandidates.length === 0) return null;

  const normalizedCandidates = rawCandidates.map((c, idx) => {
    const partyStr = String(c.party || c.party_code || 'Independent');
    const isDem = /dem/i.test(partyStr) || partyStr.toUpperCase() === 'D';
    const isGop = /rep|gop/i.test(partyStr) || partyStr.toUpperCase() === 'R';
    const defaultColor = isDem
      ? '#3B6E8C'
      : isGop
      ? '#B85446'
      : PARTY_COLOR_PALETTE[idx % PARTY_COLOR_PALETTE.length];

    const totalV = Number(c.votes ?? c.total_votes ?? 0);
    const earlyV = Number(c.early_votes ?? c.mail_votes ?? 0);
    const dayOfV =
      c.election_day_votes !== undefined
        ? Number(c.election_day_votes)
        : Math.max(0, totalV - earlyV);

    return {
      id: String(c.id || `cand-api-${idx}`),
      name: String(c.name || c.candidate_name || `Candidate ${idx + 1}`),
      party: partyStr,
      shortParty: isDem ? 'DEM' : isGop ? 'GOP' : 'IND',
      color: c.color || defaultColor,
      incumbent: Boolean(c.incumbent),
      winner: Boolean(c.winner || c.called),
      earlyVotes: earlyV,
      electionDayVotes: dayOfV,
      pollPct: c.poll_pct !== undefined ? Number(c.poll_pct) : null
    };
  });

  const rawUnits = Array.isArray(payload.reporting_units)
    ? payload.reporting_units
    : Array.isArray(payload.counties)
    ? payload.counties
    : [];

  const normalizedRegions = rawUnits.map((u, idx) => ({
    id: String(u.id || u.fips || `unit-${idx}`),
    name: String(u.name || u.county_name || `Reporting Unit ${idx + 1}`),
    precinctsReporting: Number(u.precincts_reporting ?? 0),
    precinctsTotal: Number(u.total_precincts ?? 0),
    reportingPct: Number(u.percent_reporting ?? 0),
    totalVotes: Number(u.total_votes ?? u.votes ?? 0),
    leaderName: String(u.leader || 'Reporting')
  }));

  return {
    electionTitle: String(payload.election_name || payload.race_name || '2026 U.S. General Election'),
    officeLabel: String(payload.office || payload.race_id || 'U.S. Senate'),
    precinctsReporting: Number(payload.precincts_reporting ?? 0),
    totalPrecincts: Number(payload.total_precincts ?? 0),
    percentReporting: Number(payload.percent_reporting ?? 0),
    registeredVoters: Number(payload.registered_voters ?? 0),
    candidates: normalizedCandidates,
    regions: normalizedRegions
  };
}

// civicAPI race IDs are numeric. These national summary races carry a
// `region_results` entry per state (or per district for the House), keyed
// like "oh" or "pa-07", each with its own `election_id`.
export const CIVICAPI_CHAMBER_RACES = { senate: 87528, governors: 87535, house: 87524 };
export const DEFAULT_ACTIVE_RACE_ID = '87527'; // Ohio U.S. Senate special

export function raceEndpoint(raceId) {
  return `https://civicapi.org/api/v2/race/${encodeURIComponent(raceId)}`;
}

const isDemParty = party => /^democrat/i.test(party || '');
const isGopParty = party => /^republican/i.test(party || '');

// An unknown ID returns some other election rather than a 404, so check the
// payload is the November 2026 U.S. general election before using it.
// Hand-pasted JSON without these fields is allowed through.
export function isExpectedElection(payload) {
  if (!payload || (payload.country === undefined && payload.election_date === undefined)) return true;
  return payload.country === 'US' && String(payload.election_date || '').startsWith('2026-11');
}

export function regionReturns(region) {
  const candidates = Array.isArray(region.candidates) ? region.candidates : [];
  const votesFor = test =>
    candidates.filter(c => test(c.party)).reduce((acc, c) => acc + Number(c.votes || 0), 0);
  const winner = candidates.find(c => c.winner);

  return {
    demVotes: votesFor(isDemParty),
    gopVotes: votesFor(isGopParty),
    reportingPct: Number(region.percent_reporting || 0),
    calledWinner: winner ? (isDemParty(winner.party) ? 'DEM' : isGopParty(winner.party) ? 'GOP' : 'IND') : null,
    civicElectionId: region.election_id ?? null
  };
}

export function countCalls(summaryPayload) {
  const regions = Object.values(summaryPayload.region_results || {});
  const calls = { dem: 0, gop: 0, other: 0, total: regions.length };
  regions.forEach(region => {
    const { calledWinner } = regionReturns(region);
    if (calledWinner === 'DEM') calls.dem += 1;
    else if (calledWinner === 'GOP') calls.gop += 1;
    else if (calledWinner === 'IND') calls.other += 1;
  });
  return calls;
}
