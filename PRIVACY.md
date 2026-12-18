# Privacy Policy / 隱私權政策

**Last updated / 最後更新：2026-12-18**

---

## English

### Threads profile data

The extension reads public profile information, including location and join date, from Threads responses and caches it in your browser. The regular build does not send profile data to third parties or connect to Island Proof.

### Profile cache

- Cached data automatically expires after 24 hours
- You can clear the profile cache in the extension settings.

### Optional Island Proof sync (test build only)

Only the sync test build offers “Sync Island Proofs”. It is off by default and independent of automatic location queries. The extension connects to Island Proof only when you enable sync. Each time you turn sync on, it downloads the full declaration summary and account display settings from **test-data.iamreal.tw**. The file service can see your IP address, connection time, file paths and browser information. Requests include no cookies, referring page URL, accounts you view or individual proof IDs.

The extension applies the downloaded display settings locally. Its own IndexedDB stores only proofs allowed by those settings. Each entry includes the full proof ID, the date of the last valid card proof, and permitted account names with the dates each appeared on the proof. When available, it also includes the cumulative number of times the proof switched to a different Threads account. The extension stores the publication date when known and the local sync time. Only the dates remain for restricted past names. The extension does not retain the original files or include proofs in profile searches or exports. Turning sync off clears the proofs and sync information and leaves location data intact.

### Permissions Used

- **storage**: To cache profile data locally for better performance
- **host_permissions (threads.com)**: To run the extension on Threads website

### Third-Party Services

This extension does not use any third-party analytics, tracking, or data collection services.

### Contact

If you have any questions about this privacy policy, please open an issue on our GitHub repository.

---

## 繁體中文

### Threads 個人檔案資料

本擴充功能從 Threads 的回應讀取地點、加入日期等公開的個人檔案資訊，儲存在瀏覽器本機。一般版不會將個人檔案資料傳送給第三方，也不會連線到島民證明。

### 個人檔案快取

- 快取資料會在 24 小時後自動過期
- 你可以在擴充功能的設定中清除個人檔案快取。

### 同步島民證明（僅限測試版）

只有島民證明同步測試版提供「同步島民證明」，預設關閉，與地點自動查詢分開。只有在你開啟同步時，擴充功能才會連線到 **test-data.iamreal.tw**，整批下載島民證明總覽和帳號顯示設定。提供檔案的服務可看到 IP 位址、連線時間、檔案路徑和瀏覽器資訊。下載時，擴充功能不會傳送 Cookie、來源頁面網址、你瀏覽過的帳號或島民編號。

本擴充功能在本機比對這次下載的帳號顯示設定，只將符合設定的島民證明儲存在自己的 IndexedDB 中。每筆資料包括完整的島民編號、上次有效過卡日，以及可顯示的帳號名稱和各名稱在島民證明上列出的起訖日期。舊帳號名稱若不可顯示，本擴充功能只保留該段的起訖日期。總覽若有提供，也會儲存這張島民證明在 Threads 改成別的帳號的累計次數。

本擴充功能另存本機同步時間和已知的資料發布日。本擴充功能不留存原始檔，也不會將證明納入個人檔案的搜尋或匯出。關閉同步會清除證明和同步資訊，保留原有地點資料。

### 使用的權限

- **storage**：用於在本機快取個人資料以提升效能
- **host_permissions (threads.com)**：用於在 Threads 網站上執行擴充功能

### 第三方服務

本擴充功能不使用任何第三方分析、追蹤或資料收集服務。

### 聯絡方式

如果您對本隱私權政策有任何疑問，請在我們的 GitHub 儲存庫開啟 issue。
