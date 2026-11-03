import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Vote,
  Clock,
  Wifi,
  Calendar,
  Radio,
  Sliders,
  Zap,
  RefreshCw,
  Code,
  Landmark,
  Scale,
  Settings,
  Flag,
  ArrowUpRight,
  ExternalLink,
  MapPin,
  Users,
  TrendingUp,
  Layers,
  AlertTriangle,
  Globe,
  Search,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Plus,
  CheckCircle2,
  Square,
  X,
  Terminal,
  Upload
} from 'lucide-react';

// ==========================================
// ELECTION DAY TARGET TIMESTAMPS (NOV 3, 2026)
// ==========================================
// Tuesday, November 3, 2026 at 00:00:00 Local Time (Election Day Start)
const ELECTION_DAY_START_MS = new Date(2026, 10, 3, 0, 0, 0).getTime();
// Tuesday, November 3, 2026 at 18:00:00 EST (First Poll Closings in IN/KY)
const FIRST_POLLS_CLOSE_TS = new Date('2026-11-03T18:00:00-05:00').getTime();

const POLL_CLOSING_WAVES = [
  { id: 'ALL', label: 'All Waves', states: 'All 50 States' },
  { id: '6:00 PM EST', label: '6:00 PM EST', states: 'IN (East), KY (East)' },
  { id: '7:00 PM EST', label: '7:00 PM EST', states: 'GA, VA, FL (Most), SC, VT' },
  { id: '7:30 PM EST', label: '7:30 PM EST', states: 'NC, OH, WV' },
  { id: '8:00 PM EST', label: '8:00 PM EST', states: 'PA, MI, ME, NH, TX, FL (Panhandle)' },
  { id: '9:00 PM EST', label: '9:00 PM EST', states: 'NY, WI, MN, AZ, IA, KS, CO, NM' },
  { id: '10:00 PM EST', label: '10:00 PM EST', states: 'NV, MT, UT' },
  { id: '11:00 PM EST', label: '11:00 PM EST', states: 'CA, WA, OR, ID' },
  { id: '12:00–1:00 AM EST', label: '12:00–1:00 AM EST', states: 'AK, HI' }
];

const PARTY_COLOR_PALETTE = [
  '#3B6E8C', // Calm Slate-Cerulean / Muted Denim Blue (DEM)
  '#B85446', // Warm Terracotta / Muted Sienna (GOP)
  '#6B8E78', // Soothing Sage Green (IND)
  '#B5853B', // Warm Ochre / Amber Gold
  '#7D6B8D', // Muted Lavender Slate
  '#4F8084', // Muted Seafoam Teal
  '#8C7355', // Warm Driftwood Bronze
  '#A86464'  // Dusty Rose
];

// Zeroed-out schema template for civicAPI v2 inspector (No fake vote tallies)
const EMPTY_CIVICAPI_V2_TEMPLATE = {
  race_id: "2026-OH-SEN-SPEC",
  election_name: "2026 U.S. Senate Special Election — Ohio (civicAPI v2)",
  office: "U.S. Senate",
  updated_at: "2026-11-01T19:00:00Z",
  percent_reporting: 0.0,
  precincts_reporting: 0,
  total_precincts: 8898,
  registered_voters: null,
  candidates: [
    {
      id: "cand-brown",
      name: "Sherrod Brown",
      party: "Democratic",
      party_code: "DEM",
      incumbent: false,
      winner: false,
      votes: 0,
      early_votes: 0,
      election_day_votes: 0,
      percent: 0.0,
      poll_pct: 49.0,
      color: "#3B6E8C"
    },
    {
      id: "cand-husted",
      name: "Jon Husted",
      party: "Republican",
      party_code: "GOP",
      incumbent: true,
      winner: false,
      votes: 0,
      early_votes: 0,
      election_day_votes: 0,
      percent: 0.0,
      poll_pct: 43.0,
      color: "#B85446"
    }
  ],
  reporting_units: []
};

// ==========================================
// INITIAL MAJORITY BASELINES (HOLDOVERS & SAFE SEATS)
// ==========================================
const INITIAL_MAJORITY_BASELINES = {
  senate: {
    name: 'U.S. Senate',
    totalSeats: 100,
    demMajorityTarget: 51,
    gopMajorityTarget: 50,
    demPreElectionTotal: 47,
    gopPreElectionTotal: 53,
    demHoldovers: 43,
    gopHoldovers: 45
  },
  house: {
    name: 'U.S. House',
    totalSeats: 435,
    demMajorityTarget: 218,
    gopMajorityTarget: 218,
    demPreElectionTotal: 215,
    gopPreElectionTotal: 220,
    demHoldovers: 214,
    gopHoldovers: 217
  },
  governors: {
    name: 'State Governors',
    totalSeats: 50,
    demMajorityTarget: 26,
    gopMajorityTarget: 26,
    demPreElectionTotal: 24,
    gopPreElectionTotal: 26,
    demHoldovers: 23,
    gopHoldovers: 25
  }
};

// ==========================================
// VERIFIED OCTOBER 2026 PRE-ELECTION POLLS (0 VOTES CAST)
// ==========================================
const INITIAL_BATTLEGROUND_RACES = [
  // U.S. SENATE OCTOBER 2026 POLLS
  {
    id: 'bg-sen-oh',
    chamber: 'senate',
    state: 'Ohio',
    pollCloseWave: '7:30 PM EST',
    raceLabel: 'OH Senate Special',
    incumbentParty: 'GOP',
    demCandidate: 'Sherrod Brown (D)',
    gopCandidate: 'Jon Husted (R)*',
    demPollPct: 49.0,
    gopPollPct: 43.0,
    pollster: 'Cook Political Report (Oct 21, 2026)',
    sampleSize: 'LV',
    moe: '±3.5%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-OH-SEN'
  },
  {
    id: 'bg-sen-nc',
    chamber: 'senate',
    state: 'North Carolina',
    pollCloseWave: '7:30 PM EST',
    raceLabel: 'NC Senate (Open)',
    incumbentParty: 'GOP',
    demCandidate: 'Roy Cooper (D)',
    gopCandidate: 'Michael Whatley (R)',
    demPollPct: 52.0,
    gopPollPct: 39.0,
    pollster: 'Elon University Poll (Oct 20, 2026)',
    sampleSize: 'LV',
    moe: '±3.8%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-NC-SEN'
  },
  {
    id: 'bg-sen-ga',
    chamber: 'senate',
    state: 'Georgia',
    pollCloseWave: '7:00 PM EST',
    raceLabel: 'GA Senate',
    incumbentParty: 'DEM',
    demCandidate: 'Jon Ossoff (D)*',
    gopCandidate: 'Mike Collins (R)',
    demPollPct: 48.0,
    gopPollPct: 40.0,
    pollster: 'Atlanta Journal-Constitution (Oct 21, 2026)',
    sampleSize: 'LV',
    moe: '±3.1%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-GA-SEN'
  },
  {
    id: 'bg-sen-mi',
    chamber: 'senate',
    state: 'Michigan',
    pollCloseWave: '8:00 PM EST',
    raceLabel: 'MI Senate (Open)',
    incumbentParty: 'DEM',
    demCandidate: 'Abdul El-Sayed (D)',
    gopCandidate: 'Mike Rogers (R)',
    demPollPct: 50.0,
    gopPollPct: 48.0,
    pollster: 'Marist University Poll (Oct 21, 2026)',
    sampleSize: 'LV',
    moe: '±3.6%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-MI-SEN'
  },
  {
    id: 'bg-sen-me',
    chamber: 'senate',
    state: 'Maine',
    pollCloseWave: '8:00 PM EST',
    raceLabel: 'ME Senate',
    incumbentParty: 'GOP',
    demCandidate: 'Troy Jackson (D)',
    gopCandidate: 'Susan Collins (R)*',
    demPollPct: 49.0,
    gopPollPct: 47.0,
    pollster: 'Suffolk University Poll (Oct 14, 2026)',
    sampleSize: 'LV',
    moe: '±4.4%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-ME-SEN'
  },
  {
    id: 'bg-sen-ia',
    chamber: 'senate',
    state: 'Iowa',
    pollCloseWave: '9:00 PM EST',
    raceLabel: 'IA Senate (Open)',
    incumbentParty: 'GOP',
    demCandidate: 'Josh Turek (D)',
    gopCandidate: 'Ashley Hinson (R)',
    demPollPct: 46.0,
    gopPollPct: 44.0,
    pollster: 'Cook Political Report (Oct 21, 2026)',
    sampleSize: 'LV',
    moe: '±3.7%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-IA-SEN'
  },
  {
    id: 'bg-sen-tx',
    chamber: 'senate',
    state: 'Texas',
    pollCloseWave: '8:00 PM EST',
    raceLabel: 'TX Senate',
    incumbentParty: 'GOP',
    demCandidate: 'James Talarico (D)',
    gopCandidate: 'Ken Paxton (R)',
    demPollPct: 49.0,
    gopPollPct: 44.0,
    pollster: 'Cook Political Report (Oct 21, 2026)',
    sampleSize: 'LV',
    moe: '±3.5%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-TX-SEN'
  },
  {
    id: 'bg-sen-fl',
    chamber: 'senate',
    state: 'Florida',
    pollCloseWave: '8:00 PM EST',
    raceLabel: 'FL Senate Special',
    incumbentParty: 'GOP',
    demCandidate: 'Angie Nixon (D)',
    gopCandidate: 'Ashley Moody (R)*',
    demPollPct: 45.0,
    gopPollPct: 49.0,
    pollster: 'Univ. of North Florida (Oct 21, 2026)',
    sampleSize: 'LV',
    moe: '±3.4%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_GOP',
    civicRaceId: '2026-FL-SEN'
  },
  {
    id: 'bg-sen-nh',
    chamber: 'senate',
    state: 'New Hampshire',
    pollCloseWave: '8:00 PM EST',
    raceLabel: 'NH Senate (Open)',
    incumbentParty: 'DEM',
    demCandidate: 'Chris Pappas (D)',
    gopCandidate: 'John Sununu (R)',
    demPollPct: 51.0,
    gopPollPct: 44.0,
    pollster: 'St. Anselm College Poll (Oct 7, 2026)',
    sampleSize: 'LV',
    moe: '±2.9%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-NH-SEN'
  },
  {
    id: 'bg-sen-mn',
    chamber: 'senate',
    state: 'Minnesota',
    pollCloseWave: '9:00 PM EST',
    raceLabel: 'MN Senate (Open)',
    incumbentParty: 'DEM',
    demCandidate: 'Peggy Flanagan (D)',
    gopCandidate: 'Michele Tafoya (R)',
    demPollPct: 45.0,
    gopPollPct: 42.0,
    pollster: 'KSTP / SurveyUSA (Oct 15, 2026)',
    sampleSize: 'LV',
    moe: '±4.1%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-MN-SEN'
  },
  {
    id: 'bg-sen-ks',
    chamber: 'senate',
    state: 'Kansas',
    pollCloseWave: '9:00 PM EST',
    raceLabel: 'KS Senate',
    incumbentParty: 'GOP',
    demCandidate: 'Adam Hamilton (D)',
    gopCandidate: 'Roger Marshall (R)*',
    demPollPct: 46.0,
    gopPollPct: 47.0,
    pollster: 'NYT / Siena Poll (Oct 7, 2026)',
    sampleSize: 'LV',
    moe: '±4.0%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_GOP',
    civicRaceId: '2026-KS-SEN'
  },
  {
    id: 'bg-sen-ak',
    chamber: 'senate',
    state: 'Alaska',
    pollCloseWave: '12:00–1:00 AM EST',
    raceLabel: 'AK Senate',
    incumbentParty: 'GOP',
    demCandidate: 'Mary Peltola (D)',
    gopCandidate: 'Dan Sullivan (R)*',
    demPollPct: 50.0,
    gopPollPct: 43.0,
    pollster: 'NYT / Siena (50+ Voters, Oct 3, 2026)',
    sampleSize: 'LV',
    moe: '±4.5%',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-AK-SEN'
  },

  // U.S. HOUSE GENERIC CONGRESSIONAL BALLOT & STATE BENCHMARKS (OCTOBER 2026)
  {
    id: 'bg-hse-nat-marist',
    chamber: 'house',
    state: 'National',
    pollCloseWave: '6:00 PM EST',
    raceLabel: 'U.S. House Generic Ballot (Marist)',
    incumbentParty: 'GOP',
    demCandidate: 'House Democrats',
    gopCandidate: 'House Republicans',
    demPollPct: 52.0,
    gopPollPct: 44.0,
    pollster: 'NPR / PBS News / Marist (Oct 19–20, 2026)',
    sampleSize: 'LV',
    moe: '±3.8%',
    sourceUrl: 'https://maristpoll.marist.edu/polls/u-s-midterm-elections-october-2026/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-US-HOUSE-NAT'
  },
  {
    id: 'bg-hse-nat-silver',
    chamber: 'house',
    state: 'National',
    pollCloseWave: '6:00 PM EST',
    raceLabel: 'U.S. House Polling Average',
    incumbentParty: 'GOP',
    demCandidate: 'Democrats (Generic Ballot)',
    gopCandidate: 'Republicans (Generic Ballot)',
    demPollPct: 49.7,
    gopPollPct: 41.1,
    pollster: 'Silver Bulletin Average (Oct 21, 2026)',
    sampleSize: 'Agg',
    moe: '—',
    sourceUrl: 'https://www.forbes.com/sites/saradorn/2026/10/21/hottest-2026-midterm-races-democrats-lead-in-texas-ohio-michigan-iowa/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-US-HOUSE-AVG'
  },
  {
    id: 'bg-hse-ny-marist',
    chamber: 'house',
    state: 'New York',
    pollCloseWave: '9:00 PM EST',
    raceLabel: 'NY Congressional Ballot',
    incumbentParty: 'GOP',
    demCandidate: 'NY House Democrats',
    gopCandidate: 'NY House Republicans',
    demPollPct: 56.0,
    gopPollPct: 42.0,
    pollster: 'Marist Poll NY (Oct 22–25, 2026)',
    sampleSize: 'LV',
    moe: '±3.9%',
    sourceUrl: 'https://maristpoll.marist.edu/polls/the-midterm-elections-in-new-york-october-2026/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-NY-HOUSE'
  },
  {
    id: 'bg-hse-va-sn',
    chamber: 'house',
    state: 'Virginia',
    pollCloseWave: '7:00 PM EST',
    raceLabel: 'VA Congressional Ballot',
    incumbentParty: 'GOP',
    demCandidate: 'VA House Democrats',
    gopCandidate: 'VA House Republicans',
    demPollPct: 59.0,
    gopPollPct: 39.0,
    pollster: 'State Navigate VA Poll (Oct 20, 2026)',
    sampleSize: 'n=863 LV',
    moe: '±3.5%',
    sourceUrl: 'https://projects.statenavigate.com/interactives/va/recontact-poll-october-2026/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-VA-HOUSE'
  },

  // STATE GOVERNORS OCTOBER 2026 POLLS
  {
    id: 'bg-gov-ny',
    chamber: 'governors',
    state: 'New York',
    pollCloseWave: '9:00 PM EST',
    raceLabel: 'NY Governor',
    incumbentParty: 'DEM',
    demCandidate: 'Kathy Hochul (D)*',
    gopCandidate: 'Bruce Blakeman (R)',
    demPollPct: 53.0,
    gopPollPct: 42.0,
    pollster: 'Marist Poll NY (Oct 22–25, 2026)',
    sampleSize: 'LV',
    moe: '±3.9%',
    sourceUrl: 'https://maristpoll.marist.edu/polls/the-midterm-elections-in-new-york-october-2026/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-NY-GOV'
  },
  {
    id: 'bg-gov-ca',
    chamber: 'governors',
    state: 'California',
    pollCloseWave: '11:00 PM EST',
    raceLabel: 'CA Governor (Open)',
    incumbentParty: 'DEM',
    demCandidate: 'Xavier Becerra (D)',
    gopCandidate: 'Steve Hilton (R)',
    demPollPct: 60.0,
    gopPollPct: 33.0,
    pollster: 'Emerson College (Oct 17–19, 2026)',
    sampleSize: 'LV',
    moe: '±3.0%',
    sourceUrl: 'https://calmatters.org/politics/2026/10/california-governor-race-final-stretch/',
    demVotes: 0,
    gopVotes: 0,
    reportingPct: 0,
    status: 'POLL_DEM',
    civicRaceId: '2026-CA-GOV'
  }
];

