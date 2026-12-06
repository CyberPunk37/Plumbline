# Plumbline 專案規範

## 專案定位
Plumbline 是開源 Chrome 擴充(Manifest V3),功能為:
1. 網站掃描:檢查頁面是否含有害語法、第三方網域與 Cookie 清單。
2. 擴充稽核:盤點已安裝擴充的權限與疑似可疑行為。
3. 以證據為基礎的報告:每個發現包含嚴重度、位置、證據、外流資訊、風險說明、建議處置、信心等級。

## 不可違反的原則
- 所有分析只在本機執行。禁止任何遙測、分析服務、遠端程式碼載入或上傳瀏覽資料。
- 只觀察,不攔截、不修改任何請求或頁面。不使用 declarativeNetRequest 阻擋。
- 權限最小化。預設使用 activeTab 與使用者點擊觸發。廣泛主機權限只放在 optional_host_permissions,由使用者主動開啟。不得為「未來功能」預先申請權限。
- 不宣稱「保證安全」。報告只描述可觀察的證據,推測性結論必須標示「疑似」並附信心等級。
- 不複製 Privacy Badger(GPL-3.0-or-later)的原始碼。只參考其架構與工作流程概念;若需要引用任何程式碼,先停下來詢問我。
- 不混淆程式碼、不使用 eval 與 new Function、不載入遠端腳本。

## 技術棧
TypeScript(strict)、Manifest V3、Vite、Vitest、ESLint、Prettier。UI 先用原生 TS 加輕量元件,不引入大型框架。

## 目錄結構
src/background/   service worker:網路觀察、擴充稽核、訊息路由
src/content/      content script:DOM 與腳本掃描
src/rules/        偵測規則(JSON 加 schema),與程式碼分離
src/report/       報告模型、渲染、Markdown/JSON 匯出
src/ui/           popup 與 report 頁面
src/shared/       型別、常數、工具
tests/            單元測試與 fixtures(含惡意範例頁)
docs/             threat-model.md、permissions.md、rules-guide.md、privacy.md
scripts/          建置與發布腳本

## 報告資料模型(所有模組共用)
Finding = {
  id, module('site'|'extension'), severity('high'|'medium'|'low'|'info'),
  confidence('confirmed'|'likely'|'suspected'),
  location(url|scriptSrc|extensionId), evidence(string[]),
  dataExposed(string[]), riskExplanation, recommendation, ruleId
}

## 開發流程
- 小步提交,Conventional Commits。每個階段完成後執行 lint、typecheck、test,全部通過才進入下一階段。
- 新增規則必須附測試 fixture 與說明文件。
- 每個階段結束時更新 docs 與 README,並列出我需要手動驗證的項目。
- 遇到不確定的 Chrome API 行為時,先查官方文件並回報,不要猜測。

## 目前範圍
只支援 Chrome(開發者模式載入未封裝項目)。Web Store 上架、Firefox 與 Edge 版本留待功能驗證後再處理,但程式架構要保持瀏覽器 API 的抽象層,方便日後移植。
