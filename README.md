# Plumbline

Plumbline 是開源的 Chrome 擴充功能(Manifest V3)。按一下,就在你的電腦上檢查「這個網站和已安裝的擴充功能存取了哪些資料、資料送往何處」,並以證據為基礎產生報告。

> **目前狀態:階段 1(專案骨架)。** 擴充功能可以載入並確認運作,但**尚未提供掃描、報告與擴充稽核功能**。進度與規劃見 [docs/implementation-plan.md](docs/implementation-plan.md)。

## 原則

- **只在本機執行。** 沒有遙測、沒有分析服務、不上傳瀏覽資料、不載入遠端程式碼。
- **只觀察。** 不攔截、不修改任何請求、頁面、cookie 或其他擴充功能。
- **權限最小化。** 目前只申請 `activeTab`、`scripting`、`storage`,安裝時不會出現權限警告。每個權限的理由見 [docs/permissions.md](docs/permissions.md)。
- **不宣稱「保證安全」。** 報告只描述掃描當下可觀察的證據;推測性的結論會標示「疑似」並附信心等級。沒有發現不代表安全。

## 規劃中的功能

1. **網站掃描**:檢查頁面的可疑語法、第三方網域與 cookie 清單。
2. **擴充稽核**:盤點已安裝擴充功能的權限與疑似可疑的行為。
3. **報告**:每個發現包含嚴重度、位置、證據、可能外流的資訊、風險說明、建議處置與信心等級,可匯出 Markdown 與 JSON。

## 安裝(開發者模式)

目前只支援 Chrome 120 以上的桌面版,以「載入未封裝項目」安裝。

需求:Node.js 22 以上、npm。

```bash
git clone https://github.com/CyberPunk37/Plumbline.git
cd Plumbline
npm ci
npm run build
```

然後在 Chrome:

1. 開啟 `chrome://extensions`。
2. 打開右上角的「開發人員模式」。
3. 按「載入未封裝項目」,選擇專案裡的 `dist/` 資料夾。
4. 把 Plumbline 釘選到工具列,開啟任一個一般網頁(`https://…`),按 Plumbline 圖示。
5. popup 應顯示「Plumbline 已啟動」與版本號。按「測試此頁連線」,應顯示「此頁可以掃描:內容腳本已回應。」

修改程式後重新執行 `npm run build`,再到 `chrome://extensions` 按 Plumbline 卡片上的重新載入按鈕。

介面語言跟隨 Chrome 的語言設定,提供繁體中文與英文;其他語言顯示繁體中文。

## 開發

| 指令                     | 用途                                             |
| ------------------------ | ------------------------------------------------ |
| `npm run dev`            | 監看檔案變更並重新建置到 `dist/`                 |
| `npm run build`          | 建置到 `dist/`(不壓縮、不混淆)                   |
| `npm run lint`           | ESLint 與 Prettier 檢查                          |
| `npm run typecheck`      | TypeScript 型別檢查(strict)                      |
| `npm run test`           | Vitest 單元測試                                  |
| `npm run check:manifest` | 確認 manifest 的權限與 CSP 沒有超出允許範圍      |
| `npm run check:spdx`     | 確認原始碼檔頭有 SPDX 授權標示                   |
| `npm run check:dist`     | 掃描建置產物,確認沒有 `eval`、遠端網址或多餘檔案 |
| `npm run check`          | 依序執行以上全部檢查                             |

### 目錄結構

```
src/background/   service worker:訊息路由(之後加入網路觀察與擴充稽核)
src/content/      content script:依需求注入,只觀察 DOM
src/rules/        偵測規則(JSON 與 schema)及載入器
src/report/       報告資料模型(之後加入渲染與匯出)
src/ui/           popup(之後加入 report 頁面)
src/shared/       型別、訊息格式、瀏覽器 API 抽象層
public/           manifest.json 與 _locales(zh_TW、en)
tests/            單元測試(之後加入 fixtures)
docs/             威脅模型、權限說明、實作計畫、API 查證筆記
scripts/          建置與檢查腳本
```

## 文件

- [實作計畫](docs/implementation-plan.md)
- [威脅模型](docs/threat-model.md)
- [權限說明](docs/permissions.md)
- [隱私說明](docs/privacy.md)
- [規則指南](docs/rules-guide.md)
- [Chrome API 查證筆記](docs/chrome-api-notes.md)
- [貢獻指南](CONTRIBUTING.md)、[安全政策](SECURITY.md)、[行為準則](CODE_OF_CONDUCT.md)

## 授權

Copyright (C) 2026 Plumbline contributors

本程式是自由軟體,依 GNU General Public License 第 3 版或(由你選擇)任何更新的版本授權(`GPL-3.0-or-later`)。本程式不附帶任何擔保。完整條款見 [LICENSE](LICENSE)。
