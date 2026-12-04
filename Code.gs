/**
 * [2026 성경통독 - 오늘 읽을 분량을 체크하면 구글 시트 통독표의 해당 칸이 색칠된다]
 * 이 파일 하나만 스프레드시트의 Apps Script 편집기에 붙여넣으면 된다. 화면은 맨 아래 getHtmlContent에 있다.
 * 이름이 _로 끝나는 함수는 google.script.run으로 호출할 수 없는 내부 함수다.
 */

const PAGE_TITLE = '2026 성경통독';
const TIME_ZONE = 'Asia/Seoul';
const TRACKER_SHEET_NAME = '통독표';
const FIRST_CHAPTER_COLUMN = 2; // A열은 책 이름
const EMPTY_CELL_COLOR = '#ffffff';
const NO_CHAPTER_COLOR = '#f1f5f9'; // 그 책에 없는 장
const BORDER_COLOR = '#cbd5e1';
const SECTION_COLOR = '#e2e8f0'; // '구약', '신약' 제목 줄

// 읽은 칸은 책 묶음마다 다른 형광펜 색으로 칠한다.
const GROUP_COLORS = {
  율법서: '#f9a8d4',
  역사서: '#fdba74',
  시가서: '#fde047',
  선지서: '#86efac',
  복음서: '#7dd3fc',
  서신서: '#c4b5fd',
  계시록: '#5eead4'
};

// [책 이름, 장 수, 묶음]
const BOOKS = [
  ['창세기', 50, '율법서'], ['출애굽기', 40, '율법서'], ['레위기', 27, '율법서'], ['민수기', 36, '율법서'], ['신명기', 34, '율법서'],
  ['여호수아', 24, '역사서'], ['사사기', 21, '역사서'], ['룻기', 4, '역사서'], ['사무엘상', 31, '역사서'], ['사무엘하', 24, '역사서'],
  ['열왕기상', 22, '역사서'], ['열왕기하', 25, '역사서'], ['역대상', 29, '역사서'], ['역대하', 36, '역사서'], ['에스라', 10, '역사서'],
  ['느헤미야', 13, '역사서'], ['에스더', 10, '역사서'],
  ['욥기', 42, '시가서'], ['시편', 150, '시가서'], ['잠언', 31, '시가서'], ['전도서', 12, '시가서'], ['아가', 8, '시가서'],
  ['이사야', 66, '선지서'], ['예레미야', 52, '선지서'], ['예레미야애가', 5, '선지서'], ['에스겔', 48, '선지서'], ['다니엘', 12, '선지서'],
  ['호세아', 14, '선지서'], ['요엘', 3, '선지서'], ['아모스', 9, '선지서'], ['오바댜', 1, '선지서'], ['요나', 4, '선지서'],
  ['미가', 7, '선지서'], ['나훔', 3, '선지서'], ['하박국', 3, '선지서'], ['스바냐', 3, '선지서'], ['학개', 2, '선지서'],
  ['스가랴', 14, '선지서'], ['말라기', 4, '선지서'],
  ['마태복음', 28, '복음서'], ['마가복음', 16, '복음서'], ['누가복음', 24, '복음서'], ['요한복음', 21, '복음서'], ['사도행전', 28, '역사서'],
  ['로마서', 16, '서신서'], ['고린도전서', 16, '서신서'], ['고린도후서', 13, '서신서'], ['갈라디아서', 6, '서신서'], ['에베소서', 6, '서신서'],
  ['빌립보서', 4, '서신서'], ['골로새서', 4, '서신서'], ['데살로니가전서', 5, '서신서'], ['데살로니가후서', 3, '서신서'], ['디모데전서', 6, '서신서'],
  ['디모데후서', 4, '서신서'], ['디도서', 3, '서신서'], ['빌레몬서', 1, '서신서'], ['히브리서', 13, '서신서'], ['야고보서', 5, '서신서'],
  ['베드로전서', 5, '서신서'], ['베드로후서', 3, '서신서'], ['요한일서', 5, '서신서'], ['요한이서', 1, '서신서'], ['요한삼서', 1, '서신서'],
  ['유다서', 1, '서신서'], ['요한계시록', 22, '계시록']
];
const MAX_CHAPTERS = Math.max.apply(null, BOOKS.map(book => book[1]));
const OLD_TESTAMENT_BOOK_COUNT = 39; // 창세기~말라기
// 1행은 장 번호, 2행은 '구약', 그 아래 구약 39권, 그다음 '신약' 줄과 신약 27권.
const OLD_TESTAMENT_ROW = 2;
const NEW_TESTAMENT_ROW = OLD_TESTAMENT_ROW + OLD_TESTAMENT_BOOK_COUNT + 1;
const LAST_ROW = NEW_TESTAMENT_ROW + BOOKS.length - OLD_TESTAMENT_BOOK_COUNT;

