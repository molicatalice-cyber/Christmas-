'use strict';

/* ---------- 狀態與儲存 ---------- */

const KEY = 'waterlevel.v1';
const defaults = () => ({
  settings: { target: 60, cap: 20, upRed: true, fx: 32, fxAt: null },
  cash: { TWD: 0, USD: 0 },
  holdings: [], // {id, market:'TW'|'US', symbol, name, shares, cost, price, priceAt, priceSrc}
  quotesAt: null,
});

function normalize(raw) {
  const d = defaults();
  if (!raw || typeof raw !== 'object') return d;
  const num = (v, fb) => (Number.isFinite(+v) && +v >= 0 ? +v : fb);
  const s = raw.settings || {};
  d.settings = {
    target: Math.min(100, num(s.target, 60)),
    cap: Math.min(100, num(s.cap, 20)) || 20,
    upRed: s.upRed !== false,
    fx: num(s.fx, 32) || 32,
    fxAt: s.fxAt || null,
  };
  d.cash = { TWD: num(raw.cash && raw.cash.TWD, 0), USD: num(raw.cash && raw.cash.USD, 0) };
  d.quotesAt = raw.quotesAt || null;
  d.holdings = (Array.isArray(raw.holdings) ? raw.holdings : [])
    .filter(h => h && h.symbol)
    .map(h => ({
      id: String(h.id || newId()),
      market: h.market === 'US' ? 'US' : 'TW',
      symbol: String(h.symbol).trim().toUpperCase(),
      name: String(h.name || ''),
      shares: num(h.shares, 0),
      cost: num(h.cost, 0),
      price: h.price == null || h.price === '' ? null : num(h.price, null),
      priceAt: h.priceAt || null,
      priceSrc: h.priceSrc === 'auto' ? 'auto' : 'manual',
    }));
  return d;
}

