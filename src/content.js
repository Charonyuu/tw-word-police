// 繁中糾察隊：在 textarea / contenteditable 打字時劃線、建議、一鍵改。全部本機比對，不外傳。
(() => {
  // 同一頁關掉又打開時會再注入一次：不重建，只重新開始檢查
  if (window.__twwp) return window.__twwp();
  window.__twwp = () => { off = false; rescanAll(); };

  const DEFAULTS = { optTw: true, optCn: true, words: {} };
  const host = location.hostname;
  let opts = DEFAULTS;
  let find = () => [];
  const skipped = new Set(); // 「這次略過」：這頁有效，重新整理就恢復
  const hitsOf = new Map(); // 編輯區 → 命中清單
  const seen = new WeakSet(); // 抓到過東西的編輯區（全部改完顯示勾勾）
  const mirrors = new Map(); // textarea → 劃線用的鏡像 div
  let off = false; // popup 在這個網站關掉檢查
  const enabled = () => !off;

  // ---- 找編輯區 ----
  function rootOf(el) {
    if (!el || el.nodeType !== 1) return null;
    if (el.tagName === 'TEXTAREA') return el.readOnly || el.disabled ? null : el;
    if (!el.isContentEditable) return null;
    while (el.parentElement && el.parentElement.isContentEditable) el = el.parentElement;
    return el;
  }
  function allRoots() {
    const out = new Set();
    for (const el of document.querySelectorAll('textarea,[contenteditable]')) {
      const r = rootOf(el);
      if (r && !ui.host.contains(r)) out.add(r);
    }
    return [...out];
  }

  // ---- 掃描 ----
  function scan(root) {
    if (!root.isConnected || !enabled()) return clear(root);
    const keep = (h) => !skipped.has(h.from);
    let hits = [];
    if (root.tagName === 'TEXTAREA') {
      hits = find(root.value).filter(keep);
    } else {
      // shortcut: 逐個文字節點比對，跨格式（<b>視</b>頻）的詞抓不到；要抓再改成整段拼接
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode()); ) for (const h of find(n.data)) if (keep(h)) hits.push({ ...h, node: n });
    }
    if (hits.length) { hitsOf.set(root, hits); seen.add(root); } else hitsOf.delete(root);
    if (root.tagName === 'TEXTAREA') drawMirror(root, hits);
    drawHighlights();
    drawBadge();
  }
  function clear(root) {
    hitsOf.delete(root);
    mirrors.get(root)?.remove();
    mirrors.delete(root);
    drawHighlights();
    drawBadge();
  }
  function rescanAll() {
    for (const r of [...hitsOf.keys(), ...mirrors.keys()]) clear(r);
    if (enabled()) allRoots().forEach(scan);
  }

  // ---- contenteditable：CSS Custom Highlight API，不動 DOM，游標和復原都不受影響 ----
  function rangeOf(h) {
    const r = document.createRange();
    r.setStart(h.node, h.start);
    r.setEnd(h.node, h.end);
    return r;
  }
  function drawHighlights() {
    if (!window.CSS || !CSS.highlights) return;
    const tw = new Highlight(), cn = new Highlight();
    for (const [root, hits] of hitsOf) {
      if (root.tagName === 'TEXTAREA') continue;
      for (const h of hits) if (h.node.isConnected && h.end <= h.node.length) (h.kind === 'cn' ? cn : tw).add(rangeOf(h));
    }
    CSS.highlights.set('twwp-tw', tw);
    CSS.highlights.set('twwp-cn', cn);
  }

  // ---- textarea：疊一層透明鏡像，只畫底線，點擊穿透 ----
  const COPY = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'letterSpacing', 'wordSpacing', 'lineHeight', 'textTransform', 'textIndent', 'textAlign', 'direction', 'tabSize', 'whiteSpace', 'overflowWrap', 'wordBreak', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing'];
  function drawMirror(ta, hits) {
    let m = mirrors.get(ta);
    if (!hits.length) { m?.remove(); mirrors.delete(ta); return; }
    if (!m) {
      m = document.createElement('div');
      m.setAttribute('aria-hidden', 'true');
      m.className = 'twwp-mirror';
      document.documentElement.appendChild(m);
      mirrors.set(ta, m);
    }
    m.textContent = '';
    let at = 0;
    const text = ta.value;
    for (const h of hits) {
      m.append(text.slice(at, h.start));
      const s = document.createElement('span');
      s.className = 'twwp-' + h.kind;
      s.textContent = h.from;
      h.el = s;
      m.append(s);
      at = h.end;
    }
    m.append(text.slice(at) + '​'); // 結尾換行也要撐出高度
    placeMirror(ta, m);
  }
  function placeMirror(ta, m) {
    const cs = getComputedStyle(ta);
    for (const p of COPY) m.style[p] = cs[p];
    const r = ta.getBoundingClientRect();
    const scrollbar = ta.offsetWidth - ta.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
    Object.assign(m.style, {
      left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
      paddingRight: parseFloat(cs.paddingRight) + scrollbar + 'px',
      display: r.width && cs.visibility !== 'hidden' ? 'block' : 'none',
    });
    m.scrollTop = ta.scrollTop;
    m.scrollLeft = ta.scrollLeft;
  }
  let placing = 0;
  function placeAll() {
    if (placing) return;
    placing = requestAnimationFrame(() => {
      placing = 0;
      for (const [ta, m] of mirrors) ta.isConnected ? placeMirror(ta, m) : clear(ta);
      drawBadge();
    });
  }

  // ---- 改字：用 insertText，網站的編輯器收得到，Ctrl+Z 也能復原 ----
  // 改完把游標放回使用者原本打字的地方（在改的詞後面就跟著位移）
  const shift = (p, h, to) => (p >= h.end ? p + to.length - h.from.length : Math.min(p, h.start));
  function replace(root, h, to) {
    if (root.tagName === 'TEXTAREA') {
      if (root.value.slice(h.start, h.end) !== h.from) return false;
      const [a, b] = [root.selectionStart, root.selectionEnd];
      root.focus();
      root.setSelectionRange(h.start, h.end);
      if (!document.execCommand('insertText', false, to)) {
        root.setRangeText(to, h.start, h.end, 'end');
        root.dispatchEvent(new Event('input', { bubbles: true }));
      }
      root.setSelectionRange(shift(a, h, to), shift(b, h, to));
    } else {
      if (!h.node.isConnected || h.node.data.slice(h.start, h.end) !== h.from) return false;
      const sel = getSelection();
      const caret = sel.isCollapsed && sel.anchorNode === h.node ? sel.anchorOffset : -1;
      root.focus();
      sel.removeAllRanges();
      sel.addRange(rangeOf(h));
      document.execCommand('insertText', false, to);
      const p = shift(caret, h, to);
      if (caret >= 0 && h.node.isConnected && p <= h.node.length) sel.collapse(h.node, p);
    }
    return true;
  }
  function fixAll(root) {
    // 從後面改回來，前面的位置才不會跑掉
    for (const h of [...(hitsOf.get(root) || [])].reverse()) replace(root, h, h.to[0]);
    scan(root);
  }

  // ---- 介面：建議卡、徽章（放在 shadow root，不受網頁樣式影響） ----
  const ui = (() => {
    const host = document.createElement('twwp-ui');
    const sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = `<style>
      :host{all:initial}
      *{box-sizing:border-box;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif}
      .card{position:fixed;z-index:2147483647;width:280px;background:#fff;color:#16202E;border-radius:10px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.5;box-shadow:0 2px 6px rgba(22,32,46,.12),0 12px 32px rgba(22,32,46,.16)}
      .top{display:flex;justify-content:space-between;font-size:12px}.kind{font-weight:700}.tw{color:#C2410C}.cn{color:#1D4ED8}.muted{color:#6B7480}
      .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}s{color:#6B7480;font-size:16px}
      .to{font:inherit;font-size:16px;font-weight:700;background:#16202E;color:#fff;border:0;border-radius:8px;padding:6px 14px;min-height:36px;cursor:pointer}
      .to:hover{background:#000}.links{display:flex;gap:14px;font-size:13px}
      .link{font:inherit;background:none;border:0;padding:4px 0;color:#4A5563;cursor:pointer}.link:hover{color:#16202E;text-decoration:underline}
      .badge{position:fixed;z-index:2147483646;display:flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:6px 12px 6px 8px;min-height:32px;color:#fff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(22,32,46,.2)}
      .logo{width:22px;height:22px;border-radius:6px;background:#fff;color:#16202E;display:flex;align-items:center;justify-content:center;font-size:13px}
      [hidden]{display:none!important}
    </style>
    <div class="card" role="dialog" aria-label="繁中糾察隊建議" hidden>
      <div class="top"><span class="kind"></span><span class="muted">台灣慣用</span></div>
      <div class="row"><s></s><span class="muted" aria-hidden="true">→</span></div>
      <div class="links"><button class="link" data-act="skip">這次略過</button><button class="link" data-act="never">永遠不抓這個詞</button></div>
    </div>
    <button class="badge" hidden><span class="logo">糾</span><span class="n"></span></button>`;
    const $ = (s) => sr.querySelector(s);
    // 按卡片時不要把焦點和選取從編輯區搶走
    sr.addEventListener('mousedown', (e) => e.preventDefault());
    document.documentElement.appendChild(host);
    return { host, card: $('.card'), kind: $('.kind'), from: $('s'), row: $('.row'), badge: $('.badge'), n: $('.n') };
  })();

  let cur = null; // { root, hit }
  let hideTimer = 0;
  function showCard(root, h, rect) {
    clearTimeout(hideTimer);
    if (cur && cur.hit === h) return;
    cur = { root, hit: h };
    const { card } = ui;
    ui.kind.textContent = h.kind === 'cn' ? (h.from.length > 1 ? '簡體字＋中國用語' : '簡體字') : '中國用語';
    ui.kind.className = 'kind ' + h.kind;
    ui.from.textContent = h.from;
    ui.row.querySelectorAll('.to').forEach((b) => b.remove());
    for (const to of h.to) {
      const b = document.createElement('button');
      b.className = 'to';
      b.textContent = to;
      b.onclick = () => { hideCard(0); if (replace(root, h, to)) scan(root); };
      ui.row.append(b);
    }
    card.hidden = false;
    const x = Math.min(Math.max(8, rect.left - 12), innerWidth - card.offsetWidth - 8);
    const below = rect.bottom + 6;
    card.style.left = x + 'px';
    card.style.top = (below + card.offsetHeight > innerHeight ? rect.top - card.offsetHeight - 6 : below) + 'px';
  }
  function hideCard(delay = 250) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { ui.card.hidden = true; cur = null; }, delay);
  }
  ui.card.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  ui.card.addEventListener('mouseleave', () => hideCard());
  ui.card.addEventListener('click', (e) => {
    const act = e.target.dataset && e.target.dataset.act;
    if (!act || !cur) return;
    const { root, hit } = cur;
    hideCard(0);
    if (act === 'skip') { skipped.add(hit.from); scan(root); }
    if (act === 'never') chrome.storage.sync.set({ words: { ...opts.words, [hit.from]: '' } });
  });

  function hitAt(x, y) {
    const inside = (r) => x >= r.left && x <= r.right && y >= r.top - 2 && y <= r.bottom + 2;
    for (const [root, hits] of hitsOf) {
      for (const h of hits) {
        const rects = root.tagName === 'TEXTAREA' ? h.el && h.el.getClientRects() : h.node.isConnected && rangeOf(h).getClientRects();
        for (const r of rects || []) if (inside(r)) return { root, h, rect: r };
      }
    }
    return null;
  }
  let moving = 0;
  document.addEventListener('mousemove', (e) => {
    if (moving || !hitsOf.size) return;
    moving = requestAnimationFrame(() => {
      moving = 0;
      const f = hitAt(e.clientX, e.clientY);
      if (f) showCard(f.root, f.h, f.rect);
      else if (cur && !ui.card.matches(':hover')) hideCard();
    });
  }, true);

  // 徽章：焦點所在編輯區的右下角，顯示還有幾個；全部改完變綠勾勾
  function drawBadge() {
    const root = rootOf(document.activeElement);
    const n = root ? (hitsOf.get(root) || []).length : 0;
    const b = ui.badge;
    if (!root || !enabled() || (!n && !seen.has(root))) { b.hidden = true; return; }
    b.hidden = false;
    ui.n.textContent = n || '✓';
    b.style.background = n ? '#C2410C' : '#15803D';
    b.setAttribute('aria-label', n ? `繁中糾察隊：這裡有 ${n} 個要改，打開清單` : '繁中糾察隊：都改好了');
    const r = root.getBoundingClientRect();
    b.style.left = r.right - b.offsetWidth - 12 + 'px';
    b.style.top = Math.min(r.bottom, innerHeight) - b.offsetHeight - 12 + 'px';
  }
  ui.badge.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'openPopup' }));

  // ---- 事件 ----
  const timers = new WeakMap();
  function later(root, ms = 200) {
    clearTimeout(timers.get(root));
    timers.set(root, setTimeout(() => scan(root), ms));
  }
  document.addEventListener('input', (e) => { const r = rootOf(e.target); if (r) { hideCard(0); later(r); } }, true);
  document.addEventListener('focusin', (e) => { const r = rootOf(e.target); if (r) scan(r); }, true);
  document.addEventListener('focusout', () => setTimeout(drawBadge, 150), true);
  addEventListener('scroll', placeAll, true);
  addEventListener('resize', placeAll);
  new ResizeObserver(placeAll).observe(document.documentElement);
  document.addEventListener('scroll', (e) => { const m = mirrors.get(e.target); if (m) { m.scrollTop = e.target.scrollTop; m.scrollLeft = e.target.scrollLeft; } }, true);

  // ---- popup 來問 ----
  function flat() {
    const out = [];
    for (const [root, hits] of hitsOf) for (const h of hits) out.push({ root, h });
    return out;
  }
  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg.type === 'off') { off = true; hideCard(0); rescanAll(); }
    if (msg.type === 'stats') rescanAll();
    if (msg.type === 'fix') { const f = flat()[msg.id]; if (f) { replace(f.root, f.h, f.h.to[0]); scan(f.root); } }
    if (msg.type === 'fixAll') [...hitsOf.keys()].forEach(fixAll);
    reply({ host, enabled: enabled(), items: flat().map(({ h }, id) => ({ id, from: h.from, to: h.to[0], kind: h.kind })) });
  });

  function load() {
    chrome.storage.sync.get(DEFAULTS, (o) => {
      opts = o;
      find = globalThis.TWWP_makeMatcher(globalThis.TWWP_DICT, o);
      rescanAll();
    });
  }
  chrome.storage.onChanged.addListener(load);
  load();
})();
