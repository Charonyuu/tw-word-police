// node scripts/icons.mjs：用 Chrome 把「糾」畫成擴充圖示
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || `${process.env.HOME}/ig-get/node_modules/playwright-core`);
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const p = await b.newPage();
for (const s of [16, 32, 48, 128]) {
  await p.setViewportSize({ width: s, height: s });
  await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${s}px;height:${s}px;border-radius:${s * 0.22}px;background:#16202E;color:#fff;display:flex;align-items:center;justify-content:center;font:700 ${Math.round(s * 0.66)}px 'PingFang TC','Noto Sans TC',sans-serif">糾</div></body>`);
  await p.screenshot({ path: new URL(`../icons/${s}.png`, import.meta.url).pathname, omitBackground: true });
}
await b.close();
console.log('icons ok');
