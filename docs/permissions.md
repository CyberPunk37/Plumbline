# Plumbline 權限說明

> 版本:階段 1(2026-12-06)。`manifest.json` 的權限由 CI 檢查:出現本文件未記載或未被允許的權限時,CI 會失敗(見「自動檢查」)。
> API 依據見 [chrome-api-notes.md](./chrome-api-notes.md)。

## 原則

1. 預設只用 `activeTab`,由使用者點擊工具列按鈕觸發掃描。
2. 會產生安裝警告或能讀取大量資料的權限,一律放 `optional_permissions` / `optional_host_permissions`,在使用者按下功能按鈕時才請求(`permissions.request()` 必須在使用者手勢內呼叫)。
3. 不為未來功能預先申請。
4. 用完即可撤銷:進階掃描完成後預設呼叫 `permissions.remove()`。注意官方文件說明再次請求「通常不會再提示」,所以 UI 自己要在每次使用前說明。

## 總表

| 權限 | 類型 | 安裝警告 | 何時取得 | 用途 | 引入里程碑 |
|---|---|---|---|---|---|
| `activeTab` | 必要 | 無 | 使用者點擊工具列按鈕 | 取得當前分頁 URL 與暫時主機權限,讓 `scripting` 能注入掃描腳本 | M1 |
| `scripting` | 必要 | 無 | 安裝時 | 對當前分頁 `executeScript` 注入 content script | M1 |
| `storage` | 必要 | 無 | 安裝時 | `storage.session` 暫存掃描結果、`storage.local` 存使用者設定 | M1 |
| `webRequest` | 選用(M4 才加入 manifest) | 無 | 使用者在 popup / report 按「進階網路觀察」 | 非阻斷觀察請求(onBeforeRequest、onResponseStarted、onCompleted、onErrorOccurred) | M4 |
| `cookies` | 選用(M4 才加入 manifest) | 無(但需搭配主機權限才有作用) | 同上,或按「完整 Cookie 清單」 | 讀取含 HttpOnly、第三方、分割 cookie 的清單與屬性 | M4 |
| `https://*/*`、`http://*/*` | 選用主機權限 | 請求時顯示,安裝時無 | 同上 | 讓 webRequest 看見第三方子資源(需同時擁有請求 URL 與 initiator 權限)、讓 cookies API 讀第三方 cookie | M4 |
| `management` | 選用 | 請求時顯示「Manage your apps, extensions, and themes」,安裝時無 | 使用者按「稽核已安裝擴充」 | `getAll()`、`getPermissionWarningsById()` 盤點擴充與權限 | M5 |

**明確不申請**:`tabs`(activeTab 已提供當前分頁 URL)、`webNavigation`、`declarativeNetRequest`(禁止攔截)、`webRequestBlocking`(MV3 只給政策安裝)、`<all_urls>` 作為必要權限、`unlimitedStorage`、`debugger`、`downloads`(匯出以 `<a download>` + Blob 完成,**[待驗證]** chrome-api-notes V10)、`web_accessible_resources`(會讓網站偵測到擴充)。

## 逐項說明

### activeTab(必要)
- **用途**:使用者點擊 Plumbline 圖示時,取得該分頁的暫時主機權限,用來注入掃描腳本並讀取 URL。
- **何時請求**:安裝時宣告,無警告;實際授權發生在每次點擊。
- **為何不能更小**:這已經是讀取網頁內容的最小權限。沒有它就必須申請主機權限。
- **限制**:離開該網站或關閉分頁即撤銷;`chrome://` 等頁面不授權。activeTab 下 webRequest 只能看到主框架同源請求。

### scripting(必要)
- **用途**:`chrome.scripting.executeScript` 在 ISOLATED world 注入 content script,掃描 DOM 與腳本。
- **何時請求**:安裝時,無警告。單獨存在時沒有任何主機存取能力,必須搭配 activeTab 或主機權限。
- **為何不能更小**:替代方案是在 manifest 宣告 `content_scripts`,但那需要靜態 `matches` 主機權限,會在每個網站自動執行,權限更大。
- **不使用**:MAIN world 注入(已定案不採用,會修改頁面執行環境)、`registerContentScripts`(會持續自動注入)。
- **待驗證**:activeTab 注入是否涵蓋子框架與跨網域 iframe(chrome-api-notes V7)。

### storage(必要)
- **用途**:`storage.session` 保存單次掃描的暫存資料(SW 可能被終止,不能只放記憶體);`storage.local` 只存設定與使用者明確要求保存的報告。
- **何時請求**:安裝時,無警告。
- **為何不能更小**:MV3 service worker 會因閒置被終止,全域變數會遺失,官方建議以 storage 為準。

