# Plumbline 實作計畫

> 版本:階段 1(2026-12-06)。M0 已完成;M1 已實作,待專案負責人手動驗證。
> 相關文件:[threat-model.md](./threat-model.md)、[permissions.md](./permissions.md)、[chrome-api-notes.md](./chrome-api-notes.md)、[prior-art-privacy-badger.md](./prior-art-privacy-badger.md)

## 共通驗收標準(每個里程碑都適用)

1. `npm run lint`、`npm run typecheck`、`npm run test`、`npm run build` 全部通過,CI 綠燈。
2. `manifest.json` 權限與 docs/permissions.md 一致(M1 起由 CI 檢查)。
3. 產物中沒有遠端 URL 載入、`eval`、`new Function`(lint + 產物掃描)。
4. 新規則附 fixture(惡意範例 + 乾淨對照)與 docs/rules-guide.md 說明。
5. 更新 README、相關 docs 與 threat-model 對策狀態。
6. PR 描述列出「需要你手動驗證的項目」。
7. Conventional Commits,小步提交。
8. 原始碼檔頭含 `SPDX-License-Identifier: GPL-3.0-or-later`(M1 起由 lint 或腳本檢查)。
9. UI 字串一律來自 `chrome.i18n` 與 `_locales`(zh_TW、en),不得寫死;兩個語系的訊息鍵必須一致(M1 起由測試檢查)。
10. 該里程碑負責的待驗證項目(chrome-api-notes 的 V 編號)已實測,結果寫回文件。

## 里程碑

### M0 規劃(本階段)
- 產出:本文件、threat-model、permissions、chrome-api-notes、prior-art 筆記。
- 驗收:你核准計畫並指定 LICENSE。

### M1 專案骨架(即你描述的階段 1)

> **狀態(2026-12-06)**:已實作。`npm run check` 全部通過;已在 Chromium 158(headless)實測載入、雙語系、CSP(V8)與 `externally_connectable`(V9)。與原計畫的差異:
> - CSP 依實測加入 `require-trusted-types-for 'script'; trusted-types 'none'`,不加入 `frame-ancestors`。
> - 加入 `externally_connectable: { "ids": [] }`。
> - 另外提供 `check:spdx`,並在 popup 加上「測試此頁連線」按鈕,用來驗證 activeTab、注入與訊息通道。
> - 尚未提供擴充功能圖示(Chrome 會顯示預設圖示),待你提供或指定設計方向。
> - `THIRD_PARTY_NOTICES.md` 在 M2 加入 Public Suffix List 時建立;目前產物不含任何第三方程式碼或資料。
> - 待手動驗證:正式版 Chrome 載入、實際點擊工具列的 activeTab 流程、封裝成 .crx 後確認沒有權限警告。

- TypeScript strict、Vite(多入口:background、content、popup、report)、Vitest、ESLint(flat config,含 no-eval、no-implied-eval、no-new-func、禁止 innerHTML 類 API、禁止修改型 Chrome API)、Prettier。
- npm scripts:`dev`、`build`、`lint`、`typecheck`、`test`,另加 `check:manifest`(權限白名單)與 `check:dist`(產物掃描遠端 URL 與 eval)。
- `manifest.json`:`permissions: ["activeTab","scripting","storage"]`,不宣告任何 optional 權限;嚴格 CSP;`minimum_chrome_version: "120"`;`default_locale: "zh_TW"`。
- i18n:`_locales/zh_TW` 與 `_locales/en`;popup 文字、擴充名稱與描述都走 `chrome.i18n`;抽象層提供 `t()`;測試檢查兩語系鍵一致、原始碼沒有寫死的 UI 字串。
- CSP 實測(V8):記錄 `frame-ancestors`、`require-trusted-types-for 'script'`、`default-src 'self'` 對擴充頁面的實際影響,寫回 chrome-api-notes 並依結果定案 manifest;同時實測 `externally_connectable`(V9)。
- `src/shared/browser/`:瀏覽器 API 抽象層(只暴露 Plumbline 用到的唯讀方法,日後移植 Firefox/Edge 只改這層)。
- 最小 background / content / popup;popup 顯示「Plumbline 已啟動」。
- `src/shared/types.ts`:Finding 型別(依 CLAUDE.md 資料模型);`src/report/model.ts` 報告模型;`src/rules/loader.ts` 空的規則載入器 + JSON Schema 骨架。
- README(安裝與「載入未封裝項目」步驟)、LICENSE(GPL-3.0-or-later,官方 GPL-3.0 全文;`package.json` 的 `license` 欄位同步;原始碼檔頭加 SPDX)、SECURITY.md(GitHub 私下漏洞回報)、CONTRIBUTING.md、CODE_OF_CONDUCT.md(建議 Contributor Covenant 2.1)、Issue/PR 範本、CODEOWNERS。
- GitHub Actions:lint、typecheck、test、build;Actions 釘選 SHA、`permissions: contents: read`。
- **驗收**:`npm run build` 成功;chrome://extensions 載入 `dist/` 無錯誤;點擊圖示 popup 顯示「Plumbline 已啟動」(英文語系顯示對應英文);SW 主控台無錯誤;CI 全綠;V8、V9 有結論。
- **手動驗證**(PR 附逐步操作):載入未封裝、popup 文字(繁中與英文)、封裝成 .crx 後安裝,確認**沒有任何權限警告**;CSP 實測步驟。

