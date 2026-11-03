import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Vote,
  Calendar,
  Radio,
  Sliders,
  RefreshCw,
  Landmark,
  Settings,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronUp,
  Plus,
  CheckCircle2,
  Clock,
  Square,
  X,
  Terminal,
  Upload,
  Wifi
} from 'lucide-react';
import {
  FIRST_POLLS_CLOSE_TS,
  POLL_CLOSING_WAVES,
  EMPTY_CIVICAPI_V2_TEMPLATE,
  INITIAL_MAJORITY_BASELINES,
  INITIAL_BATTLEGROUND_RACES,
  INITIAL_ELECTION_CONFIG,
  INITIAL_CANDIDATES,
  INITIAL_REGIONS,
  INITIAL_OPS_LOG
} from './data/elections';
import {
  CIVICAPI_CHAMBER_RACES,
  DEFAULT_ACTIVE_RACE_ID,
  countCalls,
  isExpectedElection,
  normalizeCivicApiPayload,
  raceEndpoint,
  regionReturns
} from './lib/civicApi';
import { formatDurationMs } from './lib/format';
import { DEFAULT_THRESHOLDS, civicRegionKey, isSeatRace, summarizeChamber } from './lib/ratings';
import ChamberCard from './components/ChamberCard';
import HouseCard from './components/HouseCard';
import RaceTable from './components/RaceTable';
import { RatingLegend } from './components/Ratings';

const POLL_INTERVAL_SECONDS = 60;

const EMPTY_NEW_POLL = {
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
  pollCloseWave: '8:00 PM EST',
  regionKey: ''
};

const inputClass = 'bg-[#F5EFE6] border border-[#D8CBB8] rounded-lg px-2.5 py-2 text-[#2C2523]';

