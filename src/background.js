// 只在使用者開啟的網站注入：網站清單＝使用者在 popup 授權過的網域（optional_host_permissions）
const FILES = { js: ['src/dict.js', 'src/matcher.js', 'src/content.js'], css: ['src/content.css'] };

let queue = Promise.resolve();
// 依目前授權的網域重新登記 content script（排隊做，避免同時登記撞 id）
const sync = () => (queue = queue.then(async () => {
  const { origins = [] } = await chrome.permissions.getAll();
  const matches = origins.filter((o) => /^https?:/.test(o));
  await chrome.scripting.unregisterContentScripts().catch(() => {});
  if (matches.length) await chrome.scripting.registerContentScripts([{ id: 'twwp', matches, ...FILES, allFrames: true, runAt: 'document_idle' }]);
}).catch(console.error));

// 注入到已經開著的分頁，不用重新整理（popup 在授權視窗跳出時可能已關掉，所以放在這裡做）
async function inject(origins) {
  if (!origins.length) return;
  for (const t of await chrome.tabs.query({ url: origins })) {
    const target = { tabId: t.id, allFrames: true };
    chrome.scripting.insertCSS({ target, files: FILES.css }).catch(() => {});
    chrome.scripting.executeScript({ target, files: FILES.js }).catch(() => {});
  }
}

chrome.runtime.onInstalled.addListener(async () => { await sync(); inject((await chrome.permissions.getAll()).origins || []); });
chrome.runtime.onStartup.addListener(sync);
chrome.permissions.onRemoved.addListener(sync);
chrome.permissions.onAdded.addListener(async ({ origins = [] }) => { await sync(); inject(origins); });

// 輸入框右下角的徽章點下去 → 打開 popup
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'openPopup') chrome.action.openPopup().catch(() => {});
});
