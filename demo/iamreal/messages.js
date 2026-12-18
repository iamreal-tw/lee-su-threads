// Merge only into demo packages. Keys used by the badge and popup use the
// extension i18n API; the example conversation itself is in Traditional Chinese.
export const messages = {
  zh_TW: {
    name: '島民證明', enabled: '顯示島民證明（模擬資料）', open: '開啟模擬討論串',
    local: '只在範例頁顯示。資料留在這台裝置，關閉時清除。', close: '關閉',
    number: '島民編號', age: '$1 天前過卡', short: '[改填$1次]', count: '這張卡改填帳號 $1 次',
    unknown: '未提供改填次數', more: '＋$1 張', total: '共 $1 張，依上次過卡時間由近到遠排列。',
    history: '這張證明填寫過的 Threads 帳號', hidden: '〔已隱去的帳號〕', since: '$1 起',
    old: '舊帳號連結會開啟目前使用該名稱的個人檔案。', asOf: '資料截至 $1 · 模擬資料',
    disclaimer: '有人用一張自然人憑證，表示這個 Threads 帳號是台灣人。這不代表帳號屬於持卡人。',
  },
  zh_CN: {
    name: '岛民证明', enabled: '显示岛民证明（模拟数据）', open: '打开模拟讨论串',
    local: '仅在示例页显示。数据保存在本机，关闭时清除。', close: '关闭',
    number: '岛民编号', age: '$1 天前读卡', short: '[改填$1次]', count: '这张卡改填账号 $1 次',
    unknown: '未提供改填次数', more: '＋$1 张', total: '共 $1 张，按上次读卡时间从近到远排列。',
    history: '这张证明填写过的 Threads 账号', hidden: '〔账号已隐藏〕', since: '$1 起',
    old: '旧账号链接会打开目前使用该名称的个人主页。', asOf: '数据截至 $1 · 模拟数据',
    disclaimer: '有人用一张自然人凭证表示这个 Threads 账号是台湾人。这不代表账号属于持卡人。',
  },
  en: {
    name: 'Iamreal', enabled: 'Show Iamreal cards (demo)', open: 'Open sample thread',
    local: 'Sample page only. Data stays on this device and is cleared when switched off.', close: 'Close',
    number: 'Proof ID', age: 'Card read $1 days ago', short: '[Changed ×$1]', count: 'Account changes on this card: $1',
    unknown: 'Change count unavailable', more: '+$1 more', total: '$1 proofs, most recent card read first.',
    history: 'Threads accounts listed on this proof', hidden: 'Account hidden', since: 'Since $1',
    old: 'Older links open the profile currently using that username.', asOf: 'As of $1 · Sample data',
    disclaimer: 'Someone used a Citizen Digital Certificate to say this Threads account is Taiwanese. This does not establish that the account belongs to the cardholder.',
  },
  ja: {
    name: '島民証明', enabled: '島民証明を表示（デモ）', open: 'サンプルのスレッドを開く',
    local: 'サンプルページにのみ表示します。端末内のデータはオフにすると削除されます。', close: '閉じる',
    number: '島民番号', age: '$1 日前に読取', short: '[変更$1回]', count: 'このカードのアカウント変更は $1 回',
    unknown: '変更回数は不明です', more: '＋$1 枚', total: '全 $1 枚。最終読取日が新しい順に表示します。',
    history: 'この証明に記載された Threads アカウント', hidden: '非表示', since: '$1 から',
    old: '過去の名前のリンクは現在その名前を使うプロフィールを開きます。', asOf: '$1 時点 · サンプル',
    disclaimer: '誰かが台湾の自然人憑證を使い、この Threads アカウントは台湾人だと表明しました。カード所有者のアカウントとは限りません。',
  },
  ko: {
    name: '섬 주민 증명', enabled: '섬 주민 증명 표시 (데모)', open: '예시 스레드 열기',
    local: '예시 페이지에만 표시됩니다. 데이터는 이 기기에 저장되며 끄면 삭제됩니다.', close: '닫기',
    number: '증명 번호', age: '$1일 전 카드 사용', short: '[변경 $1회]', count: '이 카드의 계정 변경 횟수 $1회',
    unknown: '변경 횟수 정보 없음', more: '외 $1장', total: '총 $1장, 최근 카드 사용순입니다.',
    history: '이 증명에 기재된 Threads 계정', hidden: '숨겨진 계정', since: '$1부터',
    old: '이전 이름을 누르면 현재 해당 이름을 사용하는 프로필이 열립니다.', asOf: '$1 기준 · 예시 데이터',
    disclaimer: '누군가 대만 자연인 인증서로 이 Threads 계정이 대만인이라고 밝혔습니다. 계정이 카드 소유자의 것이라는 뜻은 아닙니다.',
  },
};
