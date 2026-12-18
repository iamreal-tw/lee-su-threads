# Privacy Policy / 隱私權政策

**Last updated / 最後更新：2026-12-18**

---

## English

### What data does this extension collect?

**Lee-Su-Threads does not collect any personal data.**

The extension only:

- Intercepts API responses from threads.com to extract publicly available profile information (location, join date) of post authors
- Stores this data locally in your browser's storage
- Does not transmit any data to external servers. The only exception is when you enable Island Proof sync in the test build (see below).

### Data Storage

- All data is stored locally on your device using your browser's built-in storage API
- Cached data automatically expires after 24 hours
- You can clear all stored data at any time through the extension popup

### Permissions Used

- **storage**: To cache profile data locally for better performance
- **host_permissions (threads.com)**: To run the extension on Threads website

### Third-Party Services

This extension does not use any third-party analytics, tracking, or data collection services.

### Contact

If you have any questions about this privacy policy, please open an issue on our GitHub repository.

### Optional Island Proof sync (test build only)

“Island Proofs” sync is available only in the sync test build. It is off by default and independent of automatic location queries. Before the first download, the extension asks for confirmation. It remembers your confirmation and both marker preferences on this device even after you turn sync off. The extension connects to Island Proof only when you enable sync. Each time you turn sync on, it downloads the full declaration summary, account display settings, face map and face list from **test-data.iamreal.tw**. The extension downloads thumbnails from **test.iamreal.tw** based on the list, regardless of which accounts you view. While in use, the extension updates at most once a day. It retries failed proof syncs later. Missing artwork is requested again at the next sync. It stops showing proofs after 24 hours without a successful check. The file service can see your IP address, connection time, file paths and browser information. Requests include no cookies, referring page URL, accounts you view or individual proof IDs.

The extension applies the downloaded display settings locally. Its own IndexedDB stores only proofs allowed by those settings. Each entry includes the full proof ID, the date of the last valid card proof, and permitted account names with the dates each appeared on the proof. When available, it also includes the cumulative number of times the proof switched to a different Threads account. The extension stores the publication date when known and the local sync time. Only the dates remain for restricted past names. The extension stores available thumbnails, titles and credits for those proofs. It does not save separate copies of the source lists or summary. The browser may cache the summary and account display settings. It does not cache the face map, face list or thumbnails. Turning sync off does not clear the browser’s cache. The extension excludes proofs from profile searches and exports. Turning sync off clears the proofs, thumbnails and sync information and leaves location data intact.

---

## 繁體中文

### 本擴充功能收集哪些資料？

**Lee-Su-Threads 不收集任何個人資料。**

本擴充功能僅：

- 攔截 threads.com 的 API 回應，擷取貼文作者的公開個人資訊（地點、加入時間）
- 將資料儲存在您瀏覽器的本機儲存空間
- 不會將任何資料傳送到外部伺服器。唯一的例外是你在測試版開啟島民證明同步，詳見下方說明。

### 資料儲存

- 所有資料都使用瀏覽器內建的儲存 API 儲存在您的裝置上
- 快取資料會在 24 小時後自動過期
- 您可以隨時透過擴充功能彈出視窗清除所有儲存的資料

### 使用的權限

- **storage**：用於在本機快取個人資料以提升效能
- **host_permissions (threads.com)**：用於在 Threads 網站上執行擴充功能

### 第三方服務

本擴充功能不使用任何第三方分析、追蹤或資料收集服務。

### 聯絡方式

如果您對本隱私權政策有任何疑問，請在我們的 GitHub 儲存庫開啟 issue。

### 選用的島民證明同步（僅測試版）

只有島民證明同步測試版提供「島民證明」同步功能。這項功能預設關閉，可與地點自動查詢分別設定。首次下載前，擴充功能會顯示說明，請你確認。關閉同步後，擴充功能仍會在本機保留確認紀錄和兩項標示設定。只有在你開啟同步時，擴充功能才會從 **test-data.iamreal.tw** 整批下載島民證明總覽、帳號顯示設定、卡面對照檔和卡面清單。擴充功能會依清單從 **test.iamreal.tw** 下載縮圖，下載哪些縮圖與你瀏覽的帳號無關。使用期間，擴充功能每天最多更新一次資料。證明同步失敗時會稍後重試。未能取得的卡面留待下次同步時再下載。距上次成功同步滿 24 小時，就會暫停顯示島民證明，直到同步成功。提供檔案的服務可看到 IP 位址、連線時間、檔案路徑和瀏覽器資訊。下載時，擴充功能不會傳送 Cookie、來源頁面網址、你瀏覽過的帳號或島民編號。

本擴充功能在本機比對這次下載的帳號顯示設定，只將符合設定的島民證明儲存在自己的 IndexedDB 中。每筆資料包括完整的島民編號、上次有效過卡日，以及可顯示的帳號名稱和各名稱在島民證明上列出的起訖日期。舊帳號名稱若不可顯示，本擴充功能只保留該段的起訖日期。總覽若有提供，也會儲存這張島民證明在 Threads 改成別的帳號的累計次數。

本擴充功能另存本機同步時間和已知的資料發布日。本擴充功能會儲存可顯示的島民證明所用的卡面縮圖、作品名稱和署名，不另存總覽、帳號顯示設定、卡面對照檔或卡面清單。瀏覽器可能快取總覽和帳號顯示設定，但不會快取卡面對照檔、卡面清單或縮圖。關閉同步不會清除瀏覽器的快取。本擴充功能不會將證明納入個人檔案的搜尋或匯出。關閉同步會清除證明、縮圖和同步資訊，保留原有地點資料。
