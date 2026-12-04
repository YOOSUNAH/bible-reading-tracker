// 실행: node --test tests/logic.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
const code = vm.createContext({});
vm.runInContext(source + '\nglobalThis.BOOKS = BOOKS; globalThis.READING_PLAN = READING_PLAN;', code);
const plain = value => JSON.parse(JSON.stringify(value));
const plan = code.parseReadingPlan_(code.READING_PLAN);

function loadPureLogic(html) {
  const match = html.match(/<script id="pure-logic">([\s\S]*?)<\/script>/);
  const context = vm.createContext({});
  vm.runInContext(match[1], context);
  return context;
}
const client = loadPureLogic(code.getHtmlContent());

test('66권 1189장이다', () => {
  assert.equal(code.BOOKS.length, 66);
  assert.equal(code.BOOKS.reduce((sum, book) => sum + book[1], 0), 1189);
});

test('읽기 계획은 모든 장을 한 번씩만 읽는다', () => {
  const seen = new Map();
  Object.keys(plan).sort().forEach(date => {
    plan[date].forEach(portion => {
      for (let number = portion.start; number <= portion.end; number++) {
        const key = portion.book + ' ' + number;
        assert.ok(!seen.has(key), key + '이(가) ' + seen.get(key) + '과 ' + date + '에 겹친다');
        seen.set(key, date);
      }
    });
  });
  const missing = [];
  code.BOOKS.forEach(book => {
    for (let number = 1; number <= book[1]; number++) {
      if (!seen.has(book[0] + ' ' + number)) missing.push(book[0] + ' ' + number);
    }
  });
  assert.deepEqual(missing, []);
});

test('읽기 계획은 성경 순서대로 진행된다', () => {
  let previous = -1;
  Object.keys(plan).sort().forEach(date => {
    plan[date].forEach(portion => {
      const position = code.findBook_(portion.book).index * 1000 + portion.start;
      assert.ok(position > previous, date + ' ' + portion.book + ' ' + portion.start);
      previous = position;
    });
  });
});

test('날짜로 그날 분량을 찾는다', () => {
  assert.deepEqual(plain(plan['2026-12-05']), [{ book: '골로새서', start: 1, end: 4 }]);
  assert.deepEqual(plain(plan['2026-12-19']), [
    { book: '요한이서', start: 1, end: 1 },
    { book: '요한삼서', start: 1, end: 1 },
    { book: '유다서', start: 1, end: 1 }
  ]);
  assert.equal(plan['2026-02-16'], undefined);
  assert.equal(plan['2026-12-25'], undefined);
});

test('계획 형식이 잘못되면 그 줄을 알려준다', () => {
  assert.throws(() => code.parseReadingPlan_('2026-01-01 창세기 49~51'), /창세기 49~51/);
  assert.throws(() => code.parseReadingPlan_('2026-01-01 창세기기 1~3'), /창세기기/);
  assert.throws(() => code.parseReadingPlan_('1월 1일 창세기 1~3'), /1월 1일/);
});

test('책이 구약인지 신약인지 알려준다', () => {
  assert.equal(code.findBook_('창세기').testament, '구약');
  assert.equal(code.findBook_('말라기').testament, '구약');
  assert.equal(code.findBook_('마태복음').testament, '신약');
  assert.equal(code.findBook_('요한계시록').testament, '신약');
});

test('장의 시트 칸 위치를 계산하고 없는 장은 거부한다', () => {
  // 2행 '구약', 3~41행 구약 39권, 42행 '신약', 43~69행 신약 27권
  assert.deepEqual(plain(code.chapterCell_('창세기', 1)), { row: 3, column: 2, color: '#f9a8d4' });
  assert.deepEqual(plain(code.chapterCell_('시편', 150)), { row: 21, column: 151, color: '#fde047' });
  assert.deepEqual(plain(code.chapterCell_('말라기', 4)), { row: 41, column: 5, color: '#86efac' });
  assert.deepEqual(plain(code.chapterCell_('마태복음', 1)), { row: 43, column: 2, color: '#7dd3fc' });
  assert.deepEqual(plain(code.chapterCell_('요한계시록', 22)), { row: 69, column: 23, color: '#5eead4' });
  assert.throws(() => code.chapterCell_('유다서', 2), /없는 장/);
  assert.throws(() => code.chapterCell_('창세기', '1.5'), /없는 장/);
  assert.throws(() => code.chapterCell_('없는책', 1), /없는 장/);
});

test('흰색이 아닌 칸을 읽은 칸으로 센다', () => {
  assert.equal(code.isReadColor_('#ffffff'), false);
  assert.equal(code.isReadColor_('#FFFFFF'), false);
  assert.equal(code.isReadColor_('#c4b5fd'), true);
  const backgrounds = code.BOOKS.map(() => Array(150).fill('#ffffff'));
  backgrounds[0][0] = '#f9a8d4';     // 창세기 1장
  backgrounds[65][21] = '#5eead4';   // 요한계시록 22장
  backgrounds[65][22] = '#f1f5f9';   // 요한계시록에 없는 23장 칸은 세지 않는다
  assert.equal(code.countRead_(backgrounds), 2);
});

test('날짜를 하루씩 넘긴다', () => {
  assert.equal(client.shiftDate('2026-12-05', -1), '2026-12-04');
  assert.equal(client.shiftDate('2026-03-01', -1), '2026-02-28');
  assert.equal(client.shiftDate('2026-12-31', 1), '2027-01-01');
});

test('날짜를 요일과 함께 보여준다', () => {
  assert.equal(client.dateLabel('2026-12-05'), '12월 5일 토요일');
  assert.equal(client.dateLabel('2026-01-01'), '1월 1일 목요일');
});
