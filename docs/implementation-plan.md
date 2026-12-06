# Plumbline 實作計畫

> 版本:階段 0 草案(2026-12-06),待專案負責人核准。
> 相關文件:[threat-model.md](./threat-model.md)、[permissions.md](./permissions.md)、[chrome-api-notes.md](./chrome-api-notes.md)、[prior-art-privacy-badger.md](./prior-art-privacy-badger.md)

## 共通驗收標準(每個里程碑都適用)

1. `npm run lint`、`npm run typecheck`、`npm run test`、`npm run build` 全部通過,CI 綠燈。
2. `manifest.json` 權限與 docs/permissions.md 一致(M1 起由 CI 檢查)。
3. 產物中沒有遠端 URL 載入、`eval`、`new Function`(lint + 產物掃描)。
4. 新規則附 fixture(惡意範例 + 乾淨對照)與 docs/rules-guide.md 說明。
5. 更新 README、相關 docs 與 threat-model 對策狀態。
6. PR 描述列出「需要你手動驗證的項目」。
7. Conventional Commits,小步提交。

## 里程碑

### M0 規劃(本階段)
- 產出:本文件、threat-model、permissions、chrome-api-notes、prior-art 筆記。
- 驗收:你核准計畫並指定 LICENSE。

### M1 專案骨架(即你描述的階段 1)
- TypeScript strict、Vite(多入口:background、content、popup、report)、Vitest、ESLint(flat config,含 no-eval、no-implied-eval、no-new-func、禁止 innerHTML 類 API、禁止修改型 Chrome API)、Prettier。
- npm scripts:`dev`、`build`、`lint`、`typecheck`、`test`,另加 `check:manifest`(權限白名單)與 `check:dist`(產物掃描遠端 URL 與 eval)。
- `manifest.json`:`permissions: ["activeTab","scripting","storage"]`、嚴格 CSP、`minimum_chrome_version`(建議 `"120"`,見決策事項)。
- `src/shared/browser/`:瀏覽器 API 抽象層(只暴露 Plumbline 用到的唯讀方法,日後移植 Firefox/Edge 只改這層)。
- 最小 background / content / popup;popup 顯示「Plumbline 已啟動」。
- `src/shared/types.ts`:Finding 型別(依 CLAUDE.md 資料模型);`src/report/model.ts` 報告模型;`src/rules/loader.ts` 空的規則載入器 + JSON Schema 骨架。
- README(安裝與「載入未封裝項目」步驟)、LICENSE、SECURITY.md(GitHub 私下漏洞回報)、CONTRIBUTING.md、CODE_OF_CONDUCT.md(建議 Contributor Covenant 2.1)、Issue/PR 範本、CODEOWNERS。
- GitHub Actions:lint、typecheck、test、build;Actions 釘選 SHA、`permissions: contents: read`。
- **驗收**:`npm run build` 成功;chrome://extensions 載入 `dist/` 無錯誤;點擊圖示 popup 顯示「Plumbline 已啟動」;SW 主控台無錯誤;CI 全綠。
- **手動驗證**:載入未封裝、popup 文字、封裝成 .crx 後安裝,確認**沒有任何權限警告**。

### M2 網站掃描(基本模式,只用 activeTab)
- popup「掃描此頁」→ SW 以 `scripting.executeScript`(ISOLATED)注入 content script。
- content script 收集:`<script>`(外部 src、inline 原文摘要)、inline event handler、`javascript:` URL、`<iframe>`(含隱藏)、`<form action>` 目的地、`<link>`/`<img>` 等外部資源、`performance.getEntriesByType('resource')`、非 HttpOnly 第一方 cookie 名稱。
- 規則引擎:`src/rules/*.json` + JSON Schema;build 時驗證;每條規則有時間預算與 evidence 長度上限;規則只在 content script 內比對字串/regex,不執行頁面程式碼。
- 第三方判斷:eTLD+1(打包 Public Suffix List,來源待決定)。
- 首批規則(各附 fixture 與說明):動態程式碼執行(inline 中的 `eval(` / `new Function` / `setTimeout` 字串參數)、`document.write` 注入外部腳本、大型 base64/十六進位混淆區塊、隱藏 iframe、表單送往第三方、已知挖礦腳本特徵字串、外部腳本缺少 SRI。
- 訊息通道:SW 驗證 sender 與 schema(threat-model C4)。
- 暫存於 `storage.session`。
- **驗收**:對 `tests/fixtures/` 每個惡意頁產生預期 Finding、乾淨對照頁零 high/medium;規則 schema 測試;ReDoS 測試(超長輸入在時間預算內結束);待驗證清單第 1、3 項有實測結論寫入 docs。
- **手動驗證**:在 3 個真實網站與 fixture 頁執行掃描;確認頁面外觀與行為無變化。

### M3 報告
- report 頁(擴充頁面):摘要、依嚴重度分組、每個 Finding 的 7 欄位、「掃描範圍與限制」區塊(用了哪些權限、看不到什麼)。
- 匯出 Markdown 與 JSON;不受信任字串跳脫(threat-model R3);預設遮罩 cookie 值與疑似識別碼(D2)。
- 標題規則:confidence 為 likely / suspected 時一律加「疑似」。
- 渲染只用 DOM API + textContent。
- **驗收**:XSS fixture(evidence 含 `<img onerror>`、`</script>`、Markdown 圖片語法)渲染與匯出均無執行或自動載入;快照測試;匯出檔通過 JSON Schema 驗證。
- **手動驗證**:匯出的 Markdown 在 GitHub 預覽與 VS Code 預覽中沒有圖片載入或可點擊的偽裝連結。

