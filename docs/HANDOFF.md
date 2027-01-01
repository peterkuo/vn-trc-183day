# vn-trc-183day 專案交接

## 專案定位與地區標記
- **產品名稱**：VN 183-Day Tax & TRC Check（中文：越南 183 天稅務居民與 TRC）
- **Slug / Repo**：`vn-trc-183day` / `peterkuo/vn-trc-183day`（待 GH 發布員建倉）
- **地區分類**：**(A) 類硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 地區代碼：**`VN`**（公開清單 `webApps` 標記 `data-region="VN"`）。
- **語系政策**：產品內文 UI 提供目標國母語（`vi`）＋英文（`en`），其餘首選語系依 `webapp-kit/languages.md` 自動回退 `en`；`tools/directory-names.json` 已填齊全 18 語系簡短名稱並附越南地區標示。
- **目前版本**：`v002 · Beta`（`version.js` 為 `v002`，頁首低調顯示 `v002 · Beta by TaiOne`）。

## 2027-01-01 · v002 Beta · A 軌 `calculator-kit` 同位取代完成

- **架構換代**：依 `docs/LAW-SPEC.md`（`R0-VERIFIED`）建立 `tools/calculator-kit/descriptor.json`（含 `vn-pit-2026-law109` 單一 `[2026-01-01, 2027-01-01)` 規則組、保留 `reviewDue: 2026-12-31` 不自動順延）與獨立 `tools/oracles/index.json`（12 組獨立案例＋7 組 R230 探針）；以 `compileCalculatorPackage` 編譯安裝 16 個自包含檔案（含 `calc-kit.js`、`calc-descriptor.js`、`tools/batch-profile.json`、`tools/batch-probes.mjs` 與鎖檔）。
- **零功能閹割（Parity Matrix 全項保留／改善）**：`calc.js` 轉為薄轉接層，核心居留判定、2026 5 級距／2025 7 級距累進稅、非居民 20% 與月差額皆委託 `CalculatorKit.createCalculatorEngine`；完整保留多段停留重疊合併、滾動 12 個月、逆序拒絕保留草稿、Circular 111 比較切換、`missingReference` 跨重載持久、Work Permit Decree 219（45–10 天）與 TRC 倒數、SVG 曲線、Undo Toast、`vi`+`en` 與雙導流按鈕。
- **缺陷修正與 2026-12-28 P2 微拋光**：
  1. `descriptor.json` 與 `calc.js` 正式支援 `hasForeignTaxCert`（`<183` 天且持外國稅務居民證明可推翻 TRC/租約認定；`≥183` 天仍屬居民）。
  2. `evaluatePermits` 空到期日不再回傳 `1969-11-16` 內部字串，改乾淨回傳 `''`。
  3. 剛好 183 天改顯示 `Tax resident (183-day threshold met)` / `Cá nhân cư trú (đã đạt ngưỡng 183 ngày)`，不再顯示 `+0`。
  4. `#missingDate` 補雙語 `missingDateHint` 提示；`#tripStart` 預設起始日於曆年模式自動夾限在當年 `01-01`。
- **儲存相容與回退**：保留既有 `vn-trc-183day.state.v1` 與 `vn-trc-183day.language`，通過 `v1 -> v2(+1 trip) -> rollback v001 -> re-upgrade` 零資料遺失演練；`sw.js` 補 `./calc-kit.js` 與 `./calc-descriptor.js`，`offline.html` 已重建同步。
- **全套驗收結果**：
  - 三方對拍（舊版 `calc.js` × `calculator-kit` × 獨立 Oracle）：1,500 組（含邊界與固定種子隨機）＋300 組轉接層全欄位比對＋6,000 次不變量驗證；`0` 退步、`0` 未決差異、1 筆預期增強（`VN-TRC-TRC-OVERRIDDEN-BY-FOREIGN-CERT`）。
  - 雙向突變測試：6/6 命中攔截。
  - `node --test tools/verify.mjs`：21/21 PASS；`node --test tools/regression.test.mjs`：4/4 PASS。
  - `node tools/verify-calc-app.mjs vn-trc-183day --require-law-spec --smoke`：`ok: true`（12 Oracle、7 R230、strict lint `0 error / 0 warn`、smoke `8/8 gates`）。
  - 無頭 Chromium 實看截圖（`1280×800` 與 `390×844`、R203 最短路徑、逆序拒絕、剛好 183 天、`?` 彈窗切 `vi`、`file://offline.html`）：0 error、0 水平溢位、手機熱區全數 ≥ 44×44px，自評 **94/100（0 P0 / 0 P1）**。
- **備註**：本對話完成 `v001` 封存、進版 `v002` 提交推送與 `directory-queue` 投遞；既有 2026-12-28 歷史紀錄保留於下方。

## 預覽編號與離線單檔
- 已執行 `node tools/icons.mjs` 產生 `icons/app-180.png`、`app-192.png`、`app-512.png`。
- 已執行 `node tools/prepare-preview.mjs` 確認 `v001` 並產出零 CDN 單檔 `offline.html`。
- `offline.html` 僅保留 `#moreApps`（`https://peterkuo.github.io/webApps/`）與 `#feedback`（`https://peterkuo.github.io/webApps/feedback/`）精確白名單連結，並內嵌完整 MIT License。
- `#moreApps` 僅置於「？」彈窗底部；依 R053，純個人試算工具之 `#share` 按鈕置於「？」說明彈窗頂端。

