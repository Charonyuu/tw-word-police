// node scripts/icons.mjs：用 Chrome 把「糾」畫成擴充圖示
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || `${process.env.HOME}/ig-get/node_modules/playwright-core`);
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const p = await b.newPage();
for (const s of [16, 32, 48, 128]) {
  await p.setViewportSize({ width: s, height: s });
  // 128 是商店圖示：圖案 96x96，四邊各留 16px 透明（商店規格）
  const a = s === 128 ? 96 : s;
  await p.setContent(`<body style="margin:0;background:transparent"><div style="margin:${(s - a) / 2}px;width:${a}px;height:${a}px;border-radius:${a * 0.22}px;background:#16202E;color:#fff;display:flex;align-items:center;justify-content:center;font:700 ${Math.round(a * 0.66)}px 'PingFang TC','Noto Sans TC',sans-serif">糾</div></body>`);
  await p.screenshot({ path: new URL(`../icons/${s}.png`, import.meta.url).pathname, omitBackground: true });
}
await b.close();
console.log('icons ok');
