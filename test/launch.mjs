// 用 Playwright 載入擴充＋開本地測試伺服器（e2e 和商店截圖共用）
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || `${os.homedir()}/ig-get/node_modules/playwright-core`);
export const ROOT = new URL('..', import.meta.url).pathname;

// host：測試頁要顯示的網域（解析到本機），商店截圖用 mail.example.com，不要秀出 127.0.0.1
export async function launch({ viewport = { width: 1000, height: 760 }, deviceScaleFactor = 2, host = '127.0.0.1' } = {}) {
  // / → test/page.html，/store.html → test/store.html
  const server = http.createServer((q, s) => {
    const f = path.join(ROOT, 'test', path.basename(q.url.split('?')[0]) || 'page.html');
    fs.existsSync(f) ? s.end(fs.readFileSync(f)) : s.writeHead(404).end();
  }).listen(0);
  const url = `http://${host}:${server.address().port}/`;
  // 有品牌的 Google Chrome 新版不吃 --load-extension，用 Playwright 附的 Chromium（找不到再試 Chrome）
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const chromiumDir = fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
  const exe = process.env.CHROME || (chromiumDir && [
    'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium',
  ].map((p) => path.join(cache, chromiumDir, p)).find(fs.existsSync)) || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  // 擴充只在使用者授權過的網站跑，Chrome 的授權視窗自動化按不到：測試用的副本預先授權 127.0.0.1
  // （正式版沒有 host_permissions，只有 optional_host_permissions）
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const EXT = fs.mkdtempSync(path.join(os.tmpdir(), 'twwp-ext-'));
  for (const d of ['src', 'icons']) fs.cpSync(path.join(ROOT, d), path.join(EXT, d), { recursive: true });
  fs.writeFileSync(path.join(EXT, 'manifest.json'), JSON.stringify({ ...man, host_permissions: [`http://${host}/*`] }));
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'twwp-')), {
    executablePath: exe, viewport, deviceScaleFactor,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, `--host-resolver-rules=MAP ${host} 127.0.0.1`],
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 10000 }));
  const close = async () => { await ctx.close(); server.close(); };
  return { ctx, sw, extId: sw.url().split('/')[2], url, site: `http://${host}/*`, man, exe, close };
}
