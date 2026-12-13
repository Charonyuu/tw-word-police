// node test/matcher.test.js
require('../src/dict.js');
require('../src/matcher.js');
const assert = require('assert');
const D = globalThis.TWWP_DICT;
const find = globalThis.TWWP_makeMatcher(D, {});
const sum = (t, opts) => (opts ? globalThis.TWWP_makeMatcher(D, opts) : find)(t).map((h) => `${h.from}>${h.to[0]}:${h.kind}`).join(' ');

// brief 列的例子
assert.strictEqual(sum('视频'), '视频>影片:cn');
assert.strictEqual(sum('這個項目的視頻'), '項目>專案:tw 視頻>影片:tw');
assert.strictEqual(sum('质量、信息、默认、屏幕、優化'), '质量>品質:cn 信息>資訊:tw 默认>預設:cn 屏幕>螢幕:tw 優化>最佳化:tw');
// 不在詞庫的簡體字逐字抓
assert.strictEqual(sum('这是我们'), '这>這:cn 们>們:cn');
// 兩岸都用的字、台灣也常用的詞不抓
assert.strictEqual(sum('後來把文件保存好，再查看權限'), '');
assert.strictEqual(sum('一般的繁體中文句子，沒有問題。'), '');
// 日文不抓簡體
assert.strictEqual(sum('学校へ行きます'), '');
// 設定：關掉中國用語只剩簡體、關掉簡體只剩用語、自訂詞
assert.strictEqual(sum('视频項目', { optTw: false }), '视>視:cn 频>頻:cn');
assert.strictEqual(sum('视频項目', { optCn: false }), '項目>專案:tw');
assert.strictEqual(sum('項目數據', { words: { 項目: '', 數據: '資料' } }), '數據>資料:tw');
// 位置對得上原文
for (const h of find('前面一段话，然後視頻在這')) assert.strictEqual('前面一段话，然後視頻在這'.slice(h.start, h.end), h.from);

// 整個詞庫：改成建議的說法之後，不應該又被抓（不然一鍵改會改不完）
const loops = [];
for (const [k, v] of Object.entries(D.phrases)) {
  const left = find(v[0]).filter((h) => h.kind === 'tw');
  if (left.length) loops.push(`${k}→${v[0]}（又抓到 ${left.map((h) => h.from)}）`);
}
assert.deepStrictEqual(loops, [], loops.join('\n'));
console.log('matcher ok：', Object.keys(D.phrases).length, '詞、', Object.keys(D.s2t).length, '字');
