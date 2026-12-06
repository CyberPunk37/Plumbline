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
| 看不到的請求 | **[文件]** 只回報擴充有權限的請求;其他擴充的 `chrome-extension://` URL、部分瀏覽器核心敏感請求、`chrome://` 不在可觀察範圍。**[待驗證]** 其他擴充發往一般網站的請求是否可見,文件未明說,M4 需實測。 |
| activeTab 搭配 | **[文件]**([activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab))activeTab 允許以 webRequest 觀察「該分頁對主框架 origin 的請求」。**[推論]** 第三方子資源需要第三方主機權限,因此只有 activeTab 時看不到完整第三方清單。 |
| Service worker | **[文件]**([Migrate to a service worker](https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers))監聽器必須在頂層同步註冊,不可在 promise 或回呼中註冊;SW 閒置會被終止,全域變數會遺失,狀態需存到 storage。 |

**設計結論**
- 預設(只有 activeTab)模式:網路觀察只涵蓋主框架同源請求;第三方網域清單改由 content script 從 DOM 屬性與 Performance Resource Timing 取得(見第 3 節)。
- 進階模式:使用者主動授予 `webRequest` 與 `optional_host_permissions` 後,才在 SW 頂層註冊監聽器。**[推論]** 監聽器只能看到授權之後發生的請求,要完整觀察頁面載入需由使用者按「重新載入並觀察」。重新載入是使用者觸發的導覽,不修改任何請求。
- 觀察資料寫入 `chrome.storage.session`(依 tabId / documentId 分桶),避免 SW 終止後遺失。

## 2. cookies

依據:[chrome.cookies](https://developer.chrome.com/docs/extensions/reference/api/cookies)

- **[文件]** 需宣告 `"cookies"` 並具備各 cookie 網域的主機權限;`getAll()`「only retrieves cookies for domains that the extension has host permissions to」。
- **[文件]** 預設只操作未分割(unpartitioned)cookie;讀取 CHIPS 分割 cookie 需指定 `partitionKey`(Chrome 119+),`hasCrossSiteAncestor` 為 Chrome 130+,`getPartitionKey()` 為 Chrome 132+。
- **[文件]** Cookie 物件含 `httpOnly`、`secure`、`sameSite`、`session`、`expirationDate`(工作階段 cookie 無此欄)、`hostOnly`、`storeId`、`partitionKey`。
- **[文件]** 無痕視窗使用獨立 cookie store;`getAllCookieStores()` 可列出。
- **[待驗證]** activeTab 是否讓 cookies API 取得當前分頁網域 cookie:activeTab 文件未提及 cookies API,不可假設。M2 實測後記錄於 docs/permissions.md。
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
| `performance.getEntriesByType('resource')` | ISOLATED | 同上 | 已載入資源 URL(含第三方)、initiatorType | 否 **[待驗證]** ISOLATED 世界取得的 Performance timeline 是否與頁面一致,M2 實測 |
| 包裝頁面 API(如 `document.createElement`、`fetch`)攔截呼叫 | MAIN | 同上,且需在 document_start 註冊 | 動態行為 | **是**,會修改頁面執行環境,違反「只觀察」原則 |

**設計結論**:M2 只使用 ISOLATED world 的靜態快照 + MutationObserver + Performance API。MAIN world hook 會改變頁面行為且結果不可信,列為**需要你決定**的事項,預設不採用。

## 4. management

依據:[chrome.management](https://developer.chrome.com/docs/extensions/reference/api/management)、[Permissions list](https://developer.chrome.com/docs/extensions/reference/permissions-list)

- **[文件]** 需宣告 `"management"`;安裝警告文字為「Manage your apps, extensions, and themes」。
- **[文件]** `getPermissionWarningsByManifest()`、`uninstallSelf()`、`getSelf()` 不需 management 權限;**[推論]** 其餘方法(含 `getAll`、`getPermissionWarningsById`)需要。
- **[文件]** `getAll()` 回傳已安裝擴充、App 與主題的資訊;`getPermissionWarningsById(id)` 回傳該擴充的權限警告字串。
- **[文件]** ExtensionInfo 含 `permissions`(API 權限)、`hostPermissions`、`installType`(admin / development / normal / sideload / other)、`mayDisable`、`enabled`、`type`、`updateUrl`(選填)、`offlineEnabled`。
- **[文件]** 事件:onInstalled、onUninstalled、onEnabled、onDisabled。
- **[推論]** ExtensionInfo 不含 content_scripts 宣告、原始碼、網路行為,所以「疑似可疑行為」只能由中繼資料推得,報告必須標示「疑似」與信心等級。
- **[待驗證]** 元件擴充(component extension)與政策強制安裝擴充是否出現在 `getAll()`,文件未說明。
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
- **[文件]** Chrome 70 起使用者可限制擴充的網站存取(點擊時 / 特定網站 / 所有網站);該頁為 MV2 指南,**[待驗證]** MV3 行為以實測為準。程式一律以 `permissions.contains()` 檢查,不假設已授權。
- **[文件]**([What's new](https://developer.chrome.com/docs/extensions/whats-new))2025-01 新擴充選單與 `permissions.addHostAccessRequest()`;Chrome 148 起所有 API 可用 `browser` 命名空間。

## 7. 其他與架構相關的事實

- **[文件]** MV3 所有可執行程式碼必須包在擴充套件內,不可用 fetch 取得後執行([Migrate to a service worker](https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers))。
- **[文件]** 擴充頁面 CSP 範例 `script-src 'self'; object-src 'self'`,需 wasm 時加 `'wasm-unsafe-eval'`([Stay secure](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure))。
- **[文件]** 避免 `innerHTML` / `document.write`,改建 DOM 節點並用 `innerText`;`web_accessible_resources` 會讓擴充可被網站偵測,應最小化;`runtime.onMessage` 也要檢查 MessageSender。
- **[文件]** Chrome 139 起官方品牌版移除 `--disable-extensions-except` 等旗標([What's new](https://developer.chrome.com/docs/extensions/whats-new))。**[推論]** E2E 測試需使用 Chromium 或 Chrome for Testing。
- **[文件]** 未封裝擴充的權限警告,需在 chrome://extensions 以「封裝擴充功能」產生 .crx 後拖入安裝才會顯示([Permission warning guidelines](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings))。

## 待驗證清單(彙整)

1. activeTab 是否讓 `chrome.cookies.getAll({url})` 取得當前分頁 cookie。
2. 其他擴充發往一般網站的請求是否對 webRequest 可見。
3. ISOLATED world 的 `performance.getEntriesByType('resource')` 結果是否與頁面一致(含跨域 iframe 限制)。
4. `management.getAll()` 是否包含元件擴充與政策安裝擴充。
5. MV3 下使用者在擴充選單限制網站存取時,`optional_host_permissions` 與 activeTab 的互動。
