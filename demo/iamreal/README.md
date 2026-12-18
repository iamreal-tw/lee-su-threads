# 島民證明本機示範

依專案的 [開發說明](../../CONTRIBUTING.md) 準備環境，執行 `npm run build:iamreal-demo`。Chrome 載入未封裝的 `dist/iamreal-demo/chrome/`，Firefox 暫時載入 `dist/iamreal-demo/firefox/manifest.json`。一般建置不含示範功能。

開啟外掛設定，勾選「顯示島民證明（模擬資料）」並選「開啟模擬討論串」。島民證明只出現在這個分頁。範例中的證明、帳號關係和文章都是虛構的，明細中的連結會開啟真實網站。請勿用來判斷真實帳號。

- 滑入、Tab 聚焦或輕點小卡可讀取明細。按 Esc 關閉。試試看有五張卡的留言及恰好 90 天前過卡的留言。
- 用選單更改 @weekend.walks 的顯示範圍，留意 @alice 的歷史名稱也會改變。指定已停用的卡時，不應看到其他卡遞補。撤下藍鵲縮圖後，該張證明仍可用文字開啟。
- 同時開兩個範例分頁，設定應一起更新。關閉時兩邊的小卡及明細消失，擴充的 IndexedDB `iamreal-proofs` 內各表清空。開啟後再次使用時，超過 24 小時才重建同版本的索引。
- 一般 Threads 頁面繼續使用原外掛功能，無法取得模擬資料。此建置沒有實作網站同步、正式卡面授權判斷或真實 Threads 上的證明顯示。範例中的卡面對照與改填次數只供測試。

## 卡面來源

[島民證明的五張公開縮圖](https://github.com/iamreal-tw/iamreal/tree/c8bc88f71/design/faces)由島民證明提供，依 [Apache License 2.0](faces/LICENSE) 使用。此處保留原始的 360 × 227 PNG，僅在畫面縮放。此授權不延伸到其他尺寸或原圖。
