import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Github, Moon, Search, Sun, X } from 'lucide-react';
import {
  MONTHS,
  cellsForTopic,
  cellsFromPapers,
  filterCells,
  filterPapers,
  formatDate,
  formatNumber,
  formatPercent,
  formatPoints,
  parseQuery,
  selectionSeries,
  topicMovers,
  topicTotals,
  topicYearSeries,
  total,
  totalsByVenue,
  venueProfiles,
} from './analytics.js';
import { defaultFilters, filtersFromUrl, filtersToUrl, isDefaultFilters, usePapers, useSummary } from './data.js';
import { Ledger } from './components/Ledger.jsx';
import { EmergingTerms, Movers } from './components/Movers.jsx';
import { PaperList } from './components/PaperList.jsx';
import { SelectionPanel } from './components/SelectionPanel.jsx';
import { TooltipLayer } from './components/Tooltip.jsx';
import { TopicTrends } from './components/TopicTrends.jsx';
import { VenueProfiles } from './components/VenueProfiles.jsx';

const REPOSITORY = 'https://github.com/LikeACloud7/ai-trend';
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('atlas-theme', theme);
    } catch {
      // Storage can be unavailable (private mode); the toggle still works for this visit.
    }
  }, [theme]);
  return [theme, () => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))];
}

// A query that already carries its own quotes is shown as typed.
function quoteQuery(query) {
  const text = query.trim();
  return text.includes('"') ? text : `“${text}”`;
}