### M2 網站掃描(受限模式,只用 activeTab)
- popup「掃描此頁」→ SW 以 `scripting.executeScript`(ISOLATED)注入 content script。
- content script 收集:`<script>`(外部 src、inline 原文摘要)、inline event handler、`javascript:` URL、`<iframe>`(含隱藏)、`<form action>` 目的地、`<link>`/`<img>` 等外部資源、`performance.getEntriesByType('resource')`、非 HttpOnly 第一方 cookie 名稱。**不讀取任何表單欄位的值**,只讀欄位類型與表單目的地(threat-model 4.5.2)。
- evidence 遮罩器:所有 evidence 在收集端遮罩後才送出(threat-model 4.5.1)。
- 記錄掃描範圍資料供報告使用:Resource Timing 筆數是否達上限、已掃描與未掃描的框架清單。
- 規則引擎:`src/rules/*.json` + JSON Schema;build 時驗證;每條規則有時間預算與 evidence 長度上限;規則只在 content script 內比對字串/regex,不執行頁面程式碼。
- 第三方判斷:eTLD+1。打包官方 Public Suffix List 資料檔(`public_suffix_list.dat`,檔頭載明 Mozilla Public License 2.0,已於 2026-12-06 核對;加入時再核對一次),自行解析,不引入 runtime 依賴;`scripts/update-psl` 更新腳本(由維護者手動執行,只從 publicsuffix.org 下載,記錄版本與 SHA-256;擴充執行時不連網);`THIRD_PARTY_NOTICES.md` 註明來源、授權與取得日期。
- **fixture 安全規範**(寫入 `tests/fixtures/README.md`):
  - fixture 一律是無害的惰性樣本,只包含足以觸發規則的字串或結構特徵,不含可運作的惡意程式碼(不含真實的挖礦程式、竊取程式、漏洞利用)。
  - 不指向任何真實網域;只使用保留網域(`.invalid`、`.test`、`example.com` / `example.org` / `example.net`)與本機測試伺服器。
  - 不含真實的金鑰、token 或個資;需要時使用明顯的假資料。
  - 每個惡意樣本配一個乾淨對照頁。
  - CI 檢查 fixture 內的 URL 主機都在允許清單內。
- 首批規則(各附 fixture 與說明):動態程式碼執行(inline 中的 `eval(` / `new Function` / `setTimeout` 字串參數)、`document.write` 注入外部腳本、大型 base64/十六進位混淆區塊、隱藏 iframe、表單送往第三方、已知挖礦腳本特徵字串、外部腳本缺少 SRI。
- 訊息通道:SW 驗證 sender 與 schema(threat-model C4)。
- 暫存於 `storage.session`。
- **驗收**:對 `tests/fixtures/` 每個惡意頁產生預期 Finding、乾淨對照頁零 high/medium;規則 schema 測試;ReDoS 測試(超長輸入在時間預算內結束);遮罩器測試(fixture 中的假金鑰、假 token、假個資不出現在任何 Finding);已填寫的表單欄位值不出現在任何 Finding;fixture 網域檢查通過;V3、V6、V7 有實測結論寫回 chrome-api-notes。
- **手動驗證**:在 3 個真實網站與 fixture 頁執行掃描;確認頁面外觀與行為無變化。

