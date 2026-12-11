// 실습실 목록과 가상 예약 10건을 관리자 권한으로 넣는다.
// 사용법: node scripts/seed.js <firebase-tools 폴더>
// 이미 로그인된 Firebase CLI 계정을 쓴다. 토큰은 화면에 출력하지 않는다.
const path = require('path');
const os = require('os');
const fs = require('fs');

const FT = process.argv[2];
const PROJECT = 'baejeong-lab-booking';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const rooms = [
  ['hair', '헤어 실습실'],
  ['skin', '피부 실습실'],
  ['nail', '네일 실습실'],
  ['makeup', '메이크업 실습실'],
  ['basic-design', '기초디자인실'],
  ['applied-design', '응용디자인실'],
  ['visual-design', '시각디자인실'],
  ['product-design', '제품디자인실'],
  ['nursing', '간호 실습실'],
];
const roomName = Object.fromEntries(rooms);

// 가상 예약: 이번 주(12/7~12/11) 4건, 다음 주(12/14~12/18) 6건
const reservations = [
  ['hair', '2026-12-08', 2, '김서연', '2학년 업스타일 실습'],
  ['nursing', '2026-12-09', 3, '이준호', '활력징후 측정 실습'],
  ['visual-design', '2026-12-10', 5, '박민지', '포스터 디자인 수행평가'],
  ['nail', '2026-12-11', 1, '최현우', '젤 네일 기초 실습'],
  ['makeup', '2026-12-14', 4, '정하은', '무대 분장 실습'],
  ['skin', '2026-12-15', 2, '강도윤', '클렌징·딥클렌징 실습'],
  ['basic-design', '2026-12-15', 6, '윤지아', '색채 구성 실기'],
  ['product-design', '2026-12-16', 3, '한승민', '3D 모델링 시제품 제작'],
  ['applied-design', '2026-12-17', 7, '오유진', '패키지 디자인 발표'],
  ['hair', '2026-12-18', 5, '김서연', '커트 기초 평가'],
];

async function token() {
  const store = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  const conf = JSON.parse(fs.readFileSync(store, 'utf8'));
  const auth = require(path.join(FT, 'lib', 'auth.js'));
  const t = await auth.getAccessToken(conf.tokens.refresh_token, []);
  return t.access_token;
}

const str = (v) => ({ stringValue: v });
const int = (v) => ({ integerValue: String(v) });

async function main() {
  const access = await token();
  const writes = [];

  rooms.forEach(([id, name], i) => {
    writes.push({
      update: { name: `${BASE.replace('https://firestore.googleapis.com/v1/', '')}/rooms/${id}`, fields: { name: str(name), order: int(i + 1) } },
    });
  });

  for (const [roomId, date, period, teacher, purpose] of reservations) {
    const id = `${roomId}_${date}_${period}`;
    writes.push({
      update: {
        name: `${BASE.replace('https://firestore.googleapis.com/v1/', '')}/reservations/${id}`,
        fields: { roomId: str(roomId), roomName: str(roomName[roomId]), date: str(date), period: int(period), teacher: str(teacher), purpose: str(purpose) },
      },
      updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
      currentDocument: { exists: false },
    });
  }

  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes }),
  });
  const body = await res.json();
  if (!res.ok) {
    console.log('실패', res.status, JSON.stringify(body.error && { code: body.error.code, status: body.error.status, message: body.error.message }));
    process.exit(1);
  }
  console.log(`성공: 실습실 ${rooms.length}개, 예약 ${reservations.length}건 입력`);
}

main().catch((e) => { console.log('오류', e.message); process.exit(1); });
