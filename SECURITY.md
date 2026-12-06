# 安全政策 / Security Policy

## 回報漏洞

請**不要**用公開 issue 回報安全性漏洞。

請使用 GitHub 的私下漏洞回報功能:
<https://github.com/CyberPunk37/Plumbline/security/advisories/new>

回報時請盡量提供:

- 受影響的版本或 commit
- 重現步驟或概念驗證(請使用無害的樣本與保留網域,例如 `example.com`、`.invalid`)
- 你評估的影響範圍

請不要在回報中附上他人的個人資料或真實的憑證。

## 我們特別關心的問題

Plumbline 會讀取不受信任的網頁內容並產生報告,以下類型的問題優先處理(詳見 [docs/threat-model.md](docs/threat-model.md)):

- 網頁內容能在 Plumbline 的擴充功能頁面中執行程式碼,或注入報告與匯出檔
- 網頁或其他擴充功能能偽造訊息,讓 Plumbline 執行非使用者要求的動作
- Plumbline 送出任何網路請求,或把瀏覽資料帶離本機
- Plumbline 修改、攔截請求、頁面、cookie 或其他擴充功能
- 規則或建置流程可被竄改
- 報告洩漏未遮罩的敏感資料

## 支援的版本

專案仍在早期開發階段,只有 `main` 分支的最新版本會收到安全性修正。

## Reporting a vulnerability (English)

Please do not open a public issue. Use GitHub private vulnerability reporting:
<https://github.com/CyberPunk37/Plumbline/security/advisories/new>. Include the affected
version, reproduction steps using harmless samples and reserved domains, and your assessment of
the impact. Only the latest `main` receives security fixes at this stage.