// ==========================================
// INITIAL LIVE FEED PLACEHOLDER (ZERO VOTES BEFORE TUESDAY)
// ==========================================
const INITIAL_ELECTION_CONFIG = {
  electionTitle: "2026 U.S. Midterm General Elections",
  electionSubtitle: "Pre-Election Polling Tracker Active Until First Polls Close (Tue Nov 3, 6:00 PM EST) • 0 Votes Tabulated",
  totalRegisteredVoters: 0,
  totalPrecincts: 0
};

const INITIAL_CANDIDATES = [
  {
    id: 'cand-1',
    name: 'Sherrod Brown',
    party: 'Democratic Party (OH Senate Special)',
    shortParty: 'DEM',
    color: '#3B6E8C',
    incumbent: false,
    winner: false,
    earlyVotes: 0,
    electionDayVotes: 0,
    pollPct: 49.0
  },
  {
    id: 'cand-2',
    name: 'Jon Husted',
    party: 'Republican Party (OH Senate Special)',
    shortParty: 'GOP',
    color: '#B85446',
    incumbent: true,
    winner: false,
    earlyVotes: 0,
    electionDayVotes: 0,
    pollPct: 43.0
  }
];

const INITIAL_REGIONS = [];

const INITIAL_OPS_LOG = [
  {
    id: 'ops-1',
    title: 'Pre-Election Polling Tracker Active (0 Votes Tabulated)',
    category: 'Scheduler',
    time: 'Nov 1, 2026',
    status: 'completed',
    notes: 'All fake/simulated vote generators removed. Displaying published October 2026 polls until first polls close Tuesday, Nov 3 at 6:00 PM EST.'
  },
  {
    id: 'ops-2',
    title: 'First Poll Closing Cutover Armed (Nov 3, 2026 6:00 PM EST)',
    category: 'Automation',
    time: 'Scheduled',
    status: 'in-progress',
    notes: 'civicAPI 60-second (60000ms) auto-poller will activate automatically at 6:00 PM EST when first polls close in IN & KY.'
  },
  {
    id: 'ops-3',
    title: 'First Poll Closings (Indiana & Kentucky — 6:00 PM EST)',
    category: 'Milestone',
    time: 'Nov 3 • 18:00 EST',
    status: 'pending',
    notes: 'First Election Day ballot tabulations begin arriving after 6:00 PM EST on Tuesday, November 3, 2026.'
  }
];

