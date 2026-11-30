// Token Radar dashboard: board, detail, live and method views. No network, no
// framework: the data arrives as window.RADAR from ../data.js, written by
// main.ts from the sealed snapshot. Views are hash-routed so each state is a
// real address: #detail=<slug>, #filter=<category>, #live, #method.
'use strict';

const R = window.RADAR;
const app = document.getElementById('app');
const WATCH = new Set(R.rows.filter((r) => r.watchlist).map((r) => r.slug));

/** Escape text for HTML. */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** $2.75B / $836.4M / $45.2K / $812. */
function money(n) {
  if (n === null || n === undefined) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (abs >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + Math.round(n);
}

/** +12.5% / -4.0% / —. */
function pct(n) {
  if (n === null || n === undefined) return '—';
  return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
}

/** 812d / 1.2y / —. */
function age(d) {
  if (d === null || d === undefined) return '—';
  if (d >= 365) return (d / 365).toFixed(1) + 'y';
  return d + 'd';
}

const state = { view: 'board', slug: '', q: '', cat: '', chain: '', minTvl: 0, watchOnly: false, sortKey: 'rank', sortDir: 1 };

function readHash() {
  const h = location.hash.replace(/^#/, '');
  state.view = 'board';
  state.slug = '';
  if (h.startsWith('detail=')) { state.view = 'detail'; state.slug = decodeURIComponent(h.slice(7)); }
  else if (h.startsWith('filter=')) { state.cat = decodeURIComponent(h.slice(7)); }
  else if (h === 'live') state.view = 'live';
  else if (h === 'method') state.view = 'method';
}

function categories() {
  return [...new Set(R.rows.map((r) => r.category).filter(Boolean))].sort();
}

function chains() {
  return [...new Set(R.rows.flatMap((r) => r.chains))].sort();
}

function filteredRows() {
  const q = state.q.trim().toLowerCase();
  let rows = R.rows.filter((r) => {
    if (q && !(r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q))) return false;
    if (state.cat && r.category !== state.cat) return false;
    if (state.chain && !r.chains.includes(state.chain)) return false;
    if (state.minTvl && r.tvl_usd < state.minTvl) return false;
    if (state.watchOnly && !WATCH.has(r.slug)) return false;
    return true;
  });
  const k = state.sortKey;
  const dir = state.sortDir;
  const val = (r) => (k === 'name' ? r.name.toLowerCase() : k === 'category' ? (r.category || '') : r[k] ?? -Infinity);
  rows = rows.slice().sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    if (va < vb) return -dir;
    if (va > vb) return dir;
    return a.slug < b.slug ? -1 : 1;
  });
  return rows;
}

function headerHtml() {
  return `<header class="hero"><div class="wrap">
    <p class="eyebrow">Token Radar · make.fun bounty</p>
    <h1>Pre-token protocols, ranked by <span class="accent">implied launch value</span></h1>
    <p class="lede">Every protocol DefiLlama tracks that records no token, scored on its own
    figures — TVL, seven-day growth, age and chain count — and ranked by what its
    launch would be worth if its record stayed as it is.</p>
    <ul class="stats">
      <li><b>${R.rows.length}</b><span>ranked on the board</span></li>
      <li><b>${R.watchlist_size}</b><span>on the watchlist</span></li>
      <li><b>${R.early_size}</b><span>early finds below the floor</span></li>
      <li><b>${R.live_size}</b><span>already launched, set aside</span></li>
      <li><b>${money(R.rows[0].implied_value_usd)}</b><span>top implied value</span></li>
    </ul>
    <p class="model-line">Model <b>radar-2</b>:
      <code>implied = TVL × 0.30 × growth × maturity × breadth</code> — growth from the
      7-day change (clamped −40% to +150%), maturity from listing age, breadth from
      chain count. No protocol name is special-cased. Snapshot ${esc(R.as_of)}.</p>
    <nav class="tabs" aria-label="Views">
      <button data-tab="board" aria-current="${state.view === 'board' || state.view === 'detail'}">Board</button>
      <button data-tab="live" aria-current="${state.view === 'live'}">Live tokens</button>
      <button data-tab="method" aria-current="${state.view === 'method'}">Method &amp; model</button>
    </nav>
  </div></header>`;
}

