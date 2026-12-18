import { messages as syncMessages } from './messages.js';
import { messages as badges } from '../../demo/iamreal/messages.js';

const labels = {
  zh_TW: {
    name: '島民證明（測試）', number: '島民編號開頭', age: '$1 天前用自然人憑證簽署',
  },
  zh_CN: {
    name: '岛民证明（测试）', number: '岛民编号开头', age: '$1 天前用自然人凭证签署',
    total: '共 $1 张，按上次签署日期从近到远排列。',
  },
  en: {
    name: 'Island Proof (test)', number: 'Proof ID starts with', age: 'Signed $1 days ago',
    total: '$1 proofs, most recently signed first.',
  },
  ja: {
    name: '島民証明（テスト）', number: '島民番号の先頭', age: '$1 日前に署名',
    total: '全 $1 件。最後に署名した日が新しい順に表示します。',
  },
  ko: {
    name: '섬 주민 증명(테스트)', number: '증명 번호 앞자리', age: '$1일 전 서명',
    total: '총 $1장, 마지막으로 서명한 날짜가 최근인 순서입니다.',
  },
};

export const messages = {};
for (const [locale, popup] of Object.entries(syncMessages)) {
  const strings = { ...popup };
  // Share card copy only. Sample controls, data and dates stay in the demo.
  for (const key of ['name', 'close', 'number', 'age', 'short', 'count', 'unknown', 'more', 'total',
    'history', 'hidden', 'since', 'old', 'disclaimer']) {
    strings['proof_' + key] = labels[locale][key] ?? badges[locale][key];
  }
  strings.proof_asOf = strings.date;
  strings.proof_unknownDate = strings.unknown;
  messages[locale] = strings;
}
