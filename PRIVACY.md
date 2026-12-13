# 繁中糾察隊 隱私權政策

最後更新：2026-12-14

繁中糾察隊（以下稱「本擴充」）是 Chrome 擴充功能，在你開啟的網站裡，把輸入框中的中國用語和簡體字劃底線，並提供台灣慣用說法讓你一鍵替換。

## 一句話

**你打的字只在你自己的電腦上比對，不會傳到任何伺服器。** 本擴充沒有後端、不連網、不用 AI 服務、不放廣告或分析追蹤程式，開發者拿不到你的任何資料。

## 本擴充會讀什麼

- **輸入框裡的文字**：只在你按「本站檢查」開啟的網站，讀取你正在編輯的輸入框（textarea、可編輯區塊）的文字，和內建詞庫比對後畫底線。比對全部在瀏覽器裡完成，文字不會被儲存，也不會被傳送。
- **目前分頁的網址**：你按工具列圖示時，讀取目前分頁的網址，用來顯示這個網站有沒有開啟檢查。不會記錄瀏覽紀錄。

## 本擴充會存什麼

存在 Chrome 的擴充儲存空間（`chrome.storage.sync`），只有本擴充讀得到：

- 你的設定：要不要抓中國用語、要不要抓簡體字。
- 你的自訂詞：你自己加的詞，以及按「永遠不抓這個詞」時記下的那個詞。

如果你有開 Chrome 同步，Chrome 會把這些設定同步到你自己的 Google 帳號，讓你在其他電腦也能用同一份設定。開發者看不到也拿不到。

你開啟的網站清單由 Chrome 的權限機制保存，可以在本擴充的「設定 › 開啟的網站」或 Chrome 的擴充功能頁面隨時移除。

## 不會做的事

- 不蒐集、不傳送、不出售、不轉讓任何使用者資料給開發者或第三方。
- 不讀取密碼欄位、Cookie、瀏覽紀錄。
- 不從遠端載入程式碼；詞庫和所有程式都打包在擴充裡。
- 不把資料用在與本擴充單一用途無關的地方，也不用來判斷信用或放貸。

本擴充使用從 Chrome 取得的資料時，遵守 [Chrome Web Store 使用者資料政策](https://developer.chrome.com/docs/webstore/program-policies/)，包括「有限使用」（Limited Use）規定。

## 刪除資料

在 Chrome 移除本擴充，所有設定和自訂詞會一起刪除。也可以在「設定」裡逐筆刪除自訂詞和開啟的網站。

## 聯絡

有問題請到 GitHub 開 issue：<https://github.com/Charonyuu/tw-word-police/issues>

---

# Privacy Policy (English)

Last updated: 2026-12-14

繁中糾察隊 (tw-word-police) is a Chrome extension that underlines Mainland-Chinese terms and Simplified characters in text fields on sites you turn it on for, and suggests Taiwanese Mandarin wording you can apply with one click.

**What you type is checked only on your own computer and is never sent anywhere.** The extension has no server, makes no network requests, uses no AI service, and contains no ads or analytics. The developer receives none of your data.

**What it reads**
- Text in the field you are editing (textarea / contenteditable), only on sites you have turned on. It is compared against a bundled word list in the browser. The text is not stored or transmitted.
- The current tab's URL when you click the toolbar icon, to show whether the site is turned on. Browsing history is not recorded.

**What it stores** (in `chrome.storage.sync`, readable only by the extension)
- Your settings (which kinds of words to flag) and your custom words, including words you choose to "never flag". If Chrome Sync is on, Chrome syncs these to your own Google account. The developer cannot access them.
- The list of sites you turned on is kept by Chrome's permission system; you can remove sites in the extension's settings at any time.

**What it never does**
- Collect, transmit, sell or transfer user data to the developer or any third party.
- Read passwords, cookies or browsing history.
- Load remote code. All code and word lists are packaged with the extension.
- Use data for anything unrelated to its single purpose, or for creditworthiness or lending.

The use of information received from Chrome APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

**Deleting data**: uninstalling the extension deletes all settings and custom words.

**Contact**: <https://github.com/Charonyuu/tw-word-police/issues>
