// node scripts/store-shots.mjs [輸出資料夾]：用真的擴充畫面拍商店截圖（1280x800）和小型宣傳圖（440x280）
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { launch, ROOT } from '../test/launch.mjs';
const OUT = process.argv[2] || path.join(ROOT, 'dist/store');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 1280, H = 800;

const { ctx, sw, extId, url, site, close } = await launch({ viewport: { width: W, height: H }, deviceScaleFactor: 2, host: 'mail.example.com' });
// 2 倍解析度拍，再用 Python 縮成剛好的尺寸，字比較銳利
const shrink = (src, dst, w, h, popup) => execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert('RGB')
if sys.argv[5]:
    # 把 popup 截圖貼在右上角，像從工具列打開的樣子（帶陰影）
    p = Image.open(sys.argv[5]).convert('RGB'); x, y = im.width - p.width - 64, 112 * 2 + 16
    sh = Image.new('L', im.size, 0); sh.paste(90, (x, y + 12, x + p.width, y + p.height + 12)); sh = sh.filter(ImageFilter.GaussianBlur(28))
    im.paste(Image.new('RGB', im.size, (22, 32, 46)), (0, 0), sh); im.paste(p, (x, y))
im.resize((int(sys.argv[3]), int(sys.argv[4])), Image.LANCZOS).save(sys.argv[2])
`, src, dst, String(w), String(h), popup || '']);
const tmp = (n) => path.join(OUT, `.${n}.png`);

try {
  const page = await ctx.newPage();
  const shadow = (sel) => page.locator('twwp-ui').locator(sel);
  const scene = async (q) => { await page.goto(url + 'store.html?' + new URLSearchParams(q)); await page.waitForSelector('twwp-ui', { state: 'attached' }); };
  const hover = async (word, ce) => {
    const b = ce
      ? await page.evaluate((w) => { const t = document.querySelector('#ce').firstChild; const i = t.data.indexOf(w); const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + w.length); const x = r.getBoundingClientRect(); return { x: x.x + x.width / 2, y: x.y + x.height / 2 }; }, word)
      : await page.locator('.twwp-mirror span', { hasText: word }).boundingBox().then((x) => ({ x: x.x + x.width / 2, y: x.y + x.height / 2 }));
    await page.mouse.move(b.x, b.y); await sleep(300);
    if (!(await shadow('.card').isVisible())) throw new Error('建議卡沒出現：' + word);
  };
  const shot = async (n, popupPng) => { await page.screenshot({ path: tmp(n) }); shrink(tmp(n), path.join(OUT, `screenshot-${n}.png`), W, H, popupPng); };
  const MAIL = '各位好：\n這個項目的視頻我已經上傳了，默認畫質是 1080p。\n质量的部分還要再優化一下，屏幕截圖放在共用資料夾。\n有問題再跟我說，謝謝！';
  const DOC = '这个软件的用户界面很直觀，但是默認設置要再調整，打開以後信息太多了。';

  // 1. 中國用語＋建議卡
  await scene({ t: '打字時劃出中國用語，滑過去看台灣說法', d: '視頻→影片、默認→預設、質量→品質、屏幕→螢幕，點一下就改好' });
  await page.click('#ta'); await page.keyboard.type(MAIL); await sleep(600);
  await hover('視頻'); await shot(1);

  // 2. 簡體字（contenteditable）
  await scene({ s: 'doc', t: '簡體字也抓得到，一鍵改成正體', d: '在 textarea 和文字編輯器（contenteditable）都能用，Ctrl / ⌘ + Z 可以復原' });
  await page.click('#ce'); await page.keyboard.type(DOC); await sleep(600);
  await hover('软件', true); await shot(2);

  // 3. popup 統計
  await scene({ side: 0, t: '這一頁有幾個要改，一眼看完', d: '逐條改，或整段一鍵改好' });
  await page.click('#ta'); await page.keyboard.type(MAIL); await sleep(600);
  const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ active: true }))[0].id);
  const pop = await ctx.newPage();
  await pop.setViewportSize({ width: 360, height: 600 });
  await pop.goto(`chrome-extension://${extId}/src/popup.html`);
  await pop.evaluate(([id, s]) => { tab = { id }; site = s; return refresh(); }, [tabId, site]); await sleep(300);
  await pop.screenshot({ path: tmp('pop') });
  await page.bringToFront(); await page.click('#ta'); await sleep(200);
  await shot(3, tmp('pop'));

  // 4. 設定：只在開啟的網站檢查、自訂詞
  await pop.bringToFront();
  await pop.evaluate(() => chrome.storage.sync.set({ words: { 水平: '程度' } }));
  await pop.click('#toSettings'); await sleep(300);
  await pop.screenshot({ path: tmp('set') });
  await page.bringToFront(); await page.click('#ta'); await sleep(200);
  await scene({ side: 0, t: '只在你開啟的網站檢查', d: '在網站上按工具列的「糾」開啟；不想抓的詞可以自己加' });
  await page.click('#ta'); await page.keyboard.type(MAIL); await sleep(600);
  await shot(4, tmp('set'));

  // 5. 改好之後
  await scene({ t: '整段改好，打的字不會傳出去', d: '全部在你的電腦上比對，不用 AI、不連網、不蒐集任何資料' });
  await page.click('#ta'); await page.keyboard.type(MAIL); await sleep(600);
  await pop.bringToFront(); await pop.click('#back'); await pop.evaluate((id) => { tab = { id }; return refresh(); }, tabId);
  await pop.click('#fixAll'); await sleep(400);
  await page.bringToFront(); await page.click('#ta'); await page.keyboard.press('End'); await sleep(400);
  if ((await shadow('.badge .n').textContent()) !== '✓') throw new Error('改完沒有出現勾勾');
  await shot(5);

  // 小型宣傳圖 440x280（商店建議少放字：圖示＋名稱＋一個改字示意）
  await page.setViewportSize({ width: 440, height: 280 });
  await page.setContent(`<body style="margin:0;width:440px;height:280px;background:#16202E;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;font-family:'PingFang TC','Noto Sans TC',sans-serif;color:#fff">
    <div style="display:flex;align-items:center;gap:14px"><div style="width:52px;height:52px;border-radius:12px;background:#fff;color:#16202E;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:700">糾</div><b style="font-size:38px;letter-spacing:.04em">繁中糾察隊</b></div>
    <div style="display:flex;align-items:center;gap:14px;font-size:30px"><span style="text-decoration:underline wavy #FB923C;text-underline-offset:7px;text-decoration-thickness:2px;color:#C9D0D8">視頻</span><span style="color:#8A94A0">→</span><span style="background:#fff;color:#16202E;border-radius:10px;padding:4px 16px;font-weight:700">影片</span></div>
  </body>`);
  await sleep(200);
  await page.screenshot({ path: tmp('tile') });
  shrink(tmp('tile'), path.join(OUT, 'promo-small-440x280.png'), 440, 280);
  for (const f of fs.readdirSync(OUT)) if (f.startsWith('.')) fs.rmSync(path.join(OUT, f));
  console.log('ok →', OUT);
} finally {
  await close();
}
