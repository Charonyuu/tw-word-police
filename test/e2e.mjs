// node test/e2e.mjs [--promo]：用 Playwright 載入未封裝的擴充，在本地測試頁打字測劃線、改字、復原、popup、設定
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || `${os.homedir()}/ig-get/node_modules/playwright-core`);
const ROOT = new URL('..', import.meta.url).pathname;
const PROMO = process.argv.includes('--promo');
const ok = (cond, msg) => { if (!cond) throw new Error('✗ ' + msg); console.log('✓ ' + msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((q, s) => s.end(fs.readFileSync(path.join(ROOT, 'test/page.html')))).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;
// 有品牌的 Google Chrome 新版不吃 --load-extension，用 Playwright 附的 Chromium（找不到再試 Chrome）
const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
const chromiumDir = fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
const exe = process.env.CHROME || (chromiumDir && [
  'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
  'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium',
].map((p) => path.join(cache, chromiumDir, p)).find(fs.existsSync)) || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'twwp-')), {
  executablePath: exe, viewport: { width: 1000, height: 760 }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`],
});
try {
  let sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 10000 }));
  const extId = sw.url().split('/')[2];
  ok(extId, `擴充載入（${path.basename(exe)}）`);

  const page = await ctx.newPage();
  await page.goto(url);
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const shadow = (sel) => page.locator('twwp-ui').locator(sel);

  // ---- textarea ----
  await page.click('#ta');
  await page.keyboard.type('大家好，這個項目的視頻我已經上傳了，默認畫質是 1080p。质量的部分還要再優化一下，屏幕截圖放在共用資料夾。');
  await sleep(500);
  const spans = await page.$$eval('.twwp-mirror span', (s) => s.map((x) => x.textContent + ':' + x.className));
  ok(spans.join() === '項目:twwp-tw,視頻:twwp-tw,默認:twwp-tw,质量:twwp-cn,優化:twwp-tw,屏幕截圖:twwp-tw', 'textarea 劃線 6 個：' + spans.join(' '));
  ok(await shadow('.badge').isVisible() && (await shadow('.badge .n').textContent()) === '6', '右下角徽章顯示 6');
  // 鏡像對齊：鏡像裡「視頻」的位置要在 textarea 文字位置上（用同一段文字算 caret 位置太麻煩，檢查在 textarea 框內）
  const sp = await page.locator('.twwp-mirror span', { hasText: '視頻' }).boundingBox();
  const ta = await page.locator('#ta').boundingBox();
  ok(sp.x > ta.x && sp.y > ta.y && sp.y + sp.height < ta.y + ta.height, '底線在 textarea 範圍內');
  await page.mouse.move(sp.x + sp.width / 2, sp.y + sp.height / 2);
  await sleep(200);
  ok(await shadow('.card').isVisible(), '滑過「視頻」出現建議卡');
  ok((await shadow('.card .to').allTextContents()).join() === '影片,視訊', '建議：影片、視訊');
  if (PROMO) await page.screenshot({ path: path.join(ROOT, 'promo/card-textarea.png'), clip: { x: ta.x - 20, y: ta.y - 110, width: ta.width + 40, height: ta.height + 150 } });
  await shadow('.card .to', { hasText: '影片' }).first().click();
  await sleep(400);
  let v = await page.inputValue('#ta');
  ok(v.includes('這個項目的影片我已經') && !v.includes('視頻'), '一鍵改成「影片」');
  ok(await page.evaluate(() => document.activeElement.id) === 'ta', '改完焦點還在 textarea');
  ok(await page.evaluate(() => ta.selectionStart === ta.value.length), '改完游標回到原本打字的地方（句尾）');
  await page.keyboard.press(`${mod}+z`);
  await sleep(400);
  v = await page.inputValue('#ta');
  ok(v.includes('視頻') && !v.includes('影片'), 'Ctrl/⌘+Z 復原回「視頻」');

  // ---- contenteditable ----
  await page.click('#ce');
  await page.keyboard.type('这个软件的用户界面要再優化，默認設置也不對。');
  await sleep(500);
  const hl = await page.evaluate(() => ({ tw: CSS.highlights.get('twwp-tw')?.size, cn: CSS.highlights.get('twwp-cn')?.size }));
  ok(hl.tw >= 1 && hl.cn >= 1, `contenteditable 用 Highlight API 劃線（中國用語 ${hl.tw}、簡體 ${hl.cn}）`);
  const r = await page.evaluate(() => {
    const t = document.querySelector('#ce').firstChild;
    const i = t.data.indexOf('優化');
    const rg = document.createRange(); rg.setStart(t, i); rg.setEnd(t, i + 2);
    const b = rg.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  await page.mouse.move(r.x, r.y);
  await sleep(200);
  ok((await shadow('.card s').textContent()) === '優化', '滑過「優化」出現建議卡');
  if (PROMO) { const ce = await page.locator('#ce').boundingBox(); await page.screenshot({ path: path.join(ROOT, 'promo/card-contenteditable.png'), clip: { x: ce.x - 20, y: ce.y - 20, width: ce.width + 40, height: ce.height + 150 } }); }
  await shadow('.card .to').first().click();
  await sleep(400);
  ok((await page.innerText('#ce')).includes('要再最佳化'), 'contenteditable 改成「最佳化」');
  await page.keyboard.press(`${mod}+z`);
  await sleep(400);
  ok((await page.innerText('#ce')).includes('要再優化'), 'contenteditable 復原');

  // ---- 這次略過 ----
  const r2 = await page.evaluate(() => {
    const t = document.querySelector('#ce').firstChild; const i = t.data.indexOf('優化');
    const rg = document.createRange(); rg.setStart(t, i); rg.setEnd(t, i + 2); const b = rg.getBoundingClientRect(); return { x: b.x + 5, y: b.y + b.height / 2 };
  });
  await page.mouse.move(0, 0); await sleep(400);
  await page.mouse.move(r2.x, r2.y); await sleep(200);
  await shadow('[data-act=skip]').click(); await sleep(300);
  ok(!(await page.evaluate(() => [...CSS.highlights.get('twwp-tw')].some((x) => x.toString() === '優化'))), '「這次略過」後不再劃「優化」');

  // ---- popup：統計、逐條改、整段一鍵改 ----
  const testTab = await sw.evaluate(async () => (await chrome.tabs.query({ active: true }))[0].id); // 擴充沒要 tabs 權限，用目前分頁
  const pop = await ctx.newPage();
  await pop.setViewportSize({ width: 360, height: 600 });
  await pop.goto(`chrome-extension://${extId}/src/popup.html`);
  await pop.evaluate((id) => { tab = { id }; return refresh(); }, testTab); // 真的 popup 是抓目前分頁；測試時直接指定
  await sleep(300);
  const n = Number(await pop.textContent('#count'));
  ok(n >= 8, `popup 統計這頁 ${n} 個（中國用語 ${await pop.textContent('#nTw')}、簡體 ${await pop.textContent('#nCn')}）`);
  if (PROMO) await pop.screenshot({ path: path.join(ROOT, 'promo/popup.png') });
  await pop.click('#list li:first-child button');
  await sleep(300);
  ok(Number(await pop.textContent('#count')) === n - 1, 'popup 逐條改，少一個');
  await pop.click('#fixAll');
  await sleep(500);
  ok(await pop.textContent('#count') === '0' && await pop.isVisible('#empty'), 'popup 整段一鍵改後剩 0');
  const after = (await page.inputValue('#ta')) + (await page.innerText('#ce'));
  ok(after.includes('專案') && after.includes('品質') && after.includes('這個') && after.includes('使用者介面'), '兩個輸入框都改成台灣用語：' + after.slice(0, 40) + '…');
  if (PROMO) { await page.bringToFront(); await page.click('#ta'); await sleep(200); const ta2 = await page.locator('#ta').boundingBox(); await page.screenshot({ path: path.join(ROOT, 'promo/after.png'), clip: { x: ta2.x - 20, y: ta2.y - 110, width: ta2.width + 40, height: ta2.height + 130 } }); }

  // ---- 設定：自訂詞、白名單 ----
  await pop.click('#toSettings');
  ok(!(await pop.isVisible('#main')) && await pop.isVisible('#settings'), '設定頁蓋掉統計頁');
  await pop.fill('#wFrom', '水平'); await pop.fill('#wTo', '程度'); await pop.click('#addWord button');
  await sleep(300);
  ok((await pop.textContent('#words')).includes('水平'), '設定加自訂詞「水平→程度」');
  if (PROMO) await pop.screenshot({ path: path.join(ROOT, 'promo/settings.png') });
  await page.bringToFront();
  await page.click('#ta'); await page.keyboard.type('他的英文水平不錯');
  await sleep(500);
  ok((await page.$$eval('.twwp-mirror span', (s) => s.map((x) => x.textContent))).includes('水平'), '自訂詞馬上生效');
  await sw.evaluate(() => chrome.storage.sync.set({ sites: ['127.0.0.1'] }));
  await sleep(500);
  ok((await page.$$('.twwp-mirror')).length === 0 && !(await shadow('.badge').isVisible()), '白名單網站：底線和徽章都清掉');
  await sw.evaluate(() => chrome.storage.sync.set({ sites: [] }));
  console.log('\n全部通過');
} finally {
  await ctx.close();
  server.close();
}
