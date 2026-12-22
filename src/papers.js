// The paper records the site works with. Used by the browser and, for the first screen, by build-site-data.mjs.

// Matches ROWS_PER_ABSTRACT_FILE in scripts/lib/aggregate.mjs.
const ROWS_PER_ABSTRACT_FILE = 50;

export const MARKS = [
  { id: 'oral', label: 'Oral' },
  { id: 'spotlight', label: 'Spotlight' },
];

// Hyphens read as spaces in a search, so "multi agent" and "multi-agent" find the same papers.
export const spaced = (text) => text.toLowerCase().replace(/[-\u2010-\u2013]/g, ' ');

function paperLinks(source, id, conference, year) {
  if (source === 0) return { url: `https://aclanthology.org/${id}/`, pdf: `https://aclanthology.org/${id}.pdf` };
  if (source === 1) return { url: `https://openreview.net/forum?id=${id}`, pdf: `https://openreview.net/pdf?id=${id}` };
  return { url: `https://${conference.host}/virtual/${year}/poster/${id.split('-').at(-1)}`, pdf: null };
}

// Turns one venue-year into records. `authors` and `keywords` arrive later; see addPeople().
export function venueDecoder(summary, venue) {
  const venueOrder = summary.conferences.findIndex((item) => item.id === venue.conference);
  const conference = summary.conferences[venueOrder];
  const { year } = venue;
  const file = `${venue.conference}-${year}`;
  return (index, id, title, mark, topics, source) => {
    const words = spaced(title);
    return {
      key: `${file}/${id}`,
      id,
      title,
      authors: null,
      keywords: null,
      mark: mark ? MARKS[mark - 1].id : null,
      conference: venue.conference,
      conferenceName: conference.name,
      year,
      // Newest year first, orals then spotlights within it, then the latest venue; rows arrive in title order.
      group: (3000 - year) * 3 + (mark ? mark - 1 : 2),
      order: ((12 - (conference.expectedMonth ?? 0)) * 100 + venueOrder) * 100_000 + index,
      topics: topics.map((topic) => summary.topics[topic]),
      abstracts: { file: `abstracts/${file}/${Math.floor(index / ROWS_PER_ABSTRACT_FILE)}.json`, version: venue.version },
      ...paperLinks(source, id, conference, year),
      titleText: words,
      haystack: words,
    };
  };
}

export function addPeople(paper, authors, keywords) {
  paper.authors = authors;
  paper.keywords = keywords;
  paper.haystack = `${paper.titleText}\n${spaced(`${authors.join(', ')}\n${keywords.join(', ')}`)}`;
}

export const byGroupAndOrder = (a, b) => a.group - b.group || a.order - b.order;