### M3 報告
- report 頁(擴充頁面):摘要、依嚴重度分組、每個 Finding 的 7 欄位。
- 「掃描範圍與限制」區塊(畫面與兩種匯出都有,內容見 threat-model 4.7.1):本次分析模式(受限模式:DOM 與 Performance API;完整觀察模式:使用者已授權 webRequest 與主機權限)、使用的權限、可能因 Resource Timing 緩衝區上限或 iframe 未掃描而遺漏的部分。
- 匯出 Markdown 與 JSON;不受信任字串跳脫(threat-model R3);報告只接受已遮罩的 evidence(D2)。
- 標題規則:confidence 為 likely / suspected 時一律加「疑似」。
- 渲染只用 DOM API + textContent。
- **驗收**:XSS fixture(evidence 含 `<img onerror>`、`</script>`、Markdown 圖片語法)渲染與匯出均無執行或自動載入;快照測試;匯出檔通過 JSON Schema 驗證;受限模式與完整觀察模式的「掃描範圍與限制」各有測試;V10 有結論。
- **手動驗證**:匯出的 Markdown 在 GitHub 預覽與 VS Code 預覽中沒有圖片載入或可點擊的偽裝連結。

### M4 進階網路與 Cookie 觀察(選用權限)
- 此里程碑才在 manifest 加入 `optional_permissions: ["webRequest","cookies"]`、`optional_host_permissions: ["https://*/*","http://*/*"]`(`http` 是否保留在此階段決定)。
- 權限說明畫面 → `permissions.request()`(使用者手勢內)→「重新載入並觀察」。
- SW 頂層註冊非阻斷監聽(onBeforeRequest、onResponseStarted、onCompleted、onErrorOccurred),以 `permissions.contains()` 決定是否處理;資料依 tabId + documentId 分桶存 `storage.session`。
- 規則:第三方網域清單、第三方 Set-Cookie、URL 參數含第一方 cookie 值或高熵識別碼(外送疑似)、beacon/ping 類型請求。
- cookies:`getAll` 列出名稱與屬性,值預設遮罩;分割 cookie(Chrome 119+)。
- 掃描結束預設 `permissions.remove()`。
- **驗收**:未授權時不註冊任何處理、不報錯;授權後 fixture 第三方伺服器的請求完整出現;撤銷後監聽器不再產生資料;報告顯示「完整觀察模式」;V1、V2、V5 有結論。
- **手動驗證**:授權流程與 Chrome 提示文字、撤銷後 chrome://extensions 顯示的網站存取狀態。

### M5 擴充稽核(選用 management)
- 此里程碑才在 manifest 加入 `management` 選用權限。
- 列出擴充、權限、主機權限、權限警告、installType、updateUrl 是否為 Chrome Web Store、啟用狀態。
- 啟發式(全部標「疑似」並附信心等級):廣泛主機權限 + webRequest/scripting/cookies 組合、`sideload` / `development` 安裝、非 Web Store 更新來源、權限警告數量、可讀所有網站資料。
- 不呼叫 setEnabled / uninstall;報告建議由使用者自行到 chrome://extensions 處理。
- **驗收**:以 mock 的 ExtensionInfo 單元測試每條啟發式;安裝 2 個測試用未封裝擴充(一個高權限、一個低權限)產出預期 Finding;V4 有結論。
- **手動驗證**:management 權限提示文字;與 chrome://extensions 顯示的權限比對。

