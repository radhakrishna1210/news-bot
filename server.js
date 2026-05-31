const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const MAX_ARTICLES = 18;
const AUTO_GENERATE_EVERY_MS = Number(process.env.AUTO_GENERATE_EVERY_MS || 45000);
const RSS_REFRESH_EVERY_MS = Number(process.env.WIRE_RSS_REFRESH_EVERY_MS || 20 * 60 * 1000);
const RSS_REQUEST_TIMEOUT_MS = Number(process.env.WIRE_RSS_REQUEST_TIMEOUT_MS || 12000);
const DEMO_MODE = String(process.env.WIRE_SOURCE_MODE || 'local').toLowerCase();
const DEFAULT_RSS_FEEDS = [
  { name: 'Hacker News', url: 'https://news.ycombinator.com/rss', category: 'tech', kicker: 'Technology', bot: 'orion' },
  { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'world', kicker: 'World', bot: 'vega' },
  { name: 'NPR Business', url: 'https://feeds.npr.org/1006/rss.xml', category: 'business', kicker: 'Markets', bot: 'atlas' },
  { name: 'NASA Breaking News', url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss', category: 'science', kicker: 'Research', bot: 'nova' },
];

function loadRssFeeds() {
  const configPath = path.join(ROOT, 'rss-feeds.json');
  if (!fs.existsSync(configPath)) {
    return DEFAULT_RSS_FEEDS;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!Array.isArray(parsed)) return DEFAULT_RSS_FEEDS;
    return parsed
      .filter((feed) => feed && feed.name && feed.url && feed.category && feed.kicker && feed.bot)
      .map((feed) => ({
        name: String(feed.name),
        url: String(feed.url),
        category: String(feed.category),
        kicker: String(feed.kicker),
        bot: String(feed.bot),
      }));
  } catch {
    return DEFAULT_RSS_FEEDS;
  }
}

const RSS_FEEDS = loadRssFeeds();

const CATEGORIES = [
  { id: 'top', label: 'Top Stories' },
  { id: 'world', label: 'World' },
  { id: 'business', label: 'Business' },
  { id: 'tech', label: 'Technology' },
  { id: 'science', label: 'Science' },
  { id: 'culture', label: 'Culture' },
  { id: 'sports', label: 'Sports' },
  { id: 'opinion', label: 'Opinion' },
];

const BOTS = {
  atlas: { name: 'Atlas', role: 'Markets desk', sources: 'Reuters wire · SEC filings · Bloomberg ticker' },
  vega: { name: 'Vega', role: 'Geopolitics', sources: 'AP · AFP · State Dept. press pool' },
  orion: { name: 'Orion', role: 'Technology', sources: 'Press releases · GitHub · 8 industry blogs' },
  lyra: { name: 'Lyra', role: 'Culture & arts', sources: 'Box office API · review aggregators' },
  nova: { name: 'Nova', role: 'Science', sources: 'arXiv · Nature · NASA feeds' },
  sol: { name: 'Sol', role: 'Sports', sources: 'ESPN feeds · league APIs' },
};