function filterHtml() {
  const cats = categories().map((c) => `<option value="${esc(c)}"${state.cat === c ? ' selected' : ''}>${esc(c)}</option>`).join('');
  const chs = chains().map((c) => `<option value="${esc(c)}"${state.chain === c ? ' selected' : ''}>${esc(c)}</option>`).join('');
  return `<section class="filters" aria-label="Filter the board">
    <label>Search<input type="search" id="f-q" placeholder="Name or slug…" value="${esc(state.q)}"></label>
    <label>Category<select id="f-cat"><option value="">All categories</option>${cats}</select></label>
    <label>Chain<select id="f-chain"><option value="">All chains</option>${chs}</select></label>
    <label>Min TVL<select id="f-tvl">
      <option value="0"${state.minTvl === 0 ? ' selected' : ''}>Any TVL</option>
      <option value="100000000"${state.minTvl === 100000000 ? ' selected' : ''}>$100M+</option>
      <option value="500000000"${state.minTvl === 500000000 ? ' selected' : ''}>$500M+</option>
      <option value="1000000000"${state.minTvl === 1000000000 ? ' selected' : ''}>$1B+</option>
    </select></label>
    <label class="check"><input type="checkbox" id="f-watch"${state.watchOnly ? ' checked' : ''}> Watchlist only</label>
  </section>`;
}

function boardHtml() {
  const rows = filteredRows();
  const th = (key, label) => {
    const arrow = state.sortKey === key ? (state.sortDir === 1 ? ' ▲' : ' ▼') : '';
    return `<th data-sort="${key}" scope="col">${label}${arrow}</th>`;
  };
  const body = rows.map((r) => {
    const chg = r.change_7d === null ? '<td>—</td>' : `<td class="num ${r.change_7d >= 0 ? 'pos' : 'neg'}">${pct(r.change_7d)}</td>`;
    const wl = WATCH.has(r.slug) ? '<span class="badge">WATCH</span>' : '';
    return `<tr data-slug="${esc(r.slug)}" class="${r.rank <= 10 ? 'top10' : ''}">
      <td class="rank">${r.rank}</td>
      <td class="name"><b>${esc(r.name)}</b><span>${esc(r.slug)}</span>${wl}</td>
      <td>${esc(r.category || '—')}</td>
      <td>${esc(r.chains.slice(0, 3).join(', '))}${r.chains.length > 3 ? ' +' + (r.chains.length - 3) : ''}</td>
      <td class="num">${money(r.tvl_usd)}</td>
      ${chg}
      <td class="num">${age(r.age_days)}</td>
      <td class="num value">${money(r.implied_value_usd)}</td>
    </tr>`;
  }).join('');
  return `${filterHtml()}
  <p class="count-line">Showing <b>${rows.length}</b> of ${R.rows.length} ranked protocols. Click a row for its detail view and farm plan.</p>
  ${rows.length === 0 ? '<p class="empty">No protocol matches these filters. Clear the search or widen the category.</p>' : `<table class="board">
    <thead><tr>${th('rank', 'Rank')}${th('name', 'Protocol')}${th('category', 'Category')}<th scope="col">Chains</th>${th('tvl_usd', 'TVL')}${th('change_7d', '7d')}${th('age_days', 'Age')}${th('implied_value_usd', 'Implied value')}</tr></thead>
    <tbody>${body}</tbody>
  </table>`}`;
}

