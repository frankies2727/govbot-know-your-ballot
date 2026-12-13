import { ArrowLeft, ChevronDown, Crosshair, ListChecks, Loader2, MapPin, Printer, Search, Share2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ClearButton } from '../components/ClearButton';
import { BrowsingBadge, BrowsingNotice, Confetti, HowBallotWorks, Locating, ProgressHead, ProgressLine, useCompactBar, usePinnedBar, useWide, SectionCards, SectionPanel, useBallotView, useDocumentMeta, BackToTop, ReportLink, SavedPicks, PlanReference, type SectionCard } from '../Bits';
import { Group } from '../Calendar';
import { GUIDES, guideUrl } from '../hosts';
import { routeHref } from '../lib/router';
import { asOfText, billItems, billUrl, changeItems, dateItems, Feed, type FeedItem, moneyItems, newsItems, sourceItems } from '../Feed';
import { Laws } from '../Laws';
import { ElectionTimeline } from './Timeline';
import { Headliners } from '../Headliners';
import { CommonQuestions } from '../CommonQuestions';
import { faqDates, faqFor } from '../seo/faq';
import type { StateSlug } from '../seo/copy';
import { isoDate, longDate } from '../seo/format';
import { stakes } from '../stakes';
import { ContentsColumn, ContentsDrawer } from '../Contents';
import { ElectionHeader } from '../ElectionHeader';
import { ballotNo, CandidateSheet, Compare, Incumbents, MeasureCard, RaceCard, WardServices } from '../Race';
import { BallotSearch, type Hit } from '../Search';
import { LandingBar, landingItems } from '../LandingBar';
import { ResultsProvider } from '../results';
import { drawShareCard, shareCard } from '../share';
import { PdfCard } from '../components/PdfCard';
import type { PdfSummary } from '../ballotPdf';
import { ReadOnlyContext, StateContext } from '../state';
import { BriefsContext, type Briefs } from '../briefs';
import { GovbotChrome } from '../GovbotChrome';
import { daysUntil, hasProgress, isDecided, readResumeLink, resumeLink, today, useNow, useOpen, useSaved, type Choice, type Saved, choiceState } from '../store';
import type { Candidate, Districts, Race } from '../types';
import { MoreGuides } from '../PlanToVote';
import '../ballot.css';
import { ballotFor, ballotForCounty, ballotIdsFor, inState } from './lookup';
import type { GuideSpec } from './spec';
import { useCandidateRoute } from '../CandidateLink';

// One guide for a whole state (Michigan, Minnesota, Wisconsin): the landing
// page with the statewide races, the address lookup, and the ballot view
// with its sections, plan, share, how-it-works and feed tabs. Everything
// that differs between states comes in through the spec.

/** A section colour as a real colour (the share card is drawn on a canvas, which can't read CSS variables). */
const cssColor = (v: string) => {
  const m = v.match(/^var\((--[\w-]+)\)$/);
  return m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || '#3DDC84' : v;
};

