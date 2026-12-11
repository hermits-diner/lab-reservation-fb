// 로그인 없는 사용자 입장에서 보안 규칙을 실제 데이터베이스에 시험한다.
// 사용법: node scripts/rules-test.js
const PROJECT = 'baejeong-lab-booking';
const DOCS = `projects/${PROJECT}/databases/(default)/documents`;
const API = `https://firestore.googleapis.com/v1/${DOCS}`;
const COMMIT = `https://firestore.googleapis.com/v1/${DOCS}:commit`;

const str = (v) => ({ stringValue: v });
const int = (v) => ({ integerValue: String(v) });

function resv({ roomId = 'nursing', roomName = '간호 실습실', date = '2026-12-21', period = 1, teacher = '시험교사', purpose = '규칙 시험', extra } = {}) {
  const f = { roomId: str(roomId), roomName: str(roomName), date: str(date), period: int(period), teacher: str(teacher), purpose: str(purpose) };
  if (extra) Object.assign(f, extra);
  return f;
}

async function commit(write) {
  const r = await fetch(COMMIT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [write] }) });
  return r.status;
}
function create(id, fields, { precondition = true, transform = true } = {}) {
  const w = { update: { name: `${DOCS}/reservations/${id}`, fields } };
  if (transform) w.updateTransforms = [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }];
  if (precondition) w.currentDocument = { exists: false };
  return commit(w);
}
async function get(url) { return (await fetch(url)).status; }
async function del(path) { return (await fetch(`${API}/${path}`, { method: 'DELETE' })).status; }

const tests = [];
const t = (name, expectOk, fn) => tests.push({ name, expectOk, fn });

const ID = 'nursing_2026-12-21_1';
t('실습실 목록 읽기', true, () => get(`${API}/rooms`));
t('예약 목록 읽기', true, () => get(`${API}/reservations`));
t('올바른 새 예약 만들기', true, () => create(ID, resv()));
t('같은 실습실·날짜·교시 다시 예약 (중복)', false, () => create(ID, resv({ teacher: '다른교사' })));
t('같은 칸 덮어쓰기 시도 (중복 우회)', false, () => create(ID, resv({ teacher: '다른교사' }), { precondition: false }));
t('예약 내용 수정', false, () => commit({ update: { name: `${DOCS}/reservations/${ID}`, fields: { purpose: str('바꿈') } }, updateMask: { fieldPaths: ['purpose'] }, currentDocument: { exists: true } }));
t('지난 날짜 예약', false, () => create('nursing_2026-12-01_1', resv({ date: '2026-12-01' })));
t('8교시 예약', false, () => create('nursing_2026-12-21_8', resv({ period: 8 })));
t('0교시 예약', false, () => create('nursing_2026-12-21_0', resv({ period: 0 })));
t('문서 ID와 내용 불일치', false, () => create('nursing_2026-12-21_2', resv({ period: 3 })));
t('없는 실습실', false, () => create('gym_2026-12-21_1', resv({ roomId: 'gym', roomName: '체육관' })));
t('실습실 이름 위조', false, () => create('nursing_2026-12-22_1', resv({ date: '2026-12-22', roomName: '가짜 실습실' })));
t('허용되지 않은 필드 추가', false, () => create('nursing_2026-12-22_2', resv({ date: '2026-12-22', period: 2, extra: { admin: { booleanValue: true } } })));
t('createdAt 없이 예약', false, () => create('nursing_2026-12-22_3', resv({ date: '2026-12-22', period: 3 }), { transform: false }));
t('교사 이름 21자', false, () => create('nursing_2026-12-22_4', resv({ date: '2026-12-22', period: 4, teacher: '가'.repeat(21) })));
t('빈 사용 목적', false, () => create('nursing_2026-12-22_5', resv({ date: '2026-12-22', period: 5, purpose: '' })));
t('날짜 형식 오류', false, () => create('nursing_2026-13-40_1', resv({ date: '2026-13-40' })));
t('실습실 추가', false, () => commit({ update: { name: `${DOCS}/rooms/gym`, fields: { name: str('체육관') } } }));
t('실습실 삭제', false, () => del('rooms/hair'));
t('다른 컬렉션에 쓰기', false, () => commit({ update: { name: `${DOCS}/secrets/x`, fields: { a: str('b') } } }));
t('다른 컬렉션 읽기', false, () => get(`${API}/secrets`));
t('지난 예약 취소', false, () => del('reservations/hair_2026-12-08_2'));
t('앞으로의 예약 취소', true, () => del(`reservations/${ID}`));

(async () => {
  let pass = 0;
  for (const { name, expectOk, fn } of tests) {
    const s = await fn();
    const ok = s >= 200 && s < 300;
    const good = ok === expectOk;
    if (good) pass++;
    console.log(`${good ? 'PASS' : 'FAIL'} | ${expectOk ? '허용' : '차단'} 기대 | HTTP ${s} | ${name}`);
  }
  console.log(`\n${pass}/${tests.length} 통과`);
  process.exit(pass === tests.length ? 0 : 1);
})();
