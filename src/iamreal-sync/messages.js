import { settingsMessages } from '../lib/iamreal/settingsMessages.js';

const chineseSection = '選用的島民證明同步僅測試版';
const englishSection = 'optional-island-proof-sync-test-build-only';

// Only the isolated sync build adds these messages to the extension catalog.
export const messages = {
  zh_TW: {
    name: 'Lee-Su-Threads · 島民證明同步測試版',
    ...settingsMessages.zh_TW,
    privacySection: chineseSection,
    notice: '開啟後，擴充功能會從島民證明網站整批下載公開資料，使用期間每天最多更新一次。擴充功能在本機比對並在帳號旁顯示島民證明，不會把你瀏覽過的帳號傳給該網站。關閉後會清除已同步的資料。',
    details: '詳細說明',
    off: '已關閉', waiting: '同步中…', error: '同步失敗',
    errorDetail: '同步失敗，已暫停顯示島民證明。使用期間會自動重試。',
    unavailable: '無法確認同步狀態', unknown: '不明', date: '資料發布日：$1',
  },
  zh_CN: {
    name: 'Lee-Su-Threads · 岛民证明同步测试版',
    ...settingsMessages.zh_CN,
    privacySection: chineseSection,
    notice: '开启后，扩展程序会从岛民证明网站批量下载公开数据，使用期间每天最多更新一次。扩展程序在本机比对并在账号旁显示岛民证明，不会把你浏览过的账号发送给该网站。关闭后会清除已同步的数据。',
    details: '详细说明',
    off: '已关闭', waiting: '同步中…', error: '同步失败',
    errorDetail: '同步失败，已暂停显示岛民证明。使用期间会自动重试。',
    unavailable: '无法确认同步状态', unknown: '未知', date: '数据发布日期：$1',
  },
  en: {
    name: 'Lee-Su-Threads · Island Proof sync test',
    ...settingsMessages.en,
    privacySection: englishSection,
    notice: 'The extension downloads public data in bulk from Island Proof and updates it at most once a day while in use. It matches accounts on your device to show proofs next to them without sending the accounts you view to Island Proof. Turning this off clears the synced data.',
    details: 'Learn more',
    off: 'Off', waiting: 'Syncing…', error: 'Sync failed',
    errorDetail: 'Sync failed. Proofs are hidden until sync succeeds. The extension will retry automatically while in use.',
    unavailable: 'Status unavailable', unknown: 'Unknown', date: 'Published on $1',
  },
  ja: {
    name: 'Lee-Su-Threads · 島民証明同期テスト版',
    ...settingsMessages.ja,
    privacySection: englishSection,
    notice: '島民証明のサイトから公開データを一括でダウンロードし、使用中は 1 日 1 回まで更新します。端末上で照合してアカウントの横に島民証明を表示し、閲覧したアカウントを島民証明のサイトに送信することはありません。オフにすると同期したデータは削除されます。',
    details: '詳しく見る',
    off: 'オフ', waiting: '同期中…', error: '同期失敗',
    errorDetail: '同期できなかったため、証明の表示を一時停止しました。使用中は自動的に再試行します。',
    unavailable: '同期状況は不明', unknown: '不明', date: 'データ公開日：$1',
  },
  ko: {
    name: 'Lee-Su-Threads · 섬 주민 증명 동기화 테스트 버전',
    ...settingsMessages.ko,
    privacySection: englishSection,
    notice: '섬 주민 증명 사이트에서 공개 데이터를 한꺼번에 내려받고 사용 중에는 하루에 한 번까지 업데이트합니다. 기기에서 계정을 대조해 계정 옆에 증명을 표시하며, 열람한 계정은 섬 주민 증명 사이트로 전송하지 않습니다. 이 기능을 끄면 동기화한 데이터가 삭제됩니다.',
    details: '자세히 보기',
    off: '꺼짐', waiting: '동기화 중…', error: '동기화 실패',
    errorDetail: '동기화에 실패하여 증명 표시를 일시 중지했습니다. 사용 중에는 자동으로 다시 시도합니다.',
    unavailable: '상태 확인 불가', unknown: '알 수 없음', date: '데이터 공개일 $1',
  },
};
