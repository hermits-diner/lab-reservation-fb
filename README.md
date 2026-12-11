# 실습실 예약 (배정미래고)

선생님들이 로그인 없이 함께 쓰는 실습실 예약표입니다. 화면은 `index.html` 한 파일이고, 데이터는 Firebase Cloud Firestore(서울 지역)에 저장합니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.html` | 예약 화면 (날짜별 실습실 × 1~7교시 표, 예약·취소, 실시간 반영) |
| `firestore.rules` | 보안 규칙. 읽기·새 예약·오늘 이후 예약 취소만 허용 |
| `firestore.indexes.json` | 조회용 색인 |
| `firebase-config.js` | 웹용 공개 설정값과 예약 문서 형식 |
| `scripts/rules-test.js` | 보안 규칙 점검 (`node scripts/rules-test.js`) |
| `scripts/ui_test.py` | 화면 점검 (Playwright) |
| `scripts/seed.js` | 실습실 목록과 가상 예약 입력 (Firebase CLI 로그인 필요) |

## 데이터 구조

- `rooms/{roomId}`: `name`, `order`
- `reservations/{roomId}_{YYYY-MM-DD}_{교시}`: `roomId`, `roomName`, `date`, `period`(1~7), `teacher`, `purpose`, `createdAt`

문서 ID가 실습실·날짜·교시로 정해져 있어서 같은 칸은 한 번만 예약됩니다.

## 키에 대해

`index.html`과 `firebase-config.js`에 들어 있는 `apiKey`는 Firebase 웹용 공개 값입니다. 비밀 키가 아니며, 데이터 보호는 `firestore.rules`가 맡습니다. 관리자용 비밀 키는 이 저장소에 없습니다.

## 규칙 배포

```
npx firebase-tools deploy --only firestore
```

학생 개인정보(이름, 학번, 연락처, 건강 정보)는 예약에 적지 않습니다.
