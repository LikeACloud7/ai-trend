import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Github, ListFilter, Moon, Search, Sun, X } from 'lucide-react';
import { library, loadTrends, start, useLibrary, useTrends } from './data.js';
import { emptyFilters, filtersFromUrl, filtersToUrl, isEmpty, search, toggled } from './filters.js';
import { Reader } from './components/Reader.jsx';
import { Results } from './components/Results.jsx';
import { TopicRail } from './components/TopicRail.jsx';
import { signed, TipLayer, Trend } from './components/trends/parts.jsx';
import { TopicPanel } from './components/trends/TopicPanel.jsx';
import { TrendsView } from './components/trends/TrendsView.jsx';
import { downloadCsv, number, percent } from './format.js';
import { useLanguage, useText } from './language.jsx';
import { MARKS } from './papers.js';
import { scopeTrends } from './trends.js';

const REPOSITORY = 'https://github.com/LikeACloud7/ai-trend';

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('atlas-theme', next);
    } catch {
      // Storage can be unavailable (private mode); the toggle still works for this visit.
    }
  };
  return [theme, toggle];
}

function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

const VIEWS = ['papers', 'trends'];

function TopBar({ view, onView, query, onQuery, theme, onToggleTheme, inputRef }) {
  const { t, other, switchLanguage } = useLanguage();
  return (
    <header className={`topbar view-${view}`}>
      <a className="wordmark" href={import.meta.env.BASE_URL}>
        AI Research Trend Atlas
      </a>
      <nav className="views" aria-label={t.viewsLabel}>
        {VIEWS.map((id) => (
          <button type="button" key={id} className={view === id ? 'is-on' : ''} aria-current={view === id ? 'page' : undefined} onClick={() => onView(id)}>
            {t.views[id]}
          </button>
        ))}
      </nav>
      {view === 'papers' && (
        <div className="search">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder={t.searchHint}
            aria-label={t.searchHint}
          />
          {query ? (
            <button type="button" className="icon-button" onClick={() => onQuery('')} aria-label={t.clearSearch}>
              <X size={16} />
            </button>
          ) : (
            <kbd aria-hidden="true">/</kbd>
          )}
        </div>
      )}
      <div className="topbar-actions">
        <button type="button" className="language" lang={other.code} onClick={switchLanguage}>
          {other.name}
        </button>
        <button type="button" className="icon-button" onClick={onToggleTheme} aria-label={theme === 'dark' ? t.toLight : t.toDark}>
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <a className="icon-button" href={REPOSITORY} target="_blank" rel="noreferrer" aria-label={t.repository}>
          <Github size={18} />
        </a>
      </div>
    </header>
  );
}