export function StateGuide({ spec }: { spec: GuideSpec }) {
  const { data, sections: SECTIONS, config, copy, links } = spec;
  const code = spec.code.toLowerCase();
  const storageKey = `know-your-ballot:${spec.slug}:${data.election.date}`;
  const shareUrl = guideUrl(spec.slug);
  const sectionTitles = useMemo(() => Object.fromEntries(SECTIONS.map((s) => [s.id, s.title])), [SECTIONS]);
  // The counties, A–Z, from the district maps; '' browses the whole state.
  const COUNTIES = data.counties ? Object.keys(data.counties) : [];
  const COUNTY_KEY = `kyb-${code}-county`;
  // The ballot view's own address, for links that open it in a new tab.
  const BALLOT_HREF = routeHref(`projects/know-your-ballot-${spec.slug}/ballot`);
  const everything = useMemo(() => ballotFor(data, null), [data]);
  const raceById = useMemo(() => new Map(data.races.map((r) => [r.id, r])), [data]);
  const sectionOf = (id: string) => SECTIONS.find((s) => s.id === id) ?? SECTIONS[0];

  /** A pick in words: what the contest is and what the voter chose. */
  const describePick = (id: string, c: Choice | undefined): { what: string; pick: string } => {
    const race = raceById.get(id);
    if (race) {
      const chosen = Array.isArray(c) ? race.candidates.filter((x) => c.includes(x.ballot)).map((x) => x.name).join(', ') : '';
      return { what: race.office, pick: chosen || (c === 'skip' ? 'Skip' : '—') };
    }
    const m = data.measures.find((x) => x.id === id);
    return { what: m?.title ?? id, pick: c === 'yes' ? 'Yes' : c === 'no' ? 'No' : c === 'skip' ? 'Skip' : '—' };
  };

  useDocumentMeta(`Know Your Ballot: ${spec.name}`);
  // The briefs are their own download, fetched once the page is up (src/briefs.ts).
  // A profile waits for them (a beat at most, only when the page opens on one), so its
  // endorsements and links don't arrive later and push everything down.
  const [briefs, setBriefs] = useState<Briefs>({});
  const [briefsReady, setBriefsReady] = useState(!spec.briefs);
  useEffect(() => {
    let live = true;
    spec.briefs?.().then((m) => { if (live) setBriefs(m.default); })
      .catch(() => {}) // offline: the cards just go without
      .finally(() => { if (live) setBriefsReady(true); });
    return () => { live = false; };
  }, [spec]);
  const [saved, setSaved] = useSaved(storageKey);
  const setBrowsing = (on: boolean) => setSaved((s) => ({ ...s, browsing: on || undefined }));
  const [tab, setTab] = useState<'ballot' | 'plan' | 'share' | 'how' | 'feed'>('ballot');
  const [incoming, setIncoming] = useState<Saved | null>(null);
  const [linkMsg, setLinkMsg] = useState('');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<{ busy: boolean; error: string; outside: boolean }>({ busy: false, error: '', outside: false });
  // Where the voter is, for the pin on the map (this session only; the
  // saved place keeps districts, never coordinates).
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [sheet, setSheet] = useState<{ race: Race; c: Candidate } | null>(null);
  const [comparing, setComparing] = useState<Race | null>(null);
  const [chosenSection, setChosenSection] = useState<string | null>(null);
  const [contentsOpen, setContentsOpen] = useState(false);
  const closeContents = useCallback(() => setContentsOpen(false), []);
  // Which print view the next print shows: the voter's picks, or a full sample ballot.
  const [printMode, setPrintMode] = useState<'picks' | 'sample'>('picks');
  const printAs = (mode: 'picks' | 'sample') => { setPrintMode(mode); setTimeout(() => window.print(), 50); };
  const barRef = usePinnedBar();
  const [toast, setToast] = useState('');
  const [party, setParty] = useState(false);
  const [shareMsg, setShareMsg] = useState('');

  const districts = saved.place?.districts ?? null;
  // With no address, one county can be browsed: its statewide races plus the
  // districts that reach into it. Remembered on this device.
  const [county, setCountyState] = useState(() => { try { return localStorage.getItem(COUNTY_KEY) || ''; } catch { return ''; } });
  const setCounty = (c: string) => { setCountyState(c); try { localStorage.setItem(COUNTY_KEY, c); } catch { /* private mode */ } };
  const browsingCounty = !districts && county ? county : null;
  const region = browsingCounty ? `${browsingCounty} County` : spec.name;
  // The details view has its own URL; with saved progress the first open goes straight there.
  const [showBallot, showView] = useBallotView(`know-your-ballot-${spec.slug}`);
  // Every voter has the same ballot when there's no lookup: that ballot is theirs, picks and all.
  const browse = () => {
    if (spec.lookup) setBrowsing(true);
    else if (!saved.place) setSaved((s) => ({ ...s, place: { label: spec.name, districts: {} } }));
    showView(true);
  };
  // Plan to vote's reference note: back to the landing page, at the next election's notes.
  const showNext = () => { showView(false); requestAnimationFrame(() => requestAnimationFrame(() => scrollTo(document.getElementById('kyb-next')))); };
  const daysLeft = daysUntil(data.election.date);

  // ---- the voter's ballot and their progress through it --------------------
  const ballot = useMemo(() => (browsingCounty ? ballotForCounty(data, browsingCounty) : ballotFor(data, districts)), [data, districts, browsingCounty]);
  const sections = useMemo(() => SECTIONS.map((s) => {
    const ids = s.id === 'measures' ? ballot.measures.map((m) => m.id) : ballot.races.filter((r) => r.section === s.id).map((r) => r.id);
    return { ...s, ids, done: ids.filter((id) => isDecided(saved.picks[id])).length };
  }).filter((s) => s.ids.length), [SECTIONS, ballot, saved.picks]);
  const sectionFor = (id: string) => raceById.get(id)?.section ?? 'measures';
  // The News Feed's items, for its tab and the landing page.
  const feed = useMemo(() => [
    ...changeItems(data.changes ?? [], (c) => (c.kind === 'money' ? { name: copy.moneyFilings, url: data.sources.money.url } : { name: 'Ballotpedia candidate lists', url: links.ballotpedia })),
    ...newsItems(data.news ?? []),
    ...sourceItems(data.races, briefs, today()),
    // A guide whose refresh doesn't log money reports gets each race's totals instead.
    ...((data.changes ?? []).some((c) => c.kind === 'money') ? [] : moneyItems(data.races, { name: copy.moneyFilings, url: data.sources.money.url })),
    ...billItems(data.laws ?? [], billUrl, copy.legislature),
    ...dateItems(spec.keyDates, today(), { name: links.datesSource, url: links.dates }),
  ], [data, briefs, copy, links, spec.keyDates]);
  const dataAsOf = data.sources.candidates.checked ?? isoDate(data.sources.candidates.asOf);
  const total = sections.reduce((n, s) => n + s.ids.length, 0);
  const done = sections.reduce((n, s) => n + s.done, 0);
  const allDone = total > 0 && done === total;

  const choose = useCallback((id: string, c: Choice) => setSaved((s) => ({ ...s, picks: { ...s.picks, [id]: c } })), [setSaved]);
  const openSheet = useCallback((race: Race, c: Candidate) => setSheet({ race, c }), []);
  // A candidate's own address (/…/candidates/<race>/<name>, their Share link) opens their profile.
  const leaveCandidate = useCandidateRoute(spec.slug, data.races, openSheet);
  const openCompare = useCallback((race: Race) => setComparing(race), []);
  const setPlan = useCallback((k: string, v: boolean | string) => setSaved((s) => ({ ...s, plan: { ...s.plan, [k]: v } })), [setSaved]);

  // Cheer each section as it's finished, and the whole ballot once.
  const prevDone = useRef<Record<string, boolean> | null>(null);
  const prevDistricts = useRef(districts);
  useEffect(() => {
    const now = Object.fromEntries(sections.map((s) => [s.id, s.done === s.ids.length]));
    const before = prevDone.current;
    prevDone.current = now;
    const sameBallot = prevDistricts.current === districts;
    prevDistricts.current = districts;
    if (!before || !saved.place || !sameBallot) return;
    if (allDone && !Object.values(before).every(Boolean)) { setParty(true); setToast('🎉 Your whole ballot is ready! Print it or share your progress.'); return; }
    const finished = sections.find((s) => now[s.id] && !before[s.id]);
    if (finished) {
      const left = sections.filter((s) => !now[s.id]).length;
      setToast(`✅ ${finished.title}: done! ${left} section${left === 1 ? '' : 's'} to go.`);
    }
  }, [sections, allDone, saved.place, districts]);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);

  // A #resume link (opened, or pasted into this tab): load it, asking first
  // if this device already has progress, then drop it from the address bar.
  const savedRef = useRef(saved);
  savedRef.current = saved;
  useEffect(() => {
    const take = () => {
      if (!location.hash.startsWith('#resume=')) return;
      readResumeLink(location.hash).then((link) => {
        history.replaceState(null, '', location.pathname + location.search);
        if (!link) { setToast('That saved-progress link didn’t work. It may be cut off; try copying it again.'); return; }
        if (hasProgress(savedRef.current)) { setIncoming(link); return; }
        setSaved(link);
      });
    };
    take();
    window.addEventListener('hashchange', take);
    return () => window.removeEventListener('hashchange', take);
  }, [setSaved]);

  const scrollTo = (el: Element | null) =>
    el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const openSection = (sectionId: string) => {
    setTab('ballot');
    setChosenSection(sectionId);
    requestAnimationFrame(() => scrollTo(document.getElementById(`sec-${sectionId}`)?.closest('section') ?? null));
  };
  // A jump to a contest the browsed county doesn't show (a search result, a
  // link) first goes back to the whole state, then jumps once it renders.
  const pendingJump = useRef<[string, string] | null>(null);
  const shown = (id: string) => ballot.races.some((r) => r.id === id) || ballot.measures.some((m) => m.id === id);
  useEffect(() => {
    const p = pendingJump.current;
    if (!p || !shown(p[1])) return;
    // The county has changed; open the section, and once the card is on the page, go to it.
    if (document.getElementById(`race-${p[1]}`)) { pendingJump.current = null; jumpTo(p[0], p[1]); } else { setTab('ballot'); setChosenSection(p[0]); }
  }); // after every render: the county change has to land first
  const jumpTo = (sectionId: string, id: string) => {
    if (browsingCounty && !shown(id)) { pendingJump.current = [sectionId, id]; setCounty(''); return; }
    setTab('ballot');
    setChosenSection(sectionId);
    // Two frames: the section has to render, and the pinned bar has to settle.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.getElementById(`race-${id}`);
      scrollTo(el);
      el?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    }));
  };
  // Links to a race: #race=<id>. Then tidy the address bar.
  const raceLink = useRef<() => void>(() => {});
  raceLink.current = () => {
    const m = location.hash.match(/^#race=([^&]+)/);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    const id = decodeURIComponent(m[1]);
    const race = raceById.get(id);
    // A ballot question (the landing page's search links those too).
    if (!race) { if (data.measures.some((x) => x.id === id)) { if (!showBallot) browse(); jumpTo('measures', id); } return; }
    if (districts && !ballotIdsFor(data, districts).has(race.id)) { setToast(`${race.office} isn’t on the ballot at your address. Use the search to see it.`); return; }
    if (!showBallot) browse();
    jumpTo(race.section, race.id);
  };
  useEffect(() => {
    const take = () => raceLink.current();
    take();
    window.addEventListener('hashchange', take);
    return () => window.removeEventListener('hashchange', take);
  }, []);

  // ---- address -> districts --------------------------------------------------
  const place = async (lat: number, lng: number, label: string) => {
    if (!spec.lookup) return;
    const d = await spec.lookup.districtsAt(lat, lng, data);
    if (!(spec.inArea ?? inState)(d)) { setStatus({ busy: false, error: '', outside: true }); return; }
    // A new address means a new ballot: statewide picks still stand, picks
    // for races that aren't on this ballot are dropped rather than lingering.
    const onBallot = ballotIdsFor(data, d);
    const decided = (Object.entries(saved.picks) as [string, Choice][]).filter(([, c]) => isDecided(c));
    const cleared = decided.filter(([id]) => !onBallot.has(id)).length;
    setSaved((s) => ({ ...s, place: { label, districts: d }, picks: Object.fromEntries(Object.entries(s.picks).filter(([id]) => onBallot.has(id))) }));
    setPin({ lat, lng });
    if (decided.length) setToast(cleared ? `Kept ${decided.length - cleared} pick${decided.length - cleared === 1 ? '' : 's'}; cleared ${cleared} not on this ballot.` : `Your ${decided.length} pick${decided.length === 1 ? '' : 's'} carried over.`);
    setStatus({ busy: false, error: '', outside: false });
    setBrowsing(false);
    showView(true);
    window.scrollTo({ top: 0 });
  };
  const lookUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!spec.lookup || !address.trim() || status.busy) return;
    setStatus({ busy: true, error: '', outside: false });
    try {
      const hit = await spec.lookup.geocode(address.trim());
      if (!hit) { setStatus({ busy: false, error: `We couldn’t find that address in ${spec.name}. Try the street number, name and city, like “${copy.exampleAddress}”.`, outside: false }); return; }
      await place(hit.lat, hit.lng, hit.label);
    } catch {
      setStatus({ busy: false, error: 'The address search didn’t answer. Check your connection, or use your location instead.', outside: false });
    }
  };
  const useLocation = () => {
    if (!navigator.geolocation) { setStatus({ busy: false, error: 'This browser can’t share your location. Type your address instead.', outside: false }); return; }
    setStatus({ busy: true, error: '', outside: false });
    navigator.geolocation.getCurrentPosition(
      (p) => { place(p.coords.latitude, p.coords.longitude, 'Your current location').catch(() => setStatus({ busy: false, error: 'Something went wrong. Try typing your address.', outside: false })); },
      () => setStatus({ busy: false, error: 'Location wasn’t shared. Type your address instead.', outside: false }),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };
  const changeAddress = () => {
    setSaved((s) => ({ ...s, place: null, browsing: undefined }));
    setPin(null);
    setTab('ballot');
    showView(false);
    window.scrollTo({ top: 0 });
  };

  const saveLink = async (send: boolean) => {
    setLinkMsg('');
    const url = await resumeLink(saved, shareUrl);
    try {
      if (send && navigator.share) { await navigator.share({ title: 'My ballot progress', url }); setPlan('shared', true); return; }
      await navigator.clipboard.writeText(url);
      setLinkMsg('Link copied. Paste it somewhere safe, like a note or a text to yourself.');
      setPlan('shared', true);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setLinkMsg('Couldn’t copy automatically on this device. Try “Send it to myself”.');
    }
  };
  /** What the PDF carries: the voter's districts, their plan and every contest on their ballot with their pick. */
  const pdfSummary = (): PdfSummary => ({
    state: spec.name, region,
    districts: districts ? spec.districtChips.filter(([k]) => districts[k as keyof Districts]).map(([k, label]) => `${label} ${districts[k as keyof Districts]}`) : [],
    electionDate: data.election.date, daysLeft, url: shareUrl,
    sections: sections.map((s) => ({
      title: s.title, color: cssColor(s.color),
      rows: s.ids.map((id) => ({ ...describePick(id, saved.picks[id]), state: choiceState(saved.picks[id]) })),
    })),
    plan: saved.plan,
    dates: spec.keyDates,
    notes: copy.notesLine,
    official: { label: links.myInfoLabel.replace(/^./, (c) => c.toUpperCase()), url: links.myInfo },
  });

  const doShare = async () => {
    setShareMsg('');
    try {
      const blob = await drawShareCard({
        done, total, daysLeft, url: shareUrl, place: spec.name,
        sections: sections.map((s) => ({ title: s.title, color: cssColor(s.color), done: s.done, total: s.ids.length })),
      });
      setPlan('shared', true);
      setShareMsg((await shareCard(blob, shareUrl)) === 'downloaded' ? 'Saved the image: post it anywhere.' : 'Thanks for spreading the word!');
    } catch {
      setShareMsg('Couldn’t make the image on this device.');
    }
  };

  const current = sections.find((s) => s.id === chosenSection)?.id ?? (sections.find((s) => s.done < s.ids.length) ?? sections[0])?.id ?? null;
  const contents = {
    sections, current,
    isDone: (id: string) => isDecided(saved.picks[id]),
    labelOf: (id: string) => describePick(id, undefined).what,
    onSection: openSection,
    onRace: jumpTo,
  };
  const picksFor = (id: string) => { const c = saved.picks[id]; return Array.isArray(c) ? c : []; };
  const togglePick = (race: Race, b: number) => {
    const cur = picksFor(race.id);
    choose(race.id, cur.includes(b) ? cur.filter((x) => x !== b) : race.voteFor === 1 ? [b] : [...cur, b].slice(-race.voteFor));
  };

  // ---- screens ------------------------------------------------------------------
  // The three views. On phones, while the browsing notice is up, they scroll
  // away with the page instead of sitting in the sticky bar.
  const views = ([['ballot', 'My Ballot'], ['plan', 'Plan to vote'], ['share', 'Save & share'], ['how', 'How it works'], ['feed', 'News Feed']] as const).map(([id, label]) => (
    <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => { setTab(id); window.scrollTo({ top: 0 }); }}
      className={`min-h-[44px] rounded-xl font-bold border-2 border-[var(--gb-text)] ${tab === id ? 'bg-[var(--gb-text)] text-[var(--gb-bg)]' : 'text-[var(--gb-text)]'}`}>
      {label}
    </button>
  ));

  const wide = useWide();
  const { compact, keep } = useCompactBar(wide);
  // The view tabs, search and browsing notice: in the sticky bar on wide screens, scrolling under it on phones so the ballot gets the screen.
  // On phones the search is in the pinned bar instead, behind a button there (`searching`).
  const [searching, setSearching] = useState(false);
  const search = (inBar: boolean) => (
    <BallotSearch ballot={browsingCounty ? everything : ballot} everywhere={districts ? everything : undefined} sections={sectionTitles} onJump={(h) => jumpTo(h.section, h.id)}
      autoFocus={inBar} onClose={inBar ? () => setSearching(false) : undefined} />
  );
  // The views, search and notice. Wide screens: once the page has scrolled (`compact`) the pinned
  // bar keeps only the ring, the count and the search, on one row.
  const tools = (compact = false) => (
    <>
      {!compact && <nav aria-label="Views" className="mt-3 w-full grid grid-cols-3 sm:grid-cols-5 gap-2">{views}</nav>}
      {wide && <div className={compact ? 'min-w-0 flex-1' : 'mt-3 w-full'}>{search(false)}</div>}
      {!compact && !saved.place && spec.lookup && <div className="w-full"><BrowsingNotice region={region} onAddAddress={changeAddress}
        counties={COUNTIES.length ? { list: COUNTIES, value: county, onChange: setCounty, all: `All of ${spec.name}` } : undefined} /></div>}
    </>
  );
  const { PlanToVote } = spec;
  const Sources = () => <SourcesCard spec={spec} />;

  return (
    <BriefsContext.Provider value={briefs}>
    <ResultsProvider value={spec.results}>
    <StateContext.Provider value={config}>
    <ReadOnlyContext.Provider value={!saved.place}>
    <GovbotChrome>
    <div className={`kyb ${spec.cssClass} min-h-[100dvh] bg-[var(--gb-bg)] text-[var(--gb-text)] selection:bg-[var(--kyb-accent)] selection:text-[var(--gb-bg)]`}>
      <div className="max-w-[1920px] mx-auto px-4 sm:px-[clamp(1.5rem,4vw,4rem)] pb-24 print:hidden">
        {!showBallot ? (
          <Landing spec={spec} everything={everything} ballotHref={BALLOT_HREF}
            address={address} setAddress={setAddress} status={status} onSubmit={lookUp} onLocate={useLocation} daysLeft={daysLeft}
            onBrowse={() => { browse(); window.scrollTo({ top: 0 }); }}
            onSearchJump={(h) => { browse(); jumpTo(h.section, h.id); }}
            onOpenRace={(race) => { browse(); jumpTo(race.section, race.id); }}
            onOpenCandidate={openSheet}
            onOpenSection={(sectionId, id) => { browse(); jumpTo(sectionId, id); }}
            onCompare={openCompare}
            feed={feed} dataAsOf={dataAsOf} onFeedJump={(id) => { browse(); jumpTo(sectionFor(id), id); }}
            place={saved.place?.label} onContinue={() => showView(true)}
            saved={Object.keys(saved.picks).length}
            onStartFresh={() => { setSaved((s) => ({ ...s, picks: {}, plan: {} })); setToast('Cleared. Starting fresh.'); }}
          />
        ) : (
          <>
            <div ref={barRef} className="sticky top-[calc(var(--kyb-top)+6px)] z-30 -mx-2 sm:-mx-3 px-4 sm:px-6 py-2 lg:py-3 kyb-glass">
              <div className="">
                {/* Phones: the progress row, with a button that swaps it for the search (same height, so the bar doesn't jump). */}
                {wide ? (
                  <div className="flex flex-wrap items-center gap-x-4">
                    <div className={compact ? 'shrink-0' : 'min-w-0 w-full'}><ProgressHead wide compact={compact} onContents={() => setContentsOpen(true)} done={done} total={total} allDone={allDone} place={saved.place?.label} region={region} onChangeAddress={spec.lookup ? changeAddress : undefined} /></div>
                    {tools(compact)}
                  </div>
                ) : searching ? (
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">{search(true)}</div>
                    <button type="button" onClick={() => setSearching(false)} aria-label="Close search"
                    className="shrink-0 w-11 h-11 rounded-xl border-2 border-[var(--gb-text)] flex items-center justify-center text-[var(--gb-text)] hover:bg-[var(--kyb-chip)]">
                    <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1"><ProgressHead wide={false} onContents={() => setContentsOpen(true)} done={done} total={total} allDone={allDone} place={saved.place?.label} region={region} onChangeAddress={spec.lookup ? changeAddress : undefined} /></div>
                    <button type="button" onClick={() => setSearching(true)} aria-label="Search races, candidates, judges or questions"
                    className="shrink-0 w-11 h-11 rounded-xl border-2 border-[var(--gb-text)] flex items-center justify-center text-[var(--gb-text)] hover:bg-[var(--kyb-chip)]">
                    <Search className="w-5 h-5" aria-hidden="true" />
                  </button>
                  </div>
                )}
              </div>
            </div>
              {keep}
              <div className="pt-5 space-y-2"><ElectionHeader date={data.election.date} name={copy.electionName} />
                {dataAsOf && <p className="inline-block rounded-full border-2 border-[var(--gb-blue-hi)] px-3 py-0.5 text-sm font-bold">Data as of {asOfText(dataAsOf)}</p>}</div>
              {!wide && <div className="pt-3"><ProgressLine done={done} total={total} allDone={allDone} place={saved.place?.label} region={region} onChangeAddress={spec.lookup ? changeAddress : undefined} />{tools()}</div>}
              {!wide && !saved.place && <BrowsingBadge region={region} onAddAddress={changeAddress} />}
            <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8 lg:items-start pt-4">
              <ContentsColumn {...contents} />
              <ContentsDrawer {...contents} onSection={(id) => { setTab('ballot'); setChosenSection(id); }} open={contentsOpen} onClose={closeContents} />
              <div className="min-w-0">

              {tab === 'ballot' && (
                <div className="space-y-8 pt-6">
                  {incoming && (
                    <div role="alertdialog" aria-label="Load saved progress?" className="rounded-2xl border-2 border-[var(--kyb-accent)] bg-[var(--gb-surface)] p-4 space-y-3">
                      <p className="font-black">Load progress from your saved link?</p>
                      <p className="text-[15px]">It has {Object.keys(incoming.picks).length} decisions. This device has {Object.keys(saved.picks).length}. Loading replaces what’s here.</p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => { setSaved(incoming); setIncoming(null); }} className="min-h-[44px] rounded-xl bg-[var(--kyb-accent)] px-4 font-black text-[var(--kyb-accent-ink)]">Load my saved link</button>
                        <button type="button" onClick={() => setIncoming(null)} className="min-h-[44px] rounded-xl border-2 border-[var(--gb-text)] px-4 font-bold">Keep this device’s</button>
                      </div>
                    </div>
                  )}
                  <WhereYouVote spec={spec} districts={districts} pin={pin} onChange={changeAddress} />
                  {browsingCounty && (
                    <div className="rounded-2xl border-[3px] border-[var(--gb-amber-hi)] bg-[var(--gb-surface)] p-4 space-y-2 text-[15px] leading-relaxed">
                      <p className="font-black">{browsingCounty} County: {copy.countyScope} ({ballot.races.length + ballot.measures.length} contests)</p>
                      <p>Your own ballot has one of each district, not all of them; <button type="button" onClick={changeAddress} className="font-bold underline">enter your address</button> to narrow it down. {copy.notCarried} aren’t in here: your sample ballot at <a className="font-bold underline" href={links.myInfo} target="_blank" rel="noreferrer noopener">{links.myInfoLabel} ↗</a> has them.</p>
                    </div>
                  )}

                  {sections.filter((s) => s.id === current).map((s) => {
                    const at = sections.indexOf(s);
                    const next = sections[at + 1];
                    return (
                      <section key={s.id} aria-labelledby={`sec-${s.id}`} className="space-y-4 scroll-mt-[calc(var(--kyb-top)+var(--kyb-bar,260px)+16px)]">
                        <div className="flex items-center gap-3 rounded-2xl px-4 py-3" style={{ background: s.color, color: s.ink }}>
                          <span className="text-2xl" aria-hidden="true">{s.emoji}</span>
                          <h2 id={`sec-${s.id}`} className="flex-1 text-xl">
                            <span className="block text-xs font-bold uppercase tracking-[0.18em]">Level {at + 1} of {sections.length}</span>
                            {s.title}
                          </h2>
                          <span className="rounded-full bg-[var(--gb-bg)] px-3 py-1 text-sm font-black text-[var(--gb-text)]">{s.done}/{s.ids.length}</span>
                        </div>
                        {copy.sectionNotes[s.id] && <p className="text-[15px] leading-relaxed">{copy.sectionNotes[s.id]}</p>}
                        <div className="kyb-scroll">
                          {s.id === 'measures'
                            ? ballot.measures.map((m) => <MeasureCard key={m.id} color={s.color} m={m} choice={saved.picks[m.id]} onChoose={choose} />)
                            : s.ids.map((id) => (
                              <RaceCard key={id} race={raceById.get(id)!} color={s.color} ink={s.ink} numbered={raceById.get(id)!.numbered === true} choice={saved.picks[id]} onChoose={choose} onInfo={openSheet} onCompare={openCompare} />
                            ))}
                        </div>
                        {next ? (
                          <button type="button" onClick={() => openSection(next.id)} className="w-full flex items-center justify-between gap-3 min-h-[56px] rounded-2xl px-5 font-black text-lg" style={{ background: next.color, color: next.ink }}>
                            <span>Next: {next.emoji} {next.title}</span><span aria-hidden="true">→</span>
                          </button>
                        ) : (
                          <p className="rounded-2xl border border-[var(--gb-border)] p-4 font-bold">That’s the last section. {allDone ? 'Your ballot is ready to print or share. 🎉' : 'Use the contents to find any races left.'}</p>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}

              {tab === 'how' && (
                <div className="pt-6">
                  <HowBallotWorks storageKey={`kyb-${code}-how-open`} defaultOpen title={copy.howItWorks.title}>
                    {copy.howItWorks.body}
                  </HowBallotWorks>
                </div>
              )}

              {tab === 'feed' && (
                <div className="pt-6">
                  <Feed storageKey={`kyb-${code}-feed-open`} onJump={(id) => jumpTo(sectionFor(id), id)} items={feed} asOf={dataAsOf} />
                </div>
              )}

              {tab === 'plan' && (
                <div className="pt-6 space-y-6">
                  {daysLeft < 0 && <PlanReference date={data.election.date} onNext={showNext} />}
                  <PlanToVote plan={saved.plan} setPlan={setPlan} county={districts?.county} ballotDone={allDone} />
                  <KeyDates spec={spec} />
                  <MoreGuides guides={spec.guides} storageKey={`kyb-${code}-guides-open`} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button type="button" onClick={() => printAs('picks')} className="inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl border-2 border-[var(--gb-text)] font-black hover:bg-[var(--kyb-chip)]">
                      <Printer className="w-5 h-5" aria-hidden="true" /> Print My Ballot
                    </button>
                    <button type="button" onClick={() => printAs('sample')} className="inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl border-2 border-[var(--gb-text)] font-black hover:bg-[var(--kyb-chip)]">
                      <Printer className="w-5 h-5" aria-hidden="true" /> Print a full sample ballot
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed">“My Ballot” is your picks, one line per race. The sample ballot lists <strong>every</strong> candidate and question on {saved.place ? 'your' : `the ${spec.name}`} ballot with boxes to mark. The official sample ballot at <a className="font-bold underline text-[var(--gb-link)]" href={links.myInfo} target="_blank" rel="noreferrer noopener">{links.myInfoLabel} ↗</a> is the one to trust for order and wording, and it has the local races this guide doesn’t carry.</p>
                </div>
              )}

              {tab === 'share' && (
                <div className="pt-6 space-y-5">
                  <section className="rounded-2xl border-2 border-[var(--kyb-accent)] bg-[var(--gb-surface)] p-5 space-y-3" aria-labelledby="kyb-keep">
                    <h2 id="kyb-keep" className="text-2xl font-black leading-tight">💾 Keep your progress</h2>
                    <p className="text-[15px] leading-relaxed">Your picks save on this device automatically. To pick up on another phone or computer, or in case your browser clears its data, save a link: opening it brings everything back.</p>
                    <div className="flex flex-wrap gap-2">
                      {typeof navigator !== 'undefined' && 'share' in navigator && (
                        <button type="button" onClick={() => saveLink(true)} className="min-h-[48px] rounded-xl bg-[var(--kyb-accent)] px-4 font-black text-[var(--kyb-accent-ink)]">Send it to myself</button>
                      )}
                      <button type="button" onClick={() => saveLink(false)} className="min-h-[48px] rounded-xl border-2 border-[var(--gb-text)] px-4 font-bold">Copy my link</button>
                    </div>
                    {linkMsg && <p role="status" className="font-bold">{linkMsg}</p>}
                    <p className="text-sm">🔒 The link holds your picks and districts, not your street address. Keep it to yourself.</p>
                  </section>
                  <PdfCard summary={pdfSummary} accent="var(--kyb-accent)" disabled={total === 0} />
                  <h2 className="text-2xl font-black leading-tight">Share with your friends and family</h2>
                  <p className="text-[15px] leading-relaxed">Share a card with your progress: how many races you’ve researched, section by section. <strong>It never shows who you picked.</strong></p>
                  <div className="rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] p-5 space-y-3">
                    {sections.map((s) => (
                      <div key={s.id}>
                        <div className="flex justify-between font-bold"><span>{s.title}</span><span>{s.done}/{s.ids.length}</span></div>
                        <div className="h-3 rounded-full bg-[var(--kyb-chip)] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(s.done / s.ids.length) * 100}%`, background: s.color }} /></div>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={doShare} className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] rounded-xl bg-[var(--gb-amber-hi)] font-black text-lg text-[var(--gb-bg)]">
                    <Share2 className="w-5 h-5" aria-hidden="true" /> Share my progress
                  </button>
                  {shareMsg && <p role="status" className="font-bold text-center">{shareMsg}</p>}
                </div>
              )}
              </div>
            </div>
          </>
        )}

        {/* The ballot view ends with the sources; the landing page carries them above "Beyond your ballot". */}
        {showBallot && (
          <div className="mt-12 space-y-8">
            <hr className="border-0 h-[3px] rounded-full bg-[var(--gb-text)]" />
            <Sources />
          </div>
        )}
      </div>

      <PrintBallot spec={spec} sections={sections} picks={saved.picks} label={saved.place?.label} sample={printMode === 'sample'} describePick={describePick} />

      {sheet && briefsReady && (
        <CandidateSheet race={sheet.race} c={sheet.c} color={sectionOf(sheet.race.section).color} ink={sectionOf(sheet.race.section).ink} numbered={sheet.race.numbered === true}
          picked={picksFor(sheet.race.id).includes(sheet.c.ballot)}
          onPick={() => togglePick(sheet.race, sheet.c.ballot)}
          onShowRace={showBallot ? undefined : () => { const race = sheet.race; setSheet(null); browse(); jumpTo(race.section, race.id); }}
          onClose={() => { setSheet(null); leaveCandidate(); }} />
      )}
      {comparing && (
        <Compare race={comparing} color={sectionOf(comparing.section).color} ink={sectionOf(comparing.section).ink} numbered={comparing.numbered === true} picked={picksFor(comparing.id)}
          onPick={(b) => togglePick(comparing, b)}
          onClose={() => setComparing(null)} />
      )}
      {toast && (
        <div role="status" className="fixed bottom-6 inset-x-4 z-[55] mx-auto max-w-md rounded-2xl bg-[var(--gb-text)] px-5 py-4 text-center font-black text-[var(--gb-bg)] shadow-2xl print:hidden">{toast}</div>
      )}
      {party && <Confetti onDone={() => setParty(false)} />}
      <BackToTop />
    </div>
    </GovbotChrome>
    </ReadOnlyContext.Provider>
    </StateContext.Provider>
    </ResultsProvider>
    </BriefsContext.Provider>
  );
}

// ---- pieces ------------------------------------------------------------------------

/** "2027-02-23" -> "Tue, Feb 23, 2027", and without the weekday "Feb 23, 2027". */
const dayOf = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const shortDay = (iso: string) => dayOf(iso).replace(/^\w+, /, '');

function Landing({ spec, everything, ballotHref, address, setAddress, status, onSubmit, onLocate, onBrowse, onSearchJump, onOpenRace, onOpenCandidate, onOpenSection, onCompare, place, onContinue, daysLeft, saved, onStartFresh, feed, dataAsOf, onFeedJump }: {
  spec: GuideSpec; everything: ReturnType<typeof ballotFor>; ballotHref: string;
  address: string; setAddress: (s: string) => void; status: { busy: boolean; error: string; outside: boolean };
  onSubmit: (e: FormEvent) => void; onLocate: () => void; onBrowse: () => void; onSearchJump: (h: Hit) => void; onOpenRace: (r: Race) => void; onOpenCandidate: (r: Race, c: Candidate) => void;
  onOpenSection: (sectionId: string, id: string) => void; onCompare: (r: Race) => void; /** A saved ballot to go back to. */ place?: string; onContinue: () => void;
  daysLeft: number; saved: number; onStartFresh: () => void;
  feed: FeedItem[]; dataAsOf?: string; onFeedJump: (id: string) => void;
}) {
  const { data, sections: SECTIONS, config, copy, Map } = spec;
  // The questions voters ask, from the same sourced data and copy as the rest of the page (the page's FAQ markup says these words too).
  const faq = useMemo(() => (spec.faq ? spec.faq(data) : faqFor({ slug: spec.slug as StateSlug, races: data.races, measures: data.measures, asOf: isoDate(data.sources.candidates.asOf), explainOffice: config.explainOffice, keyDates: faqDates(spec.keyDates) })), [spec, data, config]);
  // The statewide races everyone votes on, for the quick tour; the rest of
  // the ballot by section, for the cards under them; the questions as a card
  // among the statewide races.
  const { headliners, more, questions } = useMemo(() => {
    const headliners = data.races.filter((r) => !r.area);
    const more: SectionCard[] = SECTIONS.map((s) => {
      const races = s.id === 'measures' ? [] : data.races.filter((r) => r.section === s.id && r.area);
      return { ...s, n: races.length, hint: 'By district', items: races.map((r) => ({ id: r.id, title: r.office, sub: config.areaLabel(r), race: r, about: config.explainOffice(r.office), why: stakes(r, config.electionDate, config.listFinal !== false) })) };
    }).filter((c) => c.n > 0);
    const questions: SectionCard = { ...SECTIONS.find((s) => s.id === 'measures')!, n: data.measures.length, hint: `${(copy.everyone ?? 'statewide').replace(/^./, (c) => c.toUpperCase())} · yes or no on each`, items: data.measures.map((m) => ({ id: m.id, title: m.title, sub: 'Statewide', question: m.question, plain: m.plain })) };
    return { headliners, more, questions };
  }, [data, SECTIONS, config]);
  const sectionTitles = useMemo(() => Object.fromEntries(SECTIONS.map((s) => [s.id, s.title])), [SECTIONS]);
  // Spins while the browser finds you and the lookup runs.
  const [locating, setLocating] = useState(false);
  useEffect(() => { if (!status.busy) setLocating(false); }, [status.busy]);
  const byDistrict = data.races.length - headliners.length;
  // Fetch the district maps (hundreds of KB) only once the voter reaches for the
  // address box or "use my location", so the download runs while they type and
  // nobody who just reads pays for it.
  const prefetchMaps = () => { if (spec.lookup) Promise.resolve(spec.lookup.prefetchDistricts()).catch(() => {}); };
  const others = GUIDES.filter((g) => g.id !== spec.slug);
  const everyone = copy.everyone ?? 'statewide';
  return (
    <div className="space-y-10 pt-4">
      {/* Pinned under govbot's header all the way down: the page's contents and its search. */}
      <LandingBar items={landingItems(more, headliners, SECTIONS, questions.n > 0 ? questions : undefined, `The ${everyone} races`, feed.length > 0)} search={(slot) => (
        <BallotSearch ballot={everything} sections={sectionTitles} onJump={onSearchJump} hrefFor={(h) => `${ballotHref}#race=${encodeURIComponent(h.id)}`} {...slot} />
      )} />
      <header className="flex flex-col-reverse md:flex-row md:items-center gap-6 md:gap-12">
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-[13px] font-bold uppercase tracking-[0.18em]">{copy.overline}</p>
          <h1 className="text-[40px] sm:text-5xl leading-[1.02]">{copy.heading}</h1>
          <p className="font-[family-name:var(--gb-font-display)] text-xl">{daysLeft < 0 ? `Every race on the ${longDate(data.election.date).replace(/^\w+, /, '')} ballot, as voters saw it.` : 'Every race on your ballot, explained before you vote.'}</p>
          <p className="font-semibold">
            {daysLeft < 0 ? 'Election Day was ' : 'Election Day: '}{dayOf(data.election.date)}{daysLeft > 0 ? <> · <span className="rounded-full bg-[var(--gb-primary)] px-2.5 py-0.5 font-bold text-[var(--gb-on-primary)]">{daysLeft} days to go</span></> : daysLeft === 0 ? ' · Today!' : ''}
          </p>
          {dataAsOf && <p className="inline-block rounded-full border-2 border-[var(--gb-blue-hi)] px-3 py-0.5 text-sm font-bold">Data as of {asOfText(dataAsOf)}</p>}
          <ul className="space-y-1 text-[15px] leading-relaxed max-w-[62ch]" aria-label={daysLeft < 0 ? 'What was on the ballot' : 'What you’ll vote on'}>
            {copy.bullets.map((b) => <li key={b} className="flex gap-2"><span aria-hidden="true" className="font-black text-[var(--gb-primary)]">&gt;</span><span>{b}</span></li>)}
          </ul>
        </div>
        <div className="w-[240px] md:w-[380px] md:max-w-[42%] shrink-0 self-center"><Map /></div>
      </header>

      {spec.lookup ? (
        <form id="kyb-find" onSubmit={onSubmit} onFocus={prefetchMaps} onPointerDown={prefetchMaps} className="space-y-3 max-w-3xl scroll-mt-[var(--kyb-bar,0px)]">
          <label htmlFor="kyb-address" className="block font-black text-lg">Your address in {spec.name}</label>
          <div className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none" aria-hidden="true" />
              <input id="kyb-address" name="address" type="text" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)}
                placeholder={copy.addressPlaceholder}
                className="w-full min-h-[56px] rounded-2xl border-2 border-[var(--gb-border)] bg-[var(--gb-surface)] pl-12 pr-12 text-lg font-bold text-[var(--gb-text)] focus:border-[var(--kyb-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gb-text)]" />
              {address && <ClearButton onClear={() => setAddress('')} className="right-2 text-[var(--gb-text)] hover:bg-[var(--kyb-chip)]" />}
            </div>
            <button type="submit" disabled={status.busy} className="shrink-0 min-h-[56px] rounded-2xl bg-[var(--kyb-accent)] px-5 font-black text-[var(--kyb-accent-ink)] disabled:cursor-wait inline-flex items-center gap-2">
              <Search className="w-5 h-5" aria-hidden="true" /><span className="hidden sm:inline">{status.busy ? 'Finding…' : 'Find my ballot'}</span><span className="sm:hidden">{status.busy ? '…' : 'Go'}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <button type="button" onClick={() => { setLocating(true); onLocate(); }} disabled={status.busy} aria-busy={locating} className="inline-flex items-center gap-2 min-h-[44px] font-bold underline underline-offset-4 disabled:cursor-wait">
              {locating ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Crosshair className="w-5 h-5" aria-hidden="true" />} {locating ? 'Finding where you are…' : 'Use my current location'}
            </button>
            <Locating show={locating} />
            <button type="button" onClick={onBrowse} className="inline-flex items-center gap-2 min-h-[44px] font-bold underline underline-offset-4">
              <ListChecks className="w-5 h-5" aria-hidden="true" /> No address? Browse every race
            </button>
          </div>
          <SavedPicks place={place} saved={saved} onContinue={onContinue} onStartFresh={onStartFresh} />
          {status.error && <p role="alert" className="rounded-xl bg-[var(--gb-red)] px-4 py-3 font-bold text-white">{status.error}</p>}
          {status.outside && (
            <p role="alert" className="rounded-xl bg-[var(--kyb-chip)] border-2 border-[var(--gb-amber-hi)] px-4 py-3 font-bold">
              {copy.outside ?? <>That address is outside {spec.name}. This guide covers {spec.name} voters; {others.map((g, i) => <span key={g.id}>{i > 0 ? (i === others.length - 1 ? ' and ' : ', ') : ''}<a className="underline text-[var(--gb-amber-hi)]" href={guideUrl(g.id)}>{g.name}</a></span>)} voters have their own guides.</>}
            </p>
          )}
          <p className="text-sm leading-relaxed">🔒 Your address goes once to {copy.addressNote ?? 'OpenStreetMap’s address search'} to find your districts, then matching happens on your device. It’s saved only on your device, and never shared or stored anywhere. The live count and heart are anonymous too: nothing about you is kept.</p>
        </form>
      ) : (
        <div id="kyb-find" className="space-y-3 max-w-3xl scroll-mt-[var(--kyb-bar,0px)]">
          <p className="text-[15px] leading-relaxed">{copy.sameBallot ?? `Every ${spec.name} voter gets the same ballot, so there’s no address to type.`}</p>
          <button type="button" onClick={onBrowse} className="min-h-[56px] rounded-2xl bg-[var(--kyb-accent)] px-6 font-black text-[var(--kyb-accent-ink)] inline-flex items-center gap-2">
            <ListChecks className="w-5 h-5" aria-hidden="true" /> Start my ballot
          </button>
          <SavedPicks place={place} saved={saved} onContinue={onContinue} onStartFresh={onStartFresh} />
        </div>
      )}

      {daysLeft >= 0 && <ElectionTimeline dates={spec.keyDates} source={{ name: `${spec.links.datesSource}’s calendar`, url: spec.links.dates }} />}

      <Headliners races={headliners} sections={SECTIONS} overline={`On every ${spec.name} ballot`} heading={`The ${everyone} races`}
        intro={`${headliners.length === 1 ? 'This contest is' : `These ${headliners.length} contests are`} on every ${spec.name} ballot. Tap a face to meet a candidate, or Compare to see them side by side${byDistrict ? `; your address adds your own ${copy.districtKinds} races from the ${byDistrict} by district` : ''}.`}
        onOpen={onOpenCandidate} onOpenRace={onOpenRace} onCompare={onCompare}>
        {questions.n > 0 && <SectionPanel card={questions} onOpen={onOpenCandidate} onOpenRace={onOpenRace} onCompare={onCompare} onJump={onOpenSection} />}
      </Headliners>

      <SectionCards cards={more} heading="District and precinct races on your ballot" intro="By district: your address picks out yours. Each office explained once, every district under it: open a district for why it matters and who’s running." onOpen={onOpenCandidate} onOpenRace={onOpenRace} onCompare={onCompare} onJump={onOpenSection} holders={(r) => <Incumbents race={r} />} extra={(r) => <WardServices race={r} />} />

      <div className="pt-2 space-y-8">
        <Feed storageKey={`kyb-${spec.code.toLowerCase()}-landing-feed-open`} onJump={onFeedJump} items={feed} asOf={dataAsOf} start="social" />
        <CommonQuestions items={faq} />
        <SourcesCard spec={spec} />
        <div id="kyb-beyond" role="separator" aria-label="Beyond your ballot" className="flex items-center gap-4 scroll-mt-[var(--kyb-bar,0px)]">
          <span className="h-[3px] flex-1 rounded-full bg-[var(--gb-text)]" />
          <span className="text-sm font-black uppercase tracking-[0.18em]">Beyond your ballot</span>
          <span className="h-[3px] flex-1 rounded-full bg-[var(--gb-text)]" />
        </div>
        <Laws laws={data.laws ?? []} state={spec.lawsFrom ?? { code: spec.code, name: spec.name, capital: spec.capital }} />
        <spec.NextElectionNote />
      </div>
    </div>
  );
}

function WhereYouVote({ spec, districts, pin, onChange }: { spec: GuideSpec; districts: Districts | null; pin: { lat: number; lng: number } | null; onChange: () => void }) {
  if (!districts || !spec.lookup) return null;
  const { Map, links, copy } = spec;
  return (
    <div className="rounded-2xl border-[3px] border-[var(--gb-primary)] bg-[var(--gb-surface)] p-4">
      <div className="flex gap-4">
        <div className="min-w-0 flex-1 space-y-3">
          <p className="font-black">Your districts</p>
          <ul className="flex flex-wrap gap-2">
            {spec.districtChips.filter(([k]) => districts[k as keyof Districts]).map(([k, label]) => (
              <li key={k} className="rounded-full border-[3px] border-[var(--gb-primary)] bg-[var(--kyb-chip)] px-3 py-1 text-sm font-bold">{label} {districts[k as keyof Districts]}</li>
            ))}
          </ul>
          {copy.localContests && (
            <div className="rounded-xl border-2 border-[var(--gb-amber-hi)] bg-[var(--kyb-chip)] p-3 text-[15px] leading-relaxed">
              <p className="font-black text-[var(--gb-amber-hi)]">Not in here yet: your county and local contests</p>
              <p>{copy.localContests} Your sample ballot at <a className="font-bold underline" href={links.myInfo} target="_blank" rel="noreferrer noopener">{links.myInfoLabel} ↗</a> has them all{districts.county ? copy.clerkOf(districts.county) : ''}.</p>
            </div>
          )}
          <p className="text-sm">
            Not right? Check <a className="font-bold underline" href={links.myInfo} target="_blank" rel="noreferrer noopener">{links.myInfoLabel} ↗</a> or{' '}
            <button type="button" onClick={onChange} className="font-bold underline">change your address</button>.
          </p>
        </div>
        {pin && <div className="hidden sm:block w-36 shrink-0 self-start"><Map at={pin} /></div>}
      </div>
    </div>
  );
}

function KeyDates({ spec }: { spec: GuideSpec }) {
  const now = useNow();
  return (
    <section aria-labelledby="kyb-dates" className="space-y-4">
      <h2 id="kyb-dates" className="text-2xl font-black">Key dates</h2>
      <Group title={`${shortDay(spec.data.election.date)} election`} dates={spec.keyDates} now={now} info={spec.links.myInfo} />
      <p className="text-sm">All from the <a className="font-bold underline text-[var(--gb-link)]" href={spec.links.dates} target="_blank" rel="noreferrer noopener">{spec.links.datesSource}’s calendar ↗</a>.</p>
    </section>
  );
}

// Where every piece comes from: what each source owns, how fresh it is, and a link to check it.
function SourcesCard({ spec }: { spec: GuideSpec }) {
  const [open, toggle] = useOpen(`kyb-${spec.code.toLowerCase()}-sources-open`);
  const cards = spec.copy.sources(spec.data);
  return (
    <section id="kyb-sources" aria-labelledby="kyb-sources-h" className="scroll-mt-[var(--kyb-bar,0px)] rounded-2xl border-2 border-[var(--gb-primary)] bg-[var(--gb-surface)] p-3 sm:p-4">
      <h2 id="kyb-sources-h" className="text-lg">
        <button type="button" onClick={toggle} aria-expanded={open} aria-controls="kyb-sources-body" className="inline-flex min-h-[44px] items-center gap-2 text-left">
          📂 Sources
          <ChevronDown className={`w-5 h-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          <span className="sr-only">{open ? '(hide)' : '(show)'}</span>
        </button>
      </h2>
      {open && <div id="kyb-sources-body" className="kyb-scroll-bar mt-3 max-h-[320px] overflow-y-auto pr-1 text-[13px]" style={{ ['--scroll' as string]: 'var(--gb-primary)' }}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {cards.map((c) => (
            <li key={c.title} className="flex flex-col gap-2 rounded-xl border border-[var(--gb-border-strong)] bg-[var(--gb-bg)] p-3">
              <p className="flex flex-wrap items-center gap-2 font-black"><span aria-hidden="true">{c.emoji}</span>{c.title}</p>
              <span className={`self-start rounded-full border px-2.5 py-0.5 text-[11px] font-black uppercase tracking-[0.12em] ${c.planned ? 'border-[var(--gb-text)]' : 'border-[var(--gb-primary)] text-[var(--gb-primary)]'}`}>{c.status}</span>
              <p className="leading-snug">{c.body}</p>
              {c.links.length > 0 && (
                <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1">
                  {c.links.map(([label, href]) => <a key={href} href={href} target="_blank" rel="noreferrer noopener" className="font-bold text-[var(--gb-link)] underline underline-offset-2">{label} ↗</a>)}
                </p>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 leading-snug">Nonpartisan and independent: not affiliated with any campaign, party or election office. Always double-check your <a className="font-bold text-[var(--gb-link)] underline" href={spec.links.myInfo} target="_blank" rel="noreferrer noopener">official sample ballot</a>.</p>
        <p className="mt-2 leading-snug">Spot a mistake? Every race and candidate has a <ReportLink what="Elsewhere on the page" inline /> link; it opens a GitHub issue with the place already filled in. Wrong information about a real person is fixed first.</p>
      </div>}
    </section>
  );
}

function PrintBallot({ spec, sections, picks, label, sample, describePick }: { spec: GuideSpec; sections: { id: string; title: string; ids: string[] }[]; picks: Record<string, Choice>; label?: string; /** Every candidate and question with boxes to mark, instead of the voter's picks. */ sample: boolean; describePick: (id: string, c: Choice | undefined) => { what: string; pick: string } }) {
  return (
    <div className="hidden print:block p-6 text-black bg-white text-[11pt]">
      <h1 className="text-xl font-black">{sample ? 'Sample ballot' : 'My Ballot'} · {spec.name} · {shortDay(spec.data.election.date)}</h1>
      {label && <p>{label}</p>}
      {sample && <p className="text-[9pt]">Unofficial, from Know Your Ballot: {spec.copy.sampleScope ?? 'the statewide, congressional, legislative and judicial contests and the questions on this ballot. Local races and your official ballot order are on the sample ballot at'} {spec.links.myInfoLabel}.</p>}
      {sections.map((s) => (
        <section key={s.id} className="mt-4 break-inside-avoid-page">
          <h2 className="font-black border-b border-black">{s.title}</h2>
          {sample ? s.ids.map((id) => <SampleContest key={id} spec={spec} id={id} pick={picks[id]} />) : (
            <table className="w-full table-fixed">
              <tbody>
                {s.ids.map((id) => { const { what, pick } = describePick(id, picks[id]); return (
                  <tr key={id} className="align-top"><td className="w-3/5 py-0.5 pr-4">{what}</td><td className="py-0.5 font-bold">{pick}</td></tr>
                ); })}
              </tbody>
            </table>
          )}
        </section>
      ))}
      <p className="mt-4">{spec.copy.notesLine}</p>
    </div>
  );
}

/** One contest on the printed sample ballot: every choice with a box, the voter's pick pre-marked. */
function SampleContest({ spec, id, pick }: { key?: string; spec: GuideSpec; id: string; pick: Choice | undefined }) {
  const box = (on: boolean) => <span className="inline-block w-[0.9em] h-[0.9em] border border-black align-[-0.1em] mr-1.5 text-[8pt] leading-[0.9em] text-center">{on ? '✕' : ''}</span>;
  const race = spec.data.races.find((r) => r.id === id);
  if (race) {
    const picked = Array.isArray(pick) ? pick : [];
    return (
      <div className="mt-2 break-inside-avoid">
        <p className="font-bold">{race.office}{race.voteFor > 1 ? ` (vote for up to ${race.voteFor})` : ''}</p>
        <ul className="pl-3">
          {race.candidates.map((c) => <li key={c.ballot}>{box(picked.includes(c.ballot))}{race.numbered ? `${ballotNo(c)}. ` : ''}{c.name}{c.party && <span className="text-[9pt]"> ({c.party})</span>}</li>)}
          {race.writeIn && <li>{box(false)}Write-in: ______________________</li>}
        </ul>
      </div>
    );
  }
  const m = spec.data.measures.find((x) => x.id === id);
  return (
    <div className="mt-2 break-inside-avoid">
      <p className="font-bold">{m?.title ?? id}</p>
      <p className="pl-3">{box(pick === 'yes')}Yes &nbsp; {box(pick === 'no')}No</p>
    </div>
  );
}
