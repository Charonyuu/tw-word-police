const $ = (id) => document.getElementById(id);
const DEFAULTS = { optTw: true, optCn: true, words: {} };
let tab = null;
let site = null; // 這個分頁的網域授權樣式，例如 https://mail.google.com/*；瀏覽器內建頁面是 null

const send = (msg) => new Promise((ok) => chrome.tabs.sendMessage(tab.id, msg, { frameId: 0 }, (r) => ok(chrome.runtime.lastError ? null : r)));
// shortcut: 只問主頁框，iframe 裡的編輯器有劃線但不算進這裡的統計
const patternOf = (url) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? `${u.protocol}//${u.hostname}/*` : null; } catch { return null; } };
const hostOf = (p) => p.replace(/^https?:\/\//, '').replace(/\/\*$/, '');
const granted = (p) => chrome.permissions.contains({ origins: [p] });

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

function render(r, on = true) {
  const items = r ? r.items : [];
  const show = (id, v) => ($(id).hidden = !v);
  show('na', !site);
  show('off', site && !on);
  show('empty', on && r && !items.length);
  show('list', items.length > 0);
  $('on').disabled = !site;
  $('on').checked = !!site && on;
  $('host').textContent = site ? `${hostOf(site)} 這一頁` : '這一頁';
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
  if (!site || !(await granted(site))) return render(null, false);
  let r = await send({ type: 'stats' });
  if (!r) {
    // 授權前就開著的分頁還沒有 content script：補注入一次
    const target = { tabId: tab.id, allFrames: true };
    await chrome.scripting.insertCSS({ target, files: ['src/content.css'] }).catch(() => {});
    await chrome.scripting.executeScript({ target, files: ['src/dict.js', 'src/matcher.js', 'src/content.js'] }).catch(() => {});
    r = await send({ type: 'stats' });
  }
  render(r);
}

$('fixAll').onclick = async () => render(await send({ type: 'fixAll' }));
// 本站檢查＝這個網域的授權：打開跳 Chrome 的授權視窗，關掉就收回授權
$('on').onchange = async () => {
  if ($('on').checked) {
    await chrome.permissions.request({ origins: [site] }).catch(() => false);
  } else {
    await send({ type: 'off' });
    await chrome.permissions.remove({ origins: [site] }).catch(() => false);
  }
  setTimeout(refresh, 300);
};

// ---- 設定 ----
$('toSettings').onclick = () => { $('main').hidden = true; $('settings').hidden = false; drawSettings(); };
$('back').onclick = () => { $('settings').hidden = true; $('main').hidden = false; refresh(); };

async function drawSettings() {
  const o = await chrome.storage.sync.get(DEFAULTS);
  $('optTw').checked = o.optTw;
  $('optCn').checked = o.optCn;
  const { origins = [] } = await chrome.permissions.getAll();
  const sites = origins.filter((p) => /^https?:/.test(p));
  $('noSites').hidden = sites.length > 0;
  $('sites').replaceChildren(...sites.map((p) => {
    const x = node('button', 'x', '×');
    x.setAttribute('aria-label', '移除 ' + hostOf(p));
    x.onclick = async () => { if (p === site) await send({ type: 'off' }); await chrome.permissions.remove({ origins: [p] }).catch(() => false); drawSettings(); };
    return li(node('span', '', hostOf(p)), x);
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
  const v = $('site').value.trim().replace(/^https?:\/\//, '').split(/[/:]/)[0].toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(v)) return;
  $('site').value = '';
  await chrome.permissions.request({ origins: [`https://${v}/*`] }).catch(() => false);
  drawSettings();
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
  site = patternOf(t && t.url); // 按工具列圖示開 popup 時 activeTab 讓這裡讀得到網址
  refresh();
});