// `editions` adds a column per year under each venue: how many papers it took.
function VenueStrip({ conferences, counts, editions, years, active, onToggle }) {
  const t = useText();
  const most = Math.max(...(editions ?? []).map((edition) => edition.papers));
  return (
    <div className={`venues ${editions ? 'has-years' : ''}`} role="group" aria-label={t.conferences}>
      {conferences.map((conference) => {
        const on = !active.size || active.has(conference.id);
        const perYear = editions && years.map((year) => editions.find((edition) => edition.conference === conference.id && edition.year === year)?.papers ?? 0);
        return (
          <button
            type="button"
            key={conference.id}
            className={`venue venue-${conference.id} ${on ? 'is-on' : ''}`}
            aria-pressed={active.has(conference.id)}
            onClick={() => onToggle(conference.id)}
          >
            <strong>{conference.name}</strong>
            {perYear ? (
              <span className="venue-years">
                {perYear.map((papers, index) => (
                  <span key={years[index]}>
                    <b>{papers ? number(papers) : t.noPapers}</b>
                    <i style={{ height: `${(papers / most) * 52}px` }} />
                    <em>{years[index]}</em>
                  </span>
                ))}
              </span>
            ) : (
              <span>{number(counts.get(conference.id) ?? 0)}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ on, onClick, label, count, className = '' }) {
  return (
    <button type="button" className={`toggle ${className} ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={onClick}>
      {label}
      <span>{number(count)}</span>
    </button>
  );
}

// Venue-years whose conference has not published a machine-readable oral list.
function missingMarks(summary, filters) {
  const gaps = new Map();
  for (const venue of summary.venues) {
    if (!venue.papers || venue.oral + venue.spotlight > 0) continue;
    if (filters.venues.size && !filters.venues.has(venue.conference)) continue;
    if (filters.years.size && !filters.years.has(venue.year)) continue;
    gaps.set(venue.conferenceName, [...(gaps.get(venue.conferenceName) ?? []), venue.year]);
  }
  return [...gaps].map(([name, years]) => `${name} ${years.sort().join(' ')}`);
}

// How the current topic or search grew, as a share of each year's papers. Oral lists are missing for some
// venue-years, so a share of orals would compare different sets of venues and is not shown.
function shareText(t, filters, counts, yearTotals) {
  if ((!filters.topic && !filters.query.trim()) || filters.marks.size) return null;
  const years = [...yearTotals.keys()].sort();
  const from = years[0];
  const to = years.at(-1);
  if (from === to) return null;
  const share = (year) => percent((counts.years.get(year) ?? 0) / yearTotals.get(year));
  return t.shareNote(filters.venues.size > 0, from, share(from), to, share(to));
}

function Explorer({ summary }) {
  const t = useText();
  const [theme, toggleTheme] = useTheme();
  const [initial] = useState(() => filtersFromUrl(summary));
  const [filters, setFilters] = useState(initial.filters);
  const [paperKey, setPaperKey] = useState(initial.paperKey);
  const [view, setView] = useState(initial.view);
  const [panelOpen, setPanelOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const searchInput = useRef(null);
  const wide = useMedia('(min-width: 1160px)');
  const state = useLibrary();

  const deferred = useDeferredValue(filters);
  // Without filters the build has already worked out the answer, so the full lists arrive unnoticed.
  const untouched = isEmpty(deferred) && !state.failed;
  const searching = Boolean(deferred.query.trim());
  const { matches, total, counts, yearTotals, tokens } = useMemo(
    () => (untouched ? { ...start.result, matches: state.listed ? state.papers : start.result.matches } : search(state.papers, deferred)),
    // Authors and keywords fill in on the same records; only a text search has to look again.
    [untouched, state.listed, untouched && !state.listed ? null : state.papers, deferred, searching && state.version],
  );
  const settled = searching ? state.complete : state.listed || untouched;

  const { trends, failed: trendsFailed } = useTrends(view === 'trends');
  // The trends view draws from its own small file; let that one through before the paper lists.
  const listsMayLoad = view === 'papers' || Boolean(trends) || trendsFailed;
  useEffect(() => {
    if (!listsMayLoad) return;
    const linked = initial.paperKey?.split('/')[0];
    const { venues, years } = initial.filters;
    library
      .start((venue) => Number(linked === `${venue.conference}-${venue.year}` || (venues.size + years.size > 0 && (!venues.size || venues.has(venue.conference)) && (!years.size || years.has(venue.year)))))
      .catch(() => {});
  }, [listsMayLoad, initial]);
  // Ready before it is asked for, so switching views does not wait.
  useEffect(() => {
    if (state.listed) loadTrends().catch(() => {});
  }, [state.listed]);
  const scope = useMemo(() => trends && scopeTrends(trends, deferred.venues, summary), [trends, deferred.venues, summary]);

  const shownView = useRef(view);
  useEffect(() => {
    filtersToUrl(filters, paperKey, view, shownView.current !== view);
    shownView.current = view;
  }, [filters, paperKey, view]);
  useEffect(() => {
    const restore = () => {
      const next = filtersFromUrl(summary);
      shownView.current = next.view;
      setFilters(next.filters);
      setPaperKey(next.paperKey);
      setView(next.view);
      setPanelOpen(false);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [summary]);

  const chosen = useMemo(() => (paperKey ? ((state.listed || !untouched ? state.papers : start.result.matches).find((paper) => paper.key === paperKey) ?? null) : null), [untouched, state.listed, state.papers, paperKey]);
  // With room for it, the reader always shows something: the chosen paper while it matches, else the first result.
  const inResults = chosen && matches.includes(chosen);
  const shown = wide ? (inResults || (chosen && !state.listed) ? chosen : (matches[0] ?? null)) : chosen;

  const update = useCallback((change, keepPaper = false) => {
    setFilters((current) => ({ ...current, ...change(current) }));
    if (!keepPaper) setPaperKey(null);
  }, []);
  const setTopic = useCallback((topic, keepPaper) => update((current) => ({ topic: current.topic === topic ? null : topic }), keepPaper), [update]);
  const reset = useCallback(() => update(emptyFilters), [update]);
  const select = useCallback((paper) => setPaperKey(paper.key), []);
  const showOtherYears = useCallback(() => update(() => ({ years: new Set() })), [update]);

  const openView = (next) => {
    setView(next);
    setPanelOpen(false);
    window.scrollTo({ top: 0 });
  };
  // From a chart to the papers behind it: the venues stay, everything else is what the chart asked for.
  const openPapers = (change, key = null) => {
    setFilters((current) => ({ ...emptyFilters(), venues: current.venues, ...change }));
    setPaperKey(key);
    openView('papers');
  };
  const inspect = (topic) => {
    update(() => ({ topic }), true);
    setPanelOpen(true);
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (event.key === 'Escape') {
        if (railOpen) setRailOpen(false);
        else if (view === 'trends') setPanelOpen(false);
        else if (!wide) setPaperKey(null);
        return;
      }
      if (typing || view !== 'papers') return;
      if (event.key === '/') {
        event.preventDefault();
        searchInput.current?.focus();
      } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && wide && matches.length) {
        event.preventDefault();
        const index = matches.indexOf(shown);
        const next = matches[Math.min(matches.length - 1, Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)))];
        setPaperKey(next.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [matches, shown, wide, railOpen, view]);

  const railCount = (id) => number(!id ? counts.allTopics : ((id.startsWith('field:') ? counts.fields.get(id.slice(6)) : counts.topics.get(id)) ?? 0));
  const railChange = (id) => {
    const change = id && scope?.byId.get(id);
    if (!change) return null;
    return (
      <>
        {signed(change.change)} <Trend direction={change.direction} />
      </>
    );
  };

  const topicLabel = !filters.topic
    ? t.allTopics
    : filters.topic.startsWith('field:')
      ? summary.fields.find((field) => `field:${field.id}` === filters.topic).label
      : summary.topics.find((topic) => topic.id === filters.topic).label;
  const gaps = filters.marks.size ? missingMarks(summary, filters) : [];
  const share = settled && state.listed ? shareText(t, deferred, counts, yearTotals) : null;
  // The trends panel always has a topic when there is room for it: the chosen one, else the one that grew most.
  const chosenStat = scope?.byId.get(filters.topic);
  const stat = chosenStat ?? (wide ? scope?.rising[0] ?? scope?.topics[0] : null);
  const covering = railOpen || (!wide && (view === 'trends' ? panelOpen && Boolean(stat) : Boolean(shown)));

  useEffect(() => {
    document.body.classList.toggle('is-covered', covering);
  }, [covering]);

  return (
    <TipLayer>
      <div className={`app is-${view}`}>
        <TopBar
          view={view}
          onView={openView}
          query={filters.query}
          onQuery={(query) => update(() => ({ query }))}
          theme={theme}
          onToggleTheme={toggleTheme}
          inputRef={searchInput}
        />
        <VenueStrip
          conferences={summary.conferences}
          counts={counts.venues}
          editions={view === 'trends' ? trends?.editions : null}
          years={trends?.years}
          active={filters.venues}
          onToggle={(id) => update((current) => ({ venues: toggled(current.venues, id) }), view === 'trends')}
        />

        <div className="columns">
          <TopicRail
            summary={summary}
            caption={view === 'trends' && scope ? t.railCaption(scope.first, scope.last) : null}
            hidden={view === 'trends' ? 'other' : null}
            figure={view === 'trends' ? railChange : railCount}
            active={filters.topic}
            open={railOpen}
            onClose={() => setRailOpen(false)}
            onPick={(topic) => {
              if (view === 'trends') {
                if (topic) inspect(topic);
                else update(() => ({ topic: null }), true);
                setRailOpen(false);
                return;
              }
              setTopic(topic);
              // A field opens its topics; anything more specific is a final choice on a small screen.
              if (!topic?.startsWith('field:')) setRailOpen(false);
            }}
          />

          {view === 'trends' && !scope && (
            <main className="message" aria-busy={!trendsFailed}>
              {trendsFailed && <p>{t.trendsFailed}</p>}
            </main>
          )}
          {view === 'trends' && scope && (
            <>
              <TrendsView
                summary={summary}
                trends={trends}
                scope={scope}
                venues={deferred.venues}
                topic={chosenStat ? filters.topic : null}
                papers={state.papers}
                ready={state.listed}
                onTopic={inspect}
                onOpenPapers={openPapers}
                onOpenRail={() => setRailOpen(true)}
              />
              {stat && (wide || panelOpen) && (
                <TopicPanel
                  stat={stat}
                  chosen={Boolean(chosenStat)}
                  scope={scope}
                  trends={trends}
                  summary={summary}
                  papers={state.papers}
                  wide={wide}
                  onTopic={inspect}
                  onOpenPapers={openPapers}
                  onOpenPaper={(paper, topic) => openPapers({ topic, years: new Set([paper.year]) }, paper.key)}
                  onClose={() => setPanelOpen(false)}
                />
              )}
            </>
          )}

          {view === 'papers' && (
            <>
              <main className="list">
                <div className="list-head">
                  <div className="list-filters">
                    <div className="toggles" role="group" aria-label={t.presentation}>
                      {MARKS.map((mark) => (
                        <Toggle
                          key={mark.id}
                          className={`mark-${mark.id}`}
                          label={mark.label}
                          count={counts.marks.get(mark.id) ?? 0}
                          on={filters.marks.has(mark.id)}
                          onClick={() => update((current) => ({ marks: toggled(current.marks, mark.id) }))}
                        />
                      ))}
                    </div>
                    <div className="toggles toggles-years" role="group" aria-label={t.years}>
                      {[...summary.years].reverse().map((year) => (
                        <Toggle
                          key={year}
                          label={year}
                          count={counts.years.get(year) ?? 0}
                          on={filters.years.has(year)}
                          onClick={() => update((current) => ({ years: toggled(current.years, year) }))}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="list-title">
                    <button type="button" className="rail-button" onClick={() => setRailOpen(true)}>
                      <ListFilter size={16} aria-hidden="true" />
                      {t.chooseTopic}
                    </button>
                    <h1>
                      {topicLabel} <span aria-live="polite">{t.papers(total)}</span>
                    </h1>
                    <div className="list-actions">
                      {!isEmpty(filters) && (
                        <button type="button" className="text-button" onClick={reset}>
                          {t.clearAll}
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => downloadCsv(matches)}
                        disabled={!matches.length || !state.complete}
                        aria-label={t.saveCsv}
                        title={t.saveCsv}
                      >
                        <Download size={17} />
                      </button>
                    </div>
                  </div>

                  {share && <p className="list-note">{share}</p>}
                  {gaps.length > 0 && <p className="list-note">{t.marksMissing(gaps.join(', '))}</p>}
                  {!settled && (
                    <p className="list-note" role="status">
                      {t.loadingPapers(state.loaded, state.total || '…')}
                    </p>
                  )}
                  {state.failed > 0 && <p className="list-note">{t.listsFailed(state.failed)}</p>}
                </div>

                <Results
                  papers={matches}
                  tokens={tokens}
                  selected={shown}
                  done={settled}
                  filters={filters}
                  summary={summary}
                  version={state.version}
                  onSelect={select}
                  onShowOtherYears={showOtherYears}
                  onReset={reset}
                />
              </main>

              <Reader paper={shown} wide={wide} activeTopic={filters.topic} onTopic={(topic) => setTopic(topic, wide)} onClose={() => setPaperKey(null)} />
            </>
          )}
        </div>
      </div>
    </TipLayer>
  );
}

export default function App() {
  const t = useText();
  if (!start) {
    return (
      <main className="message">
        <h1>{t.loadFailed}</h1>
        <p>
          {t.loadFailedHint[0]}
          <code>npm run data:update</code>
          {t.loadFailedHint[1]}
        </p>
      </main>
    );
  }
  return <Explorer summary={start.summary} />;
}
