# 예약 화면을 실제 브라우저 두 창으로 시험한다.
# 사용법: (index.html 폴더에서 http 서버를 8765로 띄운 뒤) python -I scripts/ui_test.py <스크린샷 폴더>
import sys, json, urllib.request, re, time
from playwright.sync_api import sync_playwright, expect

OUT = sys.argv[1]
URL = "http://localhost:8765/index.html"
DAY = "2026-12-14"
API = "https://firestore.googleapis.com/v1/projects/baejeong-lab-booking/databases/(default)/documents"
results = []

def check(name, fn):
    try:
        fn(); results.append(("PASS", name))
    except Exception as e:
        results.append(("FAIL", f"{name} :: {str(e).splitlines()[0][:200]}"))

def cell(page, room, p):
    return page.locator(f'button.cell[aria-label^="{room} {p}교시"]')

def rest_create(room_id, room_name, period, teacher, purpose):
    body = {"writes": [{
        "update": {"name": f"projects/baejeong-lab-booking/databases/(default)/documents/reservations/{room_id}_{DAY}_{period}",
                   "fields": {"roomId": {"stringValue": room_id}, "roomName": {"stringValue": room_name}, "date": {"stringValue": DAY},
                              "period": {"integerValue": str(period)}, "teacher": {"stringValue": teacher}, "purpose": {"stringValue": purpose}}},
        "updateTransforms": [{"fieldPath": "createdAt", "setToServerValue": "REQUEST_TIME"}],
        "currentDocument": {"exists": False}}]}
    req = urllib.request.Request(API + ":commit", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}, method="POST")
    return urllib.request.urlopen(req).status

