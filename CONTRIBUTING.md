# 貢獻指南

感謝你想協助 Plumbline。參與前請先閱讀 [行為準則](CODE_OF_CONDUCT.md)。

- 回報錯誤、誤報或漏報:請開 issue,並先移除網址、cookie、token 等個人資料。
- 回報安全性漏洞:請依 [SECURITY.md](SECURITY.md) 私下回報,不要開公開 issue。
- 新功能或新規則:請**先開 issue 討論**,取得回饋後再開始實作。

## 不可違反的原則

不符合以下任何一項的 PR 不會被合併:

1. 所有分析只在本機執行。不加入遙測、分析服務、遠端程式碼載入,也不上傳任何瀏覽資料。
2. 只觀察,不攔截、不修改任何請求或頁面。不使用 `declarativeNetRequest`。
3. 權限最小化。新增權限必須先更新 [docs/permissions.md](docs/permissions.md),說明用途、何時請求、為何不能更小。不為「未來功能」預先申請權限。
4. 不宣稱「保證安全」。報告只描述可觀察的證據,推測性結論標示「疑似」並附信心等級。
5. 不混淆程式碼,不使用 `eval`、`new Function`,不載入遠端腳本。
6. 不讀取任何表單欄位的值;所有證據在收集端遮罩後才能離開。
7. 不複製其他專案的程式碼。若確實需要引用第三方程式碼或資料,請先在 issue 提出,並在 `THIRD_PARTY_NOTICES.md` 註明來源與授權。

這些原則大多由 ESLint 規則與 `npm run check:*` 腳本自動檢查。請不要為了通過檢查而停用規則。

## 開發流程

```bash
npm ci
npm run check   # lint、typecheck、test、manifest、SPDX、build、dist
```

載入擴充功能的步驟見 [README](README.md#安裝開發者模式)。

- **提交訊息**:使用 [Conventional Commits](https://www.conventionalcommits.org/)(例如 `feat: …`、`fix: …`、`docs: …`),小步提交。
- **授權檔頭**:每個新的原始碼檔案開頭加上 `SPDX-License-Identifier: GPL-3.0-or-later`。提交貢獻即表示你同意以 GPL-3.0-or-later 授權你的貢獻。
- **介面文字**:所有 UI 字串放在 `public/_locales/zh_TW/messages.json` 與 `public/_locales/en/messages.json`,兩邊的鍵必須一致;程式碼中不得寫死。
- **瀏覽器 API**:只能透過 `src/shared/browser/` 的抽象層呼叫,方便日後移植到其他瀏覽器。
- **渲染**:只用 DOM API 與 `textContent`,不使用 `innerHTML` 等會解析 HTML 的介面。
- **AI 產生的程式碼**:可以使用,但你必須完全理解、審查並測試過才能提交。

## 新增或修改偵測規則

1. 規則放在 `src/rules/`,必須通過 schema 驗證。
2. 每條規則附測試 fixture:一個會觸發的樣本,以及一個不應觸發的乾淨對照。
3. fixture 一律是**無害的惰性樣本**:只包含足以觸發規則的字串或結構,不含可運作的惡意程式碼;只使用保留網域(`.invalid`、`.test`、`example.com`);不含真實的金鑰、token 或個資。
4. 在 [docs/rules-guide.md](docs/rules-guide.md) 說明規則偵測什麼、嚴重度與信心等級的依據、已知的誤報情況。
5. 確認「把規則改壞或移除後,測試會失敗」。

## 修改介面時請確認

- 可以只用鍵盤操作,焦點順序合理。
- 深色模式下可閱讀。
- 繁體中文與英文都完整顯示,沒有被截斷。

## PR

請依 PR 範本填寫,並列出審查者需要在 Chrome 手動驗證的步驟。
