import { fetchText } from '../lib/http.mjs';
import { isNonPaperTitle } from '../lib/text.mjs';
import { decodeHtml } from '../taxonomy.mjs';

// The Anthology wraps case-protected letters in inline tags (<span class=acl-fixed-case>A</span>da…);
// dropping those tags without a space keeps "AdaDPI" from turning into "A da DPI".
function decodeInline(html = '') {
  return decodeHtml(String(html).replace(/<\/?(?:span|i|b|em|strong|sup|sub|tt|code|a)\b[^>]*>/gi, ''));
}

function volumeToSectionId(volumeId) {
  return volumeId.replaceAll('.', '');
}

function discoverVolumes(html, conf, year) {
  const volumes = [];
  const seen = new Set();
  const volumeRegex = /href=\/volumes\/([^/]+)\/>([\s\S]*?)<\/a>/g;
  let match;

  while ((match = volumeRegex.exec(html))) {
    const volumeId = match[1];
    if (seen.has(volumeId)) continue;
    seen.add(volumeId);

    const title = decodeHtml(match[2]);
    const prefix = `${year}.${conf.event}-`;
    const suffix = volumeId.startsWith(prefix) ? volumeId.slice(prefix.length) : '';
    const findingsId = `${year}.findings-${conf.event}`;

    if (volumeId === findingsId) {
      volumes.push({ volumeId, title, track: 'findings', subtype: 'findings' });
    } else if (volumeId.startsWith(prefix) && conf.mainSuffixes.includes(suffix)) {
      volumes.push({ volumeId, title, track: 'main', subtype: suffix });
    }
  }

  return volumes;
}

function extractVolumeSection(html, volumeId) {
  const marker = `<div id=${volumeToSectionId(volumeId)}>`;
  const start = html.indexOf(marker);
  if (start === -1) return '';
  const next = html.indexOf('<hr><div id=', start + marker.length);
  return html.slice(start, next === -1 ? undefined : next);
}

function extractAuthors(chunk) {
  const start = chunk.indexOf('</strong><br>');
  const end = chunk.indexOf('</span></div>', start);
  if (start === -1 || end === -1) return [];

  const authorHtml = chunk.slice(start + '</strong><br>'.length, end);
  const authors = [];
  const authorRegex = /<a[^>]*>([\s\S]*?)<\/a>/g;
  let match;
  while ((match = authorRegex.exec(authorHtml))) {
    const author = decodeHtml(match[1]);
    if (author && !authors.includes(author)) authors.push(author);
  }
  return authors;
}

function extractAbstract(chunk) {
  // The class list has grown over time ("card-body p-3 small acl-markup-paragraphs"), so match its start only.
  const match = chunk.match(/<div class="card-body p-3 small[^"]*">([\s\S]*?)<\/div><\/div>/);
  return decodeInline(match?.[1] ?? '');
}

function parseVolumeSection(section, conf, year, volume) {
  const paperLinkRegex = /<strong><a class=align-middle href=\/([0-9]{4}\.[^/]+?\.\d+)\/>([\s\S]*?)<\/a><\/strong><br>/g;
  const matches = Array.from(section.matchAll(paperLinkRegex));

  return matches
    .map((match, index) => {
      const id = match[1];
      const ordinal = Number.parseInt(id.split('.').at(-1), 10);
      const nextIndex = matches[index + 1]?.index ?? section.length;
      const chunk = section.slice(match.index, nextIndex);

      return {
        id,
        title: decodeInline(match[2]),
        authors: extractAuthors(chunk),
        abstract: extractAbstract(chunk),
        year,
        conference: conf.id,
        conferenceName: conf.name,
        track: volume.track,
        subtype: volume.subtype,
        source: 'ACL Anthology',
        sourceVolume: volume.volumeId,
        sourceVolumeTitle: volume.title,
        url: `https://aclanthology.org/${id}/`,
        keywords: [],
        ordinal,
      };
    })
    .filter((paper) => paper.ordinal > 0 && paper.title && !isNonPaperTitle(paper.title));
}

export function aclEventUrl(conf, year) {
  return `https://aclanthology.org/events/${conf.event}-${year}/`;
}

// One request per venue-year: the Anthology event page lists every volume with abstracts inline.
export async function collectAclVenue(conf, year) {
  return parseAclEvent(await fetchText(aclEventUrl(conf, year)), conf, year);
}

export function parseAclEvent(html, conf, year) {
  const volumes = discoverVolumes(html, conf, year);
  const papers = volumes.flatMap((volume) =>
    parseVolumeSection(extractVolumeSection(html, volume.volumeId), conf, year, volume),
  );
  return { papers, volumes: volumes.map((volume) => volume.volumeId) };
}