// 날짜 다음에 "책 시작~끝"을 쓰고, 하루에 여러 권이면 쉼표로 나눈다. 줄이 없는 날은 쉬는 날이다.
const READING_PLAN = `
2026-01-01 창세기 1~3
2026-01-02 창세기 4~6
2026-01-03 창세기 7~9
2026-01-04 창세기 10~12
2026-01-05 창세기 13~16
2026-01-06 창세기 17~19
2026-01-07 창세기 20~22
2026-01-08 창세기 23~24
2026-01-09 창세기 25~27
2026-01-10 창세기 28~30
2026-01-11 창세기 31~32
2026-01-12 창세기 33~35
2026-01-13 창세기 36~37
2026-01-14 창세기 38~40
2026-01-15 창세기 41~42
2026-01-16 창세기 43~45
2026-01-17 창세기 46~48
2026-01-18 창세기 49~50
2026-01-19 출애굽기 1~4
2026-01-20 출애굽기 5~8
2026-01-21 출애굽기 9~11
2026-01-22 출애굽기 12~14
2026-01-23 출애굽기 15~17
2026-01-24 출애굽기 18~20
2026-01-25 출애굽기 21~23
2026-01-26 출애굽기 24~26
2026-01-27 출애굽기 27~29
2026-01-28 출애굽기 30~32
2026-01-29 출애굽기 33~35
2026-01-30 출애굽기 36~38
2026-01-31 출애굽기 39~40
2026-02-01 레위기 1~4
2026-02-02 레위기 5~7
2026-02-03 레위기 8~10
2026-02-04 레위기 11~12
2026-02-05 레위기 13~14
2026-02-06 레위기 15~17
2026-02-07 레위기 18~20
2026-02-08 레위기 21~23
2026-02-09 레위기 24~25
2026-02-10 레위기 26~27
2026-02-11 민수기 1~2
2026-02-12 민수기 3~4
2026-02-13 민수기 5~6
2026-02-14 민수기 7~8
2026-02-15 민수기 9~11
2026-02-19 민수기 12~14
2026-02-20 민수기 15~16
2026-02-21 민수기 17~20
2026-02-22 민수기 21~23
2026-02-23 민수기 24~26
2026-02-24 민수기 27~29
2026-02-25 민수기 30~31
2026-02-26 민수기 32~33
2026-02-27 민수기 34~36
2026-02-28 신명기 1~2
2026-03-01 신명기 3~4
2026-03-02 신명기 5~7
2026-03-03 신명기 8~10
2026-03-04 신명기 11~13
2026-03-05 신명기 14~16
2026-03-06 신명기 17~20
2026-03-07 신명기 21~24
2026-03-08 신명기 25~27
2026-03-09 신명기 28~29
2026-03-10 신명기 30~31
2026-03-11 신명기 32~34
2026-03-12 여호수아 1~4
2026-03-13 여호수아 5~8
2026-03-14 여호수아 9~11
2026-03-15 여호수아 12~14
2026-03-16 여호수아 15~17
2026-03-17 여호수아 18~20
2026-03-18 여호수아 21~22
2026-03-19 여호수아 23~24
2026-03-20 사사기 1~3
2026-03-21 사사기 4~6
2026-03-22 사사기 7~8
2026-03-23 사사기 9~10
2026-03-24 사사기 11~14
2026-03-25 사사기 15~18
2026-03-26 사사기 19~21
2026-03-27 룻기 1~4
2026-03-28 사무엘상 1~3
2026-03-29 사무엘상 4~8
2026-03-30 사무엘상 9~12
2026-03-31 사무엘상 13~14
2026-04-01 사무엘상 15~17
2026-04-02 사무엘상 18~20
2026-04-03 사무엘상 21~24
2026-04-04 사무엘상 25~27
2026-04-05 사무엘상 28~31
2026-04-06 사무엘하 1~3
2026-04-07 사무엘하 4~7
2026-04-08 사무엘하 8~12
2026-04-09 사무엘하 13~15
2026-04-10 사무엘하 16~18
2026-04-11 사무엘하 19~21
2026-04-12 사무엘하 22~24
2026-04-13 열왕기상 1~2
2026-04-14 열왕기상 3~5
2026-04-15 열왕기상 6~7
2026-04-16 열왕기상 8~9
2026-04-17 열왕기상 10~11
2026-04-18 열왕기상 12~14
2026-04-19 열왕기상 15~17
2026-04-20 열왕기상 18~20
2026-04-21 열왕기상 21~22
2026-04-22 열왕기하 1~3
2026-04-23 열왕기하 4~6
2026-04-24 열왕기하 7~9
2026-04-25 열왕기하 10~13
2026-04-26 열왕기하 14~16
2026-04-27 열왕기하 17~18
2026-04-28 열왕기하 19~21
2026-04-29 열왕기하 22~25
2026-04-30 역대상 1~2
2026-05-01 역대상 3~5
2026-05-02 역대상 6~7
2026-05-03 역대상 8~10
2026-05-04 역대상 11~13
2026-05-05 역대상 14~16
2026-05-06 역대상 17~20
2026-05-07 역대상 21~23
2026-05-08 역대상 24~26
2026-05-09 역대상 27~29
2026-05-10 역대하 1~5
2026-05-11 역대하 6~8
2026-05-12 역대하 9~12
2026-05-13 역대하 13~17
2026-05-14 역대하 18~20
2026-05-15 역대하 21~24
2026-05-16 역대하 25~28
2026-05-17 역대하 29~31
2026-05-18 역대하 32~34
2026-05-19 역대하 35~36
2026-05-20 에스라 1~2
2026-05-21 에스라 3~6
2026-05-22 에스라 7~10
2026-05-23 느헤미야 1~4
2026-05-24 느헤미야 5~7
2026-05-25 느헤미야 8~10
2026-05-26 느헤미야 11~13
2026-05-27 에스더 1~5
2026-05-28 에스더 6~10
2026-05-29 욥기 1~4
2026-05-30 욥기 5~7
2026-05-31 욥기 8~11
2026-06-01 욥기 12~14
2026-06-02 욥기 15~18
2026-06-03 욥기 19~21
2026-06-04 욥기 22~25
2026-06-05 욥기 26~29
2026-06-06 욥기 30~31
2026-06-07 욥기 32~34
2026-06-08 욥기 35~37
2026-06-09 욥기 38~39
2026-06-10 욥기 40~42
2026-06-11 시편 1~8
2026-06-12 시편 9~16
2026-06-13 시편 17~20
2026-06-14 시편 21~25
2026-06-15 시편 26~31
2026-06-16 시편 32~35
2026-06-17 시편 36~38
2026-06-18 시편 39~44
2026-06-19 시편 45~50
2026-06-20 시편 51~57
2026-06-21 시편 58~65
2026-06-22 시편 66~69
2026-06-23 시편 70~73
2026-06-24 시편 74~77
2026-06-25 시편 78~79
2026-06-26 시편 80~85
2026-06-27 시편 86~89
2026-06-28 시편 90~95
2026-06-29 시편 96~102
2026-06-30 시편 103~105
2026-07-01 시편 106~107
2026-07-02 시편 108~114
2026-07-03 시편 115~118
2026-07-04 시편 119
2026-07-05 시편 120~131
2026-07-06 시편 132~138
2026-07-07 시편 139~144
2026-07-08 시편 145~150
2026-07-09 잠언 1~3
2026-07-10 잠언 4~6
2026-07-11 잠언 7~9
2026-07-12 잠언 10~12
2026-07-13 잠언 13~15
2026-07-14 잠언 16~18
2026-07-15 잠언 19~21
2026-07-16 잠언 22~24
2026-07-17 잠언 25~27
2026-07-18 잠언 28~31
2026-07-19 전도서 1~4
2026-07-20 전도서 5~8
2026-07-21 전도서 9~12
2026-07-22 아가 1~8
2026-07-23 이사야 1~4
2026-07-24 이사야 5~8
2026-07-25 이사야 9~13
2026-07-26 이사야 14~18
2026-07-27 이사야 19~23
2026-07-28 이사야 24~28
2026-07-29 이사야 29~32
2026-07-30 이사야 33~36
2026-07-31 이사야 37~40
2026-08-01 이사야 41~43
2026-08-02 이사야 44~47
2026-08-03 이사야 48~51
2026-08-04 이사야 52~57
2026-08-05 이사야 58~62
2026-08-06 이사야 63~66
2026-08-07 예레미야 1~3
2026-08-08 예레미야 4~6
2026-08-09 예레미야 7~9
2026-08-10 예레미야 10~12
2026-08-11 예레미야 13~16
2026-08-12 예레미야 17~20
2026-08-13 예레미야 21~24
2026-08-14 예레미야 25~27
2026-08-15 예레미야 28~30
2026-08-16 예레미야 31~32
2026-08-17 예레미야 33~36
2026-08-18 예레미야 37~40
2026-08-19 예레미야 41~44
2026-08-20 예레미야 45~48
2026-08-21 예레미야 49~50
2026-08-22 예레미야 51~52
2026-08-23 예레미야애가 1~2
2026-08-24 예레미야애가 3~5
2026-08-25 에스겔 1~5
2026-08-26 에스겔 6~9
2026-08-27 에스겔 10~12
2026-08-28 에스겔 13~15
2026-08-29 에스겔 16~17
2026-08-30 에스겔 18~20
2026-08-31 에스겔 21~22
2026-09-01 에스겔 23~25
2026-09-02 에스겔 26~28
2026-09-03 에스겔 29~32
2026-09-04 에스겔 33~35
2026-09-05 에스겔 36~38
2026-09-06 에스겔 39~41
2026-09-07 에스겔 42~44
2026-09-08 에스겔 45~48
2026-09-09 다니엘 1~3
2026-09-10 다니엘 4~6
2026-09-11 다니엘 7~9
2026-09-12 다니엘 10~12
2026-09-13 호세아 1~7
2026-09-14 호세아 8~14
2026-09-15 요엘 1~3
2026-09-16 아모스 1~5
2026-09-17 아모스 6~9
2026-09-18 오바댜 1, 요나 1~4
2026-09-19 미가 1~7
2026-09-20 나훔 1~3, 하박국 1~3
2026-09-21 스바냐 1~3, 학개 1~2
2026-09-22 스가랴 1~5
2026-09-23 스가랴 6~10
2026-09-27 스가랴 11~14
2026-09-28 말라기 1~4
2026-09-29 마태복음 1~4
2026-09-30 마태복음 5~8
2026-10-01 마태복음 9~10
2026-10-02 마태복음 11~12
2026-10-03 마태복음 13~14
2026-10-04 마태복음 15~17
2026-10-05 마태복음 18~20
2026-10-06 마태복음 21~22
2026-10-07 마태복음 23~24
2026-10-08 마태복음 25~26
2026-10-09 마태복음 27~28
2026-10-10 마가복음 1~3
2026-10-11 마가복음 4~6
2026-10-12 마가복음 7~9
2026-10-13 마가복음 10~12
2026-10-14 마가복음 13~16
2026-10-15 누가복음 1~2
2026-10-16 누가복음 3~5
2026-10-17 누가복음 6~7
2026-10-18 누가복음 8~9
2026-10-19 누가복음 10~11
2026-10-20 누가복음 12~13
2026-10-21 누가복음 14~16
2026-10-22 누가복음 17~18
2026-10-23 누가복음 19~20
2026-10-24 누가복음 21~22
2026-10-25 누가복음 23~24
2026-10-26 요한복음 1~3
2026-10-27 요한복음 4~5
2026-10-28 요한복음 6~7
2026-10-29 요한복음 8~9
2026-10-30 요한복음 10~11
2026-10-31 요한복음 12~13
2026-11-01 요한복음 14~15
2026-11-02 요한복음 16~18
2026-11-03 요한복음 19~21
2026-11-04 사도행전 1~3
2026-11-05 사도행전 4~6
2026-11-06 사도행전 7~8
2026-11-07 사도행전 9~10
2026-11-08 사도행전 11~13
2026-11-09 사도행전 14~16
2026-11-10 사도행전 17~19
2026-11-11 사도행전 20~22
2026-11-12 사도행전 23~25
2026-11-13 사도행전 26~28
2026-11-14 로마서 1~3
2026-11-15 로마서 4~6
2026-11-16 로마서 7~9
2026-11-17 로마서 10~12
2026-11-18 로마서 13~16
2026-11-19 고린도전서 1~3
2026-11-20 고린도전서 4~6
2026-11-21 고린도전서 7~9
2026-11-23 고린도전서 10~11
2026-11-24 고린도전서 12~14
2026-11-25 고린도전서 15~16
2026-11-26 고린도후서 1~3
2026-11-27 고린도후서 4~7
2026-11-28 고린도후서 8~10
2026-11-29 고린도후서 11~13
2026-11-30 갈라디아서 1~3
2026-12-01 갈라디아서 4~6
2026-12-02 에베소서 1~3
2026-12-03 에베소서 4~6
2026-12-04 빌립보서 1~4
2026-12-05 골로새서 1~4
2026-12-06 데살로니가전서 1~5
2026-12-07 데살로니가후서 1~3
2026-12-08 디모데전서 1~6
2026-12-09 디모데후서 1~4
2026-12-10 디도서 1~3, 빌레몬서 1
2026-12-11 히브리서 1~4
2026-12-12 히브리서 5~7
2026-12-13 히브리서 8~10
2026-12-14 히브리서 11~13
2026-12-15 야고보서 1~5
2026-12-16 베드로전서 1~5
2026-12-17 베드로후서 1~3
2026-12-18 요한일서 1~5
2026-12-19 요한이서 1, 요한삼서 1, 유다서 1
2026-12-20 요한계시록 1~3
2026-12-21 요한계시록 4~7
2026-12-22 요한계시록 8~12
2026-12-23 요한계시록 13~17
2026-12-24 요한계시록 18~22
`;