## 本機預覽、測試與發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
共用庫品質閘門：
```sh
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs vn-trc-183day --strict
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs vn-trc-183day
```

## GitHub 儲存庫、Pages 與公開目錄狀態
- **目前狀態**：**已完成本機 `git init -b main` 與初始提交，待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**（依 GH 單線發布解耦規範，本對話不執行 `gh repo create` / `git push`）。
- **預期公開網址**：`https://peterkuo.github.io/vn-trc-183day/`（Pages 來源：`main` `/` 根目錄）。
- **Local 測試清單**：已透過 `catalog.mjs --add vn-trc-183day "VN 183-Day Tax & TRC Check"` 登記至 `webapp-kit/catalog.local`。

## 已測項目與結果
- `node tools/icons.mjs`：PASS（產出 180 / 192 / 512 px PNG 圖示）
- `node tools/prepare-preview.mjs`：PASS（`Preview v001`，同步建置 `offline.html`）
- `node --test tools/verify.mjs`：21/21 PASS（含 183 天區間去重／Circular 111／滾動 12 個月邊界、2026 Law 109/2025 5 級距 vs 2025 7 級距 vs 非居民 20% PIT、Decree 219 工作證 45–10 天窗口、`(A)` 類 `vi`+`en` 語系回退、18 語 `directory-names.json`、離線雙白名單與 SW 一致性）
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs vn-trc-183day --strict`：PASS（0 error, 0 warn）
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs vn-trc-183day`：PASS（5/5 gates，於 `concurrency-gate` 槽位保護下執行並立即釋放）
- 無頭 Edge CDP 深度互動與 Hit-Test（`1280x800` 與 `390x844`、`en`→`vi`、`rolling12`、新增行程、稅額增減、`Reset`+`Undo`、「？」彈窗規則切換與 `#share`/`#moreApps`、`file://offline.html`）：ALL PASS（0 水平溢位、0 遮擋、手機按鈕全數 ≥ 44×44px、0 console/page error）

## 免責與法規常數依據
- 主畫面結果區與「？」說明頁均明示「僅供本機試算參考，非正式法律／稅務／財務意見」。
- 模型依據：越南 2026 個人所得稅法（Law No. 109/2025/QH15 & Resolution No. 110/2025/UBTVQH15：個人免稅額 1,550 萬／撫養親屬 620 萬 VND/月，5 級距 5/10/20/30/35%）、2025 舊制（1,100 萬／440 萬 VND/月，7 級距 5–35%）、Circular 111/2013/TT-BTC 183 天計日原則、Decree 219/2025/ND-CP 工作證到期前 45–10 天續辦窗口（並於「？」附註舊制 Decree 152/70 為 45–5 天）。

## 已知限制與下一步
- 本機試算未自動扣除強制性越南社保／健保（BHXH/BHYT），於「？」說明已明示實際課稅所得應先減除強制保險費。
- 下一步：由「**GH 發布員**」依單線排隊節流（75 秒間隔）建立公開倉 `peterkuo/vn-trc-183day`、推送 `main`、啟用 Pages 與投遞 `directory-queue`（帶 `data-region="VN"` 與 `Beta` 標記）。
- 未來轉正（移除 `Beta` 標記）前須補齊 5 角色黑盒假人驗貨（Persona QA）與實機 Safari / Chrome 安裝測試。

- 2026-12-27 (v001): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。

## 2026-12-28 · v001 Beta · VN 首發前修繕（待獨立複驗與 GH 發布員）

- 越南居留預設依 253/2026 第 4 條首尾均計、同日一次。2028 上半年 182 天，逆序拒絕且保留草稿，重疊至 7/1 共 183 天。初始無旅程，刪除可復原。；摘要列計算截止日與計日規則，全程標籤與區間分開，閏年刻度 366。清空參考日後切換租約／區間並重載仍禁止複製，補填才恢復。
- 語言選單移至說明，修正手機安全區、欄寬與桌機配置。年度資料見 calc.js 的 LAW_META，依 UTC+7 判斷複查日期，到期顯示黃條並保留試算。
- verify 與 regression 共 24 項通過，嚴格 lint 0 錯誤 0 警告，smoke 8/8。Edge 桌機 1280×800、手機 390×844 模擬與操作截圖評審 2.1 得 92/100，零 P0／P1。R203 見下。
- R105、R110、R099、R053、R203 通過。兩端填日期一次新增。閏年清空切換重載、補填與摘要 61／183 天、全年 366 日已複測。P2 為新增欄位預填可能跨年、空值提示較簡短及剛達門檻時顯示 +0 天。
- 保留原始 docs/REVIEW.md 作為早期設計紀錄。維持雙語 Beta、公開名稱 18 語，僅本機交付，待同一提交獨立通過後由 GH 發布員處理。