### M4 進階網路與 Cookie 觀察(選用權限)
- 加入 `optional_permissions: ["webRequest","cookies"]`、`optional_host_permissions: ["https://*/*","http://*/*"]`(`http` 是否保留在此階段決定)。
- 權限說明畫面 → `permissions.request()`(使用者手勢內)→「重新載入並觀察」。
- SW 頂層註冊非阻斷監聽(onBeforeRequest、onResponseStarted、onCompleted、onErrorOccurred),以 `permissions.contains()` 決定是否處理;資料依 tabId + documentId 分桶存 `storage.session`。
- 規則:第三方網域清單、第三方 Set-Cookie、URL 參數含第一方 cookie 值或高熵識別碼(外送疑似)、beacon/ping 類型請求。
- cookies:`getAll` 列出名稱與屬性,值預設遮罩;分割 cookie(Chrome 119+)。
- 掃描結束預設 `permissions.remove()`。
- **驗收**:未授權時不註冊任何處理、不報錯;授權後 fixture 第三方伺服器的請求完整出現;撤銷後監聽器不再產生資料;待驗證第 2、5 項有結論。
- **手動驗證**:授權流程與 Chrome 提示文字、撤銷後 chrome://extensions 顯示的網站存取狀態。

### M5 擴充稽核(選用 management)
- 加入 `optional_permissions: ["management"]`。
- 列出擴充、權限、主機權限、權限警告、installType、updateUrl 是否為 Chrome Web Store、啟用狀態。
- 啟發式(全部標「疑似」並附信心等級):廣泛主機權限 + webRequest/scripting/cookies 組合、`sideload` / `development` 安裝、非 Web Store 更新來源、權限警告數量、可讀所有網站資料。
- 不呼叫 setEnabled / uninstall;報告建議由使用者自行到 chrome://extensions 處理。
- **驗收**:以 mock 的 ExtensionInfo 單元測試每條啟發式;安裝 2 個測試用未封裝擴充(一個高權限、一個低權限)產出預期 Finding;待驗證第 4 項有結論。
- **手動驗證**:management 權限提示文字;與 chrome://extensions 顯示的權限比對。

### M6 強化與文件
- E2E:Playwright + Chromium 載入擴充(Chrome 139 起品牌版不支援相關旗標),跑 fixture 頁。
- 效能預算(例如 5,000 節點頁面掃描 < 2 秒)、記憶體與 evidence 上限。
- docs/privacy.md、docs/rules-guide.md 完整化;a11y(鍵盤、焦點順序、對比);介面語言 zh-TW 為主,英文為次(待決定)。
- threat-model 全部對策狀態更新。
- **驗收**:E2E 全綠;threat-model 每列對策都有測試或明確標註「手動」。

### M7 發布準備(目前範圍外,僅規劃)
- 可重現 build、zip + SHA-256、GitHub Release;之後才評估 Web Store、Firefox、Edge。

## 風險

| 風險 | 影響 | 緩解 |
|---|---|---|
| activeTab 模式看不到第三方請求與 HttpOnly cookie,基本報告不完整 | 使用者誤以為完整 | 報告固定揭露掃描範圍;Performance API 補第三方 URL;進階模式 |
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

1. 使用者使用 Chrome 120 以上的桌面版(待你確認最低版本)。
2. 不需要背景持續監控;所有掃描都是使用者觸發的單次行為。
3. 不需要跨網站累積學習(與 Privacy Badger 不同),以避免保存瀏覽歷史。
4. 第一版介面以繁體中文為主。
5. 開發者模式載入的使用者能接受在 chrome://extensions 手動操作。
6. `chrome.*` 與 `browser.*`(Chrome 148+)命名空間由抽象層包裝,程式其他部分不直接呼叫。

## 需要你決定的事項

1. **LICENSE**:建議 Apache-2.0(寬鬆、含專利授權,適合安全工具被企業採用);其他選項:MIT(最簡單)、MPL-2.0(檔案層級 copyleft)、GPL-3.0-or-later(強 copyleft,與 Privacy Badger 相同但不代表可複製其程式碼)。
2. **MAIN world hook**:預設不採用(會修改頁面執行環境、結果可被頁面竄改)。若你希望偵測動態行為(如執行期 eval、fetch 呼叫),需另議並在 threat-model 中評估。
3. **M1 的 optional 權限**:建議先留空,依里程碑逐步加入(見 permissions.md)。
4. **最低 Chrome 版本**:建議 120(涵蓋 partitionKey 119+、registered script world 102+)。
5. **PSL 來源**:打包官方 public_suffix_list.dat(MPL-2.0 資料檔)自行解析,或使用 MIT 授權的 `tldts` 套件(會成為 runtime 依賴)。建議前者,以維持零 runtime 依賴。
6. **介面語言**:只繁中,或繁中 + 英文(使用 `chrome.i18n`)。
