// Main app for WIRE

const { useState, useEffect, useMemo, useRef } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "masthead": "WIRE",
  "accent": "#b53028",
  "density": "medium",
  "showBadges": true,
  "dark": false,
  "fontPair": "editorial"
}/*EDITMODE-END*/;

// ---------- Top utility bar ----------
function TopBar({ masthead, view, setView }) {
  const today = new Date();
  const fmt = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  return (
    <div className="topbar">
      <div className="topbar__inner">
        <div className="topbar__left">
          <span className="topbar__date">{fmt}</span>
          <span className="topbar__sep">·</span>
          <span className="topbar__weather">New York, 21°C — clear</span>
        </div>
        <div className="topbar__right">
          <button className={`topbar__tab${view==='feed'?' is-active':''}`} onClick={() => setView('feed')}>Public site</button>
          <button className={`topbar__tab${view==='admin'?' is-active':''}`} onClick={() => setView('admin')}>
            <span className="dot-live" /> Auto-pipeline
          </button>
          <span className="topbar__sep">·</span>
          <button className="topbar__link">Subscribe</button>
          <button className="topbar__link">Sign in</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Masthead ----------
function Masthead({ masthead, search, setSearch }) {
  return (
    <header className="masthead">
      <div className="masthead__row">
        <div className="masthead__side masthead__side--left">
          <span className="masthead__edition">VOL. IV · NO. 142</span>
        </div>
        <h1 className="masthead__title">{masthead}</h1>
        <div className="masthead__side masthead__side--right">
          <label className="search">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <circle cx="6" cy="6" r="4.5"/>
              <path d="M9.5 9.5L13 13"/>
            </svg>
            <input
              type="text"
              placeholder="Search headlines"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
      </div>
      <div className="masthead__tag">An automated newsroom · published continuously by six AI desks under human editorial oversight</div>
    </header>
  );
}

// ---------- Ticker ----------
function Ticker() {
  const items = window.WIRE_DATA.TICKER;
  return (
    <div className="ticker">
      <span className="ticker__label">LIVE</span>
      <div className="ticker__viewport">
        <div className="ticker__track">
          {[...items, ...items].map((it, i) => (
            <span className="ticker__item" key={i}>
              <span className="ticker__sym">{it.sym}</span>
              <span className="ticker__val">{it.val}</span>
              <span className={`ticker__chg ticker__chg--${it.up?'up':'down'}`}>{it.chg}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Category nav ----------
function CategoryNav({ activeCat, setCat }) {
  const cats = window.WIRE_DATA.CATEGORIES;
  return (
    <nav className="catnav">
      <div className="catnav__inner">
        {cats.map(c => (
          <button
            key={c.id}
            className={`catnav__item${activeCat===c.id?' is-active':''}`}
            onClick={() => setCat(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

// ---------- Auto-pipeline status strip (just above the feed) ----------
function PipelineStrip() {
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setPulse(p => p+1), 1800);
    return () => clearInterval(i);
  }, []);
  const items = [
    { bot: 'Atlas', msg: 'drafting earnings recap', state: 'live' },
    { bot: 'Vega',  msg: 'awaiting human review',   state: 'pause' },
    { bot: 'Orion', msg: 'verifying sources (4/7)', state: 'live' },
    { bot: 'Nova',  msg: 'idle',                    state: 'idle' },
  ];
  return (
    <div className="pipeline-strip">
      <span className="pipeline-strip__head">
        <span className={`dot-live ${pulse%2?'is-pulse':''}`} /> NEWSROOM LIVE
      </span>
      {items.map((it,i) => (
        <span className="pipeline-strip__item" key={i}>
          <span className={`pipeline-strip__state pipeline-strip__state--${it.state}`} />
          <strong>{it.bot}</strong> {it.msg}
        </span>
      ))}
      <span className="pipeline-strip__count">
        {window.WIRE_DATA.ARTICLES.length} articles live · {window.WIRE_CONFIG.apiBaseUrl ? 'remote feed ready' : 'local demo feed'}
      </span>
    </div>
  );
}

// ---------- Feed view ----------
function FeedView({ tweaks, search, activeCat, onOpen, bookmarks, toggleBookmark }) {
  const all = window.WIRE_DATA.ARTICLES;
  const filtered = useMemo(() => {
    let list = all;
    if (activeCat !== 'top') list = list.filter(a => a.category === activeCat);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(a =>
        a.title.toLowerCase().includes(q) ||
        (a.dek||'').toLowerCase().includes(q) ||
        a.kicker.toLowerCase().includes(q)
      );
    }
    return list;
  }, [activeCat, search, all]);

  const hero = filtered[0];
  const features = filtered.slice(1, 3);
  const rest = filtered.slice(3);

  // Density controls how many list items render
  const cap = tweaks.density === 'sparse' ? 4 : tweaks.density === 'dense' ? 16 : 9;
  const restCapped = rest.slice(0, cap);

  if (!hero) {
    return (
      <div className="empty">
        <p className="empty__title">No headlines match.</p>
        <p className="empty__hint">Try a different category or clear the search.</p>
      </div>
    );
  }

  const sharedProps = { onOpen, showBadges: tweaks.showBadges, bookmarks, toggleBookmark };

  return (
    <div className="feed">
      <div className="feed__main">
        <PipelineStrip />
        <div className={`feed__above density-${tweaks.density}`}>
          <HeroCard article={hero} {...sharedProps} />
          <div className="feed__features">
            {features.map(a => <FeatureCard key={a.id} article={a} {...sharedProps} />)}
          </div>
        </div>

        <div className="rule"><span>More headlines</span></div>

        <div className={`feed__grid density-${tweaks.density}`}>
          {restCapped.map(a => <ListCard key={a.id} article={a} {...sharedProps} />)}
        </div>
      </div>

      <aside className="feed__side">
        <SidebarTrending />
        <SidebarDesks />
        <SidebarNewsletter />
      </aside>
    </div>
  );
}

function SidebarTrending() {
  const items = window.WIRE_DATA.TRENDING;
  return (
    <section className="side-block">
      <h3 className="side-block__title">Most read · last hour</h3>
      <ol className="trending">
        {items.map(it => (
          <li className="trending__item" key={it.rank}>
            <span className="trending__rank">{String(it.rank).padStart(2,'0')}</span>
            <div className="trending__body">
              <p className="trending__title">{it.title}</p>
              <p className="trending__meta">{it.cat} · {it.readers} readers</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SidebarDesks() {
  const bots = window.WIRE_DATA.BOTS;
  return (
    <section className="side-block side-block--desks">
      <h3 className="side-block__title">Today's desks</h3>
      <ul className="desks">
        {Object.entries(bots).map(([k,b]) => (
          <li className="desks__item" key={k}>
            <span className="desks__name">{b.name}</span>
            <span className="desks__role">{b.role}</span>
          </li>
        ))}
      </ul>
      <p className="desks__note">Six AI desks publish under human editorial review. Every article lists its sources.</p>
    </section>
  );
}

function SidebarNewsletter() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle'); // idle | ok | err
  const submit = (e) => {
    e.preventDefault();
    if (!/\S+@\S+\.\S+/.test(email)) { setState('err'); return; }
    setState('ok');
  };
  return (
    <section className="side-block side-block--news">
      <h3 className="side-block__title">The morning brief</h3>
      <p className="side-block__copy">A 6-minute read in your inbox at 7 a.m. local. Free.</p>
      {state === 'ok' ? (
        <p className="side-block__ok">Subscribed. Look for tomorrow morning's first edition.</p>
      ) : (
        <form className="newsletter" onSubmit={submit}>
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setState('idle'); }}
            className={state==='err'?'is-error':''}
          />
          <button type="submit">Subscribe</button>
          {state==='err' && <p className="newsletter__err">Please enter a valid email.</p>}
        </form>
      )}
    </section>
  );
}

// ---------- Reading view ----------
function ReadingView({ articleId, onBack, tweaks, bookmarks, toggleBookmark }) {
  const a = window.WIRE_DATA.ARTICLES.find(x => x.id === articleId);
  if (!a) return null;
  const bot = window.WIRE_DATA.BOTS[a.bot];
  const body = a.body || [
    a.dek,
    'Reporting follows shortly. This headline was generated automatically; the article body will be published once the desk completes source verification.',
    'You can subscribe to be notified when the full piece is filed, or check back in a few minutes.',
  ];
  return (
    <article className="read">
      <button className="read__back" onClick={onBack}>← Back to front page</button>
      <span className="kicker">{a.kicker}</span>
      <h1 className="read__title">{a.title}</h1>
      {a.dek && <p className="read__dek">{a.dek}</p>}

      <div className="read__meta">
        <Byline bot={a.bot} when={a.when} sourceCount={a.sourceCount} showBadges={tweaks.showBadges} />
        <AutoBadge confidence={a.confidence} showBadges={tweaks.showBadges} />
        <BookmarkButton id={a.id} bookmarked={bookmarks.has(a.id)} onToggle={toggleBookmark} />
      </div>

      <ImageSlot hue={a.image?.hue ?? 20} label={a.image?.label ?? 'lead image'} aspect="16/9" />
      <p className="read__caption">A placeholder — drop the lead image here. {a.image?.label}.</p>

      <div className="read__body">
        {body.map((p,i) => <p key={i}>{p}</p>)}
      </div>

      {tweaks.showBadges && (
        <div className="read__provenance">
          <p className="read__provenance-title">How this article was made</p>
          <ul>
            <li><strong>Desk:</strong> {bot.name} — {bot.role}</li>
            <li><strong>Sources consulted:</strong> {bot.sources}</li>
            <li><strong>Model confidence:</strong> {Math.round(a.confidence*100)}% · {a.sourceCount} citations</li>
            <li><strong>Human review:</strong> approved by editor before publication</li>
          </ul>
        </div>
      )}
    </article>
  );
}

// ---------- Admin / pipeline view ----------
function AdminView({ tweaks }) {
  const bots = window.WIRE_DATA.BOTS;
  const events = window.WIRE_DATA.PIPELINE_EVENTS;
  const rssStatus = window.WIRE_DATA.RSS_STATUS || window.WIRE_DATA.rssStatus || [];
  const [genState, setGenState] = useState('idle'); // idle | running | done
  const [genStep, setGenStep] = useState(0);
  const stepLabels = ['Querying sources…', 'Verifying citations…', 'Drafting…', 'Editor review…', 'Ready to publish'];

  useEffect(() => {
    if (genState !== 'running') return;
    if (genStep >= stepLabels.length - 1) { setGenState('done'); return; }
    const t = setTimeout(() => setGenStep(s => s+1), 850);
    return () => clearTimeout(t);
  }, [genState, genStep]);

  const startGen = () => { setGenStep(0); setGenState('running'); };
  const reset = () => { setGenState('idle'); setGenStep(0); };

  return (
    <div className="admin">
      <div className="admin__head">
        <div>
          <p className="admin__eyebrow">Newsroom control</p>
          <h2 className="admin__title">Auto-pipeline</h2>
        </div>
        <div className="admin__head-stats">
          <div className="stat">
            <span className="stat__val">142</span>
            <span className="stat__lbl">Published today</span>
          </div>
          <div className="stat">
            <span className="stat__val">3</span>
            <span className="stat__lbl">In review</span>
          </div>
          <div className="stat">
            <span className="stat__val">0.91</span>
            <span className="stat__lbl">Avg. confidence</span>
          </div>
          <div className="stat">
            <span className="stat__val">99.4%</span>
            <span className="stat__lbl">Uptime · 30d</span>
          </div>
        </div>
      </div>

      <div className="admin__grid">
        <section className="panel">
          <div className="panel__head">
            <h3 className="panel__title">Desks</h3>
            <span className="panel__meta">6 active</span>
          </div>
          <table className="desks-tbl">
            <thead>
              <tr>
                <th>Desk</th><th>Beat</th><th>Status</th><th>Last published</th><th>Today</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(bots).map(([k,b], i) => {
                const states = ['Drafting', 'Idle', 'Verifying', 'Awaiting review', 'Idle', 'Idle'];
                const counts = [32, 18, 27, 14, 9, 24];
                const ago = ['2m ago', '47m ago', '11m ago', '23m ago', '1h ago', '8m ago'];
                return (
                  <tr key={k}>
                    <td><strong>{b.name}</strong></td>
                    <td>{b.role}</td>
                    <td><span className={`pill pill--${states[i].toLowerCase().split(' ')[0]}`}>{states[i]}</span></td>
                    <td className="mono">{ago[i]}</td>
                    <td className="mono">{counts[i]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h3 className="panel__title">Generate now</h3>
            <span className="panel__meta">manual trigger</span>
          </div>
          <div className="gen">
            <label className="gen__field">
              <span>Topic / query</span>
              <input type="text" defaultValue="ECB minutes — euro reaction" />
            </label>
            <div className="gen__row">
              <label className="gen__field gen__field--half">
                <span>Desk</span>
                <select defaultValue="atlas">
                  {Object.entries(bots).map(([k,b]) => <option key={k} value={k}>{b.name} — {b.role}</option>)}
                </select>
              </label>
              <label className="gen__field gen__field--half">
                <span>Length</span>
                <select defaultValue="standard">
                  <option>Brief (200w)</option>
                  <option>Standard (600w)</option>
                  <option>Long (1200w)</option>
                </select>
              </label>
            </div>

            {genState === 'idle' && (
              <button className="btn btn--primary" onClick={startGen}>Generate draft</button>
            )}
            {genState === 'running' && (
              <div className="gen__progress">
                {stepLabels.map((lbl, i) => (
                  <div key={i} className={`gen__step ${i<genStep?'is-done':''} ${i===genStep?'is-active':''}`}>
                    <span className="gen__step-dot" />
                    <span className="gen__step-lbl">{lbl}</span>
                  </div>
                ))}
              </div>
            )}
            {genState === 'done' && (
              <div className="gen__done">
                <p className="gen__done-title">Draft ready · 612 words · confidence 0.89</p>
                <div className="gen__done-actions">
                  <button className="btn btn--primary">Publish</button>
                  <button className="btn">Open in editor</button>
                  <button className="btn btn--ghost" onClick={reset}>Reset</button>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="panel panel--wide">
          <div className="panel__head">
            <h3 className="panel__title">Activity log</h3>
            <span className="panel__meta">live · last 30 minutes</span>
          </div>
          <ul className="log">
            {events.map((e,i) => (
              <li className={`log__item log__item--${e.status}`} key={i}>
                <span className="log__t mono">{e.t}</span>
                <span className="log__bot">{bots[e.bot].name}</span>
                <span className={`log__kind log__kind--${e.kind}`}>{e.kind.toUpperCase()}</span>
                <span className="log__msg">{e.msg}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h3 className="panel__title">Source health</h3>
            <span className="panel__meta">last 24h</span>
          </div>
          <ul className="sources">
            {(rssStatus.length ? rssStatus : [
              { name: 'Reuters World', ok: false, lastSuccessAt: null, lastAttemptAt: null },
              { name: 'Reuters Business', ok: false, lastSuccessAt: null, lastAttemptAt: null },
              { name: 'arXiv AI', ok: false, lastSuccessAt: null, lastAttemptAt: null },
              { name: 'Hacker News', ok: false, lastSuccessAt: null, lastAttemptAt: null },
            ]).map((row, i) => (
              <li key={i} className="sources__row">
                <span className={`dot dot--${row.ok ? 'ok' : 'warn'}`} />
                <span className="sources__name">{row.name}</span>
                <span className="sources__calls mono">{row.lastAttemptAt ? new Date(row.lastAttemptAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'no check'}</span>
                <span className="sources__up mono">{row.ok ? 'live' : 'fallback'}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

// ---------- Footer ----------
function SiteFooter({ masthead }) {
  return (
    <footer className="footer">
      <div className="footer__top">
        <div>
          <p className="footer__brand">{masthead}</p>
          <p className="footer__line">An automated newsroom · est. MMXXIII</p>
        </div>
        <div className="footer__cols">
          <div>
            <p className="footer__h">Sections</p>
            <p>World · Business · Tech · Science · Culture · Sports · Opinion</p>
          </div>
          <div>
            <p className="footer__h">About</p>
            <p>Editorial standards · How we use AI · Sources · Corrections</p>
          </div>
          <div>
            <p className="footer__h">Subscribe</p>
            <p>Morning brief · Markets close · Weekly long-read</p>
          </div>
        </div>
      </div>
      <div className="footer__bot">
        <span>© 2026 {masthead} Media Co.</span>
        <span className="footer__line">Every article passes human editorial review before publication.</span>
      </div>
    </footer>
  );
}

// ---------- App ----------
function App() {
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [view, setView] = useState('feed'); // feed | admin
  const [activeCat, setCat] = useState('top');
  const [search, setSearch] = useState('');
  const [bookmarks, setBookmarks] = useState(() => new Set());
  const [openId, setOpenId] = useState(null);
  const [, setFeedVersion] = useState(0);

  useEffect(() => {
    const onFeedChange = () => setFeedVersion((v) => v + 1);
    window.addEventListener('wire:data-change', onFeedChange);
    return () => window.removeEventListener('wire:data-change', onFeedChange);
  }, []);

  const toggleBookmark = (id) => {
    setBookmarks(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  // Apply accent + font + dark
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', tweaks.accent);
    root.dataset.dark = tweaks.dark ? 'true' : 'false';
    root.dataset.fontPair = tweaks.fontPair;
  }, [tweaks.accent, tweaks.dark, tweaks.fontPair]);

  let main;
  if (openId) {
    main = <ReadingView articleId={openId} onBack={() => setOpenId(null)} tweaks={tweaks} bookmarks={bookmarks} toggleBookmark={toggleBookmark} />;
  } else if (view === 'admin') {
    main = <AdminView tweaks={tweaks} />;
  } else {
    main = <FeedView tweaks={tweaks} search={search} activeCat={activeCat} onOpen={setOpenId} bookmarks={bookmarks} toggleBookmark={toggleBookmark} />;
  }

  return (
    <div className="page">
      <TopBar masthead={tweaks.masthead} view={view} setView={(v) => { setView(v); setOpenId(null); }} />
      <Masthead masthead={tweaks.masthead} search={search} setSearch={setSearch} />
      <Ticker />
      {view === 'feed' && !openId && <CategoryNav activeCat={activeCat} setCat={setCat} />}
      <main className="main">
        {main}
      </main>
      <SiteFooter masthead={tweaks.masthead} />

      <WireTweaksPanel tweaks={tweaks} setTweak={setTweak} />
    </div>
  );
}

// ---------- Tweaks panel ----------
function WireTweaksPanel({ tweaks, setTweak }) {
  return (
    <TweaksPanel title="Tweaks">
      <TweakSection title="Brand">
        <TweakText label="Masthead" value={tweaks.masthead} onChange={(v) => setTweak('masthead', v)} />
      </TweakSection>
      <TweakSection title="Color">
        <TweakColor
          label="Accent"
          value={tweaks.accent}
          onChange={(v) => setTweak('accent', v)}
          options={['#b53028','#1d4ed8','#15803d','#0a0a0a','#a16207']}
        />
        <TweakToggle label="Dark mode" value={tweaks.dark} onChange={(v) => setTweak('dark', v)} />
      </TweakSection>
      <TweakSection title="Type">
        <TweakRadio
          label="Pairing"
          value={tweaks.fontPair}
          onChange={(v) => setTweak('fontPair', v)}
          options={[
            { value: 'editorial', label: 'Editorial' },
            { value: 'modern',    label: 'Modern' },
          ]}
        />
      </TweakSection>
      <TweakSection title="Layout">
        <TweakRadio
          label="Density"
          value={tweaks.density}
          onChange={(v) => setTweak('density', v)}
          options={[
            { value: 'sparse', label: 'Sparse' },
            { value: 'medium', label: 'Medium' },
            { value: 'dense',  label: 'Dense' },
          ]}
        />
      </TweakSection>
      <TweakSection title="Automation">
        <TweakToggle label="Show AI badges" value={tweaks.showBadges} onChange={(v) => setTweak('showBadges', v)} />
      </TweakSection>
    </TweaksPanel>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
