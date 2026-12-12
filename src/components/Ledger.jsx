import { formatDate, formatNumber, MONTHS } from '../analytics.js';
import { TipBody, tip } from './Tooltip.jsx';

const DAY = 86_400_000;
const TRACK_NAMES = { datasets: 'datasets and benchmarks', position: 'position', journal: 'journal track', blog: 'blog track', special: 'special track' };

function isNew(venue) {
  return venue.firstCollectedAt && Date.now() - Date.parse(venue.firstCollectedAt) < 30 * DAY;
}

function venueTip(venue, conference, count, trackLabel) {
  const rows = [];
  if (venue.papers) {
    rows.push({ value: formatNumber(count), label: trackLabel ? `${trackLabel} papers` : 'accepted papers' });
    if (venue.firstCollectedAt) rows.push({ value: formatDate(venue.firstCollectedAt), label: 'first collected' });
    if (venue.lastChangedAt && venue.lastChangedAt !== venue.firstCollectedAt) {
      rows.push({ value: formatDate(venue.lastChangedAt), label: 'last changed' });
    }
  }

  const excluded = Object.entries(venue.excludedTracks ?? {})
    .map(([track, papers]) => `${formatNumber(papers)} ${TRACK_NAMES[track] ?? track}`)
    .join(', ');

  let note = `Source: ${venue.source}.`;
  if (venue.status === 'partial') note = `Authors and abstracts for ${formatNumber(venue.pendingDetails)} papers arrive on the next runs; until then they are classified by title.`;
  if (venue.status === 'stale') note = `The last refresh failed (${venue.note}). Showing the copy collected earlier.`;
  if (venue.status === 'upcoming') note = `The accepted list is usually public by ${MONTHS[conference.expectedMonth - 1]}. It is collected automatically once it appears.`;
  if (venue.status === 'not_published') note = 'No proceedings were published for this venue and year.';
  if (venue.status === 'error') note = `The source could not be read (${venue.note}). It is retried on every run.`;
  if (excluded && venue.papers) note = `${note} Main track only; set aside: ${excluded}.`;

  return <TipBody title={`${conference.name} ${venue.year}`} rows={rows} note={note} />;
}

function EmptyCell({ venue, conference }) {
  const label =
    venue.status === 'upcoming'
      ? `due ${MONTHS[conference.expectedMonth - 1].slice(0, 3)}`
      : venue.status === 'error'
        ? 'unreadable'
        : 'none';
  return (
    <span className={`ledger-empty ledger-empty-${venue.status}`} tabIndex={0} {...tip(() => venueTip(venue, conference, 0))}>
      {label}
    </span>
  );
}

export function Ledger({ summary, filters, setFilters, venueCounts }) {
  const years = [];
  for (let year = summary.yearStart; year <= summary.yearEnd; year += 1) years.push(year);
  const venues = new Map(summary.venues.map((venue) => [`${venue.conference}:${venue.year}`, venue]));
  const max = Math.max(1, ...venueCounts.values());
  const allConferences = summary.conferences.map((conference) => conference.id);
  const trackLabel = filters.track === 'all' ? '' : summary.tracks.find((track) => track.id === filters.track)?.label.toLowerCase();

  // First click on a fully selected axis isolates that entry; later clicks add or remove entries.
  const toggle = (key, value, universe) =>
    setFilters((current) => {
      if (current[key].size === universe.length) return { ...current, [key]: new Set([value]) };
      const next = new Set(current[key]);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return { ...current, [key]: next.size ? next : new Set(universe) };
    });

  const isolate = (conference, year) =>
    setFilters((current) => {
      const alreadyIsolated =
        current.conferences.size === 1 && current.conferences.has(conference) && current.years.size === 1 && current.years.has(year);
      return alreadyIsolated
        ? { ...current, conferences: new Set(allConferences), years: new Set(summary.years) }
        : { ...current, conferences: new Set([conference]), years: new Set([year]) };
    });

  const yearTotal = (year) =>
    summary.conferences.reduce(
      (sum, conference) => sum + (filters.conferences.has(conference.id) ? (venueCounts.get(`${conference.id}:${year}`) ?? 0) : 0),
      0,
    );

  return (
    <div className="ledger-scroll">
      <table className="ledger">
        <caption className="visually-hidden">Accepted papers per venue and year. Select venues, years or single cells to filter the page.</caption>
        <thead>
          <tr>
            <th scope="col" className="ledger-corner">
              Venue
            </th>
            {years.map((year) => {
              const available = summary.years.includes(year);
              return (
                <th scope="col" key={year}>
                  <button
                    type="button"
                    className="ledger-head"
                    aria-pressed={filters.years.has(year)}
                    disabled={!available}
                    onClick={() => toggle('years', year, summary.years)}
                  >
                    {year}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {summary.conferences.map((conference) => {
            const rowOn = filters.conferences.has(conference.id);
            return (
              <tr key={conference.id}>
                <th scope="row">
                  <button
                    type="button"
                    className="ledger-head ledger-venue"
                    aria-pressed={rowOn}
                    onClick={() => toggle('conferences', conference.id, allConferences)}
                  >
                    {conference.name}
                  </button>
                </th>
                {years.map((year) => {
                  const venue = venues.get(`${conference.id}:${year}`);
                  const count = venueCounts.get(`${conference.id}:${year}`) ?? 0;
                  if (!venue?.papers) {
                    return <td key={year}>{venue && <EmptyCell venue={venue} conference={conference} />}</td>;
                  }
                  const on = rowOn && filters.years.has(year);
                  return (
                    <td key={year}>
                      <button
                        type="button"
                        className={`ledger-cell ${on ? '' : 'is-off'}`}
                        onClick={() => isolate(conference.id, year)}
                        aria-label={`${conference.name} ${year}: ${formatNumber(count)} papers. Show only this venue and year.`}
                        {...tip(() => venueTip(venue, conference, count, trackLabel))}
                      >
                        <span className="ledger-count">{count ? formatNumber(count) : '0'}</span>
                        <span className="ledger-bar">
                          <i style={{ width: `${(count / max) * 100}%` }} />
                        </span>
                        {isNew(venue) && <span className="flag flag-new">New</span>}
                        {venue.status === 'partial' && <span className="flag flag-warn">Filling in</span>}
                        {venue.status === 'stale' && <span className="flag flag-warn">Refresh failed</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Selected venues</th>
            {years.map((year) => (
              <td key={year} className={filters.years.has(year) ? '' : 'is-off'}>
                {summary.years.includes(year) ? formatNumber(yearTotal(year)) : ''}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
