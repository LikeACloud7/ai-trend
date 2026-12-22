import { useDeferredValue, useMemo, useState } from 'react';
import { ListFilter } from 'lucide-react';
import { number } from '../../format.js';
import { useText } from '../../language.jsx';
import { countWords, MAX_WORDS, movingTerms, parseWords, perVenue } from '../../trends.js';
import { AuthorColumns, PairArcs, TopicMap, WordLines } from './charts.jsx';
import { Figure, MiniTrend, share, ShiftRows, signed, ticksUpTo, Trend, useTip, YearBars } from './parts.jsx';

const perThousand = (value) => {
  const rate = value * 1000;
  return rate && rate < 9.95 ? rate.toFixed(1) : number(Math.round(rate));
};
const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

function Findings({ scope, topPair }) {
  const t = useText();
  const { first, last, papers, rising, falling, languageModel, models } = scope;
  const leader = (index) => [...models].sort((a, b) => b.shares[index] - a.shares[index])[0];
  const before = leader(0);
  const after = leader(scope.years.length - 1);
  const rows = [
    { id: 'summary', topic: t.finding.papers, text: t.paperGrowth(papers.at(-1) / papers[0]), from: t.papersBefore(papers[0]), to: t.papers(papers.at(-1)), values: papers, direction: 'flat' },
    rising[0] && { id: 'ranking', topic: t.finding.rising, text: rising[0].label, from: share(rising[0].shares[0]), to: share(rising[0].shares.at(-1)), values: rising[0].shares, direction: 'up' },
    falling[0] && { id: 'ranking', topic: t.finding.falling, text: falling[0].label, from: share(falling[0].shares[0]), to: share(falling[0].shares.at(-1)), values: falling[0].shares, direction: 'down' },
    topPair && { id: 'pairs', topic: t.finding.pair, text: `${topPair.a.label} + ${topPair.b.label}`, from: t.papersBefore(topPair.counts[0]), to: t.papers(topPair.counts.at(-1)), values: topPair.shares, direction: 'up' },
    { id: 'language-models', topic: t.finding.languageModels, text: t.languageModelShare[languageModel.direction], from: share(languageModel.shares[0]), to: share(languageModel.shares.at(-1)), values: languageModel.shares, direction: languageModel.direction },
    { id: 'models', topic: t.finding.model, text: t.leadingModel(first, before.name, last, after.name), from: `${after.name} ${share(after.shares[0])}`, to: share(after.shares.at(-1)), values: after.shares, direction: after.direction },
  ].filter(Boolean);

  return (
    <section className="findings" id="summary">
      <h1>{t.headline(first, last)}</h1>
      <ul>
        {rows.map((row) => (
          <li key={row.topic}>
            <button type="button" onClick={() => jump(row.id)} disabled={row.id === 'summary'}>
              <span className="finding-topic">{row.topic}</span>
              <strong>{row.text}</strong>
              <span className="finding-values">
                {row.from} <span aria-hidden="true">→</span> {row.to}
              </span>
              <YearBars values={row.values} direction={row.direction} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TermList({ title, rows, direction, onOpen }) {
  const t = useText();
  const tip = useTip();
  return (
    <div>
      <h3>
        <Trend direction={direction} /> {title}
      </h3>
      {rows.length === 0 && <p className="muted">{t.nothingClear}</p>}
      <ul className="terms">
        {rows.map((row) => (
          <li key={row.term}>
            <button type="button" onClick={() => onOpen(row.term)} {...tip(row.term, row.rows)}>
              <span className="term">{row.term}</span>
              <YearBars values={row.shares} direction={direction} />
              <span className="term-value">
                {perThousand(row.shares[0])} <span aria-hidden="true">→</span> <strong>{perThousand(row.shares.at(-1))}</strong>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WordTracker({ scope, papers, ready }) {
  const t = useText();
  const [text, setText] = useState('agent, reasoning, diffusion, transformer');
  const deferred = useDeferredValue(text);
  // Going through every title takes a moment, so the chart's frame is drawn first.
  const counting = useDeferredValue(ready, false);
  const words = useMemo(() => parseWords(deferred), [deferred]);
  const series = useMemo(() => (counting && words.length ? countWords(papers, scope, words) : []), [counting, papers, scope, words]);
  return (
    <Figure
      id="words"
      title={t.wordsTitle}
      lead={t.wordsLead}
      table={
        series.length
          ? () => ({
              columns: [t.column.word, ...scope.years.flatMap((year) => [t.year(year), t.column.papers])],
              rows: series.map(({ word, shares, counts }) => [word, ...shares.flatMap((value, index) => [share(value), number(counts[index])])]),
            })
          : undefined
      }
    >
      <label className="word-input">
        <span>{t.wordsInput(MAX_WORDS)}</span>
        <input type="text" value={text} onChange={(event) => setText(event.target.value)} spellCheck="false" autoCapitalize="none" />
      </label>
      {!counting ? <p className="muted chart-wait">{t.wordsLoading}</p> : series.length ? <WordLines scope={scope} series={series} /> : <p className="muted chart-wait">{t.wordsEmpty}</p>}
    </Figure>
  );
}

function VenueFields({ trends, summary, venues, activeField, onOpenPapers }) {
  const t = useText();
  const tip = useTip();
  const fields = summary.fields.filter((field) => field.id !== 'other').map((field) => ({ ...field, venues: perVenue(trends, `field:${field.id}`, summary) }));
  const max = Math.max(...fields.flatMap((field) => field.venues.map((venue) => venue.shares.at(-1))));
  return (
    <div className="matrix">
      <table>
        <thead>
          <tr>
            <th scope="col">{t.column.field}</th>
            {fields[0].venues.map((venue) => (
              <th key={venue.id} scope="col" className={venues.size && !venues.has(venue.id) ? 'is-muted' : ''}>
                {venue.name}
                <span>{venue.years.at(-1)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => (
            <tr key={field.id} className={activeField === field.id ? 'is-on' : ''}>
              <th scope="row">{field.label}</th>
              {field.venues.map((venue) => {
                const value = venue.shares.at(-1);
                const strength = Math.round((value / max) * 70);
                return (
                  <td key={venue.id} className={venues.size && !venues.has(venue.id) ? 'is-muted' : ''}>
                    <button
                      type="button"
                      className={`cell venue-${venue.id}`}
                      style={{ '--strength': `${strength}%` }}
                      onClick={() => onOpenPapers({ venues: new Set([venue.id]), years: new Set([venue.years.at(-1)]), topic: `field:${field.id}` })}
                      {...tip(`${venue.name}, ${field.label}`, venue.years.map((year, index) => [t.year(year), `${share(venue.shares[index])} (${t.papers(venue.counts[index])})`]))}
                    >
                      {Math.round(value * 100)}
                      {venue.direction !== 'flat' && <Trend direction={venue.direction} />}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Picks({ rows, selected, onTopic }) {
  const t = useText();
  const tip = useTip();
  const reach = Math.max(0.6, ...rows.map((row) => Math.abs(row.lift - 1)));
  return (
    <div className="picks">
      <div className="picks-axis" aria-hidden="true">
        <span />
        <span>{t.pickedLess}</span>
        <span>{t.pickedMore}</span>
        <span />
      </div>
      {rows.map((row) => {
        const width = `${(Math.abs(row.lift - 1) / reach) * 50}%`;
        return (
          <button
            type="button"
            key={row.id}
            className={`pick ${row.lift > 1 ? 'is-more' : 'is-less'} ${selected === row.id ? 'is-on' : ''}`}
            onClick={() => onTopic(row.id)}
            {...tip(row.label, [[t.actuallyPicked, t.papers(row.observed)], [t.expectedPicked, t.papers(Math.round(row.expected))]])}
          >
            <span className="pick-label">{row.label}</span>
            <span className="pick-plot">
              <i style={row.lift > 1 ? { left: '50%', width } : { right: '50%', width }} />
            </span>
            <span className="pick-value">{t.times(row.lift.toFixed(2))}</span>
          </button>
        );
      })}
    </div>
  );
}

export function TrendsView({ summary, trends, scope, venues, topic, papers, ready, onTopic, onOpenPapers, onOpenRail }) {
  const t = useText();
  const { first, last, years } = scope;
  // The top of the page first; the charts below it follow without holding up the view switch.
  const below = useDeferredValue(true, false);
  const pairs = useMemo(() => scope.pairs.filter((pair) => pair.direction === 'up').sort((a, b) => b.change - a.change).slice(0, 12), [scope]);
  const order = useMemo(() => summary.topics.map((item) => item.id), [summary]);
  const termRows = useMemo(() => {
    const withTip = (rows) => rows.map((row) => ({ ...row, rows: years.map((year, index) => [t.year(year), t.papers(row.counts[index])]) }));
    return { up: withTip(movingTerms(trends, scope, 'up', 14)), down: withTip(movingTerms(trends, scope, 'down', 14)) };
  }, [trends, scope, years, t]);

  const ranked = [...scope.rising.slice(0, 10), ...scope.falling.slice(0, 10).reverse()].map((row) => ({ ...row, years }));
  const rankMax = Math.max(0.02, ...ranked.flatMap((row) => [row.shares[0], row.shares.at(-1)])) * 1.04;

  const languageModels = perVenue(trends, null, summary);
  const steepest = [...languageModels].sort((a, b) => b.shares.at(-1) - b.shares[0] - (a.shares.at(-1) - a.shares[0]))[0];

  const sure = scope.picks.filter((row) => Math.abs(row.pickZ) >= 2).sort((a, b) => b.lift - a.lift);
  const picks = [...sure.filter((row) => row.lift > 1).slice(0, 8), ...sure.filter((row) => row.lift < 1).slice(-8)];
  const pickedTotal = scope.editions.reduce((sum, edition) => sum + edition.picked, 0);

  const large = [0, years.length - 1].map((index) => scope.authors.slice(9).reduce((sum, { shares }) => sum + shares[index], 0));
  const yearColumns = years.map(t.year);
  const statColumns = (name) => [name, ...yearColumns, t.column.change, t.column.verdict];
  const statRow = (row, label = row.label) => [label, ...row.shares.map((value) => share(value)), t.points(signed(row.change)), t.direction[row.direction]];
  const activeField = topic?.startsWith('field:') ? topic.slice(6) : summary.topics.find((item) => item.id === topic)?.field;

  return (
    <main className="trends">
      <nav className="jumps" aria-label={t.charts}>
        <button type="button" className="jump-rail" onClick={onOpenRail}>
          <ListFilter size={15} aria-hidden="true" />
          {t.chooseTopic}
        </button>
        {Object.entries(t.sections).map(([id, label]) => (
          <button type="button" key={id} onClick={() => jump(id)}>
            {label}
          </button>
        ))}
      </nav>

      <Findings scope={scope} topPair={pairs[0]} />
      {scope.leftOut.length > 0 && scope.compared.length > 0 && (
        <p className="figure-note scope-note">
          {t.leftOut(scope.leftOut.join(', '), last)}
        </p>
      )}

      <Figure
        id="map"
        title={t.mapTitle}
        lead={t.mapLead(first)}
        table={() => ({ columns: statColumns(t.column.topic), rows: [...scope.topics].sort((a, b) => b.shares.at(-1) - a.shares.at(-1)).map((row) => statRow(row)) })}
      >
        <TopicMap scope={scope} selected={topic} onSelect={onTopic} />
      </Figure>

      {below && (
        <>
          <Figure
            id="ranking"
            title={t.rankingTitle}
            lead={t.rankingLead}
            table={() => ({ columns: statColumns(t.column.topic), rows: [...scope.topics].sort((a, b) => b.change - a.change).map((row) => statRow(row)) })}
          >
            {ranked.length ? <ShiftRows rows={ranked} max={rankMax} ticks={ticksUpTo(rankMax).filter((tick) => tick <= rankMax)} first={first} last={last} selected={topic} onSelect={onTopic} /> : <p className="muted">{t.nothingClear}</p>}
          </Figure>

          <Figure
            id="pairs"
            title={t.pairsTitle}
            lead={t.pairsLead}
            table={() => ({ columns: [t.column.pair, ...years.map(t.papersIn), t.column.shareChange], rows: [...scope.pairs].filter((pair) => pair.direction === 'up').sort((a, b) => b.change - a.change).slice(0, 40).map((pair) => [`${pair.a.label} + ${pair.b.label}`, ...pair.counts.map(number), t.points(signed(pair.change))]) })}
          >
            {pairs.length ? (
              <div className="pairs">
                <PairArcs scope={scope} pairs={pairs} order={order} selected={topic} onSelect={onTopic} />
                <ol>
                  {pairs.slice(0, 7).map((pair) => (
                    <li key={`${pair.a.id}-${pair.b.id}`} className={topic && (pair.a.id === topic || pair.b.id === topic) ? 'is-on' : ''}>
                      <span>
                        {pair.a.label} + {pair.b.label}
                      </span>
                      <span className="pair-value">
                        {t.papersBefore(pair.counts[0])} <span aria-hidden="true">→</span> <strong>{t.papers(pair.counts.at(-1))}</strong>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="muted">{t.noPairs}</p>
            )}
          </Figure>

          <Figure
            id="terms"
            title={t.termsTitle}
            lead={t.termsLead(years)}
            table={() => ({ columns: [t.column.term, ...years.map(t.perThousandIn)], rows: [...termRows.up, ...termRows.down].map((row) => [row.term, ...row.shares.map(perThousand)]) })}
          >
            <div className="term-columns">
              <TermList title={t.risingTerms} rows={termRows.up} direction="up" onOpen={(term) => onOpenPapers({ query: term.includes(' ') ? `"${term}"` : term })} />
              <TermList title={t.fallingTerms} rows={termRows.down} direction="down" onOpen={(term) => onOpenPapers({ query: term.includes(' ') ? `"${term}"` : term })} />
            </div>
          </Figure>

          <WordTracker scope={scope} papers={papers} ready={ready} />

          <Figure
            id="models"
            title={t.modelsTitle}
            lead={t.modelsLead}
            table={() => ({ columns: statColumns(t.column.model), rows: scope.models.map((row) => statRow(row, row.name)) })}
          >
            <div className="minis">
              {scope.models.map((model) => (
                <MiniTrend key={model.name} label={model.name} years={years} shares={model.shares} counts={model.counts} direction={model.direction} max={Math.max(...scope.models.flatMap((item) => item.shares))} />
              ))}
            </div>
          </Figure>

          <Figure
            id="language-models"
            title={t.languageModelsTitle}
            lead={t.languageModelsLead(steepest.name)}
            table={() => ({ columns: [t.column.conference, ...trends.years.map(t.year)], rows: languageModels.map((venue) => [venue.name, ...trends.years.map((year) => (venue.years.includes(year) ? share(venue.shares[venue.years.indexOf(year)]) : t.noPapers))]) })}
          >
            <ShiftRows
              rows={languageModels.map((venue) => ({ ...venue, label: venue.years.at(-1) === last || !venue.years.length ? venue.name : t.until(venue.name, venue.years.at(-1)), className: `venue-${venue.id} ${venues.size && !venues.has(venue.id) ? 'is-muted' : ''}` }))}
              max={1}
              ticks={[0, 0.25, 0.5, 0.75, 1]}
              first={trends.years[0]}
              last={trends.years.at(-1)}
            />
          </Figure>

          <Figure
            id="venues"
            title={t.venuesTitle}
            lead={t.venuesLead}
            note={
              <>
                <span className="ink-marks">
                  <Trend direction="up" /> <Trend direction="down" />
                </span>{' '}
                {t.venuesNote(trends.years[0])}
              </>
            }
          >
            <VenueFields trends={trends} summary={summary} venues={venues} activeField={activeField} onOpenPapers={onOpenPapers} />
          </Figure>

          <Figure
            id="picks"
            title={t.picksTitle}
            lead={t.picksLead(first, last)}
            note={t.picksNote(pickedTotal)}
            table={() => ({ columns: [t.column.topic, t.column.picked, t.column.expected, t.column.ratio], rows: [...scope.picks].sort((a, b) => b.lift - a.lift).map((row) => [row.label, number(row.observed), number(Math.round(row.expected)), row.lift.toFixed(2)]) })}
          >
            {picks.length ? <Picks rows={picks} selected={topic} onTopic={onTopic} /> : <p className="muted">{t.noPicks}</p>}
          </Figure>

          <Figure
            id="authors"
            title={t.authorsTitle}
            lead={t.authorsLead(share(large[0]), share(large[1]), large[1] > large[0])}
            table={() => ({ columns: [t.column.authors, ...yearColumns], rows: scope.authors.map(({ shares }, index) => [t.authorCount(index + 1, index === scope.authors.length - 1), ...shares.map((value) => share(value))]) })}
          >
            <AuthorColumns scope={scope} />
          </Figure>

          <section className="method">
            <h2>{t.methodTitle}</h2>
            <p>{t.method}</p>
          </section>
        </>
      )}
    </main>
  );
}
