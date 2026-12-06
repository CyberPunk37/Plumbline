# 參考專案:Privacy Badger 概念摘要

> 階段 0 產出,只摘要架構與流程概念。Privacy Badger 採 GPL-3.0-or-later,**本專案不複製、不改寫其任何程式碼**;若未來想引用,須先取得專案負責人同意。
> 來源(查閱 2026-12-06):[repo](https://github.com/efforg/privacybadger)、README、`.github/CONTRIBUTING.md`、`.github/SECURITY.md`、`Makefile`、`package.json`、`eslint.config.mjs`、`.github/workflows/test.yml`、`doc/develop.md`、`doc/tests.md`、`doc/DESIGN-AND-ROADMAP.md`。

## 1. 專案結構

- 頂層:`src/`(擴充本體,可直接以「載入未封裝項目」載入)、`scripts/`(資料更新與工具腳本)、`tests/`(Selenium 功能測試)、`doc/`(開發、測試、設計文件)、`release-utils/`(發布用工具)、`.github/`(貢獻、安全政策、CI)。
- `src/data/` 放種子資料與設定(seed、yellowlist、DNT policy hash 等),**資料與程式碼分離**,用專用腳本(`make updateseed`、`make updatepsl`、`make updatecnames`)更新。
- 單元測試放在擴充內(`src/tests/`),功能測試在外部用瀏覽器驅動。

**借鏡**:Plumbline 已規劃 `src/rules/` 與程式碼分離;另外採用「資料只能經由腳本 + PR 更新」的流程。**不借鏡**:Privacy Badger 會從遠端設定 URL 定期抓 yellowlist 與 DNT hash,Plumbline 禁止任何遠端載入,規則只隨版本發布。

## 2. Lint 與測試流程

- ESLint flat config,啟用 `no-eval`、`no-implied-eval`、`no-new-func`、`no-script-url`、`no-proto` 等安全相關規則;vendor 目錄列入 ignore。
- `Makefile` 把常用任務包成短指令(`make lint`、`make test`)。
- 單元測試(QUnit,在擴充頁面內執行)+ 功能測試(pytest + Selenium,Chrome / Firefox / Edge,Linux 可用 Xvfb 無頭執行)。
- 測試撰寫準則值得採用:
  - 每個偵測測試的 fixture 都要有「無追蹤」對照模式,先確認沒偵測到,再確認偵測到,避免誤判是被其他行為觸發。
  - 「刪掉或改壞被測程式碼,測試要失敗」(手動 mutation 檢查)。
  - 測試前清除種子資料,確保偵測結果來自本次行為。
- CI:每個 PR 跑 lint 與多瀏覽器版本的功能測試矩陣。

**借鏡**:Plumbline 用 npm scripts 取代 Makefile(lint / typecheck / test / build);Vitest 做單元測試;M6 加入以 Playwright + Chromium 載入擴充的 E2E,搭配「乾淨對照頁 + 惡意範例頁」的 fixture 配對。ESLint 同樣強制禁止 eval 類 API。

## 3. 建置與發布

- 擴充本體不需建置即可載入;`make crx` 以 Chrome 封裝 `.crx`,臨時修改 manifest 的 `update_url` 做本機更新測試,完成後還原。
- `web-ext run` 用於 Firefox 桌面 / Android 開發。
- 圖片最佳化、翻譯同步(Transifex)都有獨立腳本。

**借鏡**:`scripts/` 放可重現的打包腳本(產生 zip、計算 SHA-256、驗證 manifest 權限清單沒有意外擴大)。發布腳本在 M7 前不需要。

## 4. 文件與貢獻流程

- README 精簡,導向首頁 FAQ 與 CONTRIBUTING。
- CONTRIBUTING:新功能先開 issue 討論;有 good first issue / help wanted 標籤;另有「修復網站相容性」專門指南。
- `doc/develop.md`:從原始碼載入的步驟、命名風格、UI 檢查清單(鍵盤可及性、焦點順序、深色模式、RTL、小螢幕)、commit 訊息指南;明確要求不得提交未理解、未審查、未測試的 AI 產生程式碼。
- SECURITY.md:使用 GitHub 私下漏洞回報(private vulnerability reporting)。
- `DESIGN-AND-ROADMAP.md`:用文字完整說明演算法、資料結構與門檻,讓審查者不讀程式碼也能理解判斷邏輯。

**借鏡**:CONTRIBUTING 的「先開 issue」、UI 檢查清單、AI 產生程式碼的審查要求;SECURITY.md 使用 GitHub 私下回報;docs/rules-guide.md 仿照設計文件的寫法,讓每條規則的判斷邏輯可被人工審查。

## 5. 啟發式判斷的設計概念

Privacy Badger 的核心概念(以下為概念描述,非程式碼):

1. **以行為而非名單判斷**:觀察第三方是否在多個第一方網站上做追蹤行為(設定或讀取 cookie、指紋 API、supercookie、把第一方 cookie 經由圖片 query 送回、Beacon API)。
2. **跨站門檻**:同一第三方在 N 個(文件中為 3)不同第一方上被觀察到追蹤行為,才判定為跨站追蹤。
3. **以 eTLD+1 為單位**:用 Public Suffix List 計算 base domain 來做統計,較保守。
4. **低熵 cookie 排除**:對常見低熵 cookie 值估計「可識別位元數」,總和低於門檻(12 bits)不視為追蹤。
5. **資料結構分層**:「觀察紀錄」(第三方 → 出現在哪些第一方)與「處置決策」分開保存;使用者覆寫優先於啟發式決策。
6. **種子資料**:預先訓練的資料降低冷啟動誤判。

**對 Plumbline 的轉化**(Plumbline 只報告不封鎖):

- 「證據」與「結論」分開:Finding.evidence 記錄原始觀察,severity / confidence 由規則根據證據計算。
- 信心等級對應證據強度:直接觀察到資料外送 → confirmed;符合多項特徵 → likely;單一弱特徵 → suspected。
- 使用 eTLD+1 判斷第三方;採用 PSL 的打包資料(來源與授權於 M2 決定)。
- 低熵/高熵概念可用於判斷 URL 參數是否像識別碼(長度、字元集、熵估計),但只作為 suspected 的證據之一。
- 跨站門檻需要長期瀏覽紀錄,與 Plumbline「一次性、使用者觸發的本機掃描」定位不同,**不採用持續學習**,避免累積瀏覽歷史。
