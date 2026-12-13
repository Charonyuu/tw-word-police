// 輸入框右下角的徽章點下去 → 打開 popup
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'openPopup') chrome.action.openPopup().catch(() => {});
});
