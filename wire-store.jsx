// Automatic feed store for WIRE.
// Keeps the app working without API keys, while allowing a remote backend later.

(() => {
  const seed = window.WIRE_SEED_DATA || window.WIRE_DATA || {};
  const config = window.WIRE_CONFIG || {};
  const listeners = new Set();
  const storageKey = config.persistenceKey || 'wire.demo.state.v1';
  const initialDelayMs = config.initialDelayMs || 12000;
  const demoIntervalMs = config.autoGenerateEveryMs || 45000;
  const remotePollMs = config.remotePollEveryMs || 30000;
  const maxArticles = config.maxArticles || 18;
  let current = null;
  let started = false;
  let demoTimer = null;
  let remoteTimer = null;
  let sequence = 0;

  const deepClone = (value) => JSON.parse(JSON.stringify(value));
  const now = () => new Date();

  const relativeTime = (minutesAgo) => {
    if (minutesAgo <= 0) return 'just now';
    if (minutesAgo === 1) return '1 min ago';
    if (minutesAgo < 60) return `${minutesAgo} min ago`;
    const hours = Math.floor(minutesAgo / 60);
    if (hours === 1) return '1 hr ago';
    return `${hours} hr ago`;
  };

  const readPersistedState = () => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.articles)) return null;
      return parsed;
    } catch {
      return null;
    }
  };

  const writePersistedState = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        articles: current.ARTICLES,
        trending: current.TRENDING,
        ticker: current.TICKER,
        pipelineEvents: current.PIPELINE_EVENTS,
        rssStatus: current.RSS_STATUS,
        savedAt: now().toISOString(),
      }));
    } catch {
      // Ignore persistence errors in environments where storage is blocked.
    }
  };

  const emitChange = () => {
    window.WIRE_DATA = current;
    writePersistedState();
    listeners.forEach((listener) => listener(current));
    window.dispatchEvent(new CustomEvent('wire:data-change', { detail: current }));
  };

  const buildTrending = (articles) => {
    return articles.slice(0, 5).map((article, index) => ({
      rank: index + 1,
      title: article.title,
      cat: article.kicker,
      readers: `${Number(((11 - index) * 1.2).toFixed(1))}k`,
    }));
  };

  const normalizeTrending = (items) => {
    return (items || []).map((item, index) => {
      const readers = Number(String(item.readers || '').replace(/[^0-9.]/g, ''));
      return {
        ...item,
        rank: item.rank || index + 1,
        readers: Number.isFinite(readers) ? `${Number(readers.toFixed(1))}k` : item.readers,
      };
    });
  };

  const buildTicker = (ticker) => {
    return ticker.map((item, index) => {
      if (index > 1) return item;
      const drift = index === 0 ? 0.08 : 0.04;
      const sign = index === 0 ? '+' : '-';
      return {
        ...item,
        val: item.val,
        chg: `${sign}${drift.toFixed(2)}%`,
        up: sign === '+',
      };
    });
  };

  const buildSystemEvent = (article) => {
    return [
      {
        t: now().toLocaleTimeString('en-US', { hour12: false }),
        bot: article.bot,
        kind: 'draft',
        msg: `Draft generated for "${article.title}" (${Math.round(article.confidence * 100)}% confidence)`,
        status: 'ok',
      },
      {
        t: now().toLocaleTimeString('en-US', { hour12: false }),
        bot: article.bot,
        kind: 'review',
        msg: 'Verification passed and the item was published automatically',
        status: 'ok',
      },
    ];
  };

  const pickTemplate = (offset) => {
    const templates = [
      {
        category: 'business',
        kicker: 'Markets',
        bot: 'atlas',
        title: 'Corporate borrowing cools as firms wait for clearer rate signals',
        dek: 'Deal desks reported a slower morning as issuers watched Treasury yields and held back larger offerings until the next policy readout.',
        confidence: 0.93,
        sourceCount: 8,
        image: { hue: 14, label: 'Trading floor screens' },
        body: [
          'Dealers said the market stayed open, but the tone shifted toward caution after a run of recent debt sales.',
          'The story was assembled automatically from market feeds, issuer notices, and verification checks before publication.',
          'Editors can review the article if they want to override the default auto-publish threshold.',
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
          'The release targets teams that want a stable workflow even when external APIs are unavailable or expensive.',
          'This demo item was generated locally, but the same publish pipeline can call a backend LLM later without changing the frontend.',
          'The feed keeps the display layer live while the production integration is still being prepared.',
        ],
      },
      {
        category: 'world',
        kicker: 'Europe',
        bot: 'vega',
        title: 'European officials coordinate a shared emergency data format',
        dek: 'The draft standard would let agencies exchange incident updates faster across borders, reducing manual re-entry during fast-moving events.',
        confidence: 0.91,
        sourceCount: 7,
        image: { hue: 196, label: 'Policy meeting room' },
        body: [
          'Officials said the format is intended to remove duplication across reporting systems that currently do not speak the same language.',
          'The automated newsroom can use the same ingestion and verification logic for policy stories, not just market updates.',
          'Once a backend source is added, the story generator can keep the frontend unchanged.',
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
          'The article emphasizes that the system can serve different desks while keeping the same publishing pattern.',
          'For now the feed relies on local generation, but the configuration is already ready for a future remote source.',
          'That means the company can review the concept now and connect real APIs later.',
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
          'This keeps the project useful for a demo or company review while preserving a clean path to production later.',
          'Future integration only needs a backend endpoint, not a rewrite of the display UI.',
        ],
      },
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
          'For now, the demo generator produces structured articles on a timer so reviewers can see the system working immediately.',
          'When a real feed arrives later, the same pipeline can switch over with minimal code changes.',
        ],
      },
    ];

    return templates[offset % templates.length];
  };

  const createDemoArticle = () => {
    const articles = current.ARTICLES || [];
    const template = pickTemplate(sequence + articles.length);
    const minutes = 2 + ((sequence + articles.length) % 9);
    const timeLabel = relativeTime(minutes);
    const id = `demo-${Date.now()}-${sequence}`;
    sequence += 1;
    return {
      id,
      category: template.category,
      kicker: template.kicker,
      title: template.title,
      dek: template.dek,
      bot: template.bot,
      minutes,
      when: timeLabel,
      confidence: template.confidence,
      sourceCount: template.sourceCount,
      image: template.image,
      tag: 'auto',
      body: template.body,
    };
  };

  const promoteArticle = (article) => {
    const articles = [article, ...(current.ARTICLES || [])].slice(0, maxArticles);
    current = {
      ...current,
      ARTICLES: articles,
      TRENDING: buildTrending(articles),
      TICKER: buildTicker(current.TICKER || []),
      PIPELINE_EVENTS: [
        ...buildSystemEvent(article),
        ...(current.PIPELINE_EVENTS || []),
      ].slice(0, 16),
    };
    emitChange();
  };

  const syncRemote = async () => {
    const baseUrl = String(config.apiBaseUrl || '').trim();
    if (!baseUrl) return false;

    const feedPath = config.remoteFeedPath || '/api/v1/articles';
    const endpoint = `${baseUrl.replace(/\/$/, '')}${feedPath.startsWith('/') ? feedPath : `/${feedPath}`}`;

    try {
      const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
      if (!response.ok) return false;
      const payload = await response.json();
      const remoteArticles = Array.isArray(payload.articles)
        ? payload.articles
        : Array.isArray(payload)
          ? payload
          : null;
      if (!remoteArticles || !remoteArticles.length) return false;

      current = {
        ...current,
        ARTICLES: remoteArticles,
        TRENDING: Array.isArray(payload.trending) ? payload.trending : current.TRENDING,
        TICKER: Array.isArray(payload.ticker) ? payload.ticker : current.TICKER,
        PIPELINE_EVENTS: Array.isArray(payload.pipelineEvents) ? payload.pipelineEvents : current.PIPELINE_EVENTS,
        RSS_STATUS: Array.isArray(payload.rssStatus) ? payload.rssStatus : current.RSS_STATUS,
      };
      emitChange();
      return true;
    } catch {
      return false;
    }
  };

  const refresh = async () => {
    const remoteOk = await syncRemote();
    if (!remoteOk) {
      promoteArticle(createDemoArticle());
    }
  };

  const start = () => {
    if (started) return;
    started = true;

    const persisted = readPersistedState();
    if (persisted) {
      current = {
        ...deepClone(seed),
        ARTICLES: persisted.articles,
        TRENDING: persisted.trending ? normalizeTrending(persisted.trending) : buildTrending(persisted.articles),
        TICKER: persisted.ticker || deepClone(seed.TICKER || []),
        PIPELINE_EVENTS: persisted.pipelineEvents || deepClone(seed.PIPELINE_EVENTS || []),
        RSS_STATUS: persisted.rssStatus || deepClone(seed.RSS_STATUS || []),
      };
      sequence = current.ARTICLES.length;
    } else {
      current = deepClone(seed);
      sequence = current.ARTICLES.length;
    }

    emitChange();

    demoTimer = window.setTimeout(() => {
      refresh();
      demoTimer = window.setInterval(refresh, demoIntervalMs);
    }, initialDelayMs);

    if (String(config.apiBaseUrl || '').trim()) {
      remoteTimer = window.setInterval(syncRemote, remotePollMs);
    }

    if (current.RSS_STATUS == null) {
      current.RSS_STATUS = deepClone(seed.RSS_STATUS || []);
    }
  };

  const stop = () => {
    if (demoTimer) window.clearTimeout(demoTimer);
    if (remoteTimer) window.clearInterval(remoteTimer);
    demoTimer = null;
    remoteTimer = null;
    started = false;
  };

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  window.WIRE_STORE = {
    start,
    stop,
    refresh,
    subscribe,
    getState: () => current,
  };

  start();
})();
