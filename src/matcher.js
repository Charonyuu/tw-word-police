// 本機比對：找出中國用語和簡體字。內容腳本和 node 測試共用。
// opts: { optTw, optCn, words: { 詞: '台灣說法' | '' } }，words 值空字串＝永遠不抓。
globalThis.TWWP_makeMatcher = function (dict, opts) {
  const s2t = dict.s2t;
  const phrases = {};
  if (opts.optTw !== false) Object.assign(phrases, dict.phrases);
  for (const [k, v] of Object.entries(opts.words || {})) phrases[k] = v ? [v] : null;
  let maxLen = 1;
  for (const k in phrases) maxLen = Math.max(maxLen, k.length);
  // 台灣說法本身（演算法、虛擬機器）也要認得，不然會在裡面又抓到「算法」「虛擬機」
  const tw = new Set();
  for (const v of Object.values(phrases)) for (const w of v || []) if (w.length > 1) tw.add(w);
  let maxTw = 1;
  for (const w of tw) maxTw = Math.max(maxTw, w.length);
  const kana = /[぀-ヿ]/;

  return function find(text) {
    const checkCn = opts.optCn !== false && !kana.test(text); // 日文的漢字跟簡體重疊，不抓
    // 簡體字逐字換成繁體（長度不變），簡體寫的中國用語也能在同一個位置比對
    let norm = text;
    if (checkCn) norm = Array.from(text, (ch) => (s2t[ch] ? s2t[ch][0] : ch)).join('');
    if (norm.length !== text.length) norm = text; // 有 BMP 外的字就不做字形正規化
    const hits = [];
    for (let i = 0; i < text.length; ) {
      let hit = null;
      let twLen = 0;
      for (let len = Math.min(maxTw, text.length - i); len > 1 && !twLen; len--) if (tw.has(text.slice(i, i + len))) twLen = len;
      for (let len = Math.min(maxLen, text.length - i); len >= 1 && !hit; len--) {
        const key = norm.slice(i, len + i);
        if (!(key in phrases)) continue;
        const from = text.slice(i, i + len);
        // 自訂「不抓」：跳過整個詞，不再逐字檢查
        hit = phrases[key] ? { start: i, end: i + len, from, to: phrases[key], kind: from === key ? 'tw' : 'cn' } : { skip: len };
      }
      const hitLen = hit ? hit.skip || hit.end - hit.start : 0;
      if (twLen >= hitLen && twLen) { i += twLen; continue; } // 已經是台灣說法
      if (hit && hit.skip) { i += hit.skip; continue; }
      if (hit) { hits.push(hit); i = hit.end; continue; }
      const ch = text[i];
      if (checkCn && s2t[ch]) hits.push({ start: i, end: i + 1, from: ch, to: s2t[ch], kind: 'cn' });
      i++;
    }
    return hits;
  };
};