function detailHtml() {
  const r = R.rows.find((x) => x.slug === state.slug);
  if (!r) return `<p class="empty">No protocol “${esc(state.slug)}” on this board. <a href="#board">Back to the board</a></p>`;
  const base = Math.round(r.tvl_usd * R.model.base_multiple);
  const steps = r.farm_steps.map((s) => {
    const at = s.indexOf(' Cost: ');
    const text = at >= 0 ? s.slice(0, at) : s;
    const tail = at >= 0 ? s.slice(at + 1) : '';
    return `<li>${esc(text)} <span class="cost">${esc(tail)}</span></li>`;
  }).join('');
  return `<section class="detail">
    <button class="back" id="back">← Back to the board</button>
    <h2>#${r.rank} ${esc(r.name)}<span>${esc(r.slug)}</span>${WATCH.has(r.slug) ? '<span class="badge">WATCHLIST</span>' : ''}</h2>
    <div class="kv">
      <div><b class="amber">${money(r.implied_value_usd)}</b><span>implied launch value</span></div>
      <div><b>${money(r.tvl_usd)}</b><span>TVL</span></div>
      <div><b>${pct(r.change_7d)}</b><span>TVL change, 7 days</span></div>
      <div><b>${age(r.age_days)}</b><span>tracked since ${esc(r.listed_at || 'unknown')}</span></div>
      <div><b>${esc(r.category || '—')}</b><span>category</span></div>
      <div><b>${r.chains.length}</b><span>chains: ${esc(r.chains.slice(0, 4).join(', '))}${r.chains.length > 4 ? '…' : ''}</span></div>
    </div>
    <p class="note">Token status: <b>records no token</b> — DefiLlama lists no market cap, CoinGecko id or symbol for this protocol. That is the record, not proof it has none.</p>
    <h3>How the value is computed</h3>
    <table class="model">
      <thead><tr><th scope="col">Factor</th><th scope="col">Figure</th><th scope="col">Multiplier</th></tr></thead>
      <tbody>
        <tr><td>Base — TVL × ${R.model.base_multiple}</td><td class="num">${money(r.tvl_usd)} × ${R.model.base_multiple}</td><td class="num">${money(base)}</td></tr>
        <tr><td>Growth — 7-day change ${pct(r.change_7d)} (clamped −40% to +150%)</td><td class="num">${pct(r.change_7d)}</td><td class="num">× ${r.growth_multiplier.toFixed(4)}</td></tr>
        <tr><td>Maturity — age ${age(r.age_days)} on a log scale to 3 years</td><td class="num">${age(r.age_days)}</td><td class="num">× ${r.maturity_multiplier.toFixed(4)}</td></tr>
        <tr><td>Breadth — ${r.chains.length} chain${r.chains.length === 1 ? '' : 's'} (+2% each, first 5)</td><td class="num">${r.chains.length}</td><td class="num">× ${r.breadth_multiplier.toFixed(4)}</td></tr>
        <tr class="total"><td>Implied launch value</td><td class="num">product, rounded</td><td class="num">${money(r.implied_value_usd)}</td></tr>
      </tbody>
    </table>
    <h3>Farm plan — seven steps</h3>
    <ol class="farm">${steps}</ol>
    <p class="note">Costs are estimates in US dollars at the time of the snapshot; gas moves with the chain. Never pay to claim an airdrop, and never connect a wallet holding funds you cannot lose.</p>
  </section>`;
}

function liveHtml() {
  const body = R.live.map((p) => `<tr>
    <td class="name"><b>${esc(p.name)}</b><span>${esc(p.slug)}</span></td>
    <td>${esc(p.category || '—')}</td>
    <td>${esc(p.chains.slice(0, 3).join(', '))}</td>
    <td class="num">${money(p.tvl_usd)}</td>
    <td class="num">${money(p.mcap_usd)}</td>
    <td class="num ${p.change_7d === null ? '' : p.change_7d >= 0 ? 'pos' : 'neg'}">${pct(p.change_7d)}</td>
  </tr>`).join('');
  return `<section class="method"><h2>Live tokens — already launched</h2>
  <p>These ${R.live.length} protocols already have a token that trades, so they are not ranked on the board.
  Their values below are the market's own (market cap), not this radar's model. They are shown so a reader
  can tell at a glance what is still to come from what has already launched.</p>
  <table class="board"><thead><tr><th scope="col">Protocol</th><th scope="col">Category</th><th scope="col">Chains</th><th scope="col">TVL</th><th scope="col">Market cap</th><th scope="col">7d</th></tr></thead><tbody>${body}</tbody></table></section>`;
}