function doGet(e) {
  return HtmlService.createHtmlOutput(getHtmlContent())
    .setTitle(PAGE_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

// ==============================================
// 화면에서 호출하는 함수
// ==============================================

// date: 'yyyy-MM-dd'. 비우면 오늘(한국 시간)을 불러온다.
function loadDay(date) {
  const today = Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd');
  const day = date || today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('날짜 형식이 잘못됐습니다: ' + date);
  const sheet = getTrackerSheet_();
  const backgrounds = bookBackgrounds_(sheet);
  const readings = (parseReadingPlan_(READING_PLAN)[day] || []).map(portion => {
    const book = findBook_(portion.book);
    const chapters = [];
    for (let number = portion.start; number <= portion.end; number++) {
      chapters.push({ number: number, read: isReadColor_(backgrounds[book.index][number - 1]) });
    }
    return { book: book.name, testament: book.testament, color: book.color, chapters: chapters };
  });
  return {
    date: day,
    readings: readings,
    readCount: countRead_(backgrounds),
    totalCount: BOOKS.reduce((sum, book) => sum + book[1], 0),
    sheetUrl: sheet.getParent().getUrl() + '#gid=' + sheet.getSheetId()
  };
}

// changes: [{ book: '골로새서', chapter: 1, read: true }]. 칸의 색이 곧 읽은 기록이다.
function markChapters(changes) {
  if (!Array.isArray(changes) || changes.length === 0) throw new Error('체크할 장이 없습니다.');
  const cells = changes.map(item => {
    // 예전 화면은 read 없이 보낸다. 그대로 받으면 읽은 칸을 지우게 되므로 거부한다.
    if (typeof item.read !== 'boolean') throw new Error('화면이 예전 버전입니다. 새로고침해 주세요.');
    return Object.assign(chapterCell_(item.book, item.chapter), { read: item.read });
  });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getTrackerSheet_();
    cells.forEach(cell => {
      const range = sheet.getRange(cell.row, cell.column);
      // 예전 버전이 칸에 넣던 날짜 글자도 함께 지운다.
      range.clearContent().setBackground(cell.read ? cell.color : EMPTY_CELL_COLOR);
    });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

// ==============================================
// 통독표 시트
// ==============================================

function getTrackerSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TRACKER_SHEET_NAME);
  if (sheet && hasSectionRows_(sheet)) return sheet;
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const current = ss.getSheetByName(TRACKER_SHEET_NAME);
    if (!current) return createTrackerSheet_(ss);
    if (!hasSectionRows_(current)) addSectionRows_(current);
    return current;
  } finally {
    lock.releaseLock();
  }
}

