# Plumbline 規則指南

> 版本:階段 1(2026-12-06)。目前規則集是空的;第一批規則在 M2 加入,屆時補上每條規則的說明。

## 規則放在哪裡

- `src/rules/ruleset.json`:規則集,隨擴充功能一起打包。**規則永遠不會從網路下載或更新。**
- `src/rules/rules.schema.json`:規則集的 JSON Schema。
- `src/rules/loader.ts`:載入並驗證規則集。任何格式錯誤都會直接報錯,不會默默略過。

## 目前的規則格式

```json
{
  "schemaVersion": 1,
  "rules": [
    {
      "id": "example-rule-id",
      "module": "site",
      "severity": "medium",
      "confidence": "suspected",
      "enabled": true
    }
  ]
}
```

| 欄位 | 說明 |
|---|---|
| `id` | 小寫英數字與連字號,最長 64 字元,不可重複。會出現在 Finding 的 `ruleId`。 |
| `module` | `site`(網站掃描)或 `extension`(擴充稽核)。 |
| `severity` | `high`、`medium`、`low`、`info`。 |
| `confidence` | `confirmed`、`likely`、`suspected`。 |
| `enabled` | 是否啟用。 |

比對條件(字串、正規表示式、結構特徵)的欄位會在 M2 與第一批規則一起定義。不認得的欄位會被拒絕。

## 信心等級的依據

| 等級 | 何時使用 | 報告呈現 |
|---|---|---|
| `confirmed` | 直接觀察到行為本身,例如實際送出的請求 | 直接陳述 |
| `likely` | 同時符合多項特徵 | 標題加「疑似」 |
| `suspected` | 只符合單一或較弱的特徵 | 標題加「疑似」 |

## 新增規則的要求

1. 附 fixture:一個會觸發的樣本,一個不應觸發的乾淨對照。
2. fixture 是無害的惰性樣本:不含可運作的惡意程式碼,只用保留網域(`.invalid`、`.test`、`example.com`),不含真實金鑰、token 或個資。
3. 在本文件新增一節,說明:偵測什麼、為什麼是這個嚴重度與信心等級、已知的誤報情況、建議處置。
4. 正規表示式必須避免災難性回溯;規則執行有時間預算。
5. 規則變更需要維護者審查(見 `.github/CODEOWNERS`)。

## 規則清單

目前沒有規則。