function newId() {
  return (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random().toString(16).slice(2);
}

function load() {
  try { return normalize(JSON.parse(localStorage.getItem(KEY))); } catch { return defaults(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 私密模式等情況下無法寫入 */ }
}

let state = load();

/* ---------- 計算 ---------- */

function compute() {
  const fx = state.settings.fx;
  const rows = state.holdings.map(h => {
    const rate = h.market === 'US' ? fx : 1;
    const hasPrice = h.price != null;
    const px = hasPrice ? h.price : h.cost; // 沒有報價時先用成本估
    const value = h.shares * px * rate;
    const costTotal = h.shares * h.cost * rate;
    const pl = value - costTotal;
    return { h, hasPrice, value, costTotal, pl, ret: costTotal > 0 ? pl / costTotal : 0 };
  });
  const sum = (arr, f) => arr.reduce((a, r) => a + f(r), 0);
  const tw = sum(rows.filter(r => r.h.market === 'TW'), r => r.value);
  const us = sum(rows.filter(r => r.h.market === 'US'), r => r.value);
  const stock = tw + us;
  const cash = state.cash.TWD + state.cash.USD * fx;
  const total = stock + cash;
  const cost = sum(rows, r => r.costTotal);
  const pl = stock - cost;
  rows.forEach(r => { r.weight = total > 0 ? r.value / total : 0; });
  return { rows, tw, us, stock, cash, total, cost, pl, ret: cost > 0 ? pl / cost : 0, level: total > 0 ? stock / total : 0 };
}

/* ---------- 格式 ---------- */

const nf0 = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nfq = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 4 });
const twd = v => 'NT$' + nf0.format(Math.round(v));
const pct = (v, d = 1) => (v * 100).toFixed(d) + '%';
const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + nf0.format(Math.abs(Math.round(v)));
const signedPct = v => (v > 0 ? '+' : v < 0 ? '−' : '') + (Math.abs(v) * 100).toFixed(2) + '%';
const dirClass = v => (v > 0 ? 'up' : v < 0 ? 'down' : '');
const arrow = v => (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const fmtTime = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/* ---------- 畫面 ---------- */

function render() {
  const c = compute();
  document.body.classList.toggle('us-colors', !state.settings.upRed);
  renderKpis(c);
  renderLevel(c);
  renderAlloc(c);
  renderHoldings(c);
  renderWeights(c);
  renderCash();
}

function renderKpis(c) {
  $('kpis').innerHTML = `
    <div class="kpi hero"><div class="label">總資產</div><div class="value">${twd(c.total)}</div>
      <div class="note">股票 ${twd(c.stock)}＋現金 ${twd(c.cash)}</div></div>
    <div class="kpi"><div class="label">持股水位</div><div class="value">${pct(c.level)}</div>
      <div class="note">目標 ${state.settings.target}%</div></div>
    <div class="kpi"><div class="label">未實現損益</div>
      <div class="value ${dirClass(c.pl)}">${signed(c.pl)}</div>
      <div class="note ${dirClass(c.pl)}">${arrow(c.pl)}${signedPct(c.ret)}</div></div>
    <div class="kpi"><div class="label">投入成本</div><div class="value">${twd(c.cost)}</div>
      <div class="note">${state.holdings.length} 檔持股</div></div>`;
}

function renderLevel(c) {
  const target = state.settings.target / 100;
  if (c.total <= 0) {
    $('levelBox').innerHTML = '<div class="empty">填入持股或現金後，這裡會顯示目前水位。</div>';
    return;
  }
  const diff = c.level - target;
  const amount = Math.abs(c.stock - target * c.total);
  let advice;
  if (Math.abs(diff) < 0.005) {
    advice = '目前水位剛好在目標上。';
  } else if (diff > 0) {
    advice = `高於目標 <b>${(diff * 100).toFixed(1)}</b> 個百分點，回到目標約需減碼 <b>${twd(amount)}</b>。`;
  } else {
    advice = `低於目標 <b>${(-diff * 100).toFixed(1)}</b> 個百分點，還可加碼約 <b>${twd(amount)}</b>。`;
  }
  $('levelBox').innerHTML = `
    <div class="level-figure"><span class="big">${pct(c.level)}</span>
      <span class="hint">股票 ${twd(c.stock)} ／ 總資產 ${twd(c.total)}</span></div>
    <div class="meter" data-tip="目前水位 ${pct(c.level)}\n目標水位 ${pct(target, 0)}">
      <div class="fill" style="width:${(c.level * 100).toFixed(2)}%"></div>
      <div class="target" style="left:${(target * 100).toFixed(2)}%"><span>目標 ${pct(target, 0)}</span></div>
    </div>
    <div class="meter-scale"><span>0%</span><span>50%</span><span>100%</span></div>
    <p class="advice">${advice}</p>`;
}

function renderAlloc(c) {
  if (c.total <= 0) {
    $('allocBox').innerHTML = '<div class="empty">還沒有資料。</div>';
    return;
  }
  const parts = [
    { name: '台股', v: c.tw, color: 'var(--s1)' },
    { name: '美股', v: c.us, color: 'var(--s2)' },
    { name: '現金', v: c.cash, color: 'var(--s3)' },
  ];
  const seg = parts.filter(p => p.v > 0).map(p => {
    const share = p.v / c.total;
    return `<div style="flex:${share};background:${p.color}" data-tip="${p.name}\n${twd(p.v)}（${pct(share)}）">${share >= 0.12 ? pct(share, 0) : ''}</div>`;
  }).join('');
  const legend = parts.map(p => `
    <li><span class="sw" style="background:${p.color}"></span>${p.name}
      <span class="amt">${twd(p.v)}</span><span class="pct">${pct(p.v / c.total)}</span></li>`).join('');
  $('allocBox').innerHTML = `<div class="seg">${seg}</div><ul class="legend">${legend}</ul>`;
}

function renderHoldings(c) {
  if (!c.rows.length) {
    $('holdingsBox').innerHTML = `<div class="empty">還沒有持股。<br>
      <button class="btn primary" data-act="add">＋ 新增第一檔</button>
      <button class="btn" data-act="sample">先載入範例看看</button></div>`;
    return;
  }
  const body = c.rows.map(r => {
    const h = r.h;
    const ccy = h.market === 'US' ? 'US$' : '';
    const price = r.hasPrice
      ? `${ccy}${nfq.format(h.price)}${h.priceSrc === 'manual' ? ' <span class="stale">手動</span>' : ''}`
      : '<span class="stale">未取得，以成本估</span>';
    return `<tr>
      <td><span class="mk">${h.market === 'US' ? '美' : '台'}</span><span class="sym">${esc(h.symbol)}</span>
        <span class="nm">${esc(h.name)}</span></td>
      <td>${nfq.format(h.shares)}</td>
      <td>${ccy}${nfq.format(h.cost)}</td>
      <td>${price}</td>
      <td>${nf0.format(Math.round(r.value))}</td>
      <td class="${dirClass(r.pl)}">${signed(r.pl)}</td>
      <td class="${dirClass(r.pl)}">${arrow(r.pl)}${signedPct(r.ret)}</td>
      <td>${pct(r.weight)}</td>
      <td><button class="btn small" data-act="edit" data-id="${esc(h.id)}">編輯</button>
        <button class="btn small danger" data-act="del" data-id="${esc(h.id)}">刪除</button></td>
    </tr>`;
  }).join('');
  $('holdingsBox').innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>股票</th><th>股數</th><th>均價</th><th>現價</th><th>市值</th><th>損益</th><th>報酬率</th><th>佔總資產</th><th></th></tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr><td>合計</td><td></td><td></td><td></td><td>${nf0.format(Math.round(c.stock))}</td>
      <td class="${dirClass(c.pl)}">${signed(c.pl)}</td>
      <td class="${dirClass(c.pl)}">${arrow(c.pl)}${signedPct(c.ret)}</td>
      <td>${pct(c.level)}</td><td></td></tr></tfoot>
  </table></div>`;
}

function renderWeights(c) {
  const cap = state.settings.cap / 100;
  $('capHint').textContent = `每檔佔總資產的比例；直線是你設定的上限 ${state.settings.cap}%`;
  if (!c.rows.length || c.total <= 0) {
    $('weightsBox').innerHTML = '<div class="empty">新增持股後會顯示各檔佔比。</div>';
    return;
  }
  const rows = [...c.rows].sort((a, b) => b.weight - a.weight);
  const scale = Math.max(cap, rows[0].weight) * 1.1 || 1;
  $('weightsBox').innerHTML = `<div class="wlist">${rows.map(r => {
    const over = r.weight > cap;
    const label = `${esc(r.h.symbol)} ${esc(r.h.name)}`;
    return `<div class="wrow" data-tip="${label}\n市值 ${twd(r.value)}\n佔總資產 ${pct(r.weight)}（上限 ${pct(cap, 0)}）">
      <div class="name">${label}</div>
      <div class="wbar"><div class="fill" style="width:${(r.weight / scale * 100).toFixed(2)}%"></div>
        <div class="cap" style="left:${(cap / scale * 100).toFixed(2)}%"></div></div>
      <div class="fig">${pct(r.weight)}${over ? '<span class="badge">⚠ 超過上限</span>' : ''}</div>
    </div>`;
  }).join('')}</div>`;
}

function renderCash() {
  const set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v || (id === 'fxRate' ? v : ''); };
  set('cashTWD', state.cash.TWD);
  set('cashUSD', state.cash.USD);
  set('fxRate', state.settings.fx);
  $('fxNote').textContent = state.settings.fxAt
    ? `匯率已於 ${fmtTime(state.settings.fxAt)} 自動更新，也可以自己改。`
    : '匯率尚未自動更新，目前使用手動值。';
}

/* ---------- 自動報價 ----------
   台股：證交所／櫃買中心開放資料（全市場最近收盤價），找不到時改問 FinMind。
   美股：FinMind。匯率：open.er-api.com。
   任何一個來源失敗都不影響其他來源，也不會覆蓋手動填的價格。 */

async function getJSON(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const toNum = v => {
  const n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};

async function fetchTwBoards() {
  const map = new Map();
  const [twse, tpex] = await Promise.allSettled([
    getJSON('https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL'),
    getJSON('https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes'),
  ]);
  if (twse.status === 'fulfilled' && Array.isArray(twse.value)) {
    for (const r of twse.value) {
      const p = toNum(r.ClosingPrice);
      if (r.Code && p) map.set(String(r.Code).toUpperCase(), { price: p, name: r.Name || '' });
    }
  }
  if (tpex.status === 'fulfilled' && Array.isArray(tpex.value)) {
    for (const r of tpex.value) {
      const p = toNum(r.Close);
      if (r.SecuritiesCompanyCode && p) map.set(String(r.SecuritiesCompanyCode).toUpperCase(), { price: p, name: r.CompanyName || '' });
    }
  }
  return map;
}

async function fetchFinMind(dataset, symbol) {
  const start = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const j = await getJSON(`https://api.finmindtrade.com/api/v4/data?dataset=${dataset}&data_id=${encodeURIComponent(symbol)}&start_date=${start}`);
  const rows = Array.isArray(j && j.data) ? j.data : [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const p = toNum(rows[i].close != null ? rows[i].close : rows[i].Close);
    if (p) return p;
  }
  return null;
}

async function fetchFx() {
  const j = await getJSON('https://open.er-api.com/v6/latest/USD');
  return toNum(j && j.rates && j.rates.TWD);
}

let refreshing = false;
async function refreshQuotes() {
  if (refreshing) return;
  if (!state.holdings.length) { setStatus('先新增持股，才有報價可以更新。'); return; }
  refreshing = true;
  $('btnRefresh').disabled = true;
  $('btnRefresh').textContent = '更新中…';
  const now = new Date().toISOString();
  const failed = [];
  let ok = 0;
  const apply = (h, price, name) => {
    h.price = price; h.priceAt = now; h.priceSrc = 'auto';
    if (name && !h.name) h.name = name;
    ok++;
  };
  try {
    const tw = state.holdings.filter(h => h.market === 'TW');
    const us = state.holdings.filter(h => h.market === 'US');
    const jobs = [];

    if (tw.length) jobs.push((async () => {
      const board = await fetchTwBoards().catch(() => new Map());
      await Promise.all(tw.map(async h => {
        const hit = board.get(h.symbol);
        if (hit) return apply(h, hit.price, hit.name);
        const p = await fetchFinMind('TaiwanStockPrice', h.symbol).catch(() => null);
        if (p) apply(h, p); else failed.push(h.symbol);
      }));
    })());

    jobs.push(...us.map(async h => {
      const p = await fetchFinMind('USStockPrice', h.symbol).catch(() => null);
      if (p) apply(h, p); else failed.push(h.symbol);
    }));

    let fxFailed = false;
    if (us.length || state.cash.USD > 0) jobs.push((async () => {
      const r = await fetchFx().catch(() => null);
      if (r) { state.settings.fx = r; state.settings.fxAt = now; } else fxFailed = true;
    })());

    await Promise.all(jobs);
    if (ok) state.quotesAt = now;
    save();
    render();
    let msg = ok ? `已更新 ${ok} 檔報價（${fmtTime(now)}）` : '這次沒有取得任何報價';
    if (failed.length) msg += `；未取得：${failed.join('、')}，可按「編輯」手動填現價`;
    if (fxFailed) msg += '；匯率未更新，沿用原本的值';
    setStatus(msg + '。');
  } finally {
    refreshing = false;
    $('btnRefresh').disabled = false;
    $('btnRefresh').textContent = '更新報價';
  }
}

function setStatus(text) { $('quoteStatus').textContent = text; }

/* ---------- 互動 ---------- */

let editingId = null;

function openHolding(id) {
  editingId = id || null;
  const h = state.holdings.find(x => x.id === id);
  $('dlgHoldingTitle').textContent = h ? '編輯持股' : '新增持股';
  $('hMarket').value = h ? h.market : 'TW';
  $('hSymbol').value = h ? h.symbol : '';
  $('hName').value = h ? h.name : '';
  $('hShares').value = h ? h.shares : '';
  $('hCost').value = h ? h.cost : '';
  $('hPrice').value = h && h.price != null ? h.price : '';
  $('dlgHolding').showModal();
}

$('formHolding').addEventListener('submit', () => {
  const priceRaw = $('hPrice').value.trim();
  const price = priceRaw === '' ? null : Math.max(0, +priceRaw);
  const data = {
    market: $('hMarket').value,
    symbol: $('hSymbol').value.trim().toUpperCase(),
    name: $('hName').value.trim(),
    shares: Math.max(0, +$('hShares').value || 0),
    cost: Math.max(0, +$('hCost').value || 0),
  };
  const old = state.holdings.find(x => x.id === editingId);
  let needQuote = price == null;
  if (old) {
    const priceChanged = price !== old.price;
    const symbolChanged = old.symbol !== data.symbol || old.market !== data.market;
    Object.assign(old, data);
    if (priceChanged) { old.price = price; old.priceSrc = 'manual'; old.priceAt = new Date().toISOString(); }
    else if (symbolChanged) { old.price = null; needQuote = true; }
  } else {
    state.holdings.push({ id: newId(), ...data, price, priceAt: price == null ? null : new Date().toISOString(), priceSrc: 'manual' });
  }
  save();
  render();
  if (needQuote) refreshQuotes();
});

$('holdingsBox').addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const { act, id } = btn.dataset;
  if (act === 'add') openHolding();
  if (act === 'edit') openHolding(id);
  if (act === 'del') {
    const h = state.holdings.find(x => x.id === id);
    if (h && confirm(`確定刪除 ${h.symbol} ${h.name}？`)) {
      state.holdings = state.holdings.filter(x => x.id !== id);
      save(); render();
    }
  }
  if (act === 'sample') {
    state = normalize({
      settings: { target: 60, cap: 20, upRed: true, fx: 32 },
      cash: { TWD: 800000, USD: 5000 },
      holdings: [
        { market: 'TW', symbol: '2330', name: '台積電', shares: 500, cost: 780, price: 1050 },
        { market: 'TW', symbol: '0050', name: '元大台灣50', shares: 3000, cost: 165, price: 190 },
        { market: 'TW', symbol: '2412', name: '中華電', shares: 2000, cost: 126, price: 122 },
        { market: 'US', symbol: 'AAPL', name: 'Apple', shares: 40, cost: 172, price: 228 },
        { market: 'US', symbol: 'VOO', name: 'Vanguard S&P 500', shares: 15, cost: 455, price: 540 },
      ],
    });
    save(); render();
    setStatus('已載入範例資料（價格為示意），按「更新報價」可抓最新收盤價。');
  }
});