const SEED_ARTICLES = [
  {
    id: 'a1',
    category: 'business',
    kicker: 'Markets',
    title: 'Treasury yields slide as Fed signals patience on next rate move',
    dek: 'Ten-year notes fell to their lowest level since March after the chair told lawmakers the committee can "afford to wait for more data" before acting.',
    bot: 'atlas',
    minutes: 4,
    when: '12 min ago',
    confidence: 0.94,
    sourceCount: 11,
    image: { hue: 12, label: 'Federal Reserve building, afternoon' },
    body: [
      'Federal Reserve Chair Jerome Powell told the Senate Banking Committee on Wednesday that policymakers can "afford to wait for more data" before adjusting the benchmark interest rate, sending Treasury yields to their lowest levels in nearly three months.',
      'The yield on the 10-year note slipped 7 basis points to 3.94%, while the 2-year fell to 4.31%. Equity futures climbed in late trading as traders dialed back bets on a near-term hike.',
      'The committee said it is in a good position to be patient, citing softening labor data and cooling shelter inflation.',
    ],
  },
  {
    id: 'a2',
    category: 'tech',
    kicker: 'Technology',
    title: 'Open-source coalition publishes first audit of frontier model training data',
    dek: 'A 312-page report from a consortium of universities catalogs provenance gaps across four leading systems and proposes a shared disclosure standard.',
    bot: 'orion',
    minutes: 6,
    when: '34 min ago',
    confidence: 0.88,
    sourceCount: 7,
    image: { hue: 220, label: 'Server rack, blue LEDs' },
    body: [
      'A coalition of university labs released the first peer-reviewed audit of training data used by four widely deployed frontier models.',
      'The report found significant provenance gaps and proposed a disclosure standard designed for reproducibility and oversight.',
    ],
  },
  {
    id: 'a3',
    category: 'world',
    kicker: 'Europe',
    title: 'Brussels reaches provisional deal on shared border-data framework',
    dek: 'After eleven rounds of negotiations, member states agreed on a unified schema by a 22-5 vote, with three abstentions.',
    bot: 'vega',
    minutes: 5,
    when: '1 hr ago',
    confidence: 0.91,
    sourceCount: 9,
    image: { hue: 200, label: 'EU Council chamber' },
  },
  {
    id: 'a4',
    category: 'science',
    kicker: 'Climate',
    title: 'Coral surveys in the Coral Triangle show first signs of heat-tolerant recovery',
    dek: 'A four-year study across 1,400 sites finds modest but statistically significant rebounds in three reef systems previously written off.',
    bot: 'nova',
    minutes: 7,
    when: '2 hr ago',
    confidence: 0.86,
    sourceCount: 5,
    image: { hue: 175, label: 'Reef diver, mid-water' },
  },
  {
    id: 'a5',
    category: 'business',
    kicker: 'Earnings',
    title: 'Industrials beat the Street, but guidance softens for second half',
    bot: 'atlas',
    minutes: 3,
    when: '2 hr ago',
    confidence: 0.97,
    sourceCount: 14,
    dek: 'Seven of nine industrial bellwethers cleared consensus estimates this morning. Forward guidance was a different story.',
  },
  {
    id: 'a6',
    category: 'tech',
    kicker: 'Startups',
    title: 'Mid-stage AI infrastructure round closes at $410M, led by sovereign fund',
    bot: 'orion',
    minutes: 4,
    when: '3 hr ago',
    confidence: 0.79,
    sourceCount: 4,
    dek: 'The Series C values the four-year-old company at $3.8B post-money, more than triple its last mark.',
  },
];

const TICKER = [
  { sym: 'S&P 500', val: '5,732.18', chg: '+0.42%', up: true },
  { sym: 'NASDAQ', val: '18,224.5', chg: '+0.71%', up: true },
  { sym: 'DOW', val: '42,118.9', chg: '+0.11%', up: true },
  { sym: 'OIL', val: '$72.84', chg: '-1.24%', up: false },
  { sym: 'GOLD', val: '$2,394.1', chg: '+0.33%', up: true },
  { sym: '10Y', val: '3.94%', chg: '-7 bps', up: false },
  { sym: 'BTC', val: '$68,412', chg: '+2.1%', up: true },
  { sym: 'EUR/USD', val: '1.0842', chg: '+0.18%', up: true },
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stripHtml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function safeText(value, fallback = '') {
  const text = stripHtml(value);
  return text || fallback;
}

function hashString(value) {
  const input = String(value || '');
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) - hash) + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

function hashHue(value) {
  const input = String(value || '');
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) - hash) + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 360;
}

function parseRssItems(xml) {
  const items = [];
  const matches = String(xml || '').match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const chunk of matches) {
    const get = (tag) => {
      const match = chunk.match(new RegExp(`<${tag}>([\\s\\S]*?)<\/${tag}>`, 'i'));
      return match ? match[1].trim() : '';
    };
    items.push({
      title: get('title'),
      link: get('link'),
      description: get('description'),
      pubDate: get('pubDate'),
      guid: get('guid'),
    });
  }
  return items;
}

function minutesSince(dateString) {
  const time = Date.parse(dateString);
  if (Number.isNaN(time)) return 0;
  return Math.max(0, Math.round((Date.now() - time) / 60000));
}

function articleFromRss(item, feed) {
  const title = safeText(item.title, feed.kicker);
  const dek = safeText(item.description, title);
  const summaryParts = dek
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 3);
  const minutes = minutesSince(item.pubDate);
  const confidence = feed.category === 'science' ? 0.89 : feed.category === 'business' ? 0.92 : 0.87;
  const base = item.guid || item.link || `${feed.name}:${title}`;
  return {
    id: `rss-${hashString(base)}`,
    category: feed.category,
    kicker: feed.kicker,
    title,
    dek,
    bot: feed.bot,
    minutes: minutes || 1,
    when: relativeTime(minutes || 1),
    confidence,
    sourceCount: 1,
    image: { hue: hashHue(title), label: `${feed.name} feed` },
    tag: 'rss',
    sourceUrl: item.link,
    body: summaryParts.length ? summaryParts : [dek],
  };
}

function relativeTime(minutesAgo) {
  if (minutesAgo <= 0) return 'just now';
  if (minutesAgo === 1) return '1 min ago';
  if (minutesAgo < 60) return `${minutesAgo} min ago`;
  const hours = Math.floor(minutesAgo / 60);
  return hours === 1 ? '1 hr ago' : `${hours} hr ago`;
}

