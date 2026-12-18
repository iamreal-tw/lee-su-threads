// Only the isolated sync build adds these messages to the extension catalog.
export const messages = {
  zh_TW: {
    name: 'Lee-Su-Threads · 島民證明同步測試版',
    toggle: '同步島民證明（測試版）',
    notice: '開啟後，擴充功能會從 test-data.iamreal.tw 整批下載島民證明總覽和帳號顯示設定。提供檔案的服務可看到 IP 位址、連線時間、檔案路徑和瀏覽器資訊。同步時不會將你瀏覽過的帳號傳給檔案服務。可顯示的島民證明和同步時間只保存在本機，關閉同步後就會清除。',
    off: '已關閉', waiting: '正在準備資料…', ready: '同步完成', error: '同步失敗，請關閉後再開啟。',
    unavailable: '無法確認同步狀態，請重試。', unknown: '不明', date: '資料發布日：$1', synced: '本機同步時間：$1',
  },
  zh_CN: {
    name: 'Lee-Su-Threads · 岛民证明同步测试版',
    toggle: '同步岛民证明（测试版）',
    notice: '开启后，扩展程序会从 test-data.iamreal.tw 批量下载声明总览和账号显示设置。提供文件的服务可以看到 IP 地址、连接时间、文件路径和浏览器信息。同步时不会将你浏览过的账号发送给文件服务。可显示的证明和同步时间仅保存在本机，关闭同步后即清除。',
    off: '已关闭', waiting: '正在准备数据…', ready: '同步完成', error: '同步失败，请关闭后重新开启。',
    unavailable: '无法确认同步状态，请重试。', unknown: '未知', date: '数据发布日期：$1', synced: '本地同步时间：$1',
  },
  en: {
    name: 'Lee-Su-Threads · Island Proof sync test',
    toggle: 'Sync Island Proofs (test build)',
    notice: 'When enabled, the extension downloads the full declaration summary and account display settings from test-data.iamreal.tw. The file service can see your IP address, connection time, file paths and browser information. Sync never sends the accounts you view to the file service. Visible proofs and the sync time stay on this device. Turning sync off clears them.',
    off: 'Off', waiting: 'Preparing data…', ready: 'Sync complete', error: 'Sync failed. Turn sync off and back on to retry.',
    unavailable: 'Unable to confirm sync status. Please retry.', unknown: 'Unknown', date: 'Published on $1', synced: 'Synced locally on $1',
  },
  ja: {
    name: 'Lee-Su-Threads · 島民証明同期テスト版',
    toggle: '島民証明を同期（テスト版）',
    notice: 'オンにすると、拡張機能は test-data.iamreal.tw から申告の一覧とアカウントの表示設定を一括で取得します。配信元には IP アドレス、接続時刻、ファイルパス、ブラウザー情報が伝わります。同期時に閲覧したアカウントを配信元に送信することはありません。表示可能な証明と同期時刻はこの端末にのみ保存し、オフにすると削除します。',
    off: 'オフ', waiting: 'データを準備中…', ready: '同期完了', error: '同期できませんでした。一度オフにしてから再度オンにしてください。',
    unavailable: '同期状況を確認できません。もう一度お試しください。', unknown: '不明', date: 'データ公開日：$1', synced: '端末の同期日時：$1',
  },
  ko: {
    name: 'Lee-Su-Threads · 섬 주민 증명 동기화 테스트 버전',
    toggle: '섬 주민 증명 동기화(테스트 버전)',
    notice: '켜면 확장 프로그램이 test-data.iamreal.tw에서 전체 선언 요약과 계정 표시 설정을 한꺼번에 다운로드합니다. 파일 제공자는 IP 주소, 연결 시각, 파일 경로 및 브라우저 정보를 볼 수 있습니다. 동기화할 때 열람한 계정을 파일 제공자에게 전송하지 않습니다. 표시 가능한 증명과 동기화 시각은 이 기기에만 저장되며 동기화를 끄면 삭제됩니다.',
    off: '꺼짐', waiting: '데이터 준비 중…', ready: '동기화 완료', error: '동기화에 실패했습니다. 껐다가 다시 켜 주세요.',
    unavailable: '동기화 상태를 확인할 수 없습니다. 다시 시도해 주세요.', unknown: '알 수 없음', date: '데이터 공개일 $1', synced: '기기 동기화 시각 $1',
  },
};
