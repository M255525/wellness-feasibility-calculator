# wellness-feasibility-calculator — 養生舒壓館經營評估試算

參考 `restaurant-feasibility-calculator`（餐飲店經營評估試算）的推算鏈與「業態範例＋平面圖＋損益票根」概念，改寫成養生保健與生活舒壓服務業版本（2026-12-03 建立）。檔案結構與標準配備比照 `shop-monthly-checkup`。

- 純靜態：`index.html`（CSS）＋`data.js`（計算引擎 `window.WFC`，node 可 require）＋`app.js`（畫面）＋`ai.js`（BYOK，複製自 shop-monthly-checkup，前綴改 `wfc.`）＋`watermark.js`＋`manual.html`＋PWA。
- 本機預覽 port **8950**；e2e 自己起 8951。visitor-badge `m255525.wellnessfeasibilitycalculator`（手冊 `.manual`）。
- 改版後升 `service-worker.js` 的 `CACHE_NAME` 尾數再 push。

## 規則（`data.js`，改了跑 `node tools/test_engine.mjs`）
- 床位＝總坪數 ×（1−櫃檯%−後場%）÷ 每床坪數（floor）；每床節數＝營業時數×60 ÷（服務＋換床分鐘）（floor）。
- 預約端＝床位×節數×（平日使用率×平日天數＋假日使用率×假日天數）；人力端＝（正職×排班時數＋計件工時）×可服務%×60÷服務分鐘×同時服務人數。實際＝取小，`bottleneck`＝space／staff／demand。
- 實收＝定價×（1−套票%×折扣%）；產品加購＝服務營收×加購%。
- 人事＝底薪（正職＋櫃檯）＋抽成（全部服務營收×抽成%）＋勞健保（底薪＋正職分到的抽成，計件師傅視為承攬不計）。
- 兩平：固定＝租金＋底薪×(1+勞健保)＋折舊；每節貢獻＝每節實收含加購−變動成本。已用測試驗證兩平點淨利≈0。
- 回本＝（裝潢＋設備＋開辦費）÷（淨利＋折舊）；押金只進「開辦總資金」。
- 燈號 `LIGHTS` 8 項，門檻是**自訂一般經驗值**（不可宣稱官方）。`diagnose()` 每次都附「廣告不要用療效用語」提醒。
- 6 個業態範例覆寫全部變數；「伸展舒壓小團體課」刻意保留小幅虧損（租金占比高的洞察），不要為了全部轉正去改。

## 架構
- localStorage 前綴 `wfc.`：`state`、`preset`、`plans`（具名方案 `{name,preset,savedAt,state}`）、`aiNote`、`aiExtra`、`grpOpen`、`tab`、`fold`、`fsize`、`warnSeen`、`marquee`、`ai`。
- 輸入只呼叫 `refresh()`（重畫摘要、平面圖、結帳單、其他分頁），不重畫變數欄；套範例／載入方案用 `syncInputs()` 同步欄位值。
- 列印：`buildPrint()` 產生獨立靜態報表到 `#printReport`，`@media print` 用 `body>*{display:none}` 只留報表與浮水印（比照餐飲試算踩過的坑，不用 visibility）。
- 備份 JSON `app:'wellness-feasibility-calculator'`，含方案。測試掛鉤 `window._tool`。
- 畫風：芳療會館——尤加利墨綠 `#2F5048`、沙色底、銅色 `#B8693F`；招牌元素「館內平面圖」（床上綠色高度＝使用率）＋「每月損益結帳單」。圖示 `tools/make_icons.py`。
- 手冊：改 `tools/manual_body.html` 後跑 `python tools/build_manual.py`（創作者區塊從賞鳥地圖範本複製）。

## 測試
- `node tools/test_engine.mjs`（245 項：手算、兩平一致性、瓶頸、正規化、範例、敏感度、燈號、AI 清理、2000 組亂數）
- `python tools/e2e_wfc.py [截圖資料夾]`（Playwright 38 項：警語、跑馬燈、平面圖、範例、瓶頸、健檢、AI 貼回、敏感度、方案存／覆蓋／載入／改名跳脫、reload、設定、大字、備份還原、列印報表與浮水印、手冊、SW、manifest、390px）
