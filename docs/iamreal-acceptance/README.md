# 島民證明測試版驗收紀錄

[第 7 號工作票](https://github.com/iamreal-tw/lee-su-threads/issues/7) · 首次驗收 2026-12-18 16:20–16:39（外掛基準 `4689216`） · 補驗 12/19 06:53–06:54（台灣時間）

以下是當時連測試站的紀錄。[第 16 號工作票](https://github.com/iamreal-tw/lee-su-threads/issues/16)之後，建置預設連正式站 `iamreal.tw` 和 `data.iamreal.tw`。用目前的建置重現時，重現步驟和操作細節裡的測試站與兩個測試網域都要換成正式站的。網址集中在 [site.js](../../src/lib/iamreal/site.js)。

Chrome for Testing 和 Firefox 都能整批同步測試站的三張證明。兩位作者分別顯示一張、兩張，雙卡收合成首張加「＋1 張」。三張的編號、過卡日、署名和縮圖都與測試站相符。

## 12/19 改填總數補驗

**三張證明的改填總數都與測試站總覽相符。** 12/18 的三列都缺少 `switch_count`，兩個瀏覽器均顯示「未提供改填次數」。12/19 的三列都有 `switch_count.threads`，值都是 0。Chrome for Testing 和 Firefox 的三張明細都改為「這張證明上的帳號改填過 0 次」。非零次數仍只用合成資料驗過。

| 測試站樣本 | 總覽逐卡次數 | 兩個瀏覽器的明細 | 作者列 |
| --- | --- | --- | --- |
| 單卡帳號，兩段同名期間 | 0 | 0 次 | 只顯示卡面 |
| 雙卡帳號，每張各一段 | 0、0 | 各顯示 0 次 | 首張卡面及「＋1 張」 |

用 PR #13 的 `4e1e151` 和 fork main 的 `f50b5e6` 各在兩個瀏覽器重新同步。在新版中確認「標示改填過帳號的」已開啟。沿用下方的本機貼文與實站下載方式，逐張以完整編號核對本機索引，再以本批互不重複的前十碼比對畫面。四次都顯示 12/19 的資料發布日，作者列均無改填標籤。

比對前後，[12/19 日期檔](https://test-data.iamreal.tw/summary/2026-12-19.jsonl) 和 [latest](https://test-data.iamreal.tw/summary/latest.jsonl) 都回 200，均為 747 位元組。四次同步都直接取得日期檔，回應本文與上述兩檔的 SHA-256 前 16 碼均為 `ff268f4dc146e713`。帳號設定檔仍為空。

## 12/18 實站人工核對

環境為 macOS 27.2.1、Apple M1 Max、64 GiB、Node.js 26.15.0、Chrome for Testing 151.0.7922.34 和 Firefox 160.0。兩者皆用自開的無頭瀏覽器與獨立、全新的設定檔。透過瀏覽器自動化取回頁面和操作結果，再人工核對檔案、請求及畫面。未登入任何帳號，未連正式站或真實 Threads。

[部署紀錄](https://github.com/iamreal-tw/iamreal/actions/runs/50252637827) 最後的 Pair 工作確認測試站為 `ad2b845e7`，包含 #1954、#1955、#1967。[測試站使用條款](https://test.iamreal.tw/terms#display) 已改為除依法遮蔽外，只依帳號要求停止顯示。未操作管理後台。以下檔案在 [test-data.iamreal.tw](https://test-data.iamreal.tw/) 於比對前後均回 200，內容雜湊一致。GET 有跨來源允許標頭與 ETag。

| 檔案 | 內容 | SHA-256 前 16 碼 |
| --- | --- | --- |
| `summary/2026-12-18.jsonl` 與 `summary/latest.jsonl` | 3 張，最後過卡日均為 12/17 | `5e75b752e1a28b23` |
| `account-owner-settings.jsonl` | 0 位元組，無生效設定 | `e3b0c44298fc1c14` |
| `face-map.jsonl` | 首行 as_of 為 2026-12-18T08:18:19.958Z，另有 3 列非空對照 | `19afd73ef8b6f004` |
| `faces/index.jsonl` | 45 款，45 個不同縮圖網址 | `70d7571ef8935e1a` |

- 兩個瀏覽器各開啟測試站兩個帳號查詢頁及三個證明頁。查詢頁的編號集合分別為一張及兩張。三個證明頁的卡面來源雜湊都符合完整編號所對應的清單項目。單卡帳號有兩段同名期間，雙卡帳號每張各一段。
- 比對時先按完整編號配對，再查看畫面上的前十碼。三張的過卡日都距測試日一天。沒有不同日的同名雙卡、非空設定、連續遮蔽或舊名轉手樣本。總覽按日發布，設定和網站另行更新。檔案在觀察期間穩定，無法據此保證不同來源永遠同時更新。

## 12/18 實站檔案搭配本機貼文

只放行兩個測試網域。Chrome 用 DevTools Fetch，Firefox 用 WebDriver BiDi 在連線前攔截貼文文件，以本機 HTML 回應。保留內容指令碼原本的網址限制。關閉地點自動查詢，另在測試副本加觀測程式，開啟設定分頁、記錄背景 fetch 參數與回應狀態、讀取已繪製的明細。未更改公開檔內容或過濾規則。沒有驗到真實 Threads 的版面、登入狀態及外連落地頁。

| 觀察項目 | 兩個瀏覽器的結果 |
| --- | --- |
| 啟用前與雙分頁 | 初始關閉，0 次證明下載。兩個貼文分頁共用一次同步，兩頁各顯示兩位作者的小卡 |
| 請求 | 1 份當日總覽、1 份設定、1 份對照、1 份清單、45 個縮圖，49 個不同網址全回 200。核對過整份清單，沒有逐人、逐卡網址。移入兩位作者查看明細後仍為 49 次 |
| 明細 | 同日雙卡按完整編號排序。三張各自的前十碼、日期、帳號期間、署名與連結相符。逐張比對索引中留存的 PNG 與清單所指縮圖，位元組相同 |
| 重啟與關閉 | 關閉瀏覽器後重開同一測試設定檔，Firefox 重新暫載同 ID 外掛。恢復兩位作者的小卡，新增同步請求 0 次。關閉後小卡消失，未再下載 |
| 權限與隱私 | 相對一般建置只新增測試站縮圖網域的主機權限，資料站靠 CORS。啟用前可讀取兩站、時機、連線資訊、本機保留與清除範圍，與 [隱私說明](../../PRIVACY.md) 一致。49 次呼叫都指定 omit 與 no-referrer。這是外掛呼叫與回應紀錄，未在伺服器端核對封包 |

[Chrome 同步完成畫面](chrome-sync.png) 只含設定頁。為避免洩露可回查的資料，以下貼文畫面全部使用合成資料。

## 固定資料自動測試

| 情境 | 實際結果 |
| --- | --- |
| 同名雙卡，兩段舊名都遮蔽 | 相同期間分別提供 1、2 次，畫面各自顯示 1、2 次。舊名只留期間與隱去提示，無帳號連結。90 天不加天數，第 91 天加琥珀字 |
| 指定較舊卡、停用、改填 | 指定後只留較舊卡，沒有額外張數。該卡停用或改填後原作者留白，未遞補。改填後，新作者明細仍可列出指定卡獲准的舊名 |
| 全部停顯、取消、舊名轉手 | 全隱時該名稱從現名及其他卡的歷史連結消失。取消後恢復雙卡。可見舊名有轉手提醒及指向現用該名稱的個人檔案連結，未查詢帳號歸屬 |
| 撤圖、換版與關閉 | 撤下清單後，原圖和署名消失，雙卡仍可讀。延遲下一次總覽，在同步中關閉再放行回應，重載後 authors、faces、meta 都是 0 筆。重啟仍關閉，沒有小卡或下載 |
| 五語與操作 | 兩瀏覽器繁中、簡中、英、日、韓均核對設定及雙卡明細。390 px 滑入，320 px 用 Tab、Esc 及模擬觸控，浮層沒有水平溢出。無頭模式有語系回退，另以測試副本把各語系目錄換成同一份目標語系訊息逐一驗字及排版。未驗作業系統自動選語或實體觸控裝置 |

[Chrome 繁中](chrome-zh-TW.png) · [Firefox 繁中](firefox-zh-TW.png) · [Chrome 英文](chrome-en-US.png) · [Firefox 韓文](firefox-ko.png)。圖來自[示範版的授權縮圖](../../demo/iamreal/README.md#卡面來源)。

### 重現步驟

在完整標籤的工作樹依原鎖檔安裝。下列固定測試不需連線網站。兩支檢查腳本都使用 Chrome for Testing，Firefox 另依下方步驟驗收。

```sh
npm ci --ignore-scripts
npm test
IAMREAL_TEST_ACCOUNTS=alice,bob npm run build:iamreal-sync
export CHROMIUM="/path/to/Google Chrome for Testing"
node scripts/check-iamreal-sync.js
node scripts/check-iamreal-display.js
```

本次 22 個測試檔共 315 項通過，兩個腳本也通過。單元測試另涵蓋五張、短編號碰撞、未知授權、壞檔、離線、304、429 和中斷恢復。

1. 另建兩個隔離設定檔，先阻擋外連，再載入 `dist/iamreal-sync/chrome` 或 `dist/iamreal-sync/firefox/manifest.json`。在測試版設定頁切換同步。比對實站時，只放行兩個測試網域，將建置參數改成獲准的測試帳號，不把該建置或名單存入版本庫。
2. 參照 [固定貼文腳本](../../scripts/check-iamreal-display.js) 的文件攔截方式，在兩分頁各放兩個 article。每個作者列依序放個人檔案連結與包住 time 的貼文連結。用實站資料時，保留背景的原生 fetch。逐一比對測試站 `/threads/@<帳號>` 及 `/p/<前十碼>`。重查檔案雜湊，有異動就重取同一批再驗。
3. 合成情境只在本機替換下載回應。用兩張同填 alice 的卡，末次過卡設為測試日往前 90、91 天，歷史前兩段均設為 null，總數為 1、2。依序給較舊卡的完整編號、結束其宣告、改填 bob、全部停顯、清空設定，再讓明細帶可見舊名。每步讓背景判定同步已滿 24 小時，完成前恢復時鐘，核對上表。另將清單清空，最後延遲總覽並關閉。前述兩個腳本只涵蓋其中一部分。

### 跨瀏覽器操作細節

請在測試建置的臨時副本操作。所有導覽都必須先設好外連限制，攔截失敗就停止。

- Chrome for Testing 以獨立的 `--user-data-dir`、`--load-extension`、`--remote-debugging-pipe` 啟動。沿用 [Chromium 驅動](../../demo/iamreal/chromium.js) 的 `Fetch.fulfillRequest` 回傳本機文件。實站比對時，需調整原本阻擋所有網域的規則，只讓兩個測試網域的請求繼續。
- Firefox 用 `-headless -no-remote -profile <臨時目錄> --remote-debugging-port 0`。在該設定檔將 HTTP、HTTPS 代理指到未提供服務的本機埠，僅排除本機及本次允許的測試網域。對啟動輸出的 WebSocket 位址接上 `/session`，依序送 `session.new` 和 `webExtension.install`，後者用 `extensionData: {type: "path", path: <外掛絕對目錄>}`。設定頁可由測試副本的背景用 `browserAPI.tabs.create` 開啟 `browserAPI.runtime.getURL("popup.html")`，手動操作開關。
- Firefox 導覽前先以 `session.subscribe` 訂閱 `network.beforeRequestSent`。送 `network.addIntercept`，參數如下。收到被攔截事件時，以 `network.provideResponse` 回傳該事件的 `params.request.request` 作為 request、200 作為 statusCode、text/html 與 UTF-8 作為回應類型，以及 `{type: "string", value: <本機貼文 HTML>}` 作為 body。以 `browsingContext.create` 建立分頁，再用 `browsingContext.navigate` 導覽至受攔截的首頁。切換窄版用 `browsingContext.setViewport`，輸入用 `input.performActions`。

```json
{
  "phases": ["beforeRequestSent"],
  "urlPatterns": [{"type": "pattern", "protocol": "https", "hostname": "www.threads.com"}]
}
```

- 合成回應參照 [check-iamreal-display.js](../../scripts/check-iamreal-display.js) 的背景 fetch 及時鐘替換，兩瀏覽器都可在臨時副本的背景腳本末尾加入測試程式。依上一節順序更新回應，在設定頁重開或重新整理以觸發狀態查詢。指定用 `{platform: "threads", username: "alice", only: 完整編號}`，全隱用 `only: null`，取消回傳 200 且本文為空。每次由 `IAMREAL_STATUS` 的 ready 狀態確認換版，再讀取明細。要測延遲時，先扣住總覽回應，確認設定頁顯示準備中才關閉。

## 合成資料量測

從根目錄執行 `node demo/iamreal/benchmark/server.js`，在兩個獨立測試瀏覽器各以前景分頁開啟終端機列出的本機網址，讀取頁尾 JSON，完成後停止伺服器。伺服器只綁定 127.0.0.1。資料以 7 為種子，20% 有一段舊名，2% 全隱，其餘共用一款圖。限制圖款數是為了分離卡數的影響，實站 45 款圖的流量不能從這裡推估。

| 卡數 | 四檔原文 B | 四檔 gzip 本文 B | 另加一張 PNG 後的傳輸本文 B |
| ---: | ---: | ---: | ---: |
| 10,000 | 3,289,576 | 747,911 | 895,343 |
| 100,000 | 32,913,976 | 7,454,226 | 7,601,658 |

伺服器使用 no-store，五次都重新傳送本文，建索引前清空資料表。數字不含 HTTP 標頭。下表單位為毫秒，欄內為中位數／P95，採最近秩，5 次的 P95 即最大值。

| 瀏覽器 | 卡數 | 本機下載及解壓 5 次 | 建索引 5 次 | 重開資料庫 20 次 | 每批 20 人 100 次 | 小卡出現 20 次 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chrome | 10,000 | 5.4／6.2 | 206.9／213.5 | 0.7／1 | 0.5／0.7 | 66.5／67.4 |
| Chrome | 100,000 | 27.9／36.9 | 2204.7／2424 | 0.9／1.4 | 0.6／0.9 | 66.5／66.6 |
| Firefox | 10,000 | 12／28 | 305／374 | 3／5 | 1／2 | 33／34 |
| Firefox | 100,000 | 28／33 | 5313／6314 | 3／4 | 1／2 | 33／35 |

- 建索引從重播已解壓的內容到 IndexedDB 交易完成，含解析、過濾與解圖。重開資料庫含讀取版本和首批 20 人。批次均命中。小卡從插入可見作者列到偵測到小卡後的下一幀，使用實際的 watchFeed 和 createBadge，未跨擴充訊息通道，也未等到每個像素都畫完。
- **另測完整重啟。** 用同一伺服器提供的五個檔案做本機回應，允許 `sample_00000` 至 `sample_00019`，首次同步後關閉瀏覽器。沿用相同設定檔及外掛 ID，從啟動行程計到本機貼文出現 20 個小卡節點。含自動化接線、開設定頁、Firefox 暫載與導覽。每次核對同步時間不變、0 次重抓。這一步不在前景頁面計時內，操作如下。
  1. 取伺服器輸出的本機網址，把 `/<卡數>/summary.jsonl`、`/<卡數>/account-owner-settings.jsonl`、`/<卡數>/face-map.jsonl`、`/faces/index.jsonl`、`/bear.png` 的解壓後內容依檔名放入臨時副本。背景測試程式將 `/summary/*` 對到 summary.jsonl，`/face-img/*` 對到 bear.png，其餘三檔沿用檔名。用原生 fetch 讀 `browserAPI.runtime.getURL(檔名)`，每次讀取計數。
  2. 以設定頁的 `browserAPI.runtime.sendMessage({type: "IAMREAL_STATUS"})` 記下 ready 時的 synced。完全退出瀏覽器，保留設定檔。以單調時鐘在啟動行程前開始計時，再裝入同路徑測試版、開設定頁與攔截的本機貼文頁，讓 20 列都在視窗內。當 `document.querySelectorAll(".iamreal-badge").length` 首次為 20 即停止。比對 synced 和背景讀檔次數，每組重開三次。
- 依執行順序，Chrome 一萬張為 1850、2349、2350 ms，十萬張為 2338、2843、2415 ms。Firefox 一萬張為 2068、2064、2087 ms，十萬張為 2179、2118、2103 ms。每組只有三次，不推估尾端延遲。
- 十萬張時，兩者首次同步最花時間的階段都是建索引。常用查詢維持毫秒級。重測期間有其他本機測試並行，Firefox 十萬張建置中位數由初測 4844 ms 變為 5313 ms，表列最後一輪。畫面數字受無頭瀏覽器幀率影響，不能用來推論哪個瀏覽器在真實網站較快。
