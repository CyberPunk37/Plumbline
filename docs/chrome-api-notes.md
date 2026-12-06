# Chrome MV3 API 查證筆記

> 階段 0 產出。所有結論以 developer.chrome.com 官方文件為準,查閱日期 2026-12-06。
> 標記說明:**[文件]** 官方文件明載;**[推論]** 由文件內容推得;**[待驗證]** 文件未說明,需實機確認,不得當成事實寫進程式邏輯。

## 1. webRequest:非阻斷觀察

依據:[chrome.webRequest](https://developer.chrome.com/docs/extensions/reference/api/webRequest)、[Replace blocking web request listeners](https://developer.chrome.com/docs/extensions/develop/migrate/blocking-web-requests)

| 項目 | 結論 |
|---|---|
| MV3 可用性 | **[文件]** 除 `webRequestBlocking` 外,webRequest API「unchanged and available for normal use」。`webRequestBlocking` 在 MV3 只開放給政策安裝(policy installed)的擴充。Plumbline 只用非阻斷監聽,符合「只觀察不攔截」原則。 |
| 所需權限 | **[文件]** manifest 需宣告 `"webRequest"`,外加對應的主機權限。 |
| 子資源請求 | **[文件]** 要觀察子資源請求,必須同時擁有「請求 URL」與「initiator」兩者的主機權限(Chrome 72 起)。 |
| 事件順序 | **[文件]** onBeforeRequest → onBeforeSendHeaders → onSendHeaders → onHeadersReceived →(onAuthRequired / onBeforeRedirect)→ onResponseStarted → onCompleted;onCompleted 或 onErrorOccurred 為最後事件。 |
| extraInfoSpec | **[文件]** `responseHeaders` 可用於 onResponseStarted、onCompleted、onHeadersReceived 等;`requestHeaders` 用於 onBeforeSendHeaders、onSendHeaders;`requestBody` 只能用於 onBeforeRequest;`extraHeaders`(可看到 Cookie / Set-Cookie 等 CORS 受限標頭)官方警告「may have a negative impact on performance」,只在必要時使用。 |
| 可得欄位 | **[文件]** `tabId`(與分頁無關時為 -1)、`type`(ResourceType)、`initiator`(不隨重新導向改變,opaque origin 為 `'null'`)、`documentId`、`documentLifecycle`、`frameType`、`frameId`(主框架為 0)。 |
| 回應內容 | **[文件]** 不提供回應本文,只有標頭與狀態。請求本文只在 onBeforeRequest + `requestBody` 時提供。 |
| 看不到的請求 | **[文件]** 只回報擴充有權限的請求;其他擴充的 `chrome-extension://` URL、部分瀏覽器核心敏感請求、`chrome://` 不在可觀察範圍。**[待驗證]** 其他擴充發往一般網站的請求是否可見,文件未明說(V2)。 |
| activeTab 搭配 | **[文件]**([activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab))activeTab 允許以 webRequest 觀察「該分頁對主框架 origin 的請求」。**[推論]** 第三方子資源需要第三方主機權限,因此只有 activeTab 時看不到完整第三方清單。 |
| Service worker | **[文件]**([Migrate to a service worker](https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers))監聽器必須在頂層同步註冊,不可在 promise 或回呼中註冊;SW 閒置會被終止,全域變數會遺失,狀態需存到 storage。 |

**設計結論**
- 受限模式(只有 activeTab):網路觀察只涵蓋主框架同源請求;第三方網域清單改由 content script 從 DOM 屬性與 Performance Resource Timing 取得(見第 3 節)。
- 完整觀察模式:使用者主動授予 `webRequest` 與 `optional_host_permissions` 後,才在 SW 頂層註冊監聽器。**[推論]** 監聽器只能看到授權之後發生的請求,要完整觀察頁面載入需由使用者按「重新載入並觀察」。重新載入是使用者觸發的導覽,不修改任何請求。
- 觀察資料寫入 `chrome.storage.session`(依 tabId / documentId 分桶),避免 SW 終止後遺失。

## 2. cookies

依據:[chrome.cookies](https://developer.chrome.com/docs/extensions/reference/api/cookies)

- **[文件]** 需宣告 `"cookies"` 並具備各 cookie 網域的主機權限;`getAll()`「only retrieves cookies for domains that the extension has host permissions to」。
- **[文件]** 預設只操作未分割(unpartitioned)cookie;讀取 CHIPS 分割 cookie 需指定 `partitionKey`(Chrome 119+),`hasCrossSiteAncestor` 為 Chrome 130+,`getPartitionKey()` 為 Chrome 132+。
- **[文件]** Cookie 物件含 `httpOnly`、`secure`、`sameSite`、`session`、`expirationDate`(工作階段 cookie 無此欄)、`hostOnly`、`storeId`、`partitionKey`。
- **[文件]** 無痕視窗使用獨立 cookie store;`getAllCookieStores()` 可列出。
- **[待驗證]** activeTab 是否讓 cookies API 取得當前分頁網域 cookie:activeTab 文件未提及 cookies API,不可假設。見待驗證清單 V1。
- **Plumbline 只讀取,不呼叫 `set` / `remove`。** 報告預設只顯示 cookie 名稱與屬性,值以遮罩呈現(見 threat-model)。

**設計結論**:預設模式以 content script 讀 `document.cookie` 取得非 HttpOnly 的第一方 cookie 名稱;完整清單(含 HttpOnly、第三方、分割 cookie)需使用者授予 `cookies` + 主機權限。

## 3. 在 content script 與主頁面環境觀察 DOM 與腳本

依據:[Content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)、[chrome.scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting)

- **[文件]** content script 在隔離世界(ISOLATED)執行:看不到頁面 JS 變數,但與頁面共享 DOM。
- **[文件]** `scripting.executeScript` 需 `"scripting"` + 主機權限,或以 activeTab 取得暫時主機權限;預設注入主框架,`allFrames` / `frameIds` 可指定框架(兩者不可同時使用);`files` 與 `func` 擇一;`args` 必須可 JSON 序列化;`world` 預設 `ISOLATED`,可設 `MAIN`(Chrome 95+)。
- **[文件]** MAIN world 與頁面 JS 共用執行環境,且套用頁面 CSP。**[推論]** 在 MAIN world 執行的程式碼可被頁面腳本偵測、竄改原型或偽造結果,不可信任其輸出。
- **[文件]** `registerContentScripts` 可設定 `world` 與 `runAt`(Chrome 102+);`document_idle` 為預設且建議值。
- **[文件]** 頁面與 content script 之間只能透過共享 DOM / `window.postMessage` 溝通,需檢查 `event.source`。
- **[文件]**([Stay secure](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure))content script 不免於攻擊;應假設來自 content script 的訊息可能被攻擊者偽造,且送往 content script 的資料可能外洩給網頁。

**觀察方式比較**

| 方式 | 世界 | 需要權限 | 能看到什麼 | 是否改變頁面 |
|---|---|---|---|---|
| 掃描 `document.scripts`、`[src]`、`<iframe>`、`<form action>`、inline handler | ISOLATED | activeTab + scripting | 當下 DOM 快照、inline script 原文、外部腳本 URL | 否 |
| `MutationObserver` | ISOLATED | 同上 | 注入後新增的節點(注入時間點之前的變更只能從快照推知) | 否 |
| `performance.getEntriesByType('resource')` | ISOLATED | 同上 | 已載入資源 URL(含第三方)、initiatorType | 否 **[待驗證]** 與頁面是否一致(V3)、緩衝區上限(V6) |
| 包裝頁面 API(如 `document.createElement`、`fetch`)攔截呼叫 | MAIN | 同上,且需在 document_start 註冊 | 動態行為 | **是**,會修改頁面執行環境,違反「只觀察」原則 |

**設計結論**:M2 只使用 ISOLATED world 的靜態快照 + MutationObserver + Performance API。**已定案(2026-12-06):不採用 MAIN world hook**,因為它會改變頁面行為且結果不可信。content script 也**不讀取任何表單欄位的值**(`input.value`、`textarea.value`、`select` 選取值、`contenteditable` 內容),只讀欄位類型、名稱屬性與表單目的地。

## 4. management

依據:[chrome.management](https://developer.chrome.com/docs/extensions/reference/api/management)、[Permissions list](https://developer.chrome.com/docs/extensions/reference/permissions-list)

- **[文件]** 需宣告 `"management"`;安裝警告文字為「Manage your apps, extensions, and themes」。
- **[文件]** `getPermissionWarningsByManifest()`、`uninstallSelf()`、`getSelf()` 不需 management 權限;**[推論]** 其餘方法(含 `getAll`、`getPermissionWarningsById`)需要。
- **[文件]** `getAll()` 回傳已安裝擴充、App 與主題的資訊;`getPermissionWarningsById(id)` 回傳該擴充的權限警告字串。
- **[文件]** ExtensionInfo 含 `permissions`(API 權限)、`hostPermissions`、`installType`(admin / development / normal / sideload / other)、`mayDisable`、`enabled`、`type`、`updateUrl`(選填)、`offlineEnabled`。
- **[文件]** 事件:onInstalled、onUninstalled、onEnabled、onDisabled。
- **[推論]** ExtensionInfo 不含 content_scripts 宣告、原始碼、網路行為,所以「疑似可疑行為」只能由中繼資料推得,報告必須標示「疑似」與信心等級。
- **[待驗證]** 元件擴充(component extension)與政策強制安裝擴充是否出現在 `getAll()`,文件未說明(V4)。
- **Plumbline 不呼叫 `setEnabled` / `uninstall`**,只讀取。

## 5. activeTab

依據:[The "activeTab" permission](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)、[Permission warning guidelines](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings)

- **[文件]** 使用者「invoke」擴充時(點擊 action、context menu、commands 快捷鍵、omnibox 建議)授予當前分頁暫時主機權限,並可讀取分頁 URL、標題、favicon。
- **[文件]** 搭配 `scripting` 可對該分頁 `executeScript` / `insertCSS`。
- **[文件]** 使用者離開該網站或關閉分頁時撤銷;`chrome://` 等受限頁面不授權。
- **[文件]** 安裝時無警告。

## 6. optional_host_permissions 與 permissions API

依據:[chrome.permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions)、[Declare permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)、[User controls for host permissions](https://developer.chrome.com/docs/extensions/mv2/runtime-host-permissions)

- **[文件]** 選用 API 權限放 `optional_permissions`,選用主機權限放 `optional_host_permissions`;可宣告 `"https://*/*"` 以便執行期請求任意 origin。
- **[文件]** 不能列為 optional 的權限:debugger、declarativeNetRequest、devtools、geolocation、mdns、proxy、tts、ttsEngine。`webRequest`、`cookies`、`management` 都可以是 optional。
- **[文件]** `permissions.request()` 必須在使用者手勢(如按鈕 click handler)內呼叫;`contains()`、`getAll()`、`remove()`;事件 onAdded / onRemoved。
- **[文件]** 移除後再次 `request()` 通常不會再跳提示,直接加回。**[推論]** 因此「用完即移除」主要是降低持有時間,不能當作每次都會取得使用者同意的保證,UI 要另外清楚告知。
- **[文件]** 新增會產生警告的權限時,擴充更新後會被停用直到使用者接受;`host_permissions` 與 `content_scripts.matches` 的變更也會觸發警告。
- **[文件]** Chrome 70 起使用者可限制擴充的網站存取(點擊時 / 特定網站 / 所有網站);該頁為 MV2 指南,**[待驗證]** MV3 行為以實測為準(V5)。程式一律以 `permissions.contains()` 檢查,不假設已授權。
- **[文件]**([What's new](https://developer.chrome.com/docs/extensions/whats-new))2025-01 新擴充選單與 `permissions.addHostAccessRequest()`;Chrome 148 起所有 API 可用 `browser` 命名空間。

## 7. 其他與架構相關的事實

- **[文件]** MV3 所有可執行程式碼必須包在擴充套件內,不可用 fetch 取得後執行([Migrate to a service worker](https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers))。
- **[文件]** 擴充頁面 CSP 範例 `script-src 'self'; object-src 'self'`,需 wasm 時加 `'wasm-unsafe-eval'`([Stay secure](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure))。
- **[文件]** 避免 `innerHTML` / `document.write`,改建 DOM 節點並用 `innerText`;`web_accessible_resources` 會讓擴充可被網站偵測,應最小化;`runtime.onMessage` 也要檢查 MessageSender。
- **[文件]** Chrome 139 起官方品牌版移除 `--disable-extensions-except` 等旗標([What's new](https://developer.chrome.com/docs/extensions/whats-new))。**已定案**:E2E 使用 Playwright + Chromium 或 Chrome for Testing,CI 固定瀏覽器版本。
- **[文件]** 未封裝擴充的權限警告,需在 chrome://extensions 以「封裝擴充功能」產生 .crx 後拖入安裝才會顯示([Permission warning guidelines](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings))。

## 待驗證清單(彙整)

每個項目實測後,把結果(Chrome 版本、日期、測試方法、結論)寫回本節的「結果」欄,並同步更新受影響的文件。

| # | 待驗證事項 | 驗證里程碑 | 判定標準 | 結果對設計的影響 | 結果 |
|---|---|---|---|---|---|
| V1 | 只有 activeTab 時,`chrome.cookies.getAll({url})` 能否取得當前分頁網域的 cookie | M4(加入 `cookies` 選用權限時;M2 沒有此權限,無法測) | 授予 `cookies` 但不授予主機權限,點擊圖示後呼叫 `getAll({url: 分頁 URL})`:回傳含 fixture 設定的 HttpOnly cookie 即為「可」;回傳空陣列或錯誤即為「否」 | 可:進階 Cookie 清單可以只請求 `cookies`,不必要求主機萬用字元。否:維持需主機權限,permissions.md 照現況 | 未測 |
| V2 | 其他擴充發往一般網站的請求,webRequest 是否可見 | M4 | 安裝一個會 `fetch` fixture 伺服器的測試擴充;Plumbline 監聽器收到該請求(`initiator` 為 `chrome-extension://…`)即為「可見」 | 可見:報告可標示「由擴充發出」的請求並連到擴充稽核。不可見:在「掃描範圍與限制」註明看不到其他擴充的請求 | 未測 |
| V3 | ISOLATED world 的 `performance.getEntriesByType('resource')` 是否與頁面主世界一致,跨網域 iframe 內的資源是否列出 | M2 | fixture 頁載入 N 個已知資源(含跨網域 iframe 內的資源),比對 ISOLATED 與頁面自己記錄的清單:主框架資源完全一致即「一致」;另記錄 iframe 內資源是否出現在父框架清單 | 一致:可作為受限模式的第三方清單來源。不一致:受限模式只用 DOM 屬性,並在報告註明 | 未測 |
| V4 | `management.getAll()` 是否包含元件擴充與政策安裝擴充 | M5 | 比對 `getAll()` 結果與 chrome://extensions、chrome://system 的擴充清單;政策安裝以 `installType: "admin"` 的測試環境確認(若無環境則標示「無法驗證」) | 不包含:報告註明稽核不涵蓋內建元件擴充 | 未測 |
| V5 | MV3 下使用者在擴充選單限制網站存取時,`optional_host_permissions` 與 activeTab 的互動 | M4 | 授予萬用主機權限後,在擴充選單把存取改為「點擊時」;`permissions.contains()` 與 webRequest 實際可見範圍一致即為「可依賴 contains()」 | 不一致:改以實際收到的事件判斷觀察範圍,並在報告揭露 | 未測 |
| V6 | Resource Timing 緩衝區上限(預設筆數)與超過時是否截斷 | M2 | fixture 頁載入超過預設上限的資源(規格預設建議 250 筆,以 Chrome 實測為準):`getEntriesByType('resource').length` 停在上限即為「會截斷」;同時確認 ISOLATED world 能否收到 `resourcetimingbufferfull` 事件、頁面呼叫 `clearResourceTimings()` 或 `setResourceTimingBufferSize()` 對結果的影響。Plumbline 自己不呼叫這些方法(會改變頁面狀態) | 會截斷:受限模式的第三方清單可能不完整,報告的「掃描範圍與限制」必須寫出「資源紀錄達到上限 N 筆,之後載入的資源未列入」;筆數等於上限時顯示警示 | 未測 |
| V7 | activeTab 的注入是否涵蓋子框架與跨網域 iframe | M2 | fixture 頁含同源 iframe、跨網域 iframe、巢狀 iframe、`about:blank` / `srcdoc` iframe;分別以 `allFrames: true` 與指定 `frameIds` 呼叫 `executeScript`,記錄每個框架是注入成功、被略過,還是回傳錯誤 | 涵蓋跨網域:受限模式可掃描 iframe 內容。不涵蓋:只掃主框架與可注入的框架,iframe 僅列出 `src`,並在報告列出「未掃描的框架」清單 | 未測 |
| V8 | 擴充頁面 CSP 中 `frame-ancestors`、`require-trusted-types-for 'script'`、`default-src 'self'` 的實際效果 | M1 | 分別加入各指令後載入擴充:manifest 是否被接受、popup 與 report 頁是否正常、違規時 DevTools 是否回報;`require-trusted-types-for` 下刻意指派 `innerHTML` 字串應拋出 TypeError | 有效:寫入 manifest 並在 threat-model R1 標為已落地。被拒絕或無效:移除該指令,改以 lint 規則與測試防護,並記錄原因 | **已測,見下方「V8 實測結果」** |
| V9 | `externally_connectable` 設為空清單是否能封閉外部訊息 | M1 | 從另一個測試擴充與一般網頁呼叫 `runtime.sendMessage(PlumblineId, …)`:均失敗即為「已封閉」 | 無效:改為不宣告該鍵,並確認預設行為(其他擴充可傳訊)下不註冊任何 external 監聽器 | **已測,見下方「V9 實測結果」** |
| V10 | 擴充頁面以 `<a download>` + Blob 匯出檔案是否可行(不申請 `downloads`) | M3 | report 頁點擊匯出後,檔案以指定檔名存到下載資料夾 | 不可行:與你討論是否加入 `downloads` 選用權限 | 未測 |

### V8 實測結果:擴充頁面 CSP(2026-12-06)

- **環境**:Chromium 158.0.8127.88(Playwright 內建,headless,Linux),以 `--load-extension` 載入 `dist/` 的變體;popup 頁面以分頁方式開啟(`chrome-extension://<id>/ui/popup/index.html`)。**尚未在正式版 Chrome 與實際點擊工具列的 popup 中確認**,列為階段 1 的手動驗證項目。
- **方法**:每個變體只改 manifest 的 `content_security_policy.extension_pages`,載入後確認 popup 是否顯示「Plumbline 已啟動」,再從頁面內嘗試各種違規操作。

| 變體 | manifest 是否被接受 | popup 是否正常 | 觀察到的效果 |
|---|---|---|---|
| 不設定 CSP(Chrome 預設) | 是 | 是 | inline script 被擋、字串 `setTimeout` 被擋。**對外 `fetch` 沒有被 CSP 擋下**:請求已送出,只是回應被 CORS 拒絕。對外圖片也沒有被 CSP 擋下 |
| `default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; connect-src 'self'` | 是 | 是 | 對外 `fetch` 被 `connect-src` 擋下(主控台:Refused to connect);對外圖片被 `default-src` 擋下;inline script 與字串 `setTimeout` 被擋 |
| 上列加 `frame-ancestors 'none'` | 是 | 是 | **看不出差異**。一般網頁嵌入擴充頁面的 iframe 本來就會被擋,因為 Plumbline 沒有宣告 `web_accessible_resources` |
| 上列加 `require-trusted-types-for 'script'` | 是 | 是 | 指派字串給 `innerHTML` 拋出 `TypeError`;建立 `<script>` 並設定 `textContent` 也拋出 `TypeError`;字串 `setTimeout` 拋出 `TypeError` |
| 再加 `trusted-types 'none'` | 是 | 是 | 同上,且頁面無法建立任何 Trusted Types policy 來繞過 |

**結論與定案**

1. `default-src 'self'` 與 `connect-src 'self'` **有實際效果**:Chrome 預設的擴充頁面 CSP 不會阻止對外連線,加上後才會擋下。保留。
2. `require-trusted-types-for 'script'; trusted-types 'none'` **有效且不影響現有頁面**(頁面只用 `textContent`)。寫入 manifest,作為 lint 規則之外的第二道防線(threat-model R1)。
3. `frame-ancestors` **不寫入**:被接受但觀察不到效果,防護已由「不宣告 `web_accessible_resources`」提供,而 `check:manifest` 會禁止該鍵。
4. 定案的 CSP:`default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; connect-src 'self'; require-trusted-types-for 'script'; trusted-types 'none'`。`npm run check:manifest` 會檢查這些指令都存在。
5. 限制:以上探測是透過自動化工具在頁面內執行程式碼完成的,`eval()` 本身無法用這種方式可靠測試(工具會繞過 CSP),所以改測字串 `setTimeout`。

### V9 實測結果:`externally_connectable`(2026-12-06)

- **環境**:同 V8。另外載入一個測試用擴充,由它的 service worker 呼叫 `chrome.runtime.sendMessage(<Plumbline id>, …)`;並從一般網頁(`http://127.0.0.1`)檢查 `chrome.runtime.sendMessage` 是否存在。
- 為了分辨效果,另外做了「刻意在 Plumbline 加上 `onMessageExternal` 監聽器」的變體(只用於測試,不在產品中)。

| 變體 | 其他擴充傳訊結果 | 一般網頁 |
|---|---|---|
| 不宣告該鍵,沒有 external 監聽器(原草案) | 失敗:Receiving end does not exist | 沒有 `chrome.runtime.sendMessage` |
| 不宣告該鍵,**有** external 監聽器 | **成功收到回應**(Chrome 預設允許其他擴充傳訊) | 沒有 `chrome.runtime.sendMessage` |
| `{ "ids": [], "matches": [] }`,有 external 監聽器 | 失敗:Receiving end does not exist | 沒有 `chrome.runtime.sendMessage` |
| `{ "ids": [] }`,有 external 監聽器 | 失敗:Receiving end does not exist | 沒有 `chrome.runtime.sendMessage` |
| `{ "ids": [""] }` | 擴充無法載入 | 不適用 |

**結論與定案**

1. 空的 `ids` 清單**有效**:即使日後不小心加了 external 監聽器,其他擴充也無法傳訊進來。
2. manifest 採用 `"externally_connectable": { "ids": [] }`;不寫 `matches`,所以任何網頁都不能連線。`check:manifest` 會檢查它必須完全等於這個值。
3. 另外以 ESLint 禁止使用 `onMessageExternal` 與 `onConnectExternal`(threat-model C5),兩道防線並存。

### 階段 1 順帶確認的行為(同一環境)

- 在測試變體中暫時加入 `http://127.0.0.1/*` 主機權限後,「測試此頁連線」的流程成立:service worker 注入 `content.js`,內容腳本回報,頁面 DOM 沒有變化。**activeTab 由實際點擊工具列授權的流程無法在自動化環境中觸發,需手動驗證。**
- 對擴充自己的頁面注入會失敗,popup 顯示「無法在此頁執行」。
- 內容腳本送出的 `popup/ping` 指令被 service worker 忽略(只接受來自擴充頁面的指令)。
- Chrome 語系為 `zh-TW` 時顯示繁體中文,`en-US` 時顯示英文。