function hasSectionRows_(sheet) {
  return sheet.getRange(OLD_TESTAMENT_ROW, 1).getValue() === '구약';
}

// 왼쪽은 책 이름, 오른쪽은 1장부터 150장까지. 책에 없는 장은 회색으로 막아 둔다.
function createTrackerSheet_(ss) {
  const sheet = ss.insertSheet(TRACKER_SHEET_NAME, 0);
  const totalColumns = FIRST_CHAPTER_COLUMN + MAX_CHAPTERS - 1;
  if (sheet.getMaxColumns() < totalColumns) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), totalColumns - sheet.getMaxColumns());
  }
  if (sheet.getMaxRows() > LAST_ROW) {
    sheet.deleteRows(LAST_ROW + 1, sheet.getMaxRows() - LAST_ROW);
  }

  const header = ['성경'];
  for (let number = 1; number <= MAX_CHAPTERS; number++) header.push(number);
  sheet.getRange(1, 1, 1, totalColumns).setValues([header])
    .setFontSize(9).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#f8fafc');

  const backgrounds = BOOKS.map(book => {
    const row = [];
    for (let number = 1; number <= MAX_CHAPTERS; number++) row.push(number <= book[1] ? EMPTY_CELL_COLOR : NO_CHAPTER_COLOR);
    return row;
  });
  BOOKS.forEach((book, index) => {
    sheet.getRange(bookRow_(index), FIRST_CHAPTER_COLUMN, 1, MAX_CHAPTERS).setBackgrounds([backgrounds[index]]);
    sheet.getRange(bookRow_(index), FIRST_CHAPTER_COLUMN, 1, book[1])
      .setBorder(true, true, true, true, true, false, BORDER_COLOR, SpreadsheetApp.BorderStyle.SOLID);
  });
  writeBookColumn_(sheet);

  sheet.setColumnWidths(FIRST_CHAPTER_COLUMN, MAX_CHAPTERS, 28);
  sheet.setRowHeights(2, LAST_ROW - 1, 24);
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(1);
  return sheet;
}

