// Turns data/run-summary.json into the things the scheduled workflow needs:
//   --commit-message   subject and body for the data commit
//   --summary          a Markdown report for the workflow run page
//   --check-sources    exit 1 when a source has been failing for a week, so the run shows up as failed

import { readFile } from 'node:fs/promises';

const STALE_DAYS = Number.parseInt(process.env.STALE_DAYS ?? '7', 10);
const mode = process.argv[2] ?? '--summary';
const run = JSON.parse(await readFile('data/run-summary.json', 'utf8'));
const number = (value) => new Intl.NumberFormat('en-US').format(value);

function describe(change) {
  if (change.type === 'added') return `add ${change.name} (${number(change.after)} papers)`;
  if (change.type === 'updated') return `update ${change.name} (${number(change.before)} to ${number(change.after)} papers)`;
  return `refresh ${change.name} details`;
}

function daysSince(date) {
  return Math.floor((Date.now() - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000);
}

const changes = run.changes ?? [];
const attention = run.needsAttention ?? [];
// One bad day is not an incident: a source counts as failing once it has been stale or erroring for STALE_DAYS.
const failing = attention.filter((status) => {
  const since = status.status === 'stale' ? status.staleSince : status.status === 'error' ? status.errorSince : null;
  return since && daysSince(since) >= STALE_DAYS;
});

if (mode === '--commit-message') {
  const ranked = [...changes].sort((a, b) => ['added', 'updated', 'refreshed'].indexOf(a.type) - ['added', 'updated', 'refreshed'].indexOf(b.type));
  let subject = attention.length ? 'data: update collection status' : 'data: refresh paper lists';
  if (ranked.length === 1) subject = `data: ${describe(ranked[0])}`;
  else if (ranked.length > 1) {
    const added = ranked.filter((change) => change.type === 'added');
    subject = added.length
      ? `data: add ${added.map((change) => change.name).join(', ')}${ranked.length > added.length ? ` and update ${ranked.length - added.length} more` : ''}`
      : `data: update ${ranked.length} venue-years`;
  }
  if (subject.length > 72) subject = `data: update ${ranked.length} venue-years`;

  const body = [
    ...ranked.map((change) => `- ${describe(change)}`),
    ...attention.map((status) =>
      status.status === 'partial'
        ? `- ${status.conferenceName} ${status.year}: ${number(status.pendingDetails ?? 0)} abstracts still to fetch`
        : `- ${status.conferenceName} ${status.year} is ${status.status}${status.note ? `: ${status.note}` : ''}`,
    ),
    `- ${number(run.totalPapers)} papers in total`,
  ];
  console.log(`${subject}\n\n${body.join('\n')}`);
} else if (mode === '--check-sources') {
  for (const status of failing) {
    const since = ` since ${status.staleSince ?? status.errorSince}`;
    console.log(`::error title=${status.conferenceName} ${status.year}::Refresh has been failing${since}: ${status.note ?? 'no detail recorded'} (${status.url})`);
  }
  if (failing.length) {
    console.error(`${failing.length} source${failing.length === 1 ? ' has' : 's have'} been failing for ${STALE_DAYS}+ days. Collected papers are kept; the collector needs a look.`);
    process.exit(1);
  }
  console.log('Every source answered within the last week.');
} else {
  const lines = [`## ${number(run.totalPapers)} accepted papers, ${run.yearStart} to ${run.yearEnd}`, ''];
  lines.push(changes.length ? '### Last change' : 'Nothing has changed since the previous run.', '');
  for (const change of changes) lines.push(`- ${describe(change)}`);
  if (attention.length) {
    lines.push('', '### Needs attention', '', '| Venue | Status | Papers kept | Note |', '| --- | --- | ---: | --- |');
    for (const status of attention) {
      const note = status.status === 'partial' ? `${number(status.pendingDetails ?? 0)} papers still waiting for abstracts` : (status.note ?? '');
      lines.push(`| ${status.conferenceName} ${status.year} | ${status.status} | ${number(status.papers)} | ${note} |`);
    }
  }
  const waiting = (run.notAvailable ?? []).filter((status) => status.status === 'upcoming');
  if (waiting.length) {
    lines.push('', '### Not published yet', '', waiting.map((status) => `${status.conferenceName} ${status.year}`).join(', '));
  }
  console.log(lines.join('\n'));
}
