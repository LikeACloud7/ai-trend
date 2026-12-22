import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Github, ListFilter, Moon, Search, Sun, X } from 'lucide-react';
import { MARKS, usePapers, useSummary } from './data.js';
import { emptyFilters, filtersFromUrl, filtersToUrl, isEmpty, search, toggled } from './filters.js';
import { Reader } from './components/Reader.jsx';
import { Results } from './components/Results.jsx';
import { TopicRail } from './components/TopicRail.jsx';
import { downloadCsv, number, percent } from './format.js';
import { useLanguage, useText } from './language.jsx';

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

function TopBar({ query, onQuery, theme, onToggleTheme, inputRef }) {
  const { t, other, switchLanguage } = useLanguage();
  return (
    <header className="topbar view-papers">
      <a className="wordmark" href={import.meta.env.BASE_URL}>
        AI Research Trend Atlas
      </a>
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

function VenueStrip({ conferences, counts, active, onToggle }) {
  const t = useText();
  return (
    <div className="venues" role="group" aria-label={t.conferences}>
      {conferences.map((conference) => {
        const on = !active.size || active.has(conference.id);
        return (
          <button
            type="button"
            key={conference.id}
            className={`venue venue-${conference.id} ${on ? 'is-on' : ''}`}
            aria-pressed={active.has(conference.id)}
            onClick={() => onToggle(conference.id)}
          >
            <strong>{conference.name}</strong>
            <span>{number(counts.get(conference.id) ?? 0)}</span>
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
  const [railOpen, setRailOpen] = useState(false);
  const searchInput = useRef(null);
  const wide = useMedia('(min-width: 1160px)');
  const state = usePapers(summary);

  const deferred = useDeferredValue(filters);
  const { matches, counts, yearTotals, tokens } = useMemo(() => search(state.papers, deferred), [state.papers, deferred]);

  useEffect(() => {
    filtersToUrl(filters, paperKey);
  }, [filters, paperKey]);
  useEffect(() => {
    const restore = () => {
      const next = filtersFromUrl(summary);
      setFilters(next.filters);
      setPaperKey(next.paperKey);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [summary]);

  const chosen = useMemo(() => state.papers.find((paper) => paper.key === paperKey) ?? null, [state.papers, paperKey]);
  // With room for it, the reader always shows something: the chosen paper while it matches, else the first result.
  const inResults = chosen && matches.includes(chosen);
  const shown = wide ? (inResults || (chosen && !state.done) ? chosen : (matches[0] ?? null)) : chosen;

  const update = useCallback((change, keepPaper = false) => {
    setFilters((current) => ({ ...current, ...change(current) }));
    if (!keepPaper) setPaperKey(null);
  }, []);
  const setTopic = (topic, keepPaper) => update((current) => ({ topic: current.topic === topic ? null : topic }), keepPaper);
  const reset = () => update(emptyFilters);

  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (event.key === 'Escape') {
        if (railOpen) setRailOpen(false);
        else if (!wide) setPaperKey(null);
        return;
      }
      if (typing) return;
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
  }, [matches, shown, wide, railOpen]);

  const railCount = (id) => number(!id ? counts.allTopics : ((id.startsWith('field:') ? counts.fields.get(id.slice(6)) : counts.topics.get(id)) ?? 0));

  const topicLabel = !filters.topic
    ? t.allTopics
    : filters.topic.startsWith('field:')
      ? summary.fields.find((field) => `field:${field.id}` === filters.topic).label
      : summary.topics.find((topic) => topic.id === filters.topic).label;
  const gaps = filters.marks.size ? missingMarks(summary, filters) : [];
  const share = state.done ? shareText(t, deferred, counts, yearTotals) : null;
  const covering = railOpen || (!wide && Boolean(shown));

  useEffect(() => {
    document.body.classList.toggle('is-covered', covering);
  }, [covering]);

  return (
    <div className="app is-papers">
      <TopBar
        query={filters.query}
        onQuery={(query) => update(() => ({ query }))}
        theme={theme}
        onToggleTheme={toggleTheme}
        inputRef={searchInput}
      />
      <VenueStrip
        conferences={summary.conferences}
        counts={counts.venues}
        active={filters.venues}
        onToggle={(id) => update((current) => ({ venues: toggled(current.venues, id) }))}
      />

      <div className="columns">
        <TopicRail
          summary={summary}
          figure={railCount}
          active={filters.topic}
          open={railOpen}
          onClose={() => setRailOpen(false)}
          onPick={(topic) => {
            setTopic(topic);
            // A field opens its topics; anything more specific is a final choice on a small screen.
            if (!topic?.startsWith('field:')) setRailOpen(false);
          }}
        />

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
                {topicLabel} <span aria-live="polite">{t.papers(matches.length)}</span>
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
                  disabled={!matches.length || !state.done}
                  aria-label={t.saveCsv}
                  title={t.saveCsv}
                >
                  <Download size={17} />
                </button>
              </div>
            </div>

            {share && <p className="list-note">{share}</p>}
            {gaps.length > 0 && <p className="list-note">{t.marksMissing(gaps.join(', '))}</p>}
            {!state.done && (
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
            done={state.done}
            filters={filters}
            summary={summary}
            onSelect={(paper) => setPaperKey(paper.key)}
            onShowOtherYears={() => update(() => ({ years: new Set() }))}
            onReset={reset}
          />
        </main>

        <Reader paper={shown} wide={wide} activeTopic={filters.topic} onTopic={(topic) => setTopic(topic, wide)} onClose={() => setPaperKey(null)} />
      </div>
    </div>
  );
}

export default function App() {
  const t = useText();
  const { summary, error } = useSummary();
  if (error) {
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
  if (!summary) return <main className="message" aria-busy="true" />;
  return <Explorer summary={summary} />;
}