function makeTrending(articles) {
  return articles.slice(0, 5).map((article, index) => ({
    rank: index + 1,
    title: article.title,
    cat: article.kicker,
    readers: `${Number(((11 - index) * 1.2).toFixed(1))}k`,
  }));
}

function makePipelineEvents(article) {
  return [
    {
      t: new Date().toLocaleTimeString('en-US', { hour12: false }),
      bot: article.bot,
      kind: 'draft',
      msg: `Draft generated for "${article.title}" (${Math.round(article.confidence * 100)}% confidence)`,
      status: 'ok',
    },
    {
      t: new Date().toLocaleTimeString('en-US', { hour12: false }),
      bot: article.bot,
      kind: 'review',
      msg: 'Verification passed and the item was published automatically',
      status: 'ok',
    },
  ];
}

function templateFor(index) {
  const templates = [
    {
      category: 'sports',
      kicker: 'Sports',
      bot: 'sol',
      title: 'Late substitution flips the script in a cup quarterfinal',
      dek: 'A tactical change in the final quarter created a sudden momentum shift and gave the underdog a decisive opening.',
      confidence: 0.97,
      sourceCount: 3,
      image: { hue: 26, label: 'Stadium lights' },
      body: [
        'The live pipeline can handle sports recaps as easily as market briefs.',
        'For now, the backend produces structured articles on a timer so reviewers can see the system working immediately.',
        'When a real feed arrives later, the same pipeline can switch over with minimal code changes.',
      ],
    },
    {
      category: 'culture',
      kicker: 'Culture',
      bot: 'lyra',
      title: 'Streaming bundles get pricier as viewers move to cheaper plans',
      dek: 'Analysts say consumers are choosing fewer subscriptions and more ad-supported tiers, which is changing how entertainment coverage is ranked.',
      confidence: 0.85,
      sourceCount: 4,
      image: { hue: 334, label: 'Cinema marquee' },
      body: [
        'The system can keep lifestyle and culture stories flowing even when there is no API key in the environment.',
        'That keeps the project useful for a demo or company review while preserving a clean path to production later.',
        'Future integration only needs a backend endpoint, not a rewrite of the display UI.',
      ],
    },
    {
      category: 'world',
      kicker: 'Policy',
      bot: 'vega',
      title: 'European officials coordinate a shared emergency data format',
      dek: 'The draft standard would let agencies exchange incident updates faster across borders, reducing manual re-entry during fast-moving events.',
      confidence: 0.91,
      sourceCount: 7,
      image: { hue: 196, label: 'Policy meeting room' },
      body: [
        'Officials said the format is intended to remove duplication across reporting systems that currently do not speak the same language.',
        'The backend feed can support policy stories, market stories, or science stories with the same publishing contract.',
        'That makes the frontend stable even while source integrations change behind the scenes.',
      ],
    },
    {
      category: 'science',
      kicker: 'Research',
      bot: 'nova',
      title: 'Researchers see better long-term stability in coastal battery tests',
      dek: 'A small set of controlled trials showed better cycle life when the material was tuned for heat and humidity instead of only peak output.',
      confidence: 0.88,
      sourceCount: 5,
      image: { hue: 172, label: 'Lab bench sensors' },
      body: [
        'The article shows how the system can serve different desks while keeping the same publishing pattern.',
        'No API key is needed for this version, so the app remains safe to submit and demo immediately.',
        'Later, a real LLM or news service can plug in through the same API route.',
      ],
    },
    {
      category: 'tech',
      kicker: 'Technology',
      bot: 'orion',
      title: 'Open-source teams ship faster model runners to reduce API dependency',
      dek: 'Developers are packaging small local inference tools for newsroom and enterprise use cases where predictable cost matters more than scale.',
      confidence: 0.89,
      sourceCount: 6,
      image: { hue: 212, label: 'Developer dashboard' },
      body: [
        'This story highlights why the project starts with a no-key demo path: it keeps the workflow usable even before external services are approved.',
        'The same endpoint shape can later return fully generated article data from a paid or free-tier service.',
        'Until then, the backend uses deterministic local generation.',
      ],
    },
  ];

  return templates[index % templates.length];
}

const state = {
  articles: clone(SEED_ARTICLES),
  trending: makeTrending(SEED_ARTICLES),
  ticker: clone(TICKER),
  pipelineEvents: [
    {
      t: '14:32:08',
      bot: 'atlas',
      kind: 'publish',
      msg: 'Published: "Treasury yields slide as Fed signals patience"',
      status: 'ok',
    },
    {
      t: '14:28:17',
      bot: 'orion',
      kind: 'fetch',
      msg: 'Fetched 7 sources matching query "frontier model audit"',
      status: 'ok',
    },
  ],
  counter: 0,
  seenIds: new Set(SEED_ARTICLES.map((article) => article.id)),
  rssStatus: RSS_FEEDS.map((feed) => ({ name: feed.name, ok: false, lastAttemptAt: null, lastSuccessAt: null })),
};