// '구약', '신약' 줄이 없던 예전 통독표에 두 줄을 끼워 넣는다. 칠해 둔 칸은 줄째로 밀려 그대로 남는다.
function addSectionRows_(sheet) {
  sheet.insertRowBefore(OLD_TESTAMENT_ROW);
  sheet.insertRowBefore(NEW_TESTAMENT_ROW);
  sheet.setRowHeight(OLD_TESTAMENT_ROW, 24);
  sheet.setRowHeight(NEW_TESTAMENT_ROW, 24);
  writeBookColumn_(sheet);
}

// A열의 '구약', 책 이름들, '신약', 책 이름들을 쓰고 제목 줄을 칠한다.
function writeBookColumn_(sheet) {
  const labels = [];
  for (let row = OLD_TESTAMENT_ROW; row <= LAST_ROW; row++) labels.push(['']);
  labels[0] = ['구약'];
  labels[NEW_TESTAMENT_ROW - OLD_TESTAMENT_ROW] = ['신약'];
  BOOKS.forEach((book, index) => { labels[bookRow_(index) - OLD_TESTAMENT_ROW] = [book[0]]; });
  sheet.getRange(OLD_TESTAMENT_ROW, 1, labels.length, 1).setValues(labels)
    .setFontSize(10).setFontWeight('bold').setHorizontalAlignment('left');
  sheet.setColumnWidth(1, 120);
  const totalColumns = FIRST_CHAPTER_COLUMN + MAX_CHAPTERS - 1;
  [OLD_TESTAMENT_ROW, NEW_TESTAMENT_ROW].forEach(row => {
    sheet.getRange(row, 1, 1, totalColumns).setBackground(SECTION_COLOR);
  });
}

