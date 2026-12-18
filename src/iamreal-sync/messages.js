import { settingsMessages } from '../lib/iamreal/settingsMessages.js';

// Only the isolated sync build adds these messages to the extension catalog.
export const messages = {
  zh_TW: {
    name: 'Lee-Su-Threads · 島民證明同步測試版',
    ...settingsMessages.zh_TW,
    notice: '開啟後，擴充功能會從 test-data.iamreal.tw 整批下載島民證明總覽、帳號顯示設定、卡面對照檔和卡面清單，並依清單從 test.iamreal.tw 下載縮圖。使用期間，擴充功能每天最多更新一次資料。證明同步失敗時會稍後重試。未能取得的卡面留待下次同步時再下載。距上次成功同步滿 24 小時，就會暫停顯示島民證明，直到同步成功。提供檔案的服務可看到 IP 位址、連線時間、檔案路徑和瀏覽器資訊。同步時不會將你瀏覽過的帳號傳給檔案服務。可顯示的島民證明、縮圖和同步時間只保存在本機。瀏覽器可能快取總覽和帳號顯示設定，但不會快取卡面資料或縮圖。關閉同步後，擴充功能會清除島民證明、縮圖和同步資訊，保留確認紀錄和兩項標示設定。瀏覽器的快取也會保留。',
    off: '已關閉', waiting: '同步中…', error: '失敗，使用時重試',
    errorDetail: '同步失敗，已暫停顯示島民證明。使用期間會自動重試。',
    unavailable: '無法確認同步狀態', unknown: '不明', date: '資料發布日：$1',
  },
  zh_CN: {
    name: 'Lee-Su-Threads · 岛民证明同步测试版',
    ...settingsMessages.zh_CN,
    notice: '开启后，扩展程序会从 test-data.iamreal.tw 批量下载声明总览、账号显示设置、卡面对照表和卡面清单，并根据清单从 test.iamreal.tw 下载缩略图。使用期间，扩展程序每天最多更新一次数据。证明同步失败时会稍后重试。未能获取的卡面会在下次同步时再下载。距上次成功同步满 24 小时，就会暂停显示岛民证明，直到同步成功。提供文件的服务可以看到 IP 地址、连接时间、文件路径和浏览器信息。同步时不会将你浏览过的账号发送给文件服务。可显示的证明、缩略图和同步时间仅保存在本机。浏览器可能缓存总览和账号显示设置，但不会缓存卡面数据或缩略图。关闭同步后，扩展程序会清除证明、缩略图和同步信息，保留确认记录、两项标记设置和浏览器缓存。',
    off: '已关闭', waiting: '同步中…', error: '失败，使用时重试',
    errorDetail: '同步失败，已暂停显示岛民证明。使用期间会自动重试。',
    unavailable: '无法确认同步状态', unknown: '未知', date: '数据发布日期：$1',
  },
  en: {
    name: 'Lee-Su-Threads · Island Proof sync test',
    ...settingsMessages.en,
    notice: 'When enabled, the extension downloads the full declaration summary, account display settings, face map and face list from test-data.iamreal.tw. It downloads thumbnails from test.iamreal.tw based on the list. While in use, the extension updates at most once a day. It retries failed proof syncs later. Missing artwork is requested again at the next sync. It stops showing proofs after 24 hours without a successful check. The file service can see your IP address, connection time, file paths and browser information. Sync never sends the accounts you view to the file service. Visible proofs, thumbnails and the sync time stay on this device. The browser may cache the summary and account display settings. It does not cache artwork data or thumbnails. Turning sync off clears the extension’s sync data but keeps your confirmation, both marker preferences and the browser cache.',
    off: 'Off', waiting: 'Syncing…', error: 'Sync failed',
    errorDetail: 'Sync failed. Proofs are hidden until sync succeeds. The extension will retry automatically while in use.',
    unavailable: 'Status unavailable', unknown: 'Unknown', date: 'Published on $1',
  },
  ja: {
    name: 'Lee-Su-Threads · 島民証明同期テスト版',
    ...settingsMessages.ja,
    notice: 'オンにすると、拡張機能は test-data.iamreal.tw から申告の一覧、アカウントの表示設定、カードの絵柄の対応表と一覧を一括で取得します。一覧に基づいて test.iamreal.tw からサムネイルをダウンロードします。使用中は 1 日 1 回まで更新します。証明の同期に失敗した場合は後で再試行します。取得できなかった絵柄は次の同期時に再度ダウンロードします。前回の同期成功から 24 時間経つと、次の同期が成功するまで証明の表示を一時停止します。配信元には IP アドレス、接続時刻、ファイルパス、ブラウザー情報が伝わります。同期時に閲覧したアカウントを配信元に送信することはありません。表示可能な証明、サムネイル、同期時刻はこの端末にのみ保存します。ブラウザーは申告の一覧とアカウントの表示設定をキャッシュする場合があります。絵柄の情報とサムネイルはキャッシュしません。同期をオフにすると、拡張機能の同期データは削除されますが、確認の記録、2 つの表示設定とブラウザーのキャッシュは残ります。',
    off: 'オフ', waiting: '同期中…', error: '同期失敗',
    errorDetail: '同期できなかったため、証明の表示を一時停止しました。使用中は自動的に再試行します。',
    unavailable: '同期状況は不明', unknown: '不明', date: 'データ公開日：$1',
  },
  ko: {
    name: 'Lee-Su-Threads · 섬 주민 증명 동기화 테스트 버전',
    ...settingsMessages.ko,
    notice: '켜면 확장 프로그램이 test-data.iamreal.tw에서 전체 선언 요약, 계정 표시 설정, 카드별 디자인 정보와 디자인 목록을 한꺼번에 다운로드합니다. 목록에 따라 test.iamreal.tw에서 썸네일을 다운로드합니다. 사용 중에는 하루에 한 번까지 업데이트합니다. 증명 동기화에 실패하면 나중에 다시 시도합니다. 받지 못한 카드 디자인은 다음 동기화 때 다시 다운로드합니다. 마지막 동기화 성공 후 24시간이 지나면 다시 동기화될 때까지 증명 표시를 일시 중지합니다. 파일 제공자는 IP 주소, 연결 시각, 파일 경로 및 브라우저 정보를 볼 수 있습니다. 동기화할 때 열람한 계정을 파일 제공자에게 전송하지 않습니다. 표시 가능한 증명, 썸네일과 동기화 시각은 이 기기에만 저장됩니다. 브라우저는 요약과 계정 표시 설정을 캐시할 수 있지만 카드 디자인 정보와 썸네일은 캐시하지 않습니다. 동기화를 끄면 확장 프로그램의 동기화 데이터는 삭제되지만 확인 기록, 두 가지 표시 설정과 브라우저 캐시는 유지됩니다.',
    off: '꺼짐', waiting: '동기화 중…', error: '동기화 실패',
    errorDetail: '동기화에 실패하여 증명 표시를 일시 중지했습니다. 사용 중에는 자동으로 다시 시도합니다.',
    unavailable: '상태 확인 불가', unknown: '알 수 없음', date: '데이터 공개일 $1',
  },
};
