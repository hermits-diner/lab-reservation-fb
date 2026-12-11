// 배정미래고 실습실 예약 앱 - Firebase 웹 연결 정보
// 웹용 apiKey는 공개돼도 되는 값이다. 데이터 보호는 firestore.rules가 맡는다.
export const firebaseConfig = {
  apiKey: "AIzaSyAYDsmS_vSZ1jd-8P7oc_D7Tl1QEH5dhsw",
  authDomain: "baejeong-lab-booking.firebaseapp.com",
  projectId: "baejeong-lab-booking",
  storageBucket: "baejeong-lab-booking.firebasestorage.app",
  messagingSenderId: "851136188982",
  appId: "1:851136188982:web:b375cd04bc408a6f04fe97",
};

// 예약 문서 규칙 (앱에서 지켜야 하는 형식)
// 컬렉션: reservations
// 문서 ID: `${roomId}_${date}_${period}`  예) hair_2026-12-14_3
// 필드: roomId, roomName(rooms 문서의 name과 같아야 함), date('YYYY-MM-DD'),
//       period(정수 1~7), teacher(1~20자), purpose(1~100자), createdAt(serverTimestamp())
// 새 예약은 setDoc 대신 트랜잭션이나 '없을 때만 만들기'로 넣는다. 이미 있는 칸이면 거절된다.
// 취소는 deleteDoc. 오늘과 그 뒤 날짜의 예약만 지울 수 있다.