function joinNames(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function Segmented({ label, value, options, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button type="button" key={option.id} aria-pressed={value === option.id} onClick={() => onChange(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Section({ id, title, note, controls, children }) {
  return (
    <section className="plate" id={id} aria-labelledby={`${id}-title`}>
      <header className="plate-margin">
        <h2 id={`${id}-title`}>{title}</h2>
        {note && <p>{note}</p>}
        {controls}
      </header>
      <div className="plate-body">{children}</div>
    </section>
  );
}

function TopBar({ query, onQuery, theme, onToggleTheme }) {
  const input = useRef(null);

  useEffect(() => {
    const onKey = (event) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="topbar">
      <a className="wordmark" href={import.meta.env.BASE_URL}>
        AI Research Trend Atlas
      </a>
      <div className="search">
        <Search size={16} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Search titles, authors and keywords"
          aria-label="Search titles, authors and keywords"
        />
        {query ? (
          <button type="button" className="icon-button" onClick={() => onQuery('')} aria-label="Clear search">
            <X size={15} />
          </button>
        ) : (
          <kbd aria-hidden="true">/</kbd>
        )}
      </div>
      <button
        type="button"
        className="icon-button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <a className="icon-button" href={REPOSITORY} target="_blank" rel="noreferrer" aria-label="Source code and data on GitHub">
        <Github size={17} />
      </a>
    </header>
  );
}

// What changed most recently, and which list the collector is waiting for next.
function freshness(summary) {
  const collected = summary.venues.filter((venue) => venue.papers && venue.firstCollectedAt);
  const newest = [...collected].sort((a, b) => b.firstCollectedAt.localeCompare(a.firstCollectedAt) || b.year - a.year)[0];

  const today = new Date();
  const upcoming = summary.conferences
    .filter((conference) => !conference.irregular)
    .map((conference) => {
      const latest = Math.max(...collected.filter((venue) => venue.conference === conference.id).map((venue) => venue.year));
      return { conference, year: latest + 1, due: new Date(Date.UTC(latest + 1, conference.expectedMonth - 1, 28)) };
    })
    .filter((item) => Number.isFinite(item.year) && item.due > today)
    .sort((a, b) => a.due - b.due)[0];

  return { newest, upcoming };
}

function Intro({ summary }) {
  const { newest, upcoming } = freshness(summary);
  const venueCount = summary.conferences.length;
  return (
    <div className="intro">
      <h1>
        {formatNumber(summary.totalPapers)} accepted papers from {NUMBER_WORDS[venueCount] ?? venueCount} AI venues, {summary.years[0]} to{' '}
        {summary.years.at(-1)}, sorted into {summary.categories.length - 1} research topics.
      </h1>
      <p>
        New lists are picked up automatically every day.
        {newest && ` Latest addition: ${newest.conferenceName} ${newest.year} with ${formatNumber(newest.papers)} papers, collected ${formatDate(newest.firstCollectedAt)}.`}
        {upcoming && ` Next expected: ${upcoming.conference.name} ${upcoming.year}, around ${MONTHS[upcoming.conference.expectedMonth - 1]}.`}
      </p>
    </div>
  );
}

function SelectionBar({ summary, filters, setFilters, topicLabel }) {
  if (isDefaultFilters(filters, summary)) return null;
  const chips = [];
  if (filters.conferences.size !== summary.conferences.length) {
    chips.push({
      label: summary.conferences.filter((item) => filters.conferences.has(item.id)).map((item) => item.name).join(', '),
      clear: (current) => ({ ...current, conferences: defaultFilters(summary).conferences }),
    });
  }
  if (filters.years.size !== summary.years.length) {
    chips.push({
      label: summary.years.filter((year) => filters.years.has(year)).join(', '),
      clear: (current) => ({ ...current, years: defaultFilters(summary).years }),
    });
  }
  if (filters.track !== 'all') {
    chips.push({
      label: `${summary.tracks.find((track) => track.id === filters.track).label} track`,
      clear: (current) => ({ ...current, track: 'all' }),
    });
  }
  if (filters.topic) chips.push({ label: topicLabel(filters.topic), clear: (current) => ({ ...current, topic: null }) });
  if (filters.query.trim()) chips.push({ label: quoteQuery(filters.query), clear: (current) => ({ ...current, query: '' }) });

  return (
    <div className="selection-bar" aria-label="Active filters">
      <span>Showing</span>
      {chips.map((chip) => (
        <button type="button" className="chip is-on" key={chip.label} onClick={() => setFilters(chip.clear)} title="Remove this filter">
          {chip.label}
          <X size={13} aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="link-button" onClick={() => setFilters(defaultFilters(summary))}>
        Clear all
      </button>
    </div>
  );
}

function Atlas({ summary }) {
  const [theme, toggleTheme] = useTheme();
  const [filters, setFilters] = useState(() => filtersFromUrl(summary));
  const [trendView, setTrendView] = useState('chart');
  const [trendScale, setTrendScale] = useState('shared');
  const [selectionView, setSelectionView] = useState('chart');
  const paperState = usePapers(summary);

  useEffect(() => filtersToUrl(filters, summary), [filters, summary]);

  const deferredQuery = useDeferredValue(filters.query);
  const hasQuery = parseQuery(deferredQuery).length > 0;
  const topics = summary.categories;
  const topicLabel = (id) => topics.find((topic) => topic.id === id)?.label ?? id;
  const setFocus = (id) => setFilters((current) => ({ ...current, topic: current.topic === id ? null : id }));
  const colorOf = (conferenceId) => `var(--series-${summary.conferences.findIndex((item) => item.id === conferenceId) + 1})`;

  const activeConferences = useMemo(
    () => summary.conferences.filter((conference) => filters.conferences.has(conference.id)),
    [summary, filters.conferences],
  );
  const activeYears = useMemo(() => summary.years.filter((year) => filters.years.has(year)), [summary, filters.years]);

  // The ledger counts respond to the track only, so every venue and year stays readable while filtering.
  const venueCounts = useMemo(
    () => totalsByVenue(summary.cube.filter((cell) => filters.track === 'all' || cell.t === filters.track)),
    [summary, filters.track],
  );
  const corpusCells = useMemo(() => filterCells(summary.cube, filters), [summary, filters.conferences, filters.years, filters.track]);
  const corpusTotal = total(corpusCells);

  const selectionPapers = useMemo(
    () => filterPapers(paperState.papers, { ...filters, query: deferredQuery }),
    [paperState.papers, filters.conferences, filters.years, filters.track, filters.topic, deferredQuery],
  );
  const selectionCells = useMemo(() => {
    if (hasQuery) return cellsFromPapers(selectionPapers);
    if (filters.topic) return cellsForTopic(corpusCells, filters.topic);
    return null;
  }, [hasQuery, selectionPapers, filters.topic, corpusCells]);

  const movers = useMemo(() => topicMovers(corpusCells, topics), [corpusCells, topics]);
  const trendSeries = useMemo(() => topicYearSeries(corpusCells, topics, activeYears), [corpusCells, topics, activeYears]);
  const profiles = useMemo(() => venueProfiles(corpusCells, activeConferences, topics), [corpusCells, activeConferences, topics]);
  const series = useMemo(
    () => (selectionCells ? selectionSeries(selectionCells, corpusCells, activeConferences, activeYears) : null),
    [selectionCells, corpusCells, activeConferences, activeYears],
  );
  const selectionMix = useMemo(() => (hasQuery && selectionCells ? topicTotals(selectionCells, topics) : null), [hasQuery, selectionCells, topics]);

  const termScope = summary.emergingTerms[activeConferences.length === 1 ? activeConferences[0].id : 'all'];
  const selectionTotal = selectionCells ? total(selectionCells) : corpusTotal;
  const selectionLabel = [filters.topic ? topicLabel(filters.topic) : null, hasQuery ? quoteQuery(deferredQuery) : null].filter(Boolean).join(' matching ');
  const lastPoint = series?.overall.at(-1);
  const previousPoint = series?.overall.at(-2);
  const moversNote = movers
    ? `Change in each topic's share of papers from ${movers.baseYear} to ${movers.recentYear}, counting ${joinNames(
        movers.conferences.map((id) => summary.conferences.find((item) => item.id === id).name),
      )}, which have lists for both years.`
    : 'Change in each topic’s share of papers between the two latest years.';

  return (
    <>
      <TopBar query={filters.query} onQuery={(query) => setFilters((current) => ({ ...current, query }))} theme={theme} onToggleTheme={toggleTheme} />
      <main className="sheet">
        <Intro summary={summary} />

        <Section
          id="corpus"
          title="Corpus"
          note="Papers per venue and year. Select a venue, a year or a single cell to narrow everything below."
          controls={
            <>
              <Segmented
                label="Track"
                value={filters.track}
                onChange={(track) => setFilters((current) => ({ ...current, track }))}
                options={[{ id: 'all', label: 'All tracks' }, ...summary.tracks.map((track) => ({ id: track.id, label: track.label }))]}
              />
              <label className="field field-stacked">
                <span>Topic</span>
                <select value={filters.topic ?? ''} onChange={(event) => setFilters((current) => ({ ...current, topic: event.target.value || null }))}>
                  <option value="">All topics</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          }
        >
          <Ledger summary={summary} filters={filters} setFilters={setFilters} venueCounts={venueCounts} />
          <SelectionBar summary={summary} filters={filters} setFilters={setFilters} topicLabel={topicLabel} />
        </Section>

        {series && (
          <Section
            id="selection"
            title={selectionLabel}
            note={
              hasQuery && !paperState.done
                ? 'Search results fill in while the paper lists load.'
                : `${formatNumber(selectionTotal)} papers, ${formatPercent(corpusTotal ? selectionTotal / corpusTotal : 0, corpusTotal && selectionTotal / corpusTotal < 0.01 ? 2 : 1)} of the selected corpus.${
                    lastPoint && previousPoint ? ` ${formatPoints(lastPoint.share - previousPoint.share)} from ${previousPoint.year} to ${lastPoint.year}.` : ''
                  }`
            }
            controls={
              <>
                <Segmented
                  label="View"
                  value={selectionView}
                  onChange={setSelectionView}
                  options={[
                    { id: 'chart', label: 'Chart' },
                    { id: 'table', label: 'Table' },
                  ]}
                />
                <a className="link-button" href="#papers">
                  Go to the papers
                </a>
              </>
            }
          >
            <h3 className="plot-title">Share of each year's papers</h3>
            <SelectionPanel label={selectionLabel} series={series} view={selectionView} colorOf={colorOf} mix={selectionMix} onFocus={setFocus} />
          </Section>
        )}

        <Section id="movers" title="What moved" note={moversNote}>
          <div className="split">
            <div>
              <h3 className="plot-title">Topics gaining and losing share</h3>
              <Movers movers={movers} focus={filters.topic} onFocus={setFocus} />
            </div>
            <div>
              <h3 className="plot-title">
                Wording in titles{termScope ? `, ${termScope.baseYear} to ${termScope.recentYear}` : ''}
                {termScope && activeConferences.length === 1 ? ` at ${activeConferences[0].name}` : ''}
              </h3>
              <EmergingTerms
                scope={termScope}
                onPick={(term) => setFilters((current) => ({ ...current, query: term.includes(' ') ? `"${term}"` : term }))}
              />
            </div>
          </div>
        </Section>

        <Section
          id="topics"
          title="Topic trends"
          note="Each topic's share of the selected papers per year. Select a topic to follow it across venues."
          controls={
            <>
              <Segmented
                label="View"
                value={trendView}
                onChange={setTrendView}
                options={[
                  { id: 'chart', label: 'Charts' },
                  { id: 'table', label: 'Table' },
                ]}
              />
              {trendView === 'chart' && (
                <Segmented
                  label="Vertical scale"
                  value={trendScale}
                  onChange={setTrendScale}
                  options={[
                    { id: 'shared', label: 'Same scale' },
                    { id: 'own', label: 'Fit each' },
                  ]}
                />
              )}
            </>
          }
        >
          <TopicTrends series={trendSeries} view={trendView} scale={trendScale} focus={filters.topic} onFocus={setFocus} />
        </Section>

        <Section
          id="venues"
          title="Venue profiles"
          note="Percent of each venue's papers per topic. Darker cells are larger shares. Select a column heading to focus on that topic."
        >
          <VenueProfiles profiles={profiles} focus={filters.topic} onFocus={setFocus} />
        </Section>

        <Section
          id="papers"
          title="Papers"
          note="Every title links to its page at the source. Search accepts several words, and phrases in quotes."
        >
          <PaperList
            papers={selectionPapers}
            progress={paperState}
            topics={topics}
            query={deferredQuery}
            focus={filters.topic}
            onFocus={setFocus}
          />
        </Section>

        <footer className="colophon">
          <p>
            Lists come from the ACL Anthology and from the official ICLR, ICML and NeurIPS conference sites, main tracks and Findings only. Topics are
            assigned by keyword rules over titles, abstracts and keywords, so shares are estimates and a paper can sit near a boundary.
          </p>
          <p>
            Data last changed {formatDate(summary.generatedAt)}. Code, method and the full dataset are on <a href={REPOSITORY}>GitHub</a>.
          </p>
        </footer>
      </main>
      <TooltipLayer />
    </>
  );
}

export default function App() {
  const { summary, error } = useSummary();

  if (error) {
    return (
      <main className="sheet sheet-message">
        <h1>The dataset could not be loaded</h1>
        <p>
          {error.message}. If you are running the atlas locally, build the data first with <code>npm run data:update</code>, then reload.
        </p>
      </main>
    );
  }
  if (!summary) {
    return (
      <main className="sheet sheet-message" aria-busy="true">
        <p>Loading the atlas…</p>
      </main>
    );
  }
  return <Atlas summary={summary} />;
}
