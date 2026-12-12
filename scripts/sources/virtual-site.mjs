// Collector for the official ICLR / ICML / NeurIPS conference sites.
//
// Only pages that the sites' robots.txt leaves open are used:
//   /virtual/<year>/papers.html           one request, every accepted poster with its title
//   /virtual/<year>/[loc/<city>/]events/… track listings, used to set non-main tracks aside
//   /virtual/<year>/poster/<id>           authors, abstract and subject area of one paper
// The bulk JSON under /static is disallowed for robots, and the OpenReview API now sits
// behind a bot challenge, so neither is used.

import { fetchText } from '../lib/http.mjs';
import { normalizeWhitespace, titleKey } from '../lib/text.mjs';
import { decodeHtml } from '../taxonomy.mjs';

const NON_MAIN_TRACKS = [
  { pattern: /dataset|benchmark/i, track: 'datasets' },
  { pattern: /position/i, track: 'position' },
  { pattern: /journal/i, track: 'journal' },
  { pattern: /blog/i, track: 'blog' },
  { pattern: /bridging|creative/i, track: 'special' },
];

export function virtualListUrl(conf, year) {
  return `https://${conf.host}/virtual/${year}/papers.html`;
}

export function virtualPaperUrl(conf, year, virtualId) {
  return `https://${conf.host}/virtual/${year}/poster/${virtualId}`;
}

function posterIds(html, year) {
  const ids = new Set();
  const regex = new RegExp(`/virtual/${year}/poster/(\\d+)`, 'g');
  let match;
  while ((match = regex.exec(html))) ids.add(match[1]);
  return ids;
}

function discoverTrackPages(html, year) {
  const locations = new Set();
  const locationRegex = new RegExp(`/virtual/${year}/loc/([a-z0-9_-]+)`, 'gi');
  let match;
  while ((match = locationRegex.exec(html))) locations.add(match[1]);

  const slugs = new Map();
  const eventRegex = new RegExp(`href="/virtual/${year}/(?:loc/[^/"]+/)?events/([^"/?#]+)"`, 'g');
  while ((match = eventRegex.exec(html))) {
    const slug = match[1];
    const rule = NON_MAIN_TRACKS.find((item) => item.pattern.test(slug));
    if (rule) slugs.set(slug, rule.track);
  }

  const pages = [];
  for (const [slug, track] of slugs) {
    if (locations.size) {
      for (const location of locations) pages.push({ track, path: `/virtual/${year}/loc/${location}/events/${slug}` });
    } else {
      pages.push({ track, path: `/virtual/${year}/events/${slug}` });
    }
  }
  return pages;
}

// Returns the main-track accepted list. `excluded` reports how many posters belonged to other tracks.
export async function listVirtualVenue(conf, year) {
  const html = await fetchText(virtualListUrl(conf, year));
  // A challenge or error page served with 200 must not read as "nothing published yet".
  if (!html.includes(`/virtual/${year}/`)) throw new Error('list page is not a conference page');
  const itemRegex = new RegExp(`<li><a href="/virtual/${year}/poster/(\\d+)">([\\s\\S]*?)</a></li>`, 'g');
  const all = [];
  const seenIds = new Set();
  let match;
  while ((match = itemRegex.exec(html))) {
    if (seenIds.has(match[1])) continue;
    seenIds.add(match[1]);
    const title = decodeHtml(match[2]);
    if (title) all.push({ virtualId: match[1], title });
  }

  const otherTrack = new Map();
  const excluded = {};
  if (all.length) {
    for (const page of discoverTrackPages(html, year)) {
      try {
        const trackHtml = await fetchText(`https://${conf.host}${page.path}`);
        if (!trackHtml.includes(`/virtual/${year}/`)) throw new Error('not a conference page');
        for (const id of posterIds(trackHtml, year)) {
          if (seenIds.has(id) && !otherTrack.has(id)) otherTrack.set(id, page.track);
        }
      } catch (error) {
        // Without this page the track's papers would be counted as main-track for a day,
        // so a failure here fails the whole listing and the cached papers stay as they are.
        if (error.status !== 404) throw new Error(`track page ${page.path} failed: ${error.message}`);
      }
    }
  }

  const items = [];
  const seenTitles = new Set();
  for (const item of all) {
    const track = otherTrack.get(item.virtualId);
    if (track) {
      excluded[track] = (excluded[track] ?? 0) + 1;
      continue;
    }
    // Multi-site conferences list one poster per location for the same paper.
    const key = titleKey(item.title);
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    items.push(item);
  }

  return { items, listed: all.length, excluded };
}

export function parseVirtualDetail(html) {
  let title = '';
  let authors = [];
  const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (jsonLd) {
    try {
      const data = JSON.parse(jsonLd[1]);
      title = normalizeWhitespace(data.name);
      authors = [data.author ?? []]
        .flat()
        .map((author) => normalizeWhitespace(author?.name))
        .filter(Boolean);
    } catch {
      // Malformed structured data: fall back to whatever the list page gave us.
    }
  }

  const abstract = decodeHtml(html.match(/<div class="abstract-text-inner">([\s\S]*?)<\/div>/)?.[1] ?? '');
  const topicArea = decodeHtml(html.match(/<meta name="keywords" content="([^"]*)"/)?.[1] ?? '');
  const openreviewId = html.match(/href="https:\/\/openreview\.net\/forum\?id=([A-Za-z0-9_-]+)"/)?.[1] ?? '';

  return { title, authors, abstract, topicArea, openreviewId };
}

export async function fetchVirtualDetail(conf, year, virtualId) {
  const html = await fetchText(virtualPaperUrl(conf, year, virtualId), { retries: 2, timeoutMs: 45_000 });
  const detail = parseVirtualDetail(html);
  // A 200 that carries no paper (challenge page, empty shell) must stay pending, not be stored as a blank record.
  if (!detail.title && !detail.authors.length && !detail.abstract) {
    throw new Error(`paper page ${virtualId} has no title, authors or abstract`);
  }
  return detail;
}

// "Applications:Time Series" / "Deep Learning->Large Language Models" → ["Applications", "Time Series"]
export function topicAreaKeywords(topicArea) {
  return String(topicArea ?? '')
    .split(/->|:|,/)
    .map((part) => normalizeWhitespace(part))
    .filter(Boolean);
}
