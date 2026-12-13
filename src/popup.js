const $ = (id) => document.getElementById(id);
const DEFAULTS = { optTw: true, optCn: true, sites: [], words: {} };
let tab = null;
let host = '';

const send = (msg) => new Promise((ok) => chrome.tabs.sendMessage(tab.id, msg, { frameId: 0 }, (r) => ok(chrome.runtime.lastError ? null : r)));
// shortcut: 只問主頁框，iframe 裡的編輯器有劃線但不算進這裡的統計

function li(...kids) {
  const el = document.createElement('li');
  el.append(...kids);
  return el;
}
function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function render(r) {
  const items = r ? r.items : [];
  if (r) host = r.host;
  const show = (id, on) => ($(id).hidden = !on);
  show('na', !r);
  show('off', r && !r.enabled);
  show('empty', r && r.enabled && !items.length);
  show('list', items.length > 0);
  $('on').disabled = !r;
  $('on').checked = !r || r.enabled;
  $('host').textContent = r ? `${r.host} 這一頁` : '這一頁';
  $('count').textContent = $('count2').textContent = items.length;
  $('nTw').textContent = items.filter((i) => i.kind === 'tw').length;
  $('nCn').textContent = items.filter((i) => i.kind === 'cn').length;
  $('fixAll').disabled = !items.length;
  $('list').replaceChildren(...items.map((it) => {
    const b = node('button', 'small', '改');
    b.onclick = async () => render(await send({ type: 'fix', id: it.id }));
    return li(node('span', 'dot ' + it.kind), node('s', '', it.from), node('span', 'muted', '→'), node('b', '', it.to), node('span', 'grow'), b);
  }));
}

async function refresh() {
  render(await send({ type: 'stats' }));
}

$('fixAll').onclick = async () => render(await send({ type: 'fixAll' }));
$('on').onchange = async () => {
  const o = await chrome.storage.sync.get(DEFAULTS);
  const sites = o.sites.filter((s) => s !== host);
  if (!$('on').checked) sites.push(host);
  await chrome.storage.sync.set({ sites });
  setTimeout(refresh, 100);
};

// ---- 設定 ----
$('toSettings').onclick = () => { $('main').hidden = true; $('settings').hidden = false; drawSettings(); };
$('back').onclick = () => { $('settings').hidden = true; $('main').hidden = false; refresh(); };

async function drawSettings() {
  const o = await chrome.storage.sync.get(DEFAULTS);
  $('optTw').checked = o.optTw;
  $('optCn').checked = o.optCn;
  $('sites').replaceChildren(...o.sites.map((s) => {
    const x = node('button', 'x', '×');
    x.setAttribute('aria-label', '移除 ' + s);
    x.onclick = () => save({ sites: o.sites.filter((t) => t !== s) });
    return li(node('span', '', s), x);
  }));
  $('words').replaceChildren(...Object.entries(o.words).map(([from, to]) => {
    const x = node('button', 'x', '×');
    x.setAttribute('aria-label', '移除 ' + from);
    x.onclick = () => { const w = { ...o.words }; delete w[from]; save({ words: w }); };
    return li(node('s', '', from), node('span', 'muted', '→'), to ? node('b', '', to) : node('span', 'muted', '（不抓）'), x);
  }));
}
async function save(patch) {
  await chrome.storage.sync.set(patch);
  drawSettings();
}
$('optTw').onchange = () => save({ optTw: $('optTw').checked });
$('optCn').onchange = () => save({ optCn: $('optCn').checked });
$('addSite').onsubmit = async (e) => {
  e.preventDefault();
  // 貼整個網址也行，只留網域
  const v = $('site').value.trim().replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
  if (!v) return;
  const o = await chrome.storage.sync.get(DEFAULTS);
  $('site').value = '';
  if (!o.sites.includes(v)) save({ sites: [...o.sites, v] });
};
$('addWord').onsubmit = async (e) => {
  e.preventDefault();
  const from = $('wFrom').value.trim();
  const to = $('wTo').value.trim();
  if (!from) return;
  const o = await chrome.storage.sync.get(DEFAULTS);
  $('wFrom').value = $('wTo').value = '';
  save({ words: { ...o.words, [from]: to } });
};

chrome.tabs.query({ active: true, currentWindow: true }, ([t]) => {
  tab = t;
  refresh();
});