### webRequest(選用)
- **用途**:觀察頁面載入過程的所有請求,列出第三方網域、請求類型、狀態碼、Set-Cookie 是否存在、資料是否疑似經 URL 參數外送。只用非阻斷監聽,不使用 `blocking`、不修改請求。
- **何時請求**:使用者在 UI 按下「進階網路觀察」時,與主機權限一起請求;授權後由使用者按「重新載入並觀察」。
- **為何不能更小**:Performance Resource Timing 只能看到成功載入的資源 URL,看不到被重新導向的目的地、失敗請求、回應標頭;webRequest 是唯一非阻斷的官方觀察介面。
- **注意**:`extraHeaders` 會影響效能,只在需要讀 Set-Cookie 時、且只對完整觀察模式啟用。

### cookies(選用)
- **用途**:讀取 cookie 清單與屬性(HttpOnly、Secure、SameSite、到期、分割 key)。只呼叫 `getAll` / `getAllCookieStores`,**不呼叫 `set` / `remove`**。
- **何時請求**:完整觀察模式。受限模式改用 content script 讀 `document.cookie`(只看得到非 HttpOnly 第一方 cookie)。
- **為何不能更小**:`getAll` 只回傳擁有主機權限的網域;沒有替代 API 能讀 HttpOnly cookie。
- **待驗證**:activeTab 是否足以讓 cookies API 讀當前網域(chrome-api-notes V1,M4 實測)。若可以,Cookie 清單可以只請求 `cookies` 而不需主機萬用字元,屆時更新本文件。

### optional_host_permissions:`https://*/*`、`http://*/*`(選用)
- **用途**:webRequest 觀察第三方子資源時需要「請求 URL 與 initiator」兩者的主機權限;cookies API 讀第三方 cookie 也需要。
- **何時請求**:與 webRequest 同時請求。UI 先嘗試只請求「當前網站 origin」,但第三方網域事先未知,所以完整觀察需要萬用字元。
- **為何不能更小**:第三方網域在載入前無法預知;逐一請求會讓使用者一次掃描面對數十個提示。替代做法是只授予當前 origin,接受只能看到同源請求的限制,UI 會提供此選項。
- **撤銷**:掃描完成後預設 `permissions.remove({ origins: [...] })`;設定中可改為保留。
- **`http://`**:是否需要待確認。若只觀察 HTTPS 已足夠,M4 可移除 `http://*/*` 以縮小範圍。

### management(選用)
- **用途**:擴充稽核。`getAll()` 取得已安裝擴充的 ID、名稱、版本、`permissions`、`hostPermissions`、`installType`、`updateUrl`、`enabled`;`getPermissionWarningsById()` 取得 Chrome 顯示給使用者的權限警告文字。**不呼叫 `setEnabled` / `uninstall`**。
- **何時請求**:使用者按「稽核已安裝擴充」。
- **為何不能更小**:沒有其他 API 能列出其他擴充與權限;`getSelf` / `getPermissionWarningsByManifest` 不需權限但無法列舉他人。
- **警告**:Chrome 會顯示「Manage your apps, extensions, and themes」。UI 需說明 Plumbline 只讀不改。

## manifest(M1 定案)

實際檔案是 `public/manifest.json`,以下為與權限和安全相關的部分:

```json
{
  "manifest_version": 3,
  "minimum_chrome_version": "120",
  "default_locale": "zh_TW",
  "permissions": ["activeTab", "scripting", "storage"],
  "externally_connectable": { "ids": [] },
  "content_security_policy": {
    "extension_pages": "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; connect-src 'self'; require-trusted-types-for 'script'; trusted-types 'none'"
  }
}
```

- **已定案(2026-12-06)**:M1 只放必要權限,不宣告任何 `optional_*` 鍵。`webRequest`、`cookies` 與主機萬用字元在 M4 加入,`management` 在 M5 加入,以 CLAUDE.md「不得為未來功能預先申請權限」為準。
- CSP 與 `externally_connectable` 的內容依 M1 實測結果定案,細節見 chrome-api-notes 的「V8 實測結果」與「V9 實測結果」。`frame-ancestors` 經實測看不出效果,沒有寫入。
- 不宣告 `content_scripts`、`web_accessible_resources`、`host_permissions`、`update_url`。

### 自動檢查

`npm run check:manifest`(CI 會執行)在以下情況失敗:

- `permissions` 不等於 `activeTab`、`scripting`、`storage`,或出現任何 optional / host 權限。
- 權限沒有記載在本文件。
- 出現 `content_scripts`、`web_accessible_resources`、`declarative_net_request`、`update_url`、`sandbox`。
- CSP 缺少上列任一指令,或含有 `unsafe-eval`、`unsafe-inline`、遠端來源。
- `externally_connectable` 不等於 `{ "ids": [] }`。
- `package.json` 出現 runtime 相依套件。

新增權限的流程:先在本文件說明用途與理由,再於同一個 PR 更新 `scripts/check-manifest.mjs` 的允許清單與 manifest。

## 手動驗證權限警告的方法

官方文件說明,未封裝擴充要看到安裝警告,需在 chrome://extensions(開發者模式)按「封裝擴充功能」產生 `.crx`,再拖入 chrome://extensions 安裝,Chrome 才會顯示警告對話框。每個新增權限的里程碑都要做一次,並把截圖或文字記錄到 PR。
