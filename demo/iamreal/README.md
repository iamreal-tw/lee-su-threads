# 島民證明本機示範

## 從乾淨的工作目錄驗收

使用可讀到版本標籤的完整 Git 工作目錄、Node.js 24 或 26，以及本機已有的 Chromium 或 Chrome for Testing。從專案根目錄執行以下指令。若執行檔名稱為 `chromium` 且位於 PATH，最後一行可省略 `CHROMIUM=…`。

```sh
npm ci
npm test
npm run build:iamreal-demo
CHROMIUM="/path/to/chromium" node demo/iamreal/acceptance.js
```

- `npm test` 使用固定資料，涵蓋台灣午夜前後的第 90／91 天、作者辨識、逐張套用顯示設定，以及背景程式拒絕來自 Threads 分頁的模擬資料請求。
- `build:iamreal-demo` 先執行一般建置，再另外建立 Chrome 和 Firefox 示範版。Chrome 以不同的載入目錄區隔 ID，Firefox 使用獨立的附加元件 ID。示範版沿用一般版的 Threads 頁面腳本。
- `acceptance.js` 檢查建置產物，在暫時的瀏覽器設定檔載入 Chrome 示範版，從彈出視窗關閉地點自動查詢並開啟模擬討論串。它會操作滑鼠、鍵盤和模擬觸控，檢查各張明細與停顯規則，重用作者連結、移除小卡模擬重繪，最後關閉功能。測試攔截並阻擋 HTTP 和 HTTPS 請求，逐次比對點擊開啟的新分頁、目標網址與 Referer 標頭。成功時會印出四行 PASS。這項驗收不查詢真實帳號，沒有驗證外站回應或 Firefox 上的互動。

## 手動對照

Chrome 載入未封裝的 `dist/iamreal-demo/chrome/`，Firefox 暫時載入 `dist/iamreal-demo/firefox/manifest.json`。開啟外掛設定，開啟「島民證明」，首次開啟時確認模擬資料說明，再選「開啟模擬討論串」。範例中的證明、帳號關係和文章都是虛構的。**手動點明細中的連結會開啟真實網站**，可能查無資料或連到無關的帳號。

| 操作 | 預期結果 |
| --- | --- |
| 查看最上方的轉貼與下方的巢狀回覆 | 小卡在原作者 island_notes 旁。轉貼者和內文提及的 @alice 旁都沒有小卡。 |
| 比較 a_day_out、alice、weekend.walks 和 slow.train.photography | 分別有 0、1、2、5 張。只顯示第一張，多張時另列「＋1 張」或「＋4 張」。 |
| 比較沒有所在地的 yama_diary 和 island_window | 前者恰好 90 天、改填 0 次，只有卡面。後者顯示琥珀色的 91 天，明細保留兩段隱去的期間，改填次數未提供。 |
| 在兩個分頁開啟範例，依序關閉「標示改填過帳號的」和「標示很久沒簽署的」 | 兩頁的 weekend.walks 小卡先隱去改填次數，再隱去天數。卡面、其餘張數和明細保留。重新開啟兩個標示後再往下驗收。 |
| 從卡面或張數移入明細，再移出。用 Tab 或輕點重新開啟，按 Esc | 可逐張查看編號、署名、過卡日期、改填次數及帳號期間。移出或按 Esc 可關閉。 |
| 指定較早的龜山島，再選停用、改填其他帳號或全部停顯 | 指定時只剩龜山島，後三種情境都不遞補。alice 明細中的 weekend.walks 只剩期間和隱去提示。選「顯示全部」後恢復。 |
| 選同日簽署且編號開頭相同的情境 | 藍鵲和龜山島各有一筆，依完整編號配對。明細都連到前十碼 86MQ1K5WXJ，碰撞時由證明頁分流。 |
| 撤下藍鵲縮圖，再從另一個模擬分頁關閉顯示 | 撤圖時保留文字。關閉時兩頁的小卡及明細消失，擴充的 IndexedDB `iamreal-proofs` 內各表清空。 |

同一設定下的模擬索引在使用時滿 24 小時重建。此建置沒有實作網站同步、正式卡面授權判斷或真實 Threads 上的證明顯示。

## 卡面來源

[島民證明的五張公開縮圖](https://github.com/iamreal-tw/iamreal/tree/c8bc88f71/design/faces)由島民證明提供，依 [Apache License 2.0](faces/LICENSE) 使用。此處保留原始的 360 × 227 PNG，僅在畫面縮放。此授權不延伸到其他尺寸或原圖。