// 책 순서대로 그 책 줄의 칸 색들을 돌려준다. 제목 줄은 건너뛴다.
function bookBackgrounds_(sheet) {
  const rows = sheet.getRange(OLD_TESTAMENT_ROW, FIRST_CHAPTER_COLUMN, LAST_ROW - OLD_TESTAMENT_ROW + 1, MAX_CHAPTERS).getBackgrounds();
  return BOOKS.map((book, index) => rows[bookRow_(index) - OLD_TESTAMENT_ROW]);
}

// 흰색이 아닌 칸은 읽은 칸이다. 시트에서 직접 칠하거나 지워도 그대로 반영된다.
function isReadColor_(color) {
  return String(color).toLowerCase() !== EMPTY_CELL_COLOR;
}

function countRead_(backgrounds) {
  return BOOKS.reduce((sum, book, index) => {
    return sum + backgrounds[index].slice(0, book[1]).filter(isReadColor_).length;
  }, 0);
}

// ==============================================
// 읽기 계획 (순수 함수)
// ==============================================

function testament_(index) {
  return index < OLD_TESTAMENT_BOOK_COUNT ? '구약' : '신약';
}

function bookRow_(index) {
  return index < OLD_TESTAMENT_BOOK_COUNT ? OLD_TESTAMENT_ROW + 1 + index : NEW_TESTAMENT_ROW + 1 + index - OLD_TESTAMENT_BOOK_COUNT;
}

function findBook_(name) {
  const index = BOOKS.findIndex(book => book[0] === name);
  if (index < 0) return null;
  return {
    index: index,
    name: BOOKS[index][0],
    chapters: BOOKS[index][1],
    testament: testament_(index),
    color: GROUP_COLORS[BOOKS[index][2]]
  };
}

function chapterCell_(bookName, chapter) {
  const book = findBook_(bookName);
  const number = Number(chapter);
  if (!book || !Number.isInteger(number) || number < 1 || number > book.chapters) {
    throw new Error('없는 장입니다: ' + bookName + ' ' + chapter);
  }
  return { row: bookRow_(book.index), column: FIRST_CHAPTER_COLUMN + number - 1, color: book.color };
}

// { '2026-12-05': [{ book: '골로새서', start: 1, end: 4 }] }
function parseReadingPlan_(text) {
  const plan = {};
  text.split('\n').map(line => line.trim()).filter(Boolean).forEach(line => {
    const match = line.match(/^(\d{4}-\d{2}-\d{2})\s+(.+)$/);
    if (!match) throw new Error('읽기 계획 형식이 잘못됐습니다: ' + line);
    plan[match[1]] = match[2].split(',').map(part => parsePortion_(part.trim(), line));
  });
  return plan;
}

function parsePortion_(text, line) {
  const match = text.match(/^(\S+)\s+(\d+)(?:~(\d+))?$/);
  const book = match && findBook_(match[1]);
  const start = match ? Number(match[2]) : 0;
  const end = match ? Number(match[3] || match[2]) : 0;
  if (!book || start < 1 || end < start || end > book.chapters) {
    throw new Error('읽기 계획 형식이 잘못됐습니다: ' + line);
  }
  return { book: book.name, start: start, end: end };
}

// ==============================================
// 화면
// ==============================================