function methodHtml() {
  const m = R.model;
  return `<section class="method"><h2>Method &amp; model — radar-2</h2>
  <p>The board ranks protocols that <b>record no token</b> by an implied launch value: what a token would
  be worth if the protocol's record stayed as it is. It never predicts whether or when a token is issued.
  “Records no token” means DefiLlama lists no market cap, CoinGecko id or symbol — the record, not proof
  the protocol has none.</p>
  <h3>The formula</h3>
  <pre>implied = TVL × ${m.base_multiple} × growth × maturity × breadth
growth   = 1 + clamp(change_7d, ${m.growth_floor}%, +${m.growth_cap}%) / 100 × ${m.growth_weight}
maturity = ${m.maturity_floor} + ${m.maturity_range} × ln(1 + age_days) / ln(1 + ${m.maturity_days})
           age_days = days from listed_at to the snapshot date
           (unknown listed_at counts as ${m.unknown_age_days} days)
breadth  = 1 + ${m.breadth_per_chain} × min(chains, ${m.breadth_max_chains})</pre>
  <h3>Constants</h3>
  <table class="const">
    <thead><tr><th scope="col">Constant</th><th scope="col">Value</th><th scope="col">Why</th></tr></thead>
    <tbody>
      <tr><td>base_multiple</td><td>${m.base_multiple}</td><td>Token launches of large protocols price near a fraction of TVL.</td></tr>
      <tr><td>growth_weight / clamp</td><td>${m.growth_weight} / ${m.growth_floor}% to +${m.growth_cap}%</td><td>Momentum matters, but one wild week is not a valuation.</td></tr>
      <tr><td>maturity floor / range</td><td>${m.maturity_floor} / ${m.maturity_range}</td><td>Surviving longer is worth more; log scale, so age flattens out.</td></tr>
      <tr><td>breadth per chain</td><td>${m.breadth_per_chain} (first ${m.breadth_max_chains})</td><td>Distribution across chains widens a launch's reach.</td></tr>
    </tbody>
  </table>
  <h3>The watchlist</h3>
  <p>The snapshot's watchlist is the floor, never the ceiling: protocols at or above $${(R.floor_usd / 1e6).toFixed(0)}M
  of TVL that record no token and are not a wrapped, staked or bridged product of one that trades. This board covers
  all ${R.watchlist_size} of them, then adds ${R.early_size} early finds below the floor — pre-token protocols that are
  not an exchange, not a versioned pool and not a bridge or liquid-staking product — taken by TVL.</p>
  <h3>Farm plans</h3>
  <p>Every row carries seven steps, derived from the protocol's own record: its category picks the action, its TVL
  sets the capital, its age sets the hold, its chains set the second position. Each step states what it costs and
  how long it takes. Steps are guidance, not a promise of any airdrop.</p>
  <h3>Source</h3>
  <p>Snapshot ${esc(R.as_of)}, fetched from DefiLlama's public protocols endpoint. The snapshot is sealed: every run
  of this program and the grade read the same bytes. Implied values are this entry's own model, not a prediction.</p>
  </section>`;
}

function footerHtml() {
  return `<footer><div class="wrap">
    <p>Token Radar · model radar-2 · snapshot ${esc(R.as_of)} · source: DefiLlama public API. Implied values are this entry's own claim, never a prediction that a token will launch.</p>
    <p>Built for make.fun's “Build the best token launch radar” bounty. A protocol that records no token may still have one its DefiLlama record does not carry.</p>
  </div></footer>`;
}

function render() {
  readHash();
  let main = '';
  if (state.view === 'detail') main = detailHtml();
  else if (state.view === 'live') main = liveHtml();
  else if (state.view === 'method') main = methodHtml();
  else main = boardHtml();
  app.innerHTML = headerHtml() + `<div class="wrap" id="view">${main}</div>` + footerHtml();
  app.removeAttribute('aria-busy');
  bind();
}

function bind() {
  document.querySelectorAll('nav.tabs button').forEach((b) => {
    b.addEventListener('click', () => {
      location.hash = b.dataset.tab === 'board' ? 'board' : b.dataset.tab;
    });
  });
  const q = document.getElementById('f-q');
  if (q) q.addEventListener('input', () => { state.q = q.value; renderBoardOnly(); });
  const cat = document.getElementById('f-cat');
  if (cat) cat.addEventListener('change', () => { state.cat = cat.value; render(); });
  const chain = document.getElementById('f-chain');
  if (chain) chain.addEventListener('change', () => { state.chain = chain.value; render(); });
  const tvl = document.getElementById('f-tvl');
  if (tvl) tvl.addEventListener('change', () => { state.minTvl = Number(tvl.value); render(); });
  const watch = document.getElementById('f-watch');
  if (watch) watch.addEventListener('change', () => { state.watchOnly = watch.checked; render(); });
  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sortKey === key) state.sortDir = -state.sortDir;
      else { state.sortKey = key; state.sortDir = key === 'name' || key === 'category' ? 1 : -1; }
      render();
    });
  });
  document.querySelectorAll('tr[data-slug]').forEach((tr) => {
    tr.addEventListener('click', () => { location.hash = 'detail=' + encodeURIComponent(tr.dataset.slug); });
  });
  const back = document.getElementById('back');
  if (back) back.addEventListener('click', () => { location.hash = 'board'; });
}

/** Re-render only the board area while typing, keeping the search box focused. */
function renderBoardOnly() {
  const view = document.getElementById('view');
  if (!view) return render();
  const html = boardHtml();
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const filters = view.querySelector('.filters');
  const count = view.querySelector('.count-line');
  const table = view.querySelector('table.board, .empty');
  if (filters) filters.replaceWith(tmp.querySelector('.filters'));
  if (count) count.replaceWith(tmp.querySelector('.count-line'));
  if (table) table.replaceWith(tmp.querySelector('table.board, .empty'));
  bind();
  const input = document.getElementById('f-q');
  if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
}

window.addEventListener('hashchange', render);
render();