### M6 強化與文件
- E2E:Playwright + Chromium 或 Chrome for Testing 載入擴充(Chrome 139 起品牌版不支援相關旗標),跑 fixture 頁;CI 固定 Playwright 與瀏覽器版本(lockfile + 明確版本),升級走 PR。
- 效能預算(例如 5,000 節點頁面掃描 < 2 秒)、記憶體與 evidence 上限。
- docs/privacy.md、docs/rules-guide.md 完整化;a11y(鍵盤、焦點順序、對比)。
- i18n 完整性檢查:繁中與英文兩個語系的所有畫面、報告與匯出文字完整且一致(i18n 從 M1 起就使用,這裡是總檢查,不是首次導入);E2E 在兩個語系各跑一次主要流程。
- threat-model 全部對策狀態更新。
- **驗收**:E2E 全綠;threat-model 每列對策都有測試或明確標註「手動」。

### M7 發布準備(目前範圍外,僅規劃)
- 可重現 build、zip + SHA-256、GitHub Release;之後才評估 Web Store、Firefox、Edge。

## 風險

| 風險 | 影響 | 緩解 |
|---|---|---|
| activeTab 模式看不到第三方請求與 HttpOnly cookie,受限模式的報告不完整 | 使用者誤以為完整 | 報告固定揭露掃描範圍;Performance API 補第三方 URL;完整觀察模式 |
| webRequest 只能觀察授權後的請求 | 首次載入資料缺漏 | 「重新載入並觀察」流程,由使用者觸發 |
| 頁面可在掃描前後改變內容、偵測掃描 | 漏報 | 不暴露 web_accessible_resources;報告不宣稱安全 |
| 啟發式誤報 | 失去信任 | 乾淨對照 fixture、信心等級、規則文件 |
| ReDoS 或大型頁面拖慢瀏覽 | 使用體驗 | 時間預算、上限、safe-regex 檢查 |
| Chrome API 行為變更或文件與實際不符 | 功能失效 | 待驗證清單、`minimum_chrome_version`、抽象層 |
| management 權限警告嚇到使用者 | 不敢使用稽核 | 選用、說明畫面、只讀承諾 |
| 擴充稽核只能讀中繼資料 | 偵測力有限 | 結論一律「疑似」,說明限制 |
| 依賴套件供應鏈 | 惡意程式碼進產物 | 零 runtime 依賴目標、lockfile、釘選 Actions |
| PSL 資料過期 | 第三方判斷錯誤 | 隨版本以腳本更新並在 PR 中審查 |

## 假設

1. 使用者使用 Chrome 120 以上的桌面版(已定案,`minimum_chrome_version: "120"`)。
2. 不需要背景持續監控;所有掃描都是使用者觸發的單次行為。
3. 不需要跨網站累積學習(與 Privacy Badger 不同),以避免保存瀏覽歷史。
4. 介面提供繁體中文與英文,從 M1 起使用 `chrome.i18n` 與 `_locales`,UI 字串不得寫死;預設語系 zh_TW。
5. 開發者模式載入的使用者能接受在 chrome://extensions 手動操作。
6. `chrome.*` 與 `browser.*`(Chrome 148+)命名空間由抽象層包裝,程式其他部分不直接呼叫。

## 已定案事項(2026-12-06)

1. **LICENSE**:GPL-3.0-or-later。使用官方 GPL-3.0 全文;原始碼檔頭加 `SPDX-License-Identifier: GPL-3.0-or-later`;`package.json` 的 `license` 欄位同步。採用與 Privacy Badger 相同的授權不改變 CLAUDE.md 的規定:仍不複製其程式碼,需要引用時先詢問。
2. **不採用 MAIN world hook**。
3. **optional 權限**:M1 留空;M4 加入 webRequest、cookies 與主機萬用字元;M5 加入 management。
4. **最低 Chrome 版本**:120。
5. **Public Suffix List**:打包官方資料檔,附更新腳本,`THIRD_PARTY_NOTICES.md` 註明來源與授權(MPL-2.0,加入時再次核對實際條款)。
6. **介面語言**:繁體中文與英文,M1 起使用 `chrome.i18n` 與 `_locales`。
7. **E2E**:Playwright + Chromium 或 Chrome for Testing,CI 固定版本。
8. **evidence**:全部遮罩;不讀取任何表單欄位的值。
9. **fixture**:惰性無害樣本,只用保留網域。

## 尚待決定

- M4:`optional_host_permissions` 是否保留 `http://*/*`。