export default function App() {
  // ==========================================
  // CORE STATE (ZERO FAKE VOTES)
  // ==========================================
  const [electionConfig, setElectionConfig] = useState(INITIAL_ELECTION_CONFIG);
  const [candidates, setCandidates] = useState(INITIAL_CANDIDATES);
  const [regions, setRegions] = useState(INITIAL_REGIONS);
  const [opsLog, setOpsLog] = useState(INITIAL_OPS_LOG);

  const [majorityBaselines, setMajorityBaselines] = useState(INITIAL_MAJORITY_BASELINES);
  const [battlegroundRaces, setBattlegroundRaces] = useState(INITIAL_BATTLEGROUND_RACES);
  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);

  // ==========================================
  // CLOCK & 60s AUTO-POLLER STATE
  // ==========================================
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [testTuesdayCutover, setTestTuesdayCutover] = useState(false);
  const [isLivePolling, setIsLivePolling] = useState(false);
  const [nextPollAt, setNextPollAt] = useState(null);
  const [pollCycle, setPollCycle] = useState(0);
  const [isFetchingApi, setIsFetchingApi] = useState(false);
  const [raceSync, setRaceSync] = useState(null);
  const [chamberCalls, setChamberCalls] = useState({});
  const autoStartedRef = useRef(false);
  const racesRef = useRef(battlegroundRaces);
  const runPollRef = useRef(() => {});

  const isElectionDayActive = nowMs >= FIRST_POLLS_CLOSE_TS || testTuesdayCutover;
  const secondsUntilNextPoll = nextPollAt
    ? Math.max(0, Math.ceil((nextPollAt - nowMs) / 1000))
    : POLL_INTERVAL_SECONDS;

  // ==========================================
  // CIVICAPI CONNECTOR & INSPECTOR STATE
  // ==========================================
  const [civicRaceId, setCivicRaceId] = useState(DEFAULT_ACTIVE_RACE_ID);
  const [useCustomUrl, setUseCustomUrl] = useState(false);
  const [customEndpointUrl, setCustomEndpointUrl] = useState('');
  const [liveOfficeLabel, setLiveOfficeLabel] = useState('Ohio U.S. Senate special');
  const [isConnectorModalOpen, setIsConnectorModalOpen] = useState(false);
  const [connectorTab, setConnectorTab] = useState('civicapi');
  const [isBaselineModalOpen, setIsBaselineModalOpen] = useState(false);
  const [isPollEditorOpen, setIsPollEditorOpen] = useState(false);

  const [lastApiSync, setLastApiSync] = useState({
    status: 'Standby until first polls close or a manual check',
    timestamp: null,
    httpCode: null,
    latencyMs: null,
    error: null,
    rawJson: JSON.stringify(EMPTY_CIVICAPI_V2_TEMPLATE, null, 2)
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'reportingPct', direction: 'desc' });
  const [newLogText, setNewLogText] = useState('');
  const [newPollRace, setNewPollRace] = useState(EMPTY_NEW_POLL);

  useEffect(() => {
    racesRef.current = battlegroundRaces;
  }, [battlegroundRaces]);

  const activeEndpointUrl = useMemo(() => {
    if (useCustomUrl && customEndpointUrl.trim()) {
      return customEndpointUrl.trim();
    }
    return raceEndpoint(civicRaceId.trim() || DEFAULT_ACTIVE_RACE_ID);
  }, [useCustomUrl, customEndpointUrl, civicRaceId]);

  // ==========================================
  // FETCH ACTIVE RACE FROM CIVICAPI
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
            status: `HTTP ${response.status}: no returns published yet`,
            timestamp: timeStr,
            httpCode: response.status,
            latencyMs: latency,
            error: `${targetUrl} returned HTTP ${response.status}. Vote counts stay at 0.`
          }));
          return;
        }

        const jsonData = await response.json();
        if (!isExpectedElection(jsonData)) {
          setLastApiSync(prev => ({
            ...prev,
            status: 'Wrong race for this ID',
            timestamp: timeStr,
            httpCode: response.status,
            latencyMs: latency,
            error: `${targetUrl} returned "${jsonData.election_name || 'another election'}", not a November 2026 U.S. race. civicAPI race IDs are numbers, such as 87527 for the Ohio Senate special.`,
            rawJson: JSON.stringify(jsonData, null, 2)
          }));
          return;
        }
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
          setLastApiSync({
            status: 'Live civicAPI v2 payload applied',
            timestamp: timeStr,
            httpCode: response.status,
            latencyMs: latency,
            error: null,
            rawJson: JSON.stringify(jsonData, null, 2)
          });
        } else {
          setLastApiSync(prev => ({
            ...prev,
            status: 'Connected, but no candidate results in the feed yet',
            timestamp: timeStr,
            httpCode: response.status,
            latencyMs: latency,
            error: 'The response had no candidate array yet. Vote counts stay at 0.',
            rawJson: JSON.stringify(jsonData, null, 2)
          }));
        }
      } catch (err) {
        const latency = Math.round(performance.now() - startMs);
        setLastApiSync(prev => ({
          ...prev,
          status: 'civicAPI unreachable',
          timestamp: new Date().toLocaleTimeString(),
          httpCode: 'CORS / Offline',
          latencyMs: latency,
          error: `Couldn't reach ${targetUrl} (${err.message || 'network or CORS'}). Paste or import results in the inspector instead.`
        }));
      } finally {
        setIsFetchingApi(false);
      }
    },
    [activeEndpointUrl]
  );

  // ==========================================
  // FETCH CHAMBER SUMMARIES & UPDATE EVERY TRACKED RACE
  // ==========================================
  const pollChambers = useCallback(async () => {
    const chambers = Object.entries(CIVICAPI_CHAMBER_RACES);
    const results = await Promise.allSettled(
      chambers.map(async ([chamber, id]) => {
        const res = await fetch(raceEndpoint(id), { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        if (!isExpectedElection(payload) || !payload.region_results) {
          throw new Error(`Race ${id} is not the 2026 ${chamber} summary`);
        }
        return [chamber, payload];
      })
    );
    const summaries = Object.fromEntries(results.filter(r => r.status === 'fulfilled').map(r => r.value));

    setBattlegroundRaces(prev =>
      prev.map(race => {
        const region = isSeatRace(race) && summaries[race.chamber]?.region_results?.[civicRegionKey(race)];
        return region ? { ...race, ...regionReturns(region) } : race;
      })
    );
    setChamberCalls(prev => ({
      ...prev,
      ...Object.fromEntries(Object.entries(summaries).map(([chamber, payload]) => [chamber, countCalls(payload)]))
    }));

    const tracked = racesRef.current.filter(isSeatRace);
    const matched = tracked.filter(r => summaries[r.chamber]?.region_results?.[civicRegionKey(r)]);
    const reporting = matched.filter(r => {
      const region = summaries[r.chamber].region_results[civicRegionKey(r)];
      return Number(region.percent_reporting || 0) > 0;
    });
    setRaceSync({
      checkedAt: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      total: tracked.length,
      matched: matched.length,
      reporting: reporting.length,
      failed: results.filter(r => r.status === 'rejected').length
    });
  }, []);

  const runPoll = useCallback(() => {
    setNextPollAt(Date.now() + POLL_INTERVAL_SECONDS * 1000);
    fetchFromCivicApi();
    pollChambers();
  }, [fetchFromCivicApi, pollChambers]);

  // One sync on load picks up each race's civicAPI election ID (and any early calls).
  useEffect(() => {
    // State is only set after the fetches resolve, so this doesn't cascade renders.
    // oxlint-disable-next-line react/set-state-in-effect
    pollChambers();
  }, [pollChambers]);

  useEffect(() => {
    runPollRef.current = runPoll;
  }, [runPoll]);

  // Bumping pollCycle restarts the 60s timer so a manual check resets the countdown.
  const startPolling = useCallback(() => {
    setIsLivePolling(true);
    setPollCycle(c => c + 1);
    runPoll();
  }, [runPoll]);

  const stopPolling = () => {
    setIsLivePolling(false);
    setNextPollAt(null);
  };

  const pollNow = () => {
    if (isLivePolling) setPollCycle(c => c + 1);
    runPoll();
  };

  // Make a race the active race panel and refresh the chamber summaries.
  const checkRace = useCallback(
    (race) => {
      if (race.civicElectionId) {
        const id = String(race.civicElectionId);
        setCivicRaceId(id);
        setUseCustomUrl(false);
        fetchFromCivicApi(raceEndpoint(id));
      }
      pollChambers();
    },
    [fetchFromCivicApi, pollChambers]
  );

  // 1-second clock
  useEffect(() => {
    const clockTimer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // Start the poller once when the first polls close (6:00 PM EST); the operator can still pause it.
  useEffect(() => {
    if (!autoStartedRef.current && nowMs >= FIRST_POLLS_CLOSE_TS) {
      autoStartedRef.current = true;
      startPolling();
    }
  }, [nowMs, startPolling]);

  // 60-second civicAPI poller
  useEffect(() => {
    if (!isLivePolling) return;
    const timer = setInterval(() => runPollRef.current(), POLL_INTERVAL_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [isLivePolling, pollCycle]);

  const toggleLivePolling = () => {
    if (isLivePolling) {
      stopPolling();
    } else {
      startPolling();
    }
  };

  const handleToggleTuesdayCutover = () => {
    const nextState = !testTuesdayCutover;
    setTestTuesdayCutover(nextState);
    if (nextState) {
      startPolling();
    } else if (Date.now() < FIRST_POLLS_CLOSE_TS) {
      stopPolling();
    }
  };

  const countdownToFirstClose = formatDurationMs(FIRST_POLLS_CLOSE_TS - nowMs);

  // ==========================================
  // CHAMBER SUMMARIES
  // ==========================================
  const senateSummary = useMemo(
    () => summarizeChamber('senate', majorityBaselines.senate, battlegroundRaces, thresholds),
    [majorityBaselines, battlegroundRaces, thresholds]
  );
  const governorSummary = useMemo(
    () => summarizeChamber('governors', majorityBaselines.governors, battlegroundRaces, thresholds),
    [majorityBaselines, battlegroundRaces, thresholds]
  );
  const houseSummary = useMemo(
    () => summarizeChamber('house', majorityBaselines.house, battlegroundRaces, thresholds),
    [majorityBaselines, battlegroundRaces, thresholds]
  );
  const genericBallots = useMemo(
    () => battlegroundRaces.filter(r => r.chamber === 'house' && !isSeatRace(r)),
    [battlegroundRaces]
  );

  // ==========================================
  // ACTIVE RACE KPIs (0 VOTES UNTIL RETURNS ARRIVE)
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

  const hasLiveData = kpiMetrics.totalBallotsCast > 0 || regions.length > 0;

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
        return {
          ...r,
          [field]: field === 'pollster' || field === 'moe' ? value : parseFloat(value) || 0
        };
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
      state: newPollRace.state.trim() || newPollRace.raceLabel.trim(),
      pollCloseWave: newPollRace.pollCloseWave,
      raceLabel: newPollRace.raceLabel.trim(),
      incumbentParty: newPollRace.incumbentParty,
      demCandidate: newPollRace.demCandidate.trim(),
      gopCandidate: newPollRace.gopCandidate.trim(),
      demPollPct: demP,
      gopPollPct: gopP,
      pollster: newPollRace.pollster.trim() || 'User-entered poll',
      sampleSize: newPollRace.sampleSize.trim() || 'LV',
      moe: newPollRace.moe.trim() || '±3.5%',
      sourceUrl: '',
      demVotes: 0,
      gopVotes: 0,
      reportingPct: 0,
      regionKey: newPollRace.regionKey.trim()
    };
    setBattlegroundRaces(prev => [added, ...prev]);
    setNewPollRace(EMPTY_NEW_POLL);
  };

  const handleApplyRawJsonPayload = (rawText, sourceLabel = 'Manual inspector') => {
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
        category: 'Operator note',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'in-progress',
        notes: ''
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

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#2C2523] font-sans selection:bg-[#3B6E8C] selection:text-white">
      {/* ==========================================
          HEADER & SINGLE STATUS LINE
      ========================================== */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#FAF6F0]/95 border-b border-[#D8CBB8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-[#EAE0D5] border border-[#D8CBB8] text-[#5C5046] shrink-0">
              <Vote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-[#2C2523]">2026 Election Command Center</h1>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C5046]">
                {isLivePolling ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#3B6E52]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4F8066] animate-pulse" />
                      Live returns
                    </span>
                    <span>Checking civicAPI every 60s, next in {secondsUntilNextPoll}s</span>
                    {raceSync && (
                      <span>
                        · Last check {raceSync.checkedAt}: {raceSync.reporting} of {raceSync.total} tracked races
                        reporting
                        {raceSync.failed > 0 ? ` · ${raceSync.failed} of 3 chamber feeds unreachable` : ''}
                      </span>
                    )}
                  </>
                ) : isElectionDayActive ? (
                  <>
                    <span className="font-semibold text-[#8C5E24]">Live polling paused</span>
                    <button onClick={startPolling} className="underline text-[#3B6E8C] cursor-pointer">
                      Resume
                    </button>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#3B6E8C]">
                      <Calendar className="w-3.5 h-3.5" />
                      Pre-election polls
                    </span>
                    <span>
                      First polls close in {countdownToFirstClose.formatted} (6:00 PM EST). Live returns start
                      automatically.
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsPollEditorOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#FAF6F0] hover:bg-[#EFE6D8] text-[#2C2523] border border-[#D8CBB8] cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              Manage polls
            </button>
            <button
              onClick={() => setIsConnectorModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#FAF6F0] hover:bg-[#EFE6D8] text-[#2C2523] border border-[#D8CBB8] cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Data source
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* ==========================================
            1. PATH TO MAJORITY
        ========================================== */}
        <section aria-labelledby="majority-heading" className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
            <div className="space-y-1.5">
              <h2 id="majority-heading" className="text-lg font-bold text-[#2C2523]">
                Path to majority
              </h2>
              <RatingLegend thresholds={thresholds} />
            </div>
            <button
              onClick={() => setIsBaselineModalOpen(true)}
              className="self-start md:self-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#5C5046] hover:bg-[#EAE0D5] cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5" />
              Edit safe seat baselines
            </button>
          </div>

          <ChamberCard summary={senateSummary} onCheckRace={checkRace} prominent />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChamberCard summary={governorSummary} onCheckRace={checkRace} />
            <HouseCard summary={houseSummary} genericBallots={genericBallots} calls={chamberCalls.house} />
          </div>
        </section>

        {/* ==========================================
            2. LIVE RETURNS FOR THE ACTIVE RACE (ONLY ONCE DATA ARRIVES)
        ========================================== */}
        {hasLiveData && (
          <section className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#D8CBB8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#2C2523]">Live returns: {liveOfficeLabel}</h2>
                <p className="text-xs text-[#5C5046]">
                  Race ID {civicRaceId} · {kpiMetrics.reportingPct}% of precincts reporting (
                  {kpiMetrics.precinctsReporting} of {kpiMetrics.precinctsTotal})
                </p>
              </div>
              <div className="text-xs font-mono text-[#5C5046]">
                {kpiMetrics.totalBallotsCast.toLocaleString()} ballots · early {kpiMetrics.earlySharePct}% · Election
                Day {kpiMetrics.dayOfSharePct}%
              </div>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {rankedCandidates.map(cand => (
                <div key={cand.id} className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-1.5 h-9 rounded-full shrink-0" style={{ backgroundColor: cand.color }} />
                      <div className="min-w-0">
                        <div className="font-bold text-[#2C2523] truncate">
                          {cand.name}
                          {cand.winner && <span className="ml-2 text-xs text-[#3B6E52]">Called</span>}
                        </div>
                        <div className="text-xs text-[#5C5046] font-mono truncate">
                          {cand.party}
                          {cand.pollPct !== null && cand.pollPct !== undefined && ` · polled ${cand.pollPct}%`}
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-xl font-extrabold text-[#2C2523]">{cand.pct.toFixed(1)}%</div>
                      <div className="text-xs text-[#8A7B6E]">{cand.totalVotes.toLocaleString()} votes</div>
                    </div>
                  </div>
                  <div className="mt-3 w-full h-2 bg-[#EAE0D5] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, cand.pct)}%`, backgroundColor: cand.color }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {regions.length > 0 && (
              <div className="border-t border-[#D8CBB8]">
                <div className="px-5 sm:px-6 py-3 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#2C2523]">Counties and reporting units</h3>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#8A7B6E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search reporting unit"
                      className="bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#2C2523] placeholder-[#8A7B6E] outline-none"
                    />
                  </div>
                </div>
                <div className="relative overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#EAE0D5] text-[11px] uppercase text-[#5C5046]">
                        <th className="py-2.5 px-5">Reporting unit</th>
                        <th onClick={() => handleSort('reportingPct')} className="py-2.5 px-4 cursor-pointer select-none">
                          <span className="inline-flex items-center gap-1">
                            Precincts reporting
                            {sortConfig.key === 'reportingPct' &&
                              (sortConfig.direction === 'desc' ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ))}
                          </span>
                        </th>
                        <th onClick={() => handleSort('totalVotes')} className="py-2.5 px-4 cursor-pointer select-none">
                          Total ballots
                        </th>
                        <th className="py-2.5 px-5">Leader</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2D7C5]">
                      {processedRegions.map(reg => (
                        <tr key={reg.id} className="hover:bg-[#EAE0D5]/50">
                          <td className="py-3 px-5 font-semibold text-[#2C2523]">{reg.name}</td>
                          <td className="py-3 px-4 font-mono text-[#5C5046]">
                            {reg.reportingPct}% ({reg.precinctsReporting}/{reg.precinctsTotal})
                          </td>
                          <td className="py-3 px-4 font-mono text-[#2C2523]">{reg.totalVotes.toLocaleString()}</td>
                          <td className="py-3 px-5 font-mono text-xs text-[#5C5046]">{reg.leaderName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ==========================================
            3. ALL TRACKED RACES
        ========================================== */}
        <RaceTable races={battlegroundRaces} thresholds={thresholds} onCheckRace={checkRace} />

        {/* ==========================================
            4. OPERATOR LOG (COLLAPSED BY DEFAULT)
        ========================================== */}
        <details className="group bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl shadow-sm">
          <summary className="px-5 sm:px-6 py-4 cursor-pointer select-none flex items-center justify-between gap-3 list-none">
            <span className="text-base font-bold text-[#2C2523]">Operator log</span>
            <span className="inline-flex items-center gap-2 text-xs text-[#5C5046]">
              {opsLog.filter(i => i.status !== 'completed').length} open
              <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <div className="px-5 sm:px-6 pb-5 space-y-4">
            <form onSubmit={handleAddOpsNote} className="flex items-center gap-2">
              <input
                type="text"
                value={newLogText}
                onChange={e => setNewLogText(e.target.value)}
                placeholder="Called NC for Cooper at 7:42"
                className="flex-1 min-w-0 bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-lg px-3 py-2 text-xs text-[#2C2523] placeholder-[#8A7B6E] outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#3B6E8C] hover:bg-[#2E5973] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add note
              </button>
            </form>
            <div className="divide-y divide-[#E2D7C5]">
              {opsLog.map(item => (
                <button
                  key={item.id}
                  onClick={() => toggleOpsStatus(item.id)}
                  className="w-full text-left py-2.5 flex items-start gap-3 cursor-pointer"
                  title="Click to change status"
                >
                  {item.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-[#3B6E52] shrink-0" />
                  ) : item.status === 'in-progress' ? (
                    <Clock className="w-4 h-4 mt-0.5 text-[#8C5E24] shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 mt-0.5 text-[#8A7B6E] shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[#2C2523]">{item.title}</span>
                    <span className="block text-xs text-[#5C5046]">
                      {item.category} · {item.time}
                      {item.notes ? ` · ${item.notes}` : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </details>

        <footer className="flex flex-col sm:flex-row items-center justify-between gap-2 px-1 text-xs text-[#8A7B6E]">
          <span>2026 Election Command Center</span>
          <a
            href="https://civicapi.org"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#3B6E8C] hover:underline"
          >
            Live returns from civicAPI
            <ExternalLink className="w-3 h-3" />
          </a>
        </footer>
      </main>

      {/* ==========================================
          MODAL 1: DATA SOURCE (CIVICAPI, INSPECTOR, IMPORT)
      ========================================== */}
      {isConnectorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2523]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto text-[#2C2523]">
            <div className="flex items-start justify-between gap-4 border-b border-[#D8CBB8] pb-4">
              <div>
                <h2 className="text-lg font-bold">Data source</h2>
                <p className="text-xs text-[#5C5046]">
                  Returns come from{' '}
                  <a href="https://civicapi.org" target="_blank" rel="noopener noreferrer" className="text-[#3B6E8C] underline">
                    civicAPI
                  </a>{' '}
                  every 60 seconds once polls close. Vote counts stay at 0 until a race reports.
                </p>
              </div>
              <button
                onClick={() => setIsConnectorModalOpen(false)}
                className="p-2 rounded-lg bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#5C5046] cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span className="sr-only">Close</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {[
                { id: 'civicapi', label: 'civicAPI', icon: Wifi },
                { id: 'inspector', label: 'Paste JSON', icon: Terminal },
                { id: 'file', label: 'Import file', icon: Upload }
              ].map(t => {
                const IconComp = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setConnectorTab(t.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer ${
                      connectorTab === t.id
                        ? 'bg-[#3B6E8C] text-white'
                        : 'bg-[#F5EFE6] text-[#5C5046] hover:text-[#2C2523] border border-[#D8CBB8]'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {connectorTab === 'civicapi' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <label className="md:col-span-4 block">
                    <span className="block text-xs text-[#5C5046] mb-1">Active race ID</span>
                    <input
                      type="text"
                      value={civicRaceId}
                      onChange={e => {
                        setCivicRaceId(e.target.value);
                        setUseCustomUrl(false);
                      }}
                      placeholder={DEFAULT_ACTIVE_RACE_ID}
                      className="w-full bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-lg px-3 py-2 text-sm font-mono outline-none"
                    />
                  </label>
                  <label className="md:col-span-8 block">
                    <span className="block text-xs text-[#5C5046] mb-1">Endpoint URL</span>
                    <input
                      type="text"
                      value={useCustomUrl ? customEndpointUrl : activeEndpointUrl}
                      onChange={e => {
                        setUseCustomUrl(true);
                        setCustomEndpointUrl(e.target.value);
                      }}
                      className="w-full bg-[#F5EFE6] border border-[#D8CBB8] focus:border-[#3B6E8C] rounded-lg px-3 py-2 text-sm font-mono text-[#3B6E8C] outline-none"
                    />
                  </label>
                </div>
                <p className="text-xs text-[#5C5046]">
                  Each poll also reads civicAPI's Senate, Governor and House summaries (races{' '}
                  {Object.values(CIVICAPI_CHAMBER_RACES).join(', ')}) and matches tracked races by state code, so the
                  majority view updates as races report and get called. The active race ID above only drives the live
                  returns panel.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={toggleLivePolling}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer border ${
                      isLivePolling
                        ? 'bg-[#4F8066] text-white border-[#3B6E52]'
                        : 'bg-[#EAE0D5] text-[#2C2523] border-[#C9BAA6]'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    {isLivePolling ? `Polling every 60s (next in ${secondsUntilNextPoll}s). Pause` : 'Start 60s polling'}
                  </button>
                  <button
                    onClick={pollNow}
                    disabled={isFetchingApi}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#3B6E8C] hover:bg-[#2E5973] text-white cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isFetchingApi ? 'animate-spin' : ''}`} />
                    Check all races now
                  </button>
                  <button
                    onClick={handleToggleTuesdayCutover}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      testTuesdayCutover
                        ? 'bg-[#F5E8D3] text-[#8C5E24] border-[#DBC098]'
                        : 'bg-[#FAF6F0] text-[#5C5046] border-[#D8CBB8] hover:bg-[#EFE6D8]'
                    }`}
                  >
                    {testTuesdayCutover ? 'Simulating 6:00 PM poll close. Stop' : 'Simulate 6:00 PM poll close'}
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8] space-y-2 text-xs font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[#5C5046]">
                    <span>
                      Active race: <strong className="text-[#2C2523]">{lastApiSync.status}</strong>
                    </span>
                    <span>
                      HTTP <strong className="text-[#3B6E8C]">{lastApiSync.httpCode || '—'}</strong> ·{' '}
                      {lastApiSync.latencyMs ? `${lastApiSync.latencyMs}ms` : '—'}
                      {lastApiSync.timestamp && ` · ${lastApiSync.timestamp}`}
                    </span>
                  </div>
                  {raceSync && (
                    <div className="text-[#5C5046]">
                      Tracked races at {raceSync.checkedAt}: {raceSync.matched} of {raceSync.total} matched in civicAPI,{' '}
                      {raceSync.reporting} reporting
                      {raceSync.failed > 0 ? `, ${raceSync.failed} of 3 chamber feeds failed` : ''}.
                    </div>
                  )}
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
                  Paste a civicAPI v2 race response and apply it to the live returns panel.
                </p>
                <textarea
                  rows={12}
                  value={lastApiSync.rawJson}
                  onChange={e => setLastApiSync(prev => ({ ...prev, rawJson: e.target.value }))}
                  className="w-full bg-[#F5EFE6] border border-[#D8CBB8] rounded-xl p-3.5 text-xs font-mono outline-none"
                />
                {lastApiSync.error && <p className="text-xs text-[#8C5E24]">{lastApiSync.error}</p>}
                <div className="flex justify-end">
                  <button
                    onClick={() => handleApplyRawJsonPayload(lastApiSync.rawJson, 'Manual JSON input')}
                    className="px-4 py-2 rounded-lg bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer"
                  >
                    Apply JSON
                  </button>
                </div>
              </div>
            )}

            {connectorTab === 'file' && (
              <div className="border-2 border-dashed border-[#C9BAA6] hover:border-[#3B6E8C] rounded-2xl p-8 text-center bg-[#F5EFE6]">
                <Upload className="w-7 h-7 text-[#3B6E8C] mx-auto mb-2" />
                <h3 className="text-sm font-bold">Import an official return file</h3>
                <p className="text-xs text-[#5C5046] mt-1 max-w-md mx-auto">
                  Accepts .json in civicAPI v2 shape, or .csv with name, party, poll_pct and votes columns.
                </p>
                <label className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Choose file
                  <input
                    type="file"
                    accept=".json,.csv,application/json,text/csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL 2: MANAGE POLLS & RATING THRESHOLDS
      ========================================== */}
      {isPollEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2523]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto text-[#2C2523]">
            <div className="flex items-start justify-between gap-4 border-b border-[#D8CBB8] pb-4">
              <div>
                <h2 className="text-lg font-bold">Manage polls</h2>
                <p className="text-xs text-[#5C5046]">
                  Edit poll numbers, add races, and set how close a race must be to count as a toss-up.
                </p>
              </div>
              <button
                onClick={() => setIsPollEditorOpen(false)}
                className="p-2 rounded-lg bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#5C5046] cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span className="sr-only">Close</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="block">
                <span className="block font-semibold mb-1">Toss-up when the lead is within</span>
                <span className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={thresholds.tossup}
                    onChange={e => setThresholds(t => ({ ...t, tossup: Math.max(0, parseFloat(e.target.value) || 0) }))}
                    className={`${inputClass} w-20 font-mono`}
                  />
                  × the poll's margin of error
                </span>
              </label>
              <label className="block">
                <span className="block font-semibold mb-1">Lean when the lead is within</span>
                <span className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={thresholds.lean}
                    onChange={e => setThresholds(t => ({ ...t, lean: Math.max(0, parseFloat(e.target.value) || 0) }))}
                    className={`${inputClass} w-20 font-mono`}
                  />
                  × the margin of error (beyond that is likely)
                </span>
              </label>
              <p className="sm:col-span-2 text-[#8A7B6E]">
                A poll's reported margin of error applies to each candidate's share. The error on the lead itself is
                roughly twice that, so 1× is a fairly tight definition of a toss-up.
              </p>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {battlegroundRaces.map(race => (
                <div
                  key={race.id}
                  className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end bg-[#F5EFE6] border border-[#D8CBB8] p-3 rounded-xl text-xs"
                >
                  <div className="col-span-2 sm:col-span-3 font-bold">
                    {race.raceLabel}
                    <span className="block text-[10px] font-normal text-[#5C5046]">{race.pollCloseWave}</span>
                  </div>
                  <label className="sm:col-span-2">
                    <span className="text-[10px] text-[#2B546E] font-semibold block truncate">{race.demCandidate} %</span>
                    <input
                      type="number"
                      step="0.1"
                      value={race.demPollPct}
                      onChange={e => handleUpdateRacePoll(race.id, 'demPollPct', e.target.value)}
                      className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded px-2 py-1 font-mono"
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="text-[10px] text-[#9E3F32] font-semibold block truncate">{race.gopCandidate} %</span>
                    <input
                      type="number"
                      step="0.1"
                      value={race.gopPollPct}
                      onChange={e => handleUpdateRacePoll(race.id, 'gopPollPct', e.target.value)}
                      className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded px-2 py-1 font-mono"
                    />
                  </label>
                  <label className="sm:col-span-1">
                    <span className="text-[10px] text-[#5C5046] block">MoE</span>
                    <input
                      type="text"
                      value={race.moe}
                      onChange={e => handleUpdateRacePoll(race.id, 'moe', e.target.value)}
                      className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded px-2 py-1 font-mono"
                    />
                  </label>
                  <label className="col-span-2 sm:col-span-4">
                    <span className="text-[10px] text-[#5C5046] block">Pollster</span>
                    <input
                      type="text"
                      value={race.pollster}
                      onChange={e => handleUpdateRacePoll(race.id, 'pollster', e.target.value)}
                      className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded px-2 py-1"
                    />
                  </label>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddPollContest} className="pt-4 border-t border-[#D8CBB8] space-y-3">
              <h3 className="text-sm font-bold">Add a race</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <select
                  value={newPollRace.chamber}
                  onChange={e => setNewPollRace(p => ({ ...p, chamber: e.target.value }))}
                  className={inputClass}
                >
                  <option value="senate">Senate</option>
                  <option value="governors">Governor</option>
                  <option value="house">House district</option>
                </select>
                <input
                  type="text"
                  placeholder="AZ Governor"
                  aria-label="Race label"
                  value={newPollRace.raceLabel}
                  onChange={e => setNewPollRace(p => ({ ...p, raceLabel: e.target.value }))}
                  className={inputClass}
                />
                <input
                  type="text"
                  placeholder="Arizona"
                  aria-label="State"
                  value={newPollRace.state}
                  onChange={e => setNewPollRace(p => ({ ...p, state: e.target.value }))}
                  className={inputClass}
                />
                <select
                  value={newPollRace.pollCloseWave}
                  onChange={e => setNewPollRace(p => ({ ...p, pollCloseWave: e.target.value }))}
                  aria-label="Poll close"
                  className={inputClass}
                >
                  {POLL_CLOSING_WAVES.filter(w => w.id !== 'ALL').map(w => (
                    <option key={w.id} value={w.id}>
                      Closes {w.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Democratic candidate"
                  aria-label="Democratic candidate"
                  value={newPollRace.demCandidate}
                  onChange={e => setNewPollRace(p => ({ ...p, demCandidate: e.target.value }))}
                  className={inputClass}
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="D poll %"
                  aria-label="Democratic poll percent"
                  value={newPollRace.demPollPct}
                  onChange={e => setNewPollRace(p => ({ ...p, demPollPct: e.target.value }))}
                  className={`${inputClass} font-mono`}
                />
                <input
                  type="text"
                  placeholder="Republican candidate"
                  aria-label="Republican candidate"
                  value={newPollRace.gopCandidate}
                  onChange={e => setNewPollRace(p => ({ ...p, gopCandidate: e.target.value }))}
                  className={inputClass}
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="R poll %"
                  aria-label="Republican poll percent"
                  value={newPollRace.gopPollPct}
                  onChange={e => setNewPollRace(p => ({ ...p, gopPollPct: e.target.value }))}
                  className={`${inputClass} font-mono`}
                />
                <input
                  type="text"
                  placeholder="Pollster and date"
                  aria-label="Pollster"
                  value={newPollRace.pollster}
                  onChange={e => setNewPollRace(p => ({ ...p, pollster: e.target.value }))}
                  className={`${inputClass} sm:col-span-2`}
                />
                <input
                  type="text"
                  placeholder="±3.5%"
                  aria-label="Margin of error"
                  value={newPollRace.moe}
                  onChange={e => setNewPollRace(p => ({ ...p, moe: e.target.value }))}
                  className={`${inputClass} font-mono`}
                />
                <input
                  type="text"
                  placeholder="State code: az or pa-07"
                  aria-label="civicAPI state or district code"
                  value={newPollRace.regionKey}
                  onChange={e => setNewPollRace(p => ({ ...p, regionKey: e.target.value }))}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <p className="text-[11px] text-[#8A7B6E]">
                Live returns match by state code. If you leave it blank, the first word of the label is used, so
                start labels with the code (AZ Governor, PA-07).
              </p>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer"
                >
                  Add race
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL 3: SAFE / HOLDOVER BASELINES
      ========================================== */}
      {isBaselineModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2523]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF6F0] border border-[#D8CBB8] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8 text-[#2C2523]">
            <div className="flex items-start justify-between gap-4 border-b border-[#D8CBB8] pb-4">
              <div>
                <h2 className="text-lg font-bold">Safe seat baselines</h2>
                <p className="text-xs text-[#5C5046]">
                  Seats not on the ballot plus races treated as safe. Every other seat should be a tracked race.
                </p>
              </div>
              <button
                onClick={() => setIsBaselineModalOpen(false)}
                className="p-2 rounded-lg bg-[#EAE0D5] hover:bg-[#DFD2C3] text-[#5C5046] cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span className="sr-only">Close</span>
              </button>
            </div>

            <div className="space-y-3">
              {['senate', 'governors', 'house'].map(key => {
                const ch = majorityBaselines[key];
                return (
                  <div key={key} className="p-4 rounded-xl bg-[#F5EFE6] border border-[#D8CBB8] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-sm">{ch.name}</span>
                      <span className="text-xs font-mono text-[#5C5046]">
                        {ch.totalSeats} seats · D needs {ch.demMajorityTarget} · R needs {ch.gopMajorityTarget}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      {[
                        { field: 'demHoldovers', label: 'Democratic safe baseline', color: 'text-[#2B546E]' },
                        { field: 'gopHoldovers', label: 'Republican safe baseline', color: 'text-[#9E3F32]' }
                      ].map(({ field, label, color }) => (
                        <label key={field} className="block">
                          <span className={`text-[11px] font-semibold block mb-1 ${color}`}>{label}</span>
                          <input
                            type="number"
                            value={ch[field]}
                            onChange={e => {
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setMajorityBaselines(prev => ({
                                ...prev,
                                [key]: { ...prev[key], [field]: val }
                              }));
                            }}
                            className="w-full bg-[#FAF6F0] border border-[#D8CBB8] rounded-lg px-2.5 py-1.5 font-mono"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t border-[#D8CBB8]">
              <button
                onClick={() => setIsBaselineModalOpen(false)}
                className="px-5 py-2 rounded-lg bg-[#3B6E8C] hover:bg-[#2E5973] text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