def rest_delete(doc):
    try:
        urllib.request.urlopen(urllib.request.Request(f"{API}/reservations/{doc}", method="DELETE"))
    except Exception:
        pass

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctxA, ctxB = br.new_context(viewport={"width": 1280, "height": 800}), br.new_context(viewport={"width": 1280, "height": 800})
    A, B = ctxA.new_page(), ctxB.new_page()
    console_errors = []
    A.on("pageerror", lambda e: console_errors.append(str(e)))
    A.goto(f"{URL}?date={DAY}"); B.goto(f"{URL}?date={DAY}")

    check("A창 실시간 연결", lambda: expect(A.locator("#status")).to_have_text("실시간 연결됨", timeout=20000))
    check("B창 실시간 연결", lambda: expect(B.locator("#status")).to_have_text("실시간 연결됨", timeout=20000))
    check("실습실 9곳 표시", lambda: expect(A.locator("#grid tr")).to_have_count(9))
    check("기존 예약(메이크업 4교시 정하은) 표시", lambda: expect(cell(A, "메이크업 실습실", 4)).to_contain_text("정하은"))
    check("날짜 라벨", lambda: expect(A.locator("#dateLabel")).to_have_text("12월 14일 (월)"))
    check("오류 상자 숨김", lambda: expect(A.locator("#error")).to_be_hidden())
    A.screenshot(path=f"{OUT}/1-table.png", full_page=False)

    # 예약 → 다른 창에 반영
    def book():
        cell(A, "간호 실습실", 1).click()
        expect(A.locator("#bookDlg")).to_be_visible()
        A.fill("#teacher", "시험교사"); A.fill("#purpose", "화면 시험 예약")
        A.screenshot(path=f"{OUT}/2-book-dialog.png")
        A.click("#bookSubmit")
        expect(A.locator("#bookDlg")).to_be_hidden(timeout=10000)
        expect(cell(A, "간호 실습실", 1)).to_contain_text("시험교사")
    check("빈칸 눌러 예약", book)
    check("다른 창(B)에 예약이 곧 보임", lambda: expect(cell(B, "간호 실습실", 1)).to_contain_text("시험교사", timeout=8000))

    # 대화상자를 연 사이 다른 선생님이 먼저 예약
    def race_live():
        cell(A, "간호 실습실", 2).click()
        A.fill("#teacher", "늦은교사"); A.fill("#purpose", "같은 칸 시도")
        rest_create("nursing", "간호 실습실", 2, "먼저교사", "먼저 예약")
        expect(A.locator("#bookMsg")).to_contain_text("방금 다른 선생님이 예약했습니다", timeout=8000)
        expect(A.locator("#bookSubmit")).to_be_disabled()
        A.screenshot(path=f"{OUT}/3-taken.png")
        A.click("#bookClose")
    check("먼저 예약된 칸 안내(실시간)", race_live)

    # 화면 갱신 전에 저장 버튼을 눌러도 데이터베이스에서 막히고 안내되는지
    def race_tx():
        cell(A, "간호 실습실", 3).click()
        A.fill("#teacher", "늦은교사"); A.fill("#purpose", "같은 칸 시도")
        rest_create("nursing", "간호 실습실", 3, "먼저교사", "먼저 예약")
        A.click("#bookSubmit", force=True)
        expect(A.locator("#bookMsg")).to_contain_text("방금 다른 선생님이 예약했습니다", timeout=8000)
        expect(cell(A, "간호 실습실", 3)).to_contain_text("먼저교사", timeout=8000)
        A.click("#bookClose")
    check("동시에 눌러도 중복 예약 안 됨", race_tx)

    # 취소: 한 번 더 묻고 취소
    def cancel():
        cell(A, "간호 실습실", 1).click()
        expect(A.locator("#cancelDlg")).to_be_visible()
        expect(A.locator("#cancelDlg h2")).to_have_text("이 예약을 취소할까요?")
        A.screenshot(path=f"{OUT}/4-cancel-dialog.png")
        A.click("#cancelSubmit")
        expect(A.locator("#cancelDlg")).to_be_hidden(timeout=10000)
        expect(cell(A, "간호 실습실", 1)).to_have_class(re.compile("empty"))
    check("예약한 칸 눌러 확인 후 취소", cancel)
    check("다른 창(B)에서도 취소가 곧 보임", lambda: expect(cell(B, "간호 실습실", 1)).to_have_class(re.compile("empty"), timeout=8000))

    def cancel_keep():
        cell(A, "간호 실습실", 2).click()
        A.click("#cancelClose")
        expect(cell(A, "간호 실습실", 2)).to_contain_text("먼저교사")
    check("'그대로 두기'를 누르면 취소 안 됨", cancel_keep)

    # 지난 날짜
    def past():
        A.fill("#datePick", "2026-12-08"); A.dispatch_event("#datePick", "change")
        expect(cell(A, "헤어 실습실", 2)).to_contain_text("김서연", timeout=8000)
        expect(cell(A, "헤어 실습실", 2)).to_be_disabled()
        expect(cell(A, "헤어 실습실", 3)).to_be_disabled()
        expect(A.locator("#note")).to_contain_text("지난 날짜")
    check("지난 날짜는 보기만 가능", past)

    def arrows():
        A.click("#nextDay"); expect(A.locator("#dateLabel")).to_have_text("12월 9일 (수)")
        expect(cell(A, "간호 실습실", 3)).to_contain_text("이준호", timeout=8000)
    check("다음 날 버튼", arrows)

    # 아래 안내가 늘 보이는지 (좁은 화면 + 스크롤)
    def privacy():
        A.set_viewport_size({"width": 390, "height": 700})
        A.mouse.wheel(0, 3000)
        f = A.locator("footer.privacy")
        expect(f).to_be_in_viewport()
        expect(f).to_contain_text("학생 개인정보는 적지 마세요")
        A.screenshot(path=f"{OUT}/5-mobile.png")
    check("학생 개인정보 안내가 늘 보임", privacy)

    # 데이터베이스 서버를 막았을 때 빨간 오류
    def db_blocked():
        c = br.new_context(); p = c.new_page()
        p.route(re.compile(r"firestore\.googleapis\.com"), lambda r: r.abort())
        p.goto(f"{URL}?date={DAY}")
        e = p.locator("#error")
        expect(e).to_be_visible(timeout=20000)
        expect(e).to_contain_text("연결하지 못했어요", timeout=20000)
        assert "비어 있어요" not in e.inner_text(), e.inner_text()
        color = e.evaluate("el => getComputedStyle(el).color")
        assert color == "rgb(198, 40, 40)", color
        p.screenshot(path=f"{OUT}/6-db-error.png"); c.close()
    check("데이터베이스 연결 실패 시 빨간 글씨 이유", db_blocked)

    def sdk_blocked():
        c = br.new_context(); p = c.new_page()
        p.route(re.compile(r"gstatic\.com"), lambda r: r.abort())
        p.goto(f"{URL}?date={DAY}")
        expect(p.locator("#error")).to_contain_text("www.gstatic.com", timeout=15000)
        c.close()
    check("연결 프로그램을 못 불러올 때 빨간 글씨 이유", sdk_blocked)

    check("페이지 스크립트 오류 없음", lambda: (_ for _ in ()).throw(AssertionError(console_errors)) if console_errors else None)
    br.close()

rest_delete(f"nursing_{DAY}_1"); rest_delete(f"nursing_{DAY}_2"); rest_delete(f"nursing_{DAY}_3")
for s, n in results: print(f"{s} | {n}")
print(f"\n{sum(1 for s,_ in results if s=='PASS')}/{len(results)} 통과")