function getHtmlContent() {
  return String.raw`<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <!-- 웹앱 화면은 iframe 안에서 열리므로, 링크가 iframe이 아니라 창 전체를 이동시키게 한다. -->
  <base target="_top">
  <title>${PAGE_TITLE}</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f8fafc;
      --surface: #ffffff;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #64748b;
      --accent: #047857;
      --accent-text: #ffffff;
      --error: #dc2626;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f172a;
        --surface: #1e293b;
        --border: #334155;
        --text: #f1f5f9;
        --muted: #94a3b8;
        --accent: #34d399;
        --accent-text: #052e16;
        --error: #f87171;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 40px 16px;
      background: var(--bg);
      color: var(--text);
      font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
      -webkit-tap-highlight-color: transparent;
    }
    /* 가운데 열에 내용을 두고, 양옆 열에 전날·다음 날 버튼을 분량 높이의 가운데에 둔다. */
    main {
      display: grid;
      grid-template-columns: 44px minmax(0, 1fr) 44px;
      column-gap: 12px;
      max-width: 592px;
      margin: 0 auto;
    }
    main > * { grid-column: 2; }
    header { grid-row: 1; margin-bottom: 20px; }
    .day-body { grid-row: 2; }
    .footer { grid-row: 3; }
    .status { grid-row: 4; }
    .date { min-height: 20px; margin: 0 0 4px; font-size: 14px; font-weight: 700; color: var(--muted); }
    .verse { margin: 12px 0 0; padding-left: 12px; border-left: 3px solid var(--accent); color: var(--muted); font-size: 14px; line-height: 1.6; }
    .verse p { margin: 0; }
    .verse cite { display: block; margin-top: 2px; font-size: 12px; font-style: normal; font-weight: 700; }
    h1 { margin: 0; font-size: 24px; font-weight: 800; }
    .nav-button {
      grid-row: 2;
      align-self: center;
      width: 44px;
      height: 44px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      color: var(--text);
      font: inherit;
      font-size: 22px;
      line-height: 1;
      cursor: pointer;
    }
    #prev-day { grid-column: 1; }
    #next-day { grid-column: 3; }
    .nav-button:disabled { opacity: 0.5; cursor: default; }
    .card {
      margin-bottom: 12px;
      padding: 18px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
    }
    .book { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; font-size: 18px; font-weight: 800; }
    .testament {
      padding: 2px 8px;
      background: var(--book-color);
      border-radius: 999px;
      color: #0f172a;
      font-size: 12px;
      font-weight: 700;
    }
    .chapters { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 8px; }
    .chapter {
      min-height: 48px;
      background: transparent;
      border: 1.5px dashed var(--border);
      border-radius: 10px;
      color: var(--text);
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      transition: transform 0.15s ease;
    }
    .chapter.read { background: var(--book-color); border: 1.5px solid var(--book-color); color: #0f172a; }
    .chapter:active, .nav-button:active { transform: scale(0.97); }
    .chapter:focus-visible, .nav-button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .rest { margin: 0; color: var(--muted); }
    /* 그날 분량을 모두 체크해야 완료 색으로 바뀌는 진행 표시 */
    .day-status {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 52px;
      margin: 4px 0 0;
      border: 1.5px dashed var(--border);
      border-radius: 14px;
      color: var(--muted);
      font-size: 16px;
      font-weight: 800;
    }
    .day-status.complete { background: var(--accent); border: 1.5px solid var(--accent); color: var(--accent-text); }
    .footer { display: flex; justify-content: space-between; gap: 12px; margin-top: 16px; font-size: 14px; color: var(--muted); }
    .footer a { color: var(--accent); font-weight: 700; text-decoration: none; }
    .status { min-height: 20px; margin-top: 12px; font-size: 14px; color: var(--error); }
    [hidden] { display: none !important; }
    /* 좁은 화면에서는 양옆 버튼과 장 버튼을 줄여 한 줄에 4장씩 들어가게 한다. */
    @media (max-width: 480px) {
      body { padding-left: 8px; padding-right: 8px; }
      main { grid-template-columns: 34px minmax(0, 1fr) 34px; column-gap: 6px; }
      .nav-button { width: 34px; font-size: 20px; }
      .card { padding: 16px; }
      .chapters { grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <p class="date" id="date"></p>
      <h1>성경통독</h1>
      <blockquote class="verse">
        <p>오늘 우리에게 일용할 양식을 주시옵고</p>
        <p lang="en">Give us today our daily bread.</p>
        <cite>마태복음 6장 11절</cite>
      </blockquote>
    </header>
    <button class="nav-button" id="prev-day" type="button" aria-label="전날">‹</button>
    <div class="day-body">
      <div id="readings"></div>
      <p class="day-status" id="day-status" hidden></p>
    </div>
    <button class="nav-button" id="next-day" type="button" aria-label="다음 날">›</button>
    <div class="footer" id="footer" hidden>
      <span id="progress"></span>
      <a id="sheet-link" target="_blank" rel="noopener">통독표 보기 ↗</a>
    </div>
    <p class="status" id="status" role="status"></p>
  </main>

  <script id="pure-logic">
    // 날짜는 모두 'yyyy-MM-dd' 문자열로 다룬다.
    function shiftDate(date, days) {
      const parts = date.split('-').map(Number);
      return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days)).toISOString().slice(0, 10);
    }

    function dateLabel(date) {
      const parts = date.split('-').map(Number);
      const weekday = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay();
      return parts[1] + '월 ' + parts[2] + '일 ' + '일월화수목금토'[weekday] + '요일';
    }
  </script>
  <script>
    let currentDate = null; // 화면에 보이는 날짜
    let day = null;        // currentDate의 분량. 불러오는 동안은 null
    let totals = null;     // 올해 진도와 통독표 주소
    let requestCount = 0;  // 날짜를 빠르게 넘길 때 늦게 도착한 이전 응답을 버리기 위한 번호
    let loadWaiting = false; // 저장이 끝나면 불러올 날짜가 있다
    // 누른 장은 화면에 바로 반영하고, 저장은 뒤에서 한 번에 하나씩 보낸다. 버튼을 잠그지 않기 위해서다.
    const pending = new Map(); // '책 장' -> { book, chapter, read }. 아직 보내지 않은 변경
    let sending = false;

    function render() {
      document.getElementById('date').textContent = currentDate ? dateLabel(currentDate) : '';
      ['prev-day', 'next-day'].forEach(id => {
        document.getElementById(id).disabled = !currentDate;
      });

      const container = document.getElementById('readings');
      container.replaceChildren();
      const dayStatus = document.getElementById('day-status');
      dayStatus.hidden = true;

      if (!day) {
        container.appendChild(messageCard('불러오는 중…'));
      } else if (day.readings.length === 0) {
        container.appendChild(messageCard('이날은 쉬는 날이에요 ☕'));
      } else {
        day.readings.forEach(reading => container.appendChild(readingCard(reading)));
        const chapters = day.readings.flatMap(reading => reading.chapters);
        const readCount = chapters.filter(chapter => chapter.read).length;
        const complete = readCount === chapters.length;
        dayStatus.hidden = false;
        dayStatus.classList.toggle('complete', complete);
        dayStatus.textContent = complete
          ? '오늘의 일용할 양식을 다 먹었어요!'
          : readCount + ' / ' + chapters.length + '장 읽었어요';
      }
      renderFooter();
    }

    // 저장이 끝날 때는 이 부분만 다시 그린다. 장 버튼을 다시 만들면 누르는 도중의 클릭이 사라질 수 있다.
    function renderFooter() {
      document.getElementById('footer').hidden = !totals;
      if (!totals) return;
      document.getElementById('progress').textContent =
        '올해 ' + totals.readCount.toLocaleString() + ' / ' + totals.totalCount.toLocaleString() + '장' +
        (sending || pending.size > 0 ? ' · 저장 중…' : '');
      document.getElementById('sheet-link').href = totals.sheetUrl;
    }

    function messageCard(text) {
      const card = document.createElement('div');
      card.className = 'card';
      const message = document.createElement('p');
      message.className = 'rest';
      message.textContent = text;
      card.appendChild(message);
      return card;
    }

    function readingCard(reading) {
      const card = document.createElement('section');
      card.className = 'card';
      card.style.setProperty('--book-color', reading.color);
      const first = reading.chapters[0].number;
      const last = reading.chapters[reading.chapters.length - 1].number;
      const title = document.createElement('h2');
      title.className = 'book';
      const testament = document.createElement('span');
      testament.className = 'testament';
      testament.textContent = reading.testament;
      title.append(testament, reading.book + ' ' + (first === last ? first : first + '~' + last) + '장');
      const grid = document.createElement('div');
      grid.className = 'chapters';
      reading.chapters.forEach(chapter => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'chapter' + (chapter.read ? ' read' : '');
        button.textContent = chapter.number + '장';
        button.setAttribute('aria-pressed', String(chapter.read));
        button.addEventListener('click', () => toggle(reading.book, chapter));
        grid.appendChild(button);
      });
      card.append(title, grid);
      return card;
    }

    // 저장 중에 날짜를 넘기면, 저장이 끝난 뒤에 불러와야 방금 체크한 칸이 반영된 상태를 받는다.
    function load(date) {
      requestCount++;
      currentDate = date;
      day = null;
      setStatus('');
      render();
      loadWaiting = true;
      fetchDay();
    }

    function fetchDay() {
      if (!loadWaiting || sending || pending.size > 0) return;
      loadWaiting = false;
      const request = requestCount;
      google.script.run
        .withSuccessHandler(data => {
          if (request !== requestCount) return;
          currentDate = data.date;
          day = data;
          totals = { readCount: data.readCount, totalCount: data.totalCount, sheetUrl: data.sheetUrl };
          render();
        })
        .withFailureHandler(error => {
          if (request !== requestCount) return;
          render();
          document.getElementById('readings').replaceChildren();
          setStatus('불러오지 못했어요. 새로고침해 주세요. (' + error.message + ')');
        })
        .loadDay(currentDate);
    }

    function toggle(book, chapter) {
      chapter.read = !chapter.read;
      totals.readCount += chapter.read ? 1 : -1;
      pending.set(book + ' ' + chapter.number, { book: book, chapter: chapter.number, read: chapter.read });
      setStatus('');
      render();
      sendPending();
    }

    function sendPending() {
      if (sending || pending.size === 0) {
        renderFooter();
        fetchDay();
        return;
      }
      const changes = Array.from(pending.values());
      pending.clear();
      sending = true;
      renderFooter();
      google.script.run
        .withSuccessHandler(() => {
          sending = false;
          sendPending();
        })
        .withFailureHandler(error => {
          // 무엇이 저장됐는지 알 수 없으니, 보내지 못한 변경은 버리고 시트의 상태를 다시 불러온다.
          sending = false;
          pending.clear();
          setStatus('저장하지 못했어요. 시트 상태를 다시 불러왔으니 확인해 주세요. (' + error.message + ')');
          requestCount++;
          loadWaiting = true;
          sendPending();
        })
        .markChapters(changes);
    }

    function setStatus(message) {
      document.getElementById('status').textContent = message;
    }

    document.getElementById('prev-day').addEventListener('click', () => load(shiftDate(currentDate, -1)));
    document.getElementById('next-day').addEventListener('click', () => load(shiftDate(currentDate, 1)));
    load(null);
  </script>
</body>
</html>`;
}
