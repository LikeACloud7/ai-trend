// Small, polite HTTP client: identifies itself, spaces requests per host, and retries transient failures.

export const USER_AGENT = 'ai-research-trend-atlas/0.2 (+https://github.com/LikeACloud7/ai-trend)';

const HOST_INTERVAL_MS = {
  'aclanthology.org': 1200,
  default: Number.parseInt(process.env.REQUEST_INTERVAL_MS ?? '350', 10),
};

const gates = new Map();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Serializes request *starts* per host so the collector never bursts against one site.
async function waitForTurn(host) {
  const interval = HOST_INTERVAL_MS[host] ?? HOST_INTERVAL_MS.default;
  const previous = gates.get(host) ?? Promise.resolve();
  let release;
  const mine = new Promise((resolve) => {
    release = resolve;
  });
  gates.set(
    host,
    previous.then(() => mine),
  );
  await previous;
  setTimeout(release, interval);
}

export class HttpError extends Error {
  constructor(status, url) {
    super(`HTTP ${status} for ${url}`);
    this.status = status;
    this.url = url;
  }
}

export async function fetchText(url, { accept, retries = 3, timeoutMs = 90_000 } = {}) {
  const host = new URL(url).host;
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    await waitForTurn(host);
    try {
      const response = await fetch(url, {
        headers: {
          'user-agent': USER_AGENT,
          accept: accept ?? 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.ok) {
        const text = await response.text();
        // A transfer cut short can still report 200; an HTML page without its closing tag is retried, not parsed.
        if (/html/i.test(response.headers.get('content-type') ?? '') && !/<\/html>\s*$/i.test(text.slice(-400))) {
          throw new Error(`Incomplete HTML response for ${url}`);
        }
        return text;
      }

      const error = new HttpError(response.status, url);
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === retries) throw error;

      const retryAfter = Number.parseInt(response.headers.get('retry-after') ?? '', 10);
      lastError = error;
      await sleep(Number.isFinite(retryAfter) ? Math.min(retryAfter, 120) * 1000 : 2000 * 3 ** attempt);
    } catch (error) {
      if (error instanceof HttpError) {
        if (!(error.status === 429 || error.status >= 500) || attempt === retries) throw error;
        continue;
      }
      lastError = error;
      if (attempt === retries) break;
      await sleep(2000 * 3 ** attempt);
    }
  }

  throw lastError ?? new Error(`Request failed for ${url}`);
}
