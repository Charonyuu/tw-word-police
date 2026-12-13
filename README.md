# 繁中糾察隊

Chrome 擴充（MV3）。在任何網頁的輸入框（textarea、contenteditable：Gmail、Slack 網頁版、Threads、Notion…）打字時，把中國用語和簡體字劃底線，滑過去看台灣說法，一鍵改。只在你開啟的網站檢查：到要用的網站按工具列的「糾」，打開「本站檢查」。popup 顯示這頁抓到幾個、可整段一鍵改；設定可管理開啟的網站、自訂詞。

- 全部本機比對，輸入內容不外傳，不用 LLM。隱私權政策：[PRIVACY.md](PRIVACY.md)。
- 安裝時不要求任何網站權限；開啟某網站時才向 Chrome 要那一個網域的存取權（`optional_host_permissions`），隨時可在設定收回。
- 橘色波浪線＝中國用語（視頻→影片、默認→預設），藍色虛線＝簡體字（这→這、质量→品質）。
- 改字用 `insertText`，網站的編輯器收得到，Ctrl/⌘+Z 可復原；改完游標回到原本打字的地方。

## 安裝

1. 下載這個 repo（綠色 Code 按鈕 → Download ZIP，解壓縮），或 `git clone`。
2. Chrome 開 `chrome://extensions`，打開右上角「開發人員模式」。
3. 按「載入未封裝項目」，選這個資料夾。
4. 到要用的網站（Gmail、Slack…）按工具列的「糾」，打開「本站檢查」，Chrome 會問一次要不要允許這個網站。

Chrome 線上應用程式商店版本審核中，上架後會放連結。

## 安裝（開發版）

`chrome://extensions` → 開「開發人員模式」→「載入未封裝項目」→ 選這個資料夾。

## 詞庫

- `data/opencc/`：[OpenCC](https://github.com/BYVoid/OpenCC) 的 `TWPhrases`（中國用語→台灣用語）、`STCharacters`（簡→繁）、`TWVariants`（繁體字形→台灣字形），Apache-2.0，授權檔在同資料夾。
- `data/extra.txt`：OpenCC 沒收的日常用語（質量、早上好、地鐵…）。
- `data/allow.txt`：台灣本來就常用、不該抓的詞（保存、文件、權限…）。OpenCC 是給簡轉繁用的，直接拿來檢查台灣人寫的字會誤判。
- 規則：OpenCC 對應值含原詞的（數據→資料 數據、支持→支持 支援）兩岸都用，不抓；簡體字只抓「一定是簡體」的（后→後 后 這種不抓）。日文假名的段落不抓簡體。
- 改了 `data/` 要重跑 `python3 scripts/build-dict.py` 產生 `src/dict.js`。

## 打包上架

```bash
scripts/pack.sh [輸出資料夾]            # tw-word-police-<版本>.zip，只含擴充本體＋授權檔
node scripts/store-shots.mjs [輸出資料夾] # 商店截圖 1280x800 ×5、小型宣傳圖 440x280（用真的擴充畫面拍）
```

## 測試

```bash
node test/matcher.test.js   # 詞庫比對，含「改完不會又被抓」的全詞庫檢查
node test/e2e.mjs           # Playwright 載入擴充，在 test/page.html 打字測劃線、改字、復原、popup、設定、只在開啟的網站注入
node test/e2e.mjs --promo   # 同上，順便把截圖存到 promo/
```

Chrome 的網站授權視窗自動化按不到，所以測試載入的是預先授權測試網域的副本（`test/launch.mjs`）。e2e 用 `~/ig-get/node_modules/playwright-core`（或設 `PW`）和 `~/Library/Caches/ms-playwright/chromium-*` 的 Chrome for Testing：正式版 Google Chrome 不吃 `--load-extension`。

## 檔案

- `src/matcher.js`：比對（擴充和 node 測試共用）
- `src/content.js`：劃線（contenteditable 用 CSS Custom Highlight API；textarea 疊透明鏡像）、建議卡、徽章、改字
- `src/background.js`：依使用者授權的網域登記 content script，剛開啟的網站馬上注入
- `src/popup.*`：本站開關（＝網域授權）、本頁統計、整段一鍵改、設定
- 設計稿：https://claude.ai/artifact/MBjKLHGe2MQj3QdpDd532s

## 授權

MIT。詞庫來自 OpenCC（Apache-2.0，`data/opencc/LICENSE`，聲明見 `NOTICE.txt`）。