$('btnAdd').addEventListener('click', () => openHolding());
$('btnRefresh').addEventListener('click', refreshQuotes);

document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

$('btnSettings').addEventListener('click', () => {
  $('sTarget').value = state.settings.target;
  $('sCap').value = state.settings.cap;
  $('sUpRed').value = state.settings.upRed ? '1' : '0';
  $('dlgSettings').showModal();
});
$('formSettings').addEventListener('submit', () => {
  state.settings.target = Math.min(100, Math.max(0, +$('sTarget').value || 0));
  state.settings.cap = Math.min(100, Math.max(1, +$('sCap').value || 20));
  state.settings.upRed = $('sUpRed').value === '1';
  save(); render();
});
$('btnClear').addEventListener('click', () => {
  if (!confirm('確定清除這台裝置上的全部持股、現金與設定？這個動作無法復原，建議先匯出備份。')) return;
  state = defaults();
  save(); render();
  $('dlgSettings').close();
  setStatus('已清除全部資料。');
});

[['cashTWD', v => { state.cash.TWD = v; }],
 ['cashUSD', v => { state.cash.USD = v; }],
 ['fxRate', v => { if (v > 0) { state.settings.fx = v; state.settings.fxAt = null; } }]]
  .forEach(([id, setter]) => $(id).addEventListener('input', () => {
    setter(Math.max(0, +$(id).value || 0));
    save(); render();
  }));