// ==========================================
// HELPER: NORMALIZE CIVICAPI V2 PAYLOAD
// ==========================================
function normalizeCivicApiPayload(payload) {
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

function formatDurationMs(diffMs) {
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, formatted: '0d 00h 00m 00s' };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = n => String(n).padStart(2, '0');
  return {
    days,
    hours,
    minutes,
    seconds,
    formatted: `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
  };
}

export default function App() {
  // ==========================================
  // CORE STATE MANAGEMENT (ZERO FAKE VOTES)
  // ==========================================
  const [electionConfig, setElectionConfig] = useState(INITIAL_ELECTION_CONFIG);
  const [candidates, setCandidates] = useState(INITIAL_CANDIDATES);
  const [regions, setRegions] = useState(INITIAL_REGIONS);
  const [opsLog, setOpsLog] = useState(INITIAL_OPS_LOG);

  // ==========================================
  // DATE/TIME SCHEDULER & 60s AUTO-POLLER STATE
  // ==========================================
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [testTuesdayCutover, setTestTuesdayCutover] = useState(false);

  // Determine whether first polls have closed (Tue Nov 3, 2026 at 6:00 PM EST) or user simulated cutover
  const isElectionDayActive = nowMs >= FIRST_POLLS_CLOSE_TS || testTuesdayCutover;

  // 60-Second civicAPI Auto-Poller State (Strictly 60s / 60000ms)
  const POLL_INTERVAL_SECONDS = 60;
  const [isLivePolling, setIsLivePolling] = useState(false);
  const [secondsUntilNextPoll, setSecondsUntilNextPoll] = useState(POLL_INTERVAL_SECONDS);
  const [isFetchingApi, setIsFetchingApi] = useState(false);

  // ==========================================
  // MAJORITY TRACKER & POLLING EDITOR STATE
  // ==========================================
  const [majorityPerspective, setMajorityPerspective] = useState('DEM'); // 'DEM' | 'BALANCED' | 'GOP'
  const [selectedChamberFilter, setSelectedChamberFilter] = useState('ALL'); // 'ALL' | 'senate' | 'house' | 'governors'
  const [selectedClosingWave, setSelectedClosingWave] = useState('ALL');
  const [majorityBaselines, setMajorityBaselines] = useState(INITIAL_MAJORITY_BASELINES);
  const [battlegroundRaces, setBattlegroundRaces] = useState(INITIAL_BATTLEGROUND_RACES);
  const [isBaselineModalOpen, setIsBaselineModalOpen] = useState(false);
  const [isPollEditorOpen, setIsPollEditorOpen] = useState(false);

  // ==========================================
  // CIVICAPI CONNECTOR & INSPECTOR STATE
  // ==========================================
  const [civicRaceId, setCivicRaceId] = useState('2026-OH-SEN');
  const [useCustomUrl, setUseCustomUrl] = useState(false);
  const [customEndpointUrl, setCustomEndpointUrl] = useState('');
  const [liveOfficeLabel, setLiveOfficeLabel] = useState('Ohio U.S. Senate Special (2026-OH-SEN)');
  const [dataSourceMode, setDataSourceMode] = useState('pre_election_polls');
  const [isConnectorModalOpen, setIsConnectorModalOpen] = useState(false);
  const [connectorTab, setConnectorTab] = useState('civicapi');

  const [lastApiSync, setLastApiSync] = useState({
    status: 'Standby (Awaiting 6:00 PM EST First Poll Close or Manual Poll)',
    timestamp: null,
    httpCode: null,
    latencyMs: null,
    error: null,
    rawJson: JSON.stringify(EMPTY_CIVICAPI_V2_TEMPLATE, null, 2)
  });

  // Table & Log UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'reportingPct', direction: 'desc' });
  const [newLogText, setNewLogText] = useState('');

  // New Poll Entry Form State
  const [newPollRace, setNewPollRace] = useState({
    chamber: 'senate',
    state: '',
    raceLabel: '',
    incumbentParty: 'GOP',
    demCandidate: '',
    gopCandidate: '',
    demPollPct: '',
    gopPollPct: '',
    pollster: '',
    sampleSize: 'LV',
    moe: '±3.5%',
    civicRaceId: ''
  });

  const activeEndpointUrl = useMemo(() => {
    if (useCustomUrl && customEndpointUrl.trim()) {
      return customEndpointUrl.trim();
    }
    return `https://civicapi.org/api/v2/race/${encodeURIComponent(civicRaceId.trim() || '2026-OH-SEN')}`;
  }, [useCustomUrl, customEndpointUrl, civicRaceId]);

  // ==========================================
  // FETCH FROM CIVICAPI (ZERO FAKE DATA FALLBACK)
  // ==========================================
  const fetchFromCivicApi = useCallback(
    async (overrideUrl) => {
      const targetUrl = overrideUrl || activeEndpointUrl;
      setIsFetchingApi(true);
      const startMs = performance.now();

      try {
        const response = await fetch(targetUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' }
        });
        const latency = Math.round(performance.now() - startMs);
        const timeStr = new Date().toLocaleTimeString();

        if (!response.ok) {
          setLastApiSync(prev => ({
            ...prev,
            status: `HTTP ${response.status} (No Active Return Published Yet — Retaining 0 Votes)`,
            timestamp: timeStr,
            httpCode: response.status,
            latencyMs: latency,
            error: `Endpoint ${targetUrl} returned HTTP ${response.status}. Retaining verified pre-election polls with 0 votes tabulated.`
          }));
          return;
        }

        const jsonData = await response.json();
        const normalized = normalizeCivicApiPayload(jsonData);

        if (normalized) {
          setCandidates(normalized.candidates);
          setRegions(normalized.regions);
          setLiveOfficeLabel(normalized.officeLabel);
          setElectionConfig(prev => ({
            ...prev,
            electionTitle: normalized.electionTitle,
            totalPrecincts: normalized.totalPrecincts,
            totalRegisteredVoters: normalized.registeredVoters
          }));
          setDataSourceMode('live_civicapi');
          setLastApiSync({
            status: 'Live civicAPI v2 Payload Applied',
            timestamp: timeStr,
            httpCode: response.status,
            latencyMs: latency,
            error: null,
            rawJson: JSON.stringify(jsonData, null, 2)
          });
        } else {
          setLastApiSync(prev => ({
            ...prev,
            status: 'Connected (Awaiting Candidate Array in Feed — Retaining 0 Votes)',
            timestamp: timeStr,
            httpCode: response.status,
            latencyMs: latency,
            error: 'JSON response received, but no candidate vote array was present yet. Retaining 0 vote counts.',
            rawJson: JSON.stringify(jsonData, null, 2)
          }));
        }
      } catch (err) {
        const latency = Math.round(performance.now() - startMs);
        const timeStr = new Date().toLocaleTimeString();
        setLastApiSync(prev => ({
          ...prev,
          status: 'Awaiting Live Election Night Feed (0 Votes Cast)',
          timestamp: timeStr,
          httpCode: 'CORS / Offline',
          latencyMs: latency,
          error: `Could not reach ${targetUrl} (${err.message || 'Network/CORS'}). Retaining pre-election polls and 0 vote counts.`
        }));
      } finally {
        setIsFetchingApi(false);
      }
    },
    [activeEndpointUrl]
  );

  // ==========================================
  // 1-SECOND SYSTEM CLOCK & AUTOMATIC FIRST POLL CLOSE CUTOVER (6:00 PM EST)
  // ==========================================
  useEffect(() => {
    const clockTimer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      // Automatically arm the 60-second civicAPI auto-poller when first polls close (6:00 PM EST)
      if (current >= FIRST_POLLS_CLOSE_TS && !isLivePolling) {
        setIsLivePolling(true);
      }
    }, 1000);

    return () => clearInterval(clockTimer);
  }, [isLivePolling]);

  // ==========================================
  // 60-SECOND (60000ms) CIVICAPI AUTO-POLLER LOOP
  // ==========================================
  useEffect(() => {
    if (!isLivePolling) return;

    const countdownInterval = setInterval(() => {
      setSecondsUntilNextPoll(prev => {
        if (prev <= 1) {
          fetchFromCivicApi();
          return POLL_INTERVAL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, [isLivePolling, fetchFromCivicApi]);

  // When user toggles "Simulate 6:00 PM EST First Poll Close", automatically enable the 60-second poller
  const handleToggleTuesdayCutover = () => {
    const nextState = !testTuesdayCutover;
    setTestTuesdayCutover(nextState);
    if (nextState) {
      setIsLivePolling(true);
      setSecondsUntilNextPoll(POLL_INTERVAL_SECONDS);
      fetchFromCivicApi();
    } else if (Date.now() < FIRST_POLLS_CLOSE_TS) {
      setIsLivePolling(false);
      setDataSourceMode('pre_election_polls');
      setSecondsUntilNextPoll(POLL_INTERVAL_SECONDS);
    }
  };

  // ==========================================
  // COUNTDOWN METRICS
  // ==========================================
  const countdownMetrics = useMemo(() => {
    const toElectionDay = formatDurationMs(ELECTION_DAY_START_MS - nowMs);
    const toFirstPollClose = formatDurationMs(FIRST_POLLS_CLOSE_TS - nowMs);
    return { toElectionDay, toFirstPollClose };
  }, [nowMs]);

  // ==========================================
  // CHAMBER & GUBERNATORIAL MAJORITY METRICS
  // ==========================================
  const chamberTrackerMetrics = useMemo(() => {
    const computeChamber = (chamberKey) => {
      const base = majorityBaselines[chamberKey];
      const races = battlegroundRaces.filter(
        r => r.chamber === chamberKey && r.state !== 'National'
      );

      let demLeadingPolls = 0;
      let gopLeadingPolls = 0;
      let pureTossUps = 0;

      races.forEach(r => {
        if (r.demPollPct > r.gopPollPct) demLeadingPolls += 1;
        else if (r.gopPollPct > r.demPollPct) gopLeadingPolls += 1;
        else pureTossUps += 1;
      });

      const demConfirmed = base.demHoldovers;
      const gopConfirmed = base.gopHoldovers;

      const demProjectedWithPolls = Math.min(base.totalSeats, demConfirmed + demLeadingPolls);
      const gopProjectedWithPolls = Math.min(base.totalSeats, gopConfirmed + gopLeadingPolls);

      const demNetChange = demProjectedWithPolls - base.demPreElectionTotal;
      const gopNetChange = gopProjectedWithPolls - base.gopPreElectionTotal;

      const demNeededIfPollsHold = Math.max(0, base.demMajorityTarget - demProjectedWithPolls);
      const gopNeededIfPollsHold = Math.max(0, base.gopMajorityTarget - gopProjectedWithPolls);

      return {
        ...base,
        chamberKey,
        demConfirmed,
        gopConfirmed,
        demLeadingPolls,
        gopLeadingPolls,
        pureTossUps,
        demProjectedWithPolls,
        gopProjectedWithPolls,
        demNetChange,
        gopNetChange,
        demNeededIfPollsHold,
        gopNeededIfPollsHold,
        demOnTrackWithPolls: demProjectedWithPolls >= base.demMajorityTarget,
        gopOnTrackWithPolls: gopProjectedWithPolls >= base.gopMajorityTarget
      };
    };

    return {
      senate: computeChamber('senate'),
      house: computeChamber('house'),
      governors: computeChamber('governors')
    };
  }, [majorityBaselines, battlegroundRaces]);

  // Filtered battleground polls
  const filteredBattlegrounds = useMemo(() => {
    return battlegroundRaces.filter(r => {
      const matchesChamber =
        selectedChamberFilter === 'ALL' ? true : r.chamber === selectedChamberFilter;
      const matchesWave =
        selectedClosingWave === 'ALL' ? true : r.pollCloseWave === selectedClosingWave;
      return matchesChamber && matchesWave;
    });
  }, [battlegroundRaces, selectedChamberFilter, selectedClosingWave]);

  // ==========================================
  // CANDIDATE & KPI CALCULATIONS (0 VOTES UNTIL RETURNS ARRIVE)
  // ==========================================
  const kpiMetrics = useMemo(() => {
    const totalEarlyVotes = candidates.reduce((acc, c) => acc + (c.earlyVotes || 0), 0);
    const totalElectionDayVotes = candidates.reduce((acc, c) => acc + (c.electionDayVotes || 0), 0);
    const totalBallotsCast = totalEarlyVotes + totalElectionDayVotes;

    const precinctsReporting = regions.reduce((acc, r) => acc + (r.precinctsReporting || 0), 0);
    const precinctsTotal =
      electionConfig.totalPrecincts ||
      regions.reduce((acc, r) => acc + (r.precinctsTotal || 0), 0);

    const reportingPct =
      precinctsTotal > 0 ? ((precinctsReporting / precinctsTotal) * 100).toFixed(1) : '0.0';

    const earlySharePct =
      totalBallotsCast > 0 ? ((totalEarlyVotes / totalBallotsCast) * 100).toFixed(1) : '0.0';
    const dayOfSharePct =
      totalBallotsCast > 0 ? ((totalElectionDayVotes / totalBallotsCast) * 100).toFixed(1) : '0.0';

    return {
      totalEarlyVotes,
      totalElectionDayVotes,
      totalBallotsCast,
      precinctsReporting,
      precinctsTotal,
      reportingPct,
      earlySharePct,
      dayOfSharePct
    };
  }, [candidates, regions, electionConfig]);

  const rankedCandidates = useMemo(() => {
    const total = kpiMetrics.totalBallotsCast;
    return [...candidates]
      .map(c => {
        const totalVotes = (c.earlyVotes || 0) + (c.electionDayVotes || 0);
        const pct = total > 0 ? (totalVotes / total) * 100 : 0;
        return { ...c, totalVotes, pct };
      })
      .sort((a, b) => {
        if (b.totalVotes !== a.totalVotes) return b.totalVotes - a.totalVotes;
        return (b.pollPct || 0) - (a.pollPct || 0);
      });
  }, [candidates, kpiMetrics.totalBallotsCast]);

  const processedRegions = useMemo(() => {
    const filtered = regions.filter(r =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return [...filtered].sort((a, b) => {
      const dir = sortConfig.direction === 'asc' ? 1 : -1;
      if (sortConfig.key === 'reportingPct') return (a.reportingPct - b.reportingPct) * dir;
      if (sortConfig.key === 'totalVotes') return (a.totalVotes - b.totalVotes) * dir;
      return 0;
    });
  }, [regions, searchQuery, sortConfig]);

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  // ==========================================
  // HANDLERS FOR POLL EDITOR, RAW JSON & CSV IMPORT
  // ==========================================
  const handleUpdateRacePoll = (raceId, field, value) => {
    setBattlegroundRaces(prev =>
      prev.map(r => {
        if (r.id !== raceId) return r;
        const updated = {
          ...r,
          [field]: field === 'pollster' ? value : parseFloat(value) || 0
        };
        return updated;
      })
    );
  };

  const handleAddPollContest = (e) => {
    e.preventDefault();
    if (!newPollRace.raceLabel.trim() || !newPollRace.demCandidate.trim() || !newPollRace.gopCandidate.trim()) {
      return;
    }
    const demP = parseFloat(newPollRace.demPollPct) || 0;
    const gopP = parseFloat(newPollRace.gopPollPct) || 0;
    const added = {
      id: `bg-custom-${Date.now()}`,
      chamber: newPollRace.chamber,
      state: newPollRace.state.trim() || 'State',
      pollCloseWave: '8:00 PM EST',
      raceLabel: newPollRace.raceLabel.trim(),
      incumbentParty: newPollRace.incumbentParty,
      demCandidate: newPollRace.demCandidate.trim(),
      gopCandidate: newPollRace.gopCandidate.trim(),
      demPollPct: demP,
      gopPollPct: gopP,
      pollster: newPollRace.pollster.trim() || 'User Verified Poll',
      sampleSize: newPollRace.sampleSize.trim() || 'LV',
      moe: newPollRace.moe.trim() || '±3.5%',
      sourceUrl: '',
      demVotes: 0,
      gopVotes: 0,
      reportingPct: 0,
      status: demP > gopP ? 'POLL_DEM' : gopP > demP ? 'POLL_GOP' : 'POLL_TIED',
      civicRaceId: newPollRace.civicRaceId.trim() || `2026-CUSTOM-${Date.now()}`
    };
    setBattlegroundRaces(prev => [added, ...prev]);
    setNewPollRace({
      chamber: 'senate',
      state: '',
      raceLabel: '',
      incumbentParty: 'GOP',
      demCandidate: '',
      gopCandidate: '',
      demPollPct: '',
      gopPollPct: '',
      pollster: '',
      sampleSize: 'LV',
      moe: '±3.5%',
      civicRaceId: ''
    });
  };

  const handleApplyRawJsonPayload = (rawText, sourceLabel = 'Manual Inspector') => {
    try {
      const parsed = JSON.parse(rawText);
      const normalized = normalizeCivicApiPayload(parsed);
      if (normalized) {
        setCandidates(normalized.candidates);
        setRegions(normalized.regions);
        setLiveOfficeLabel(normalized.officeLabel);
        setLastApiSync(prev => ({
          ...prev,
          status: `Applied JSON (${sourceLabel})`,
          timestamp: new Date().toLocaleTimeString(),
          error: null
        }));
      }
    } catch (err) {
      setLastApiSync(prev => ({
        ...prev,
        error: `Invalid JSON: ${err.message}`
      }));
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = event => {
      const content = String(event.target?.result || '');
      if (file.name.endsWith('.json')) {
        handleApplyRawJsonPayload(content, file.name);
      } else {
        const lines = content.split(/\r?\n/).filter(Boolean);
        if (lines.length > 1) {
          const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
          const parsedCandidates = lines.slice(1).map((line, idx) => {
            const cols = line.split(',').map(c => c.trim());
            const row = {};
            headers.forEach((h, i) => {
              row[h] = cols[i];
            });
            return {
              name: row.name || row.candidate || `Candidate ${idx + 1}`,
              party: row.party || 'Independent',
              poll_pct: Number(row.poll_pct || row.poll || 0),
              votes: Number(row.votes || 0)
            };
          });
          handleApplyRawJsonPayload(
            JSON.stringify({
              election_name: file.name,
              office: file.name,
              candidates: parsedCandidates
            }),
            file.name
          );
        }
      }
    };
    reader.readAsText(file);
  };

  const handleAddOpsNote = (e) => {
    e.preventDefault();
    if (!newLogText.trim()) return;
    setOpsLog(prev => [
      {
        id: `ops-${Date.now()}`,
        title: newLogText.trim(),
        category: 'Operator Note',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'in-progress',
        notes: 'Logged by Election Command Center operator.'
      },
      ...prev
    ]);
    setNewLogText('');
  };

  const toggleOpsStatus = (id) => {
    setOpsLog(prev =>
      prev.map(item => {
        if (item.id !== id) return item;
        const nextStatus =
          item.status === 'pending'
            ? 'in-progress'
            : item.status === 'in-progress'
            ? 'completed'
            : 'pending';
        return { ...item, status: nextStatus };
      })
    );
  };

  // Ring progress calculation for the 60s auto-poller
  const ringCircumference = 2 * Math.PI * 14;
  const ringStrokeDashoffset =
    ringCircumference - ((POLL_INTERVAL_SECONDS - secondsUntilNextPoll) / POLL_INTERVAL_SECONDS) * ringCircumference;

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#2C2523] font-sans selection:bg-[#3B6E8C] selection:text-white">
      {/* ==========================================
          TOP SCHEDULER & MODE STATUS BANNER (WARM SANDSTONE)
      ========================================== */}
      <div className="bg-[#EAE0D5] border-b border-[#D8CBB8] px-4 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            {isElectionDayActive || isLivePolling ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold bg-[#E4EFE7] text-[#3B6E52] border border-[#B5D1BF]">
                <Wifi className="w-3.5 h-3.5 animate-pulse" />
                FIRST POLLS CLOSED (6:00 PM EST) • 60s CIVICAPI AUTO-POLLER ACTIVE
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold bg-[#E3EEF4] text-[#3B6E8C] border border-[#B8D2E0]">
                <Calendar className="w-3.5 h-3.5" />
                PRE-ELECTION POLLS MODE (UNTIL FIRST POLLS CLOSE TUE NOV 3 AT 6:00 PM EST)
              </span>
            )}
            <span className="text-[#5C5046] hidden md:inline">
              {isElectionDayActive || isLivePolling
                ? `Auto-polling ${activeEndpointUrl} every 60 seconds (next fetch in ${secondsUntilNextPoll}s).`
                : `Zero fake vote tallies. Showing October 2026 polls until first polls close Tuesday, Nov 3 at 6:00 PM EST (${countdownMetrics.toFirstPollClose.formatted} remaining).`}
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono">
            <button
              onClick={handleToggleTuesdayCutover}
              className={`px-2.5 py-0.5 rounded border text-[11px] font-semibold cursor-pointer transition-all ${
                testTuesdayCutover
                  ? 'bg-[#F5E8D3] text-[#8C5E24] border-[#DBC098]'
                  : 'bg-[#FAF6F0] text-[#5C5046] border-[#D8CBB8] hover:bg-[#EFE6D8]'
              }`}
            >
              {testTuesdayCutover
                ? '✓ Simulating 6:00 PM EST Poll Close'
                : 'Simulate 6:00 PM EST First Poll Close'}
            </button>
            <button
              onClick={() => setIsConnectorModalOpen(true)}
              className="text-[#3B6E8C] hover:text-[#2A526B] underline cursor-pointer font-semibold"
            >
              civicAPI (60s) Settings
            </button>
          </div>
        </div>
      </div>

      {/* ==========================================
          MAIN COMMAND CENTER HEADER (WARM PARCHMENT)
      ========================================== */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#FAF6F0]/95 border-b border-[#D8CBB8] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Title & Subtitle */}
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-xl bg-[#EAE0D5] border border-[#D8CBB8] text-[#5C5046] shadow-xs">
                <Vote className="w-7 h-7" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#2C2523]">
                    2026 Election Day & Majority Command Center
                  </h1>
                  <span
                    className={`text-xs font-mono uppercase tracking-wider px-2.5 py-0.5 rounded border ${
                      isLivePolling
                        ? 'bg-[#E4EFE7] text-[#3B6E52] border-[#B5D1BF]'
                        : 'bg-[#E3EEF4] text-[#3B6E8C] border-[#B8D2E0]'
                    }`}
                  >
                    {isLivePolling ? 'civicAPI 60s Auto-Poller ON' : 'Pre-Election Polls (0 Votes Cast)'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#5C5046] mt-0.5">
                  {electionConfig.electionTitle} • {electionConfig.electionSubtitle}
                </p>
              </div>
            </div>

            {/* Live System Clock, Countdown & 60s Auto-Poller Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Countdown to First Poll Close (6:00 PM EST) */}
              <div className="flex items-center gap-2 bg-[#EAE0D5]/80 border border-[#D8CBB8] px-3 py-2 rounded-lg text-xs font-mono">
                <Clock className="w-4 h-4 text-[#8C6D4F] shrink-0" />
                <div>
                  <div className="text-[10px] uppercase text-[#8A7B6E] leading-none">
                    Countdown to First Poll Close (6PM EST)
                  </div>
                  <div className="text-[#2C2523] font-bold text-sm mt-0.5">
                    {testTuesdayCutover ? '0d 00h 00m 00s (OPEN)' : countdownMetrics.toFirstPollClose.formatted}
                  </div>
                </div>
              </div>

              {/* 60-Second Visual Countdown Ring + Force Live Polling Toggle */}
              <div className="flex items-center gap-2 bg-[#EAE0D5]/80 border border-[#D8CBB8] px-3 py-1.5 rounded-lg">
                <div className="relative w-8 h-8 flex items-center justify-center">
                  <svg className="w-8 h-8 -rotate-90" viewBox="0 0 36 36">
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="transparent"
                      stroke="#D8CBB8"
                      strokeWidth="3"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="transparent"
                      stroke={isLivePolling ? '#4F8066' : '#8A7B6E'}
                      strokeWidth="3"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={isLivePolling ? ringStrokeDashoffset : ringCircumference}
                      className="transition-all duration-1000 ease-linear"
                    />
                  </svg>
                  <span className="absolute text-[10px] font-mono font-bold text-[#2C2523]">
                    {secondsUntilNextPoll}s
                  </span>
                </div>
                <div className="text-xs">
                  <div className="text-[10px] font-mono uppercase text-[#8A7B6E] leading-none">
                    civicAPI Interval
                  </div>
                  <div className="font-mono font-semibold text-[#5C5046]">
                    60s (60000ms)
                  </div>
                </div>
              </div>

              {/* Force Live Polling Now / Toggle 60s Auto-Poller */}
              <button
                onClick={() => {
                  const next = !isLivePolling;
                  setIsLivePolling(next);
                  setSecondsUntilNextPoll(POLL_INTERVAL_SECONDS);
                  if (next) fetchFromCivicApi();
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold border transition-all cursor-pointer shadow-xs ${
                  isLivePolling
                    ? 'bg-[#4F8066] hover:bg-[#416B54] text-white border-[#3B6E52]'
                    : 'bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#2C2523] border-[#C9BAA6]'
                }`}
              >
                <Radio className={`w-4 h-4 ${isLivePolling ? 'animate-spin' : ''}`} />
                {isLivePolling ? `60s Poller ON (${secondsUntilNextPoll}s)` : 'Force Live Polling Now (60s)'}
              </button>

              {/* Edit Pre-Election Polls Modal Button */}
              <button
                onClick={() => setIsPollEditorOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium bg-[#E3EEF4] hover:bg-[#D3E4EE] text-[#2B546E] border border-[#B8D2E0] transition-all cursor-pointer"
              >
                <Sliders className="w-4 h-4" />
                <span>Manage Polls</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ==========================================
          MAIN DASHBOARD BODY
      ========================================== */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">

        {/* AUTOMATIC FIRST POLL CLOSE SCHEDULER & CIVICAPI 60-SECOND CONTROL BAR */}
        <section className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div
              className={`p-2.5 rounded-xl border ${
                isLivePolling
                  ? 'bg-[#E4EFE7] border-[#B5D1BF] text-[#3B6E52]'
                  : 'bg-[#E3EEF4] border-[#B8D2E0] text-[#3B6E8C]'
              }`}
            >
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#2C2523]">
                  {isElectionDayActive
                    ? 'First Polls Closed (6:00 PM EST Cutover Active) — 60-Second civicAPI Auto-Poller Running'
                    : 'Automatic Cutover Armed for First Poll Closings: Tuesday, Nov 3, 2026 at 6:00 PM EST'}
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#EAE0D5] text-[#5C5046] border border-[#D8CBB8]">
                  {activeEndpointUrl}
                </span>
                {lastApiSync.timestamp && (
                  <span className="text-[11px] font-mono text-[#8A7B6E]">
                    Last HTTP check: {lastApiSync.timestamp} ({lastApiSync.latencyMs}ms)
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C5046] mt-0.5">
                Until the first polls close in Indiana and Kentucky on <strong>Tuesday, November 3, 2026 at 6:00 PM EST</strong>, all live vote tallies remain strictly at <strong>0 Votes Cast (0.0% Reporting)</strong> and the dashboard displays published October 2026 polls. At 6:00 PM EST, the 60-second poller queries{' '}
                <a
                  href="https://civicapi.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#3B6E8C] hover:underline font-semibold"
                >
                  civicapi.org
                </a>{' '}
                every 60s.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Race ID Selector */}
            <div className="flex items-center bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-1.5 text-xs">
              <span className="text-[#8A7B6E] font-mono mr-1.5">civicAPI Race ID:</span>
              <input
                type="text"
                value={civicRaceId}
                onChange={e => {
                  setCivicRaceId(e.target.value);
                  setUseCustomUrl(false);
                }}
                placeholder="2026-OH-SEN"
                className="bg-transparent text-[#2C2523] font-mono font-semibold w-28 outline-none"
              />
            </div>

            {/* Poll Now Button */}
            <button
              onClick={() => {
                setSecondsUntilNextPoll(POLL_INTERVAL_SECONDS);
                fetchFromCivicApi();
              }}
              disabled={isFetchingApi}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#3B6E8C] hover:bg-[#2E5973] text-white transition-all cursor-pointer shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetchingApi ? 'animate-spin' : ''}`} />
              Poll civicAPI Now
            </button>

            {/* Open Full Inspector / CSV Importer */}
            <button
              onClick={() => setIsConnectorModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#2C2523] border border-[#D8CBB8] transition-all cursor-pointer"
            >
              <Code className="w-3.5 h-3.5" />
              API Inspector / CSV Import
            </button>
          </div>
        </section>

        {/* ==========================================
            1. CHAMBER & GUBERNATORIAL MAJORITY TRACKER (PRE-ELECTION POLLS -> 6PM EST LIVE)
        ========================================== */}
        <section
          aria-label="Chamber and Gubernatorial Majority Tracker"
          className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl shadow-sm overflow-hidden"
        >
          {/* Header Bar with Perspective Switcher & Baseline Editor Trigger */}
          <div className="px-6 py-4 bg-[#EAE0D5]/70 border-b border-[#D8CBB8] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-[#E3EEF4] border border-[#B8D2E0] text-[#3B6E8C] shrink-0 mt-0.5">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-[#2C2523]">
                    U.S. Senate, U.S. House & Governors — Path to Majority Tracker
                  </h2>
                  <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-[#E3EEF4] text-[#3B6E8C] border border-[#B8D2E0]">
                    {isElectionDayActive ? 'LIVE 6:00 PM+ EST RETURNS MODE' : 'OCTOBER 2026 PRE-ELECTION POLLING PROJECTIONS'}
                  </span>
                </div>
                <p className="text-xs text-[#5C5046] mt-0.5">
                  Tracking progress toward Democratic majorities in the U.S. Senate (51 seats; currently 53 R – 47 D), U.S. House (218 seats; +3 net D districts needed), and State Governorships (26 states) alongside symmetric Republican tallies.
                </p>
              </div>
            </div>

            {/* Perspective Toggle & Baseline Holdover Editor Button */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-[#F5EFE6] p-1 rounded-xl border border-[#D8CBB8] text-xs font-semibold">
                <button
                  onClick={() => setMajorityPerspective('DEM')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    majorityPerspective === 'DEM'
                      ? 'bg-[#3B6E8C] text-white shadow-xs'
                      : 'text-[#5C5046] hover:text-[#2C2523]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#B8D2E0]" />
                  Path to Dem Majority
                </button>
                <button
                  onClick={() => setMajorityPerspective('BALANCED')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    majorityPerspective === 'BALANCED'
                      ? 'bg-[#7A6A58] text-white shadow-xs'
                      : 'text-[#5C5046] hover:text-[#2C2523]'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  Balanced Split View
                </button>
                <button
                  onClick={() => setMajorityPerspective('GOP')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    majorityPerspective === 'GOP'
                      ? 'bg-[#B85446] text-white shadow-xs'
                      : 'text-[#5C5046] hover:text-[#2C2523]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#E2BEB9]" />
                  Path to GOP Majority
                </button>
              </div>

              <button
                onClick={() => setIsBaselineModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#2C2523] border border-[#D8CBB8] transition-all cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-[#5C5046]" />
                Edit Safe/Holdover Seats
              </button>
            </div>
          </div>

          {/* 3-COLUMN MAJORITY CARDS: SENATE, HOUSE, GOVERNORS */}
          <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {[
              chamberTrackerMetrics.senate,
              chamberTrackerMetrics.house,
              chamberTrackerMetrics.governors
            ].map(chamber => {
              const isSelected = selectedChamberFilter === chamber.chamberKey;
              const demConfirmedPct = (chamber.demConfirmed / chamber.totalSeats) * 100;
              const demLeadingPct = (chamber.demLeadingPolls / chamber.totalSeats) * 100;
              const gopConfirmedPct = (chamber.gopConfirmed / chamber.totalSeats) * 100;
              const gopLeadingPct = (chamber.gopLeadingPolls / chamber.totalSeats) * 100;
              const tossUpPct = Math.max(
                0,
                100 - demConfirmedPct - demLeadingPct - gopConfirmedPct - gopLeadingPct
              );

              const focusIsDem = majorityPerspective === 'DEM';
              const focusIsGop = majorityPerspective === 'GOP';

              return (
                <div
                  key={chamber.chamberKey}
                  onClick={() =>
                    setSelectedChamberFilter(prev =>
                      prev === chamber.chamberKey ? 'ALL' : chamber.chamberKey
                    )
                  }
                  className={`rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#FDFBF7] border-[#3B6E8C] ring-2 ring-[#3B6E8C]/25 shadow-md'
                      : 'bg-[#F5EFE6]/70 border-[#D8CBB8] hover:border-[#C2B29B]'
                  }`}
                >
                  <div>
                    {/* Top Row: Chamber Title & Poll-Based Net Change */}
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#2C2523]">
                            {chamber.name}
                          </h3>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#EAE0D5] text-[#5C5046] border border-[#D8CBB8]">
                            {chamber.totalSeats} Total
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8A7B6E] mt-0.5">
                          {chamber.chamberKey === 'senate'
                            ? '51 for Dem Majority • 50 for GOP Majority'
                            : `${chamber.demMajorityTarget} Seats Required for Majority`}
                        </p>
                      </div>

                      <div className="text-right">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono font-bold px-2.5 py-1 rounded-full border ${
                            focusIsGop
                              ? chamber.gopNetChange >= 0
                                ? 'bg-[#F6E6E4] text-[#9E3F32] border-[#E2BEB9]'
                                : 'bg-[#EAE0D5] text-[#5C5046] border-[#D8CBB8]'
                              : chamber.demNetChange >= 0
                              ? 'bg-[#E3EEF4] text-[#2B546E] border-[#B8D2E0]'
                              : 'bg-[#EAE0D5] text-[#5C5046] border-[#D8CBB8]'
                          }`}
                        >
                          {focusIsGop ? (
                            <>
                              Poll Net: {chamber.gopNetChange >= 0 ? `+${chamber.gopNetChange}` : chamber.gopNetChange} GOP
                            </>
                          ) : (
                            <>
                              Poll Net: {chamber.demNetChange >= 0 ? `+${chamber.demNetChange}` : chamber.demNetChange} DEM
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Symmetric Big Numbers: DEM vs GOP (Baseline + Poll Leads) */}
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {/* Democratic Side */}
                      <div
                        className={`p-3 rounded-xl border ${
                          focusIsDem
                            ? 'bg-[#E3EEF4]/75 border-[#9CC0D6]'
                            : 'bg-[#FAF6F0] border-[#D8CBB8]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#2B546E] flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#3B6E8C]" />
                            DEMOCRATS
                          </span>
                          <span className="text-[10px] font-mono text-[#3B6E8C]">
                            Target: {chamber.demMajorityTarget}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between">
                          <span className="text-3xl font-extrabold font-mono text-[#2C2523]">
                            {chamber.demProjectedWithPolls}
                          </span>
                          <span className="text-[11px] font-mono text-[#3B6E8C]">
                            ({chamber.demConfirmed} base + {chamber.demLeadingPolls} poll)
                          </span>
                        </div>
                        <div className="mt-1.5 text-[11px] font-mono text-[#5C5046] flex items-center justify-between">
                          <span>Current: {chamber.demPreElectionTotal}</span>
                          <span className="text-[#2B546E] font-semibold">
                            {chamber.demNeededIfPollsHold === 0
                              ? 'Leads >= Majority'
                              : `Need ${chamber.demNeededIfPollsHold} more`}
                          </span>
                        </div>
                      </div>

                      {/* Republican Side */}
                      <div
                        className={`p-3 rounded-xl border ${
                          focusIsGop
                            ? 'bg-[#F6E6E4]/80 border-[#DBA9A2]'
                            : 'bg-[#FAF6F0] border-[#D8CBB8]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#9E3F32] flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#B85446]" />
                            REPUBLICANS
                          </span>
                          <span className="text-[10px] font-mono text-[#B85446]">
                            Target: {chamber.gopMajorityTarget}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between">
                          <span className="text-3xl font-extrabold font-mono text-[#2C2523]">
                            {chamber.gopProjectedWithPolls}
                          </span>
                          <span className="text-[11px] font-mono text-[#9E3F32]">
                            ({chamber.gopConfirmed} base + {chamber.gopLeadingPolls} poll)
                          </span>
                        </div>
                        <div className="mt-1.5 text-[11px] font-mono text-[#5C5046] flex items-center justify-between">
                          <span>Current: {chamber.gopPreElectionTotal}</span>
                          <span className="text-[#9E3F32] font-semibold">
                            {chamber.gopNeededIfPollsHold === 0
                              ? 'Leads >= Majority'
                              : `Need ${chamber.gopNeededIfPollsHold} more`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Two-Sided Tug-of-War Progress Bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#5C5046] mb-1">
                        <span className="text-[#2B546E] font-semibold">
                          DEM {chamber.demConfirmed} Base ({chamber.demProjectedWithPolls} w/ Polls)
                        </span>
                        <span className="text-[#2C2523] font-bold">
                          ▼ {chamber.demMajorityTarget} Majority
                        </span>
                        <span className="text-[#9E3F32] font-semibold">
                          GOP {chamber.gopConfirmed} Base ({chamber.gopProjectedWithPolls} w/ Polls)
                        </span>
                      </div>

                      <div className="w-full h-6 bg-[#EAE0D5] rounded-lg overflow-hidden flex border border-[#C9BAA6] relative">
                        <div
                          style={{ width: `${demConfirmedPct}%` }}
                          className="h-full bg-[#3B6E8C] transition-all duration-500 flex items-center justify-center text-[10px] font-mono font-bold text-white"
                          title={`Dem Safe/Holdover Base: ${chamber.demConfirmed}`}
                        >
                          {chamber.demConfirmed > 4 ? chamber.demConfirmed : ''}
                        </div>

                        <div
                          style={{ width: `${demLeadingPct}%` }}
                          className="h-full bg-[#7FA7BE] border-r border-[#3B6E8C]/40 transition-all duration-500 flex items-center justify-center text-[10px] font-mono font-bold text-[#1D3B4D]"
                          title={`Dem Leading in Polls: ${chamber.demLeadingPolls}`}
                        >
                          {chamber.demLeadingPolls > 0 ? `+${chamber.demLeadingPolls}` : ''}
                        </div>

                        {tossUpPct > 0 && (
                          <div
                            style={{ width: `${tossUpPct}%` }}
                            className="h-full bg-[#DFD3C3] text-[#5C5046] flex items-center justify-center text-[10px] font-mono"
                            title={`Tied / Unallocated: ${chamber.pureTossUps}`}
                          >
                            {chamber.pureTossUps > 0 ? chamber.pureTossUps : ''}
                          </div>
                        )}

                        <div
                          style={{ width: `${gopLeadingPct}%` }}
                          className="h-full bg-[#D69289] border-l border-[#B85446]/40 transition-all duration-500 flex items-center justify-center text-[10px] font-mono font-bold text-[#521E17]"
                          title={`GOP Leading in Polls: ${chamber.gopLeadingPolls}`}
                        >
                          {chamber.gopLeadingPolls > 0 ? `+${chamber.gopLeadingPolls}` : ''}
                        </div>

                        <div
                          style={{ width: `${gopConfirmedPct}%` }}
                          className="h-full bg-[#B85446] transition-all duration-500 flex items-center justify-center text-[10px] font-mono font-bold text-white"
                          title={`GOP Safe/Holdover Base: ${chamber.gopConfirmed}`}
                        >
                          {chamber.gopConfirmed > 4 ? chamber.gopConfirmed : ''}
                        </div>

                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-[#2C2523] z-10"
                          style={{
                            left: `${(chamber.demMajorityTarget / chamber.totalSeats) * 100}%`
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bottom Status Summary Bar */}
                  <div className="mt-4 pt-3 border-t border-[#D8CBB8] flex items-center justify-between text-xs">
                    {majorityPerspective === 'GOP' ? (
                      <span className="font-mono text-[#5C5046]">
                        {chamber.gopOnTrackWithPolls ? (
                          <span className="text-[#9E3F32] font-semibold">
                            ● Polls Project {chamber.gopProjectedWithPolls}/{chamber.gopMajorityTarget} GOP Seats
                          </span>
                        ) : (
                          <span className="text-[#8C5E24] font-medium">
                            ● GOP trails majority by {chamber.gopNeededIfPollsHold} in current polls
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="font-mono text-[#5C5046]">
                        {chamber.demOnTrackWithPolls ? (
                          <span className="text-[#2B546E] font-semibold">
                            ● Polls Project {chamber.demProjectedWithPolls}/{chamber.demMajorityTarget} DEM Seats
                          </span>
                        ) : (
                          <span className="text-[#8C5E24] font-medium">
                            ● DEM needs {chamber.demNeededIfPollsHold} more beyond current poll leads
                          </span>
                        )}
                      </span>
                    )}

                    <span className="text-[11px] font-mono text-[#3B6E8C] font-semibold hover:underline">
                      {isSelected ? 'Filter Active ✓' : 'Filter Polls →'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* INTERACTIVE ELECTION NIGHT POLL CLOSING WAVES (EST) TIMELINE BAR */}
          <div className="px-6 py-3.5 bg-[#EAE0D5]/60 border-t border-[#D8CBB8]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#2C2523]">
                <Clock className="w-4 h-4 text-[#8C6D4F]" />
                <span>Election Night Poll Closing Waves (EST) — Filter Contests by Poll Closing Hour</span>
              </div>
              <span className="text-[11px] font-mono text-[#5C5046]">
                First Polls Close at 6:00 PM EST (Auto-Poller Trigger)
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {POLL_CLOSING_WAVES.map(wave => {
                const active = selectedClosingWave === wave.id;
                return (
                  <button
                    key={wave.id}
                    onClick={() => setSelectedClosingWave(wave.id)}
                    className={`px-3 py-1.5 rounded-xl border text-left transition-all cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[#3B6E8C] text-white border-[#2B546E] shadow-xs'
                        : 'bg-[#FAF6F0] hover:bg-[#EFE6D8] text-[#2C2523] border-[#D8CBB8]'
                    }`}
                  >
                    <div className="text-xs font-mono font-bold">{wave.label}</div>
                    <div className={`text-[10px] ${active ? 'text-[#E3EEF4]' : 'text-[#8A7B6E]'}`}>
                      {wave.states}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PRE-ELECTION POLLING & BATTLEGROUND MATRIX */}
          <div className="px-6 pb-6 pt-3 border-t border-[#D8CBB8] bg-[#F5EFE6]/60">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#2C2523] flex items-center gap-2">
                  <Flag className="w-4 h-4 text-[#3B6E8C]" />
                  Published October 2026 Battleground Polls & Generic Ballot Benchmarks ({filteredBattlegrounds.length} Contests)
                </h3>
                <p className="text-xs text-[#5C5046]">
                  Showing verified October 2026 survey percentages (`0%` precincts reporting / `0` votes cast until Tuesday, Nov 3 at 6:00 PM EST). Click any race's <strong>Poll civicAPI</strong> button to query live v2 returns for that contest.
                </p>
              </div>

              {/* Chamber Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5 bg-[#EAE0D5] p-1 rounded-xl border border-[#D8CBB8] text-xs">
                {[
                  { id: 'ALL', label: `All Polls (${battlegroundRaces.length})` },
                  { id: 'senate', label: 'U.S. Senate (12)' },
                  { id: 'house', label: 'U.S. House Generic & State (4)' },
                  { id: 'governors', label: 'Governors (2)' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedChamberFilter(tab.id)}
                    className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                      selectedChamberFilter === tab.id
                        ? 'bg-[#3B6E8C] text-white shadow-xs'
                        : 'text-[#5C5046] hover:text-[#2C2523]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid of Polling Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 mt-2">
              {filteredBattlegrounds.map(race => {
                const demLeadsPoll = race.demPollPct > race.gopPollPct;
                const gopLeadsPoll = race.gopPollPct > race.demPollPct;
                const pollSpread = Math.abs(race.demPollPct - race.gopPollPct).toFixed(1);
                const isDemFlipTarget = race.incumbentParty === 'GOP' && demLeadsPoll && race.state !== 'National';
                const isGopFlipTarget = race.incumbentParty === 'DEM' && gopLeadsPoll && race.state !== 'National';

                return (
                  <div
                    key={race.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col justify-between shadow-xs ${
                      demLeadsPoll
                        ? 'bg-[#FAF6F0] border-[#B8D2E0]'
                        : gopLeadsPoll
                        ? 'bg-[#FAF6F0] border-[#E2BEB9]'
                        : 'bg-[#FAF6F0] border-[#D8CBB8]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#EAE0D5] text-[#5C5046] border border-[#D8CBB8]">
                            {race.chamber === 'senate'
                              ? 'SEN'
                              : race.chamber === 'house'
                              ? 'HSE'
                              : 'GOV'}
                          </span>
                          <span className="font-bold text-sm text-[#2C2523]">
                            {race.raceLabel}
                          </span>
                        </div>

                        {isDemFlipTarget ? (
                          <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-[#E3EEF4] text-[#2B546E] border border-[#B8D2E0] flex items-center gap-0.5">
                            <ArrowUpRight className="w-3 h-3" /> DEM +{pollSpread} (FLIP TARGET)
                          </span>
                        ) : isGopFlipTarget ? (
                          <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-[#F6E6E4] text-[#9E3F32] border border-[#E2BEB9] flex items-center gap-0.5">
                            <ArrowUpRight className="w-3 h-3" /> GOP +{pollSpread} (FLIP TARGET)
                          </span>
                        ) : (
                          <span
                            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                              demLeadsPoll
                                ? 'bg-[#E3EEF4] text-[#2B546E] border-[#B8D2E0]'
                                : gopLeadsPoll
                                ? 'bg-[#F6E6E4] text-[#9E3F32] border-[#E2BEB9]'
                                : 'bg-[#EAE0D5] text-[#5C5046] border-[#D8CBB8]'
                            }`}
                          >
                            {demLeadsPoll ? `DEM +${pollSpread}%` : gopLeadsPoll ? `GOP +${pollSpread}%` : 'TIED'}
                          </span>
                        )}
                      </div>

                      {/* Pollster & Metadata */}
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5C5046]">
                        <span className="truncate pr-2">
                          Poll: <strong className="text-[#2C2523]">{race.pollster}</strong>
                        </span>
                        <span className="font-mono text-[10px] text-[#8A7B6E] shrink-0">
                          {race.pollCloseWave || '8:00 PM EST'} • {race.sampleSize} ({race.moe})
                        </span>
                      </div>

                      {/* Candidates & Pre-Election Poll Percentages */}
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono">
                        <div
                          className={`p-2.5 rounded-lg border flex flex-col justify-between ${
                            demLeadsPoll
                              ? 'bg-[#E3EEF4]/75 border-[#9CC0D6]'
                              : 'bg-[#F5EFE6] border-[#D8CBB8]'
                          }`}
                        >
                          <span className="text-[#2B546E] font-semibold truncate text-[11px]">{race.demCandidate}</span>
                          <div className="mt-1 flex items-baseline justify-between">
                            <span className="text-base font-extrabold text-[#2C2523]">{race.demPollPct}%</span>
                            <span className="text-[10px] text-[#8A7B6E]">0 votes</span>
                          </div>
                        </div>

                        <div
                          className={`p-2.5 rounded-lg border flex flex-col justify-between ${
                            gopLeadsPoll
                              ? 'bg-[#F6E6E4]/85 border-[#DBA9A2]'
                              : 'bg-[#F5EFE6] border-[#D8CBB8]'
                          }`}
                        >
                          <span className="text-[#9E3F32] font-semibold truncate text-[11px]">{race.gopCandidate}</span>
                          <div className="mt-1 flex items-baseline justify-between">
                            <span className="text-base font-extrabold text-[#2C2523]">{race.gopPollPct}%</span>
                            <span className="text-[10px] text-[#8A7B6E]">0 votes</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Footer: Official Returns Status + Connect civicAPI Race ID */}
                    <div className="mt-3 pt-2.5 border-t border-[#E2D7C5] flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#8A7B6E]">
                        Returns: <strong className="text-[#5C5046]">0.0% In (Closes {race.pollCloseWave || 'Tue'})</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        {race.sourceUrl && (
                          <a
                            href={race.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#3B6E8C] hover:underline flex items-center gap-0.5 font-semibold"
                          >
                            Source <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        <button
                          onClick={() => {
                            setCivicRaceId(race.civicRaceId);
                            setUseCustomUrl(false);
                            fetchFromCivicApi(
                              `https://civicapi.org/api/v2/race/${encodeURIComponent(race.civicRaceId)}`
                            );
                          }}
                          className="px-2 py-0.5 rounded bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#2C2523] border border-[#C9BAA6] cursor-pointer font-semibold"
                        >
                          Poll civicAPI
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==========================================
            2. ELECTION NIGHT VOTE TALLY KPI CARDS (WARM PARCHMENT)
        ========================================== */}
        <section aria-label="Official Election Night Tabulation Status" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Precincts Reporting */}
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5C5046]">
                Precincts Reporting
              </span>
              <span className="p-2 rounded-lg bg-[#EAE0D5] text-[#5C5046]">
                <MapPin className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <div className="text-3xl font-extrabold font-mono text-[#2C2523]">
                {kpiMetrics.reportingPct}%
              </div>
              <div className="text-xs font-mono text-[#8A7B6E]">
                {kpiMetrics.precinctsReporting} of {kpiMetrics.precinctsTotal} precincts
              </div>
            </div>
            <div className="mt-3 w-full h-2.5 bg-[#EAE0D5] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#3B6E8C] to-[#6B8E78] rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, parseFloat(kpiMetrics.reportingPct))}%` }}
              />
            </div>
            <p className="mt-2.5 text-[11px] text-[#5C5046] flex items-center justify-between">
              <span>First Polls Close 6PM EST Tue</span>
              <span className="text-[#3B6E52] font-mono font-semibold">0 Fake Data</span>
            </p>
          </div>

          {/* Card 2: Total Ballots Cast */}
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5C5046]">
                Official Ballots Tabulated
              </span>
              <span className="p-2 rounded-lg bg-[#F5E8D3] text-[#8C5E24]">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <div className="text-3xl font-extrabold font-mono text-[#2C2523]">
                {kpiMetrics.totalBallotsCast.toLocaleString()}
              </div>
              <span className="text-xs text-[#8A7B6E] font-mono">
                {kpiMetrics.totalBallotsCast === 0 ? 'Awaiting 6PM EST' : 'Live civicAPI'}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 pt-2 border-t border-[#E2D7C5] text-xs">
              <div>
                <span className="text-[#8A7B6E] block text-[11px]">Early / Mail-In</span>
                <span className="font-mono font-semibold text-[#3B6E8C]">
                  {kpiMetrics.totalEarlyVotes.toLocaleString()} ({kpiMetrics.earlySharePct}%)
                </span>
              </div>
              <div>
                <span className="text-[#8A7B6E] block text-[11px]">Election Day</span>
                <span className="font-mono font-semibold text-[#8C5E24]">
                  {kpiMetrics.totalElectionDayVotes.toLocaleString()} ({kpiMetrics.dayOfSharePct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: National Generic Ballot Benchmark */}
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5C5046]">
                National Generic Ballot
              </span>
              <span className="p-2 rounded-lg bg-[#E3EEF4] text-[#3B6E8C]">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <div className="text-2xl font-extrabold font-mono text-[#3B6E8C]">
                DEM +8.0%
              </div>
              <div className="text-xs font-mono text-[#5C5046]">
                52% D – 44% R
              </div>
            </div>
            <div className="mt-3 w-full h-2.5 bg-[#EAE0D5] rounded-full overflow-hidden flex">
              <div className="h-full bg-[#3B6E8C]" style={{ width: '52%' }} />
              <div className="h-full bg-[#D8CBB8]" style={{ width: '4%' }} />
              <div className="h-full bg-[#B85446]" style={{ width: '44%' }} />
            </div>
            <p className="mt-2.5 text-[11px] text-[#5C5046] flex items-center justify-between">
              <span>NPR/PBS/Marist (Oct 2026)</span>
              <span className="text-[#2C2523] font-mono font-semibold">Silver Avg: D+8.6</span>
            </p>
          </div>

          {/* Card 4: civicAPI 60s Poller Status */}
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5C5046]">
                civicAPI Auto-Poller
              </span>
              <span className="p-2 rounded-lg bg-[#E4EFE7] text-[#3B6E52]">
                <Wifi className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <div className="text-2xl font-extrabold font-mono text-[#2C2523]">
                {isLivePolling ? `${secondsUntilNextPoll}s` : '60s Armed'}
              </div>
              <span className="text-xs font-mono text-[#3B6E52] font-semibold">
                Interval: 60000ms
              </span>
            </div>
            <p className="mt-3 text-[11px] text-[#5C5046] leading-relaxed">
              {isLivePolling
                ? `Actively polling ${civicRaceId} every 60 seconds.`
                : 'Auto-starts Tuesday, Nov 3 at 6:00 PM EST when first polls close.'}
            </p>
          </div>
        </section>

        {/* ==========================================
            3. ACTIVE CIVICAPI RACE FEED PANEL (WARM PARCHMENT)
        ========================================== */}
        <section className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-[#EAE0D5]/60 border-b border-[#D8CBB8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#3B6E8C]" />
                <h2 className="text-lg font-bold text-[#2C2523]">
                  Active `civicAPI` Race Return Monitor: {liveOfficeLabel}
                </h2>
              </div>
              <p className="text-xs text-[#5C5046] mt-0.5">
                {kpiMetrics.totalBallotsCast === 0
                  ? 'Awaiting Election Night Returns (0 Votes Cast / First Polls Close Tuesday, Nov 3 at 6:00 PM EST). Pre-election polling percentages shown for reference.'
                  : 'Live Election Night ballot returns received from civicAPI.'}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-3 py-1.5 rounded-lg bg-[#F5EFE6] border border-[#D8CBB8] text-[#5C5046]">
                Race ID: <strong className="text-[#2C2523]">{civicRaceId}</strong>
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-[#F5EFE6] border border-[#D8CBB8] text-[#5C5046]">
                {kpiMetrics.reportingPct}% Reporting
              </span>
            </div>
          </div>

          <div className="p-6">
            {kpiMetrics.totalBallotsCast === 0 && (
              <div className="mb-5 p-4 rounded-xl bg-[#EAE0D5]/70 border border-[#D8CBB8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#8C5E24] shrink-0" />
                  <div className="text-xs text-[#2C2523]">
                    <strong>Awaiting Official Election Night Returns (0 Votes Cast):</strong> Polls for the 2026 Midterm General Election begin closing on <strong>Tuesday, November 3, 2026 at 6:00 PM EST</strong>. No simulated or fake vote counts are displayed.
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-[#5C5046] shrink-0">
                  0 Ballots Tabulated
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rankedCandidates.map(cand => (
                <div
                  key={cand.id}
                  className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-3.5 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: cand.color }}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#2C2523] text-base">
                            {cand.name}
                          </span>
                          {cand.incumbent && (
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#EAE0D5] text-[#5C5046] border border-[#D8CBB8]">
                              Incumbent
                            </span>
                          )}
                          {cand.pollPct !== null && cand.pollPct !== undefined && (
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#E3EEF4] text-[#2B546E] border border-[#B8D2E0]">
                              Pre-Election Poll: {cand.pollPct}%
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#5C5046] mt-0.5 font-mono">
                          {cand.party} • Early: {cand.earlyVotes.toLocaleString()} | Day-Of: {cand.electionDayVotes.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono">
                      <div className="text-xl font-extrabold text-[#2C2523]">
                        {cand.pct.toFixed(1)}%
                      </div>
                      <div className="text-xs text-[#8A7B6E]">
                        {cand.totalVotes.toLocaleString()} votes
                      </div>
                    </div>
                  </div>

                  {/* Vote Share Bar (0% when 0 votes cast) */}
                  <div className="mt-3 w-full h-2.5 bg-[#EAE0D5] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, cand.pct)}%`,
                        backgroundColor: cand.color
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ==========================================
            4. REGIONAL / COUNTY REPORTING TABLE (EMPTY / 0% UNTIL RETURNS ARRIVE)
        ========================================== */}
        <section className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 bg-[#EAE0D5]/50 border-b border-[#D8CBB8] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#3B6E8C]" />
                <h2 className="text-lg font-bold text-[#2C2523]">
                  County & Reporting Unit Breakdown (`civicAPI` `reporting_units`)
                </h2>
              </div>
              <p className="text-xs text-[#5C5046] mt-0.5">
                Displays official county or precinct sub-units returned by `civicAPI` or uploaded CSV/JSON files. Zero fake districts are generated.
              </p>
            </div>

            {regions.length > 0 && (
              <div className="relative">
                <Search className="w-4 h-4 text-[#8A7B6E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search reporting unit..."
                  className="bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#2C2523] placeholder-[#8A7B6E] outline-none"
                />
              </div>
            )}
          </div>

          {processedRegions.length === 0 ? (
            <div className="p-10 text-center space-y-2 bg-[#FAF6F0]">
              <MapPin className="w-7 h-7 text-[#8A7B6E] mx-auto" />
              <div className="text-sm font-bold text-[#2C2523]">
                0 Reporting Units Active — Awaiting First Poll Closings (Tue Nov 3, 6:00 PM EST)
              </div>
              <p className="text-xs text-[#5C5046] max-w-lg mx-auto">
                All simulated districts have been removed. County and precinct sub-unit rows will populate automatically as `civicAPI` returns `reporting_units` on Election Night, or when you import an official return file.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#EAE0D5] border-b border-[#D8CBB8] text-[11px] font-mono uppercase text-[#5C5046]">
                    <th className="py-3.5 px-5">Reporting Unit / County</th>
                    <th
                      onClick={() => handleSort('reportingPct')}
                      className="py-3.5 px-4 cursor-pointer hover:text-[#2C2523] select-none"
                    >
                      <div className="flex items-center gap-1">
                        Precincts Reporting
                        {sortConfig.key === 'reportingPct' &&
                          (sortConfig.direction === 'desc' ? (
                            <ChevronDown className="w-3.5 h-3.5 text-[#3B6E8C]" />
                          ) : (
                            <ChevronUp className="w-3.5 h-3.5 text-[#3B6E8C]" />
                          ))}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('totalVotes')}
                      className="py-3.5 px-4 cursor-pointer hover:text-[#2C2523] select-none"
                    >
                      Total Ballots
                    </th>
                    <th className="py-3.5 px-5">Unit Leader</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2D7C5] text-sm">
                  {processedRegions.map(reg => (
                    <tr key={reg.id} className="hover:bg-[#EAE0D5]/50 transition-colors">
                      <td className="py-4 px-5 font-semibold text-[#2C2523]">{reg.name}</td>
                      <td className="py-4 px-4 font-mono text-[#5C5046]">
                        {reg.reportingPct}% ({reg.precinctsReporting}/{reg.precinctsTotal})
                      </td>
                      <td className="py-4 px-4 font-mono text-[#2C2523]">{reg.totalVotes.toLocaleString()}</td>
                      <td className="py-4 px-5 font-mono text-xs text-[#5C5046]">{reg.leaderName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ==========================================
            5. SCHEDULER & API SYNC LOG (WARM PARCHMENT)
        ========================================== */}
        <section className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[#D8CBB8]">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#4F8066]" />
                <h2 className="text-lg font-bold text-[#2C2523]">
                  First Poll Closing Scheduler & `civicAPI` 60s Sync Log
                </h2>
              </div>
              <p className="text-xs text-[#5C5046] mt-0.5">
                Tracks automatic 6:00 PM EST first-poll-closing cutover events and 60-second `civicAPI` HTTP poll responses
              </p>
            </div>

            <form onSubmit={handleAddOpsNote} className="flex items-center gap-2">
              <input
                type="text"
                value={newLogText}
                onChange={e => setNewLogText(e.target.value)}
                placeholder="Add operator note..."
                className="bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-xl px-3.5 py-2 text-xs text-[#2C2523] placeholder-[#8A7B6E] outline-none w-64 sm:w-80"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#3B6E8C] hover:bg-[#2E5973] text-white transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Note
              </button>
            </form>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {opsLog.map(item => {
              const isDone = item.status === 'completed';
              const isWorking = item.status === 'in-progress';

              return (
                <div
                  key={item.id}
                  onClick={() => toggleOpsStatus(item.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer select-none ${
                    isDone
                      ? 'bg-[#E4EFE7]/60 border-[#B5D1BF]'
                      : isWorking
                      ? 'bg-[#F5E8D3]/70 border-[#DBC098]'
                      : 'bg-[#F5EFE6] border-[#D8CBB8]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#3B6E52] shrink-0" />
                      ) : isWorking ? (
                        <Clock className="w-4 h-4 text-[#8C5E24] animate-pulse shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#8A7B6E] shrink-0" />
                      )}
                      <span className="text-xs font-mono uppercase tracking-wider text-[#5C5046]">
                        {item.category} • {item.time}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#EAE0D5] text-[#5C5046] border border-[#D8CBB8]">
                      {item.status}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-[#2C2523]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#5C5046] leading-relaxed">{item.notes}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ==========================================
            6. FOOTER & CIVICAPI ATTRIBUTION
        ========================================== */}
        <footer className="bg-[#EAE0D5]/80 border border-[#D8CBB8] rounded-xl px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5C5046]">
          <div className="flex items-center gap-2">
            <Vote className="w-4 h-4 text-[#3B6E8C]" />
            <span>
              <strong className="text-[#2C2523]">2026 Election Command Center</strong> • Pre-Election Polls until 6:00 PM EST Tue Nov 3 & 60s Live Poller
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Live Election API powered by{' '}
              <a
                href="https://civicapi.org"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#3B6E8C] hover:text-[#2B546E] font-semibold inline-flex items-center gap-1 underline"
              >
                civicAPI (https://civicapi.org)
                <ExternalLink className="w-3 h-3" />
              </a>
            </span>
            <span>•</span>
            <button
              onClick={() => setIsConnectorModalOpen(true)}
              className="text-[#3B6E8C] hover:text-[#2B546E] cursor-pointer underline font-semibold"
            >
              60s Auto-Poller & CSV/JSON Importer
            </button>
          </div>
        </footer>
      </main>

      {/* ==========================================
          MODAL 1: LIVE CIVICAPI 60-SECOND CONNECTOR & CSV/JSON IMPORTER
      ========================================== */}
      {isConnectorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2523]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto text-[#2C2523]">
            <div className="flex items-center justify-between border-b border-[#D8CBB8] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#E3EEF4] border border-[#B8D2E0] text-[#3B6E8C]">
                  <Wifi className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#2C2523]">
                    Live `civicAPI` 60-Second Auto-Poller & CSV/JSON Importer
                  </h2>
                  <p className="text-xs text-[#5C5046]">
                    Fixed 60-second (`60000ms`) polling interval to{' '}
                    <a
                      href="https://civicapi.org"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#3B6E8C] underline font-semibold"
                    >
                      https://civicapi.org/api/v2/race/&#123;id&#125;
                    </a>
                    . Never injects fake vote numbers if a race has not started reporting.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsConnectorModalOpen(false)}
                className="p-2 rounded-lg bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#5C5046] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-[#D8CBB8] pb-3 text-xs font-semibold">
              {[
                { id: 'civicapi', label: '1. 60-Second civicAPI Auto-Poller', icon: Wifi },
                { id: 'inspector', label: '2. Raw JSON Inspector (Zeroed Template)', icon: Terminal },
                { id: 'file', label: '3. CSV / JSON File Importer', icon: Upload }
              ].map(t => {
                const IconComp = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setConnectorTab(t.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                      connectorTab === t.id
                        ? 'bg-[#3B6E8C] text-white shadow-xs'
                        : 'bg-[#F5EFE6] text-[#5C5046] hover:text-[#2C2523] border border-[#D8CBB8]'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {connectorTab === 'civicapi' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-4">
                    <label className="block text-xs font-mono uppercase text-[#5C5046] mb-1">
                      civicAPI Race ID
                    </label>
                    <input
                      type="text"
                      value={civicRaceId}
                      onChange={e => {
                        setCivicRaceId(e.target.value);
                        setUseCustomUrl(false);
                      }}
                      placeholder="2026-OH-SEN"
                      className="w-full bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#2C2523] outline-none"
                    />
                  </div>

                  <div className="md:col-span-8">
                    <label className="block text-xs font-mono uppercase text-[#5C5046] mb-1">
                      Full Endpoint URL
                    </label>
                    <input
                      type="text"
                      value={useCustomUrl ? customEndpointUrl : activeEndpointUrl}
                      onChange={e => {
                        setUseCustomUrl(true);
                        setCustomEndpointUrl(e.target.value);
                      }}
                      className="w-full bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#3B6E8C] outline-none"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="block text-[11px] font-mono uppercase text-[#5C5046]">
                        Fixed Poll Interval
                      </span>
                      <span className="mt-1 inline-block px-3 py-1 rounded-lg bg-[#E3EEF4] border border-[#B8D2E0] text-[#2B546E] text-xs font-mono font-bold">
                        60 Seconds (60000ms)
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] font-mono uppercase text-[#5C5046]">
                        60s Auto-Poller Status
                      </span>
                      <button
                        onClick={() => {
                          setIsLivePolling(prev => !prev);
                          setSecondsUntilNextPoll(POLL_INTERVAL_SECONDS);
                        }}
                        className={`mt-1 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                          isLivePolling
                            ? 'bg-[#4F8066] text-white border-[#3B6E52]'
                            : 'bg-[#EAE0D5] text-[#2C2523] border-[#C9BAA6]'
                        }`}
                      >
                        <Radio className={`w-3.5 h-3.5 ${isLivePolling ? 'animate-spin' : ''}`} />
                        {isLivePolling
                          ? `Active — Next Fetch in ${secondsUntilNextPoll}s`
                          : 'Enable 60s Auto-Poller Now'}
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setSecondsUntilNextPoll(POLL_INTERVAL_SECONDS);
                      fetchFromCivicApi();
                    }}
                    disabled={isFetchingApi}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#3B6E8C] hover:bg-[#2E5973] text-white shadow-xs cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${isFetchingApi ? 'animate-spin' : ''}`} />
                    Fetch Live API Now
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8] space-y-2 text-xs font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#5C5046]">
                      Status: <strong className="text-[#2C2523]">{lastApiSync.status}</strong>
                    </span>
                    <span className="text-[#5C5046]">
                      HTTP Status: <strong className="text-[#3B6E8C]">{lastApiSync.httpCode || 'STANDBY'}</strong> | Latency:{' '}
                      <strong className="text-[#2C2523]">
                        {lastApiSync.latencyMs ? `${lastApiSync.latencyMs}ms` : '—'}
                      </strong>
                    </span>
                  </div>
                  {lastApiSync.error && (
                    <div className="p-3 rounded-lg bg-[#F5E8D3] border border-[#DBC098] text-[#8C5E24] leading-relaxed">
                      {lastApiSync.error}
                    </div>
                  )}
                </div>
              </div>
            )}

            {connectorTab === 'inspector' && (
              <div className="space-y-3">
                <p className="text-xs text-[#5C5046]">
                  Paste or inspect a `civicAPI` v2 JSON response below and click <strong>Parse & Apply JSON</strong>.
                </p>
                <textarea
                  rows={12}
                  value={lastApiSync.rawJson}
                  onChange={e => setLastApiSync(prev => ({ ...prev, rawJson: e.target.value }))}
                  className="w-full bg-[#F5EFE6] border border-[#D8CBB8] rounded-xl p-3.5 text-xs font-mono text-[#2C2523] outline-none"
                />
                <div className="flex justify-end">
                  <button
                    onClick={() => handleApplyRawJsonPayload(lastApiSync.rawJson, 'Manual JSON Input')}
                    className="px-4 py-2 rounded-xl bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer"
                  >
                    Parse & Apply JSON
                  </button>
                </div>
              </div>
            )}

            {connectorTab === 'file' && (
              <div className="border-2 border-dashed border-[#C9BAA6] hover:border-[#3B6E8C] rounded-2xl p-8 text-center bg-[#F5EFE6] transition-all">
                <Upload className="w-8 h-8 text-[#3B6E8C] mx-auto mb-2" />
                <h3 className="text-sm font-bold text-[#2C2523]">
                  Upload Pre-Election Polling CSV/JSON or Tuesday Election Return File
                </h3>
                <p className="text-xs text-[#5C5046] mt-1 max-w-md mx-auto">
                  Supports `.json` (`civicAPI` v2 format) or `.csv` files (`name,party,poll_pct,votes`).
                </p>
                <label className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Select CSV / JSON File
                  <input
                    type="file"
                    accept=".json,.csv,application/json,text/csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-[#D8CBB8] text-xs text-[#5C5046]">
              <span>
                Powered by{' '}
                <a
                  href="https://civicapi.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#3B6E8C] underline font-semibold"
                >
                  https://civicapi.org
                </a>
              </span>
              <button
                onClick={() => setIsConnectorModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#2C2523] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL 2: MANAGE PRE-ELECTION POLLS MODAL
      ========================================== */}
      {isPollEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2523]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto text-[#2C2523]">
            <div className="flex items-center justify-between border-b border-[#D8CBB8] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#2C2523]">
                  Manage Pre-Election Polling Averages (Senate, House & Governors)
                </h2>
                <p className="text-xs text-[#5C5046]">
                  Update published poll numbers or add new battleground surveys prior to Tuesday, Nov 3, 2026 at 6:00 PM EST.
                </p>
              </div>
              <button
                onClick={() => setIsPollEditorOpen(false)}
                className="p-2 rounded-lg bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#5C5046] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {battlegroundRaces.map(race => (
                <div
                  key={race.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#F5EFE6] border border-[#D8CBB8] p-3 rounded-xl text-xs"
                >
                  <div className="sm:col-span-3 font-bold text-[#2C2523]">
                    {race.raceLabel}
                    <span className="block text-[10px] font-mono text-[#5C5046]">{race.pollster}</span>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[10px] text-[#2B546E] font-semibold block">{race.demCandidate} %</label>
                    <input
                      type="number"
                      step="0.1"
                      value={race.demPollPct}
                      onChange={e => handleUpdateRacePoll(race.id, 'demPollPct', e.target.value)}
                      className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded px-2 py-1 font-mono text-[#2C2523]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[10px] text-[#9E3F32] font-semibold block">{race.gopCandidate} %</label>
                    <input
                      type="number"
                      step="0.1"
                      value={race.gopPollPct}
                      onChange={e => handleUpdateRacePoll(race.id, 'gopPollPct', e.target.value)}
                      className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded px-2 py-1 font-mono text-[#2C2523]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[10px] text-[#5C5046] block">Pollster Source</label>
                    <input
                      type="text"
                      value={race.pollster}
                      onChange={e => handleUpdateRacePoll(race.id, 'pollster', e.target.value)}
                      className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded px-2 py-1 text-[#2C2523]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddPollContest} className="pt-4 border-t border-[#D8CBB8] space-y-3">
              <h3 className="text-xs font-mono uppercase text-[#3B6E8C] font-bold">
                + Add Battleground Poll Entry
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs">
                <select
                  value={newPollRace.chamber}
                  onChange={e => setNewPollRace(p => ({ ...p, chamber: e.target.value }))}
                  className="bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-2 text-[#2C2523]"
                >
                  <option value="senate">U.S. Senate</option>
                  <option value="house">U.S. House</option>
                  <option value="governors">Governor</option>
                </select>
                <input
                  type="text"
                  placeholder="Race Label (e.g. PA-07)"
                  value={newPollRace.raceLabel}
                  onChange={e => setNewPollRace(p => ({ ...p, raceLabel: e.target.value }))}
                  className="bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-2 text-[#2C2523]"
                />
                <input
                  type="text"
                  placeholder="Dem Candidate"
                  value={newPollRace.demCandidate}
                  onChange={e => setNewPollRace(p => ({ ...p, demCandidate: e.target.value }))}
                  className="bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-2 text-[#2C2523]"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Dem Poll %"
                  value={newPollRace.demPollPct}
                  onChange={e => setNewPollRace(p => ({ ...p, demPollPct: e.target.value }))}
                  className="bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-2 font-mono text-[#2C2523]"
                />
                <input
                  type="text"
                  placeholder="GOP Candidate"
                  value={newPollRace.gopCandidate}
                  onChange={e => setNewPollRace(p => ({ ...p, gopCandidate: e.target.value }))}
                  className="bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-2 text-[#2C2523]"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="GOP Poll %"
                  value={newPollRace.gopPollPct}
                  onChange={e => setNewPollRace(p => ({ ...p, gopPollPct: e.target.value }))}
                  className="bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-2 font-mono text-[#2C2523]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer"
                >
                  Add Poll Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL 3: EDIT SAFE/HOLDOVER BASELINES MODAL
      ========================================== */}
      {isBaselineModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2523]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8 text-[#2C2523]">
            <div className="flex items-center justify-between border-b border-[#D8CBB8] pb-4">
              <div className="flex items-center gap-2.5">
                <Landmark className="w-5 h-5 text-[#3B6E8C]" />
                <div>
                  <h2 className="text-lg font-bold text-[#2C2523]">
                    Configure Pre-Election Safe / Holdover Seat Baselines
                  </h2>
                  <p className="text-xs text-[#5C5046]">
                    Adjust holdover and safe seats outside the competitive battleground polls.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBaselineModalOpen(false)}
                className="p-2 rounded-lg bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#5C5046] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {['senate', 'house', 'governors'].map(key => {
                const ch = majorityBaselines[key];
                return (
                  <div
                    key={key}
                    className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#2C2523]">{ch.name}</span>
                      <span className="text-xs font-mono text-[#5C5046]">
                        Total: {ch.totalSeats} | Dem Target: {ch.demMajorityTarget} | GOP Target: {ch.gopMajorityTarget}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-[10px] font-mono text-[#2B546E] font-semibold block mb-1">
                          DEM Holdover / Safe Baseline
                        </label>
                        <input
                          type="number"
                          value={ch.demHoldovers}
                          onChange={e => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setMajorityBaselines(prev => ({
                              ...prev,
                              [key]: { ...prev[key], demHoldovers: val }
                            }));
                          }}
                          className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded-lg px-2.5 py-1.5 font-mono text-[#2C2523]"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-mono text-[#9E3F32] font-semibold block mb-1">
                          GOP Holdover / Safe Baseline
                        </label>
                        <input
                          type="number"
                          value={ch.gopHoldovers}
                          onChange={e => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setMajorityBaselines(prev => ({
                              ...prev,
                              [key]: { ...prev[key], gopHoldovers: val }
                            }));
                          }}
                          className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded-lg px-2.5 py-1.5 font-mono text-[#2C2523]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t border-[#D8CBB8]">
              <button
                onClick={() => setIsBaselineModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer"
              >
                Save Baselines
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