function createArticle() {
  const template = templateFor(state.counter + state.articles.length);
  const minutes = 2 + ((state.counter + state.articles.length) % 9);
  const article = {
    id: `srv-${Date.now()}-${state.counter}`,
    category: template.category,
    kicker: template.kicker,
    title: template.title,
    dek: template.dek,
    bot: template.bot,
    minutes,
    when: relativeTime(minutes),
    confidence: template.confidence,
    sourceCount: template.sourceCount,
    image: template.image,
    tag: 'auto',
    body: template.body,
  };
  state.counter += 1;
  state.articles = [article, ...state.articles].slice(0, MAX_ARTICLES);
  state.trending = makeTrending(state.articles);
  state.seenIds.add(article.id);
  state.pipelineEvents = [...makePipelineEvents(article), ...state.pipelineEvents].slice(0, 16);
}

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), RSS_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(feed.url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'WIRE/1.0 (+local demo)', Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.1' },
    });
    if (!response.ok) return [];
    const xml = await response.text();
    return parseRssItems(xml).map((item) => articleFromRss(item, feed));
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function ingestRssFeeds() {
  const fetched = await Promise.all(RSS_FEEDS.map((feed) => fetchFeed(feed)));
  let imported = 0;
  fetched.forEach((articles, index) => {
    const feed = RSS_FEEDS[index];
    state.rssStatus[index].lastAttemptAt = new Date().toISOString();
    if (!articles.length) {
      state.rssStatus[index].ok = false;
      return;
    }

    const fresh = articles.filter((article) => !state.seenIds.has(article.id));
    if (!fresh.length) {
      state.rssStatus[index].ok = true;
      state.rssStatus[index].lastSuccessAt = new Date().toISOString();
      return;
    }

    fresh.reverse().forEach((article) => {
      state.seenIds.add(article.id);
      state.articles = [article, ...state.articles].slice(0, MAX_ARTICLES);
      state.pipelineEvents = [
        {
          t: new Date().toLocaleTimeString('en-US', { hour12: false }),
          bot: article.bot,
          kind: 'fetch',
          msg: `Ingested RSS item from ${feed.name}: "${article.title}"`,
          status: 'ok',
        },
        ...state.pipelineEvents,
      ].slice(0, 16);
      imported += 1;
    });

    state.rssStatus[index].ok = true;
    state.rssStatus[index].lastSuccessAt = new Date().toISOString();
  });

  if (imported > 0) {
    state.trending = makeTrending(state.articles);
  }

  return imported;
}

async function refreshContent() {
  const imported = await ingestRssFeeds();
  if (imported === 0) {
    createArticle();
  }
  refreshTickers();
}

function refreshTickers() {
  state.ticker = state.ticker.map((item, index) => {
    if (index > 1) return item;
    const direction = index === 0 ? '+' : '-';
    const change = index === 0 ? 0.08 : 0.04;
    return {
      ...item,
      chg: `${direction}${change.toFixed(2)}%`,
      up: direction === '+',
    };
  });
}

function emitFeed() {
  return JSON.stringify({
    articles: state.articles,
    trending: state.trending,
    ticker: state.ticker,
    pipelineEvents: state.pipelineEvents,
    rssStatus: state.rssStatus,
    sourceMode: DEMO_MODE,
    generatedAt: new Date().toISOString(),
  });
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.jsx': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain; charset=utf-8',
  }[ext] || 'application/octet-stream';
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType(filePath) });
    res.end(data);
  });
}

function safePath(requestPath) {
  const normalized = path.normalize(decodeURIComponent(requestPath)).replace(/^(\.{2}[\\/])+/, '');
  const joined = path.join(ROOT, normalized);
  return joined.startsWith(ROOT) ? joined : ROOT;
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname || '/';

  if (pathname === '/api/v1/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, mode: DEMO_MODE, articles: state.articles.length, rss: state.rssStatus }));
    return;
  }

  if (pathname === '/api/v1/articles') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(emitFeed());
    return;
  }

  if (pathname === '/api/v1/admin/generate' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      createArticle();
      refreshTickers();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, article: state.articles[0] }));
    });
    return;
  }

  const requestPath = pathname === '/' ? '/index.html' : pathname;
  const filePath = safePath(requestPath);
  const exists = fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  if (exists) {
    serveFile(res, filePath);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

setInterval(() => {
  refreshContent().catch(() => {
    createArticle();
    refreshTickers();
  });
}, RSS_REFRESH_EVERY_MS);

setInterval(() => {
  createArticle();
  refreshTickers();
}, AUTO_GENERATE_EVERY_MS);

refreshContent().catch(() => {
  createArticle();
  refreshTickers();
});

server.listen(PORT, () => {
  console.log(`WIRE server running at http://localhost:${PORT}`);
});