$('btnExport').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `持股水位備份-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('btnImport').addEventListener('click', () => $('fileImport').click());
$('fileImport').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!raw || !Array.isArray(raw.holdings)) throw new Error('format');
    if (state.holdings.length && !confirm('匯入會取代目前這台裝置上的資料，確定嗎？')) return;
    state = normalize(raw);
    save(); render();
    setStatus(`已匯入 ${state.holdings.length} 檔持股。`);
  } catch {
    alert('這個檔案不是本網頁匯出的備份檔，無法匯入。');
  }
});

/* 滑過圖表顯示數字 */
const tip = $('tip');
document.addEventListener('pointermove', e => {
  const el = e.target.closest && e.target.closest('[data-tip]');
  if (!el) { tip.hidden = true; return; }
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(e.clientX + 12, innerWidth - w - 8)) + 'px';
  tip.style.top = (e.clientY + 16 + h > innerHeight ? e.clientY - h - 10 : e.clientY + 16) + 'px';
});
document.addEventListener('pointerleave', () => { tip.hidden = true; });

/* ---------- 啟動 ---------- */

render();
if (state.quotesAt) setStatus(`上次更新報價：${fmtTime(state.quotesAt)}`);
// 超過 15 分鐘沒更新就自動抓一次
if (state.holdings.length && (!state.quotesAt || Date.now() - new Date(state.quotesAt) > 15 * 60e3)) refreshQuotes();
