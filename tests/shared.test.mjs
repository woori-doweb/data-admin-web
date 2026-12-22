import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';
import { readAny, readCsv, readXlsx } from '../assets/template/shared/sheets.ts';
import { buildData, mask, toDate, toNumber } from '../assets/template/shared/dataset.ts';
import { draftConfig } from '../assets/template/shared/draft.ts';
import { makeEngine, noFilter } from '../assets/template/shared/engine.ts';
import { ask, examples } from '../assets/template/shared/chat.ts';
import { onRequest } from '../assets/template/functions/_middleware.js';
import { onRequestPost } from '../assets/template/functions/api/requests.js';

const ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const csv = (s, name = '자료.csv') => readCsv(ab(Buffer.from(s)), name);
async function load(dir) { const root = new URL(`../examples/${dir}/`, import.meta.url), sheets = []; for (const f of readdirSync(root)) sheets.push(...await readAny(ab(readFileSync(new URL(f, root))), f)); return sheets; }
const cafe = await load('cafe-sales'), { config } = draftConfig(cafe, '가상카페'), data = buildData(config, cafe), E = makeEngine(config, data);
// 화면 코드와 따로, 원본 CSV를 직접 더한 기준값이에요.
const raw = readFileSync(new URL('../examples/cafe-sales/판매.csv', import.meta.url), 'utf8').trim().split('\r\n').slice(1, -1).map(l => l.split(','));

test('숫자와 날짜는 뜻이 분명한 표기만 읽어요', () => {
  assert.deepEqual(['1,234원', '₩5,000', '(300)', '△20', '12.5%', '-7'].map(toNumber), [1234, 5000, -300, -20, 12.5, -7]);
  assert.deepEqual(['0123', '12a', '', '1,23'].map(toNumber), [null, null, null, null]);
  assert.deepEqual(['2026-1-2', '2026.01.02', '2026년 1월 2일', '20260102', '2026-01', '2026-01-02 13:20'].map(toDate), ['2026-01-02', '2026-01-02', '2026-01-02', '2026-01-02', '2026-01', '2026-01-02']);
  assert.deepEqual(['2026-02-30', '2026-13-01', '1234'].map(toDate), [null, null, null]);
});
test('개인정보를 가리고 개인정보 열은 빼요', () => {
  assert.equal(mask('문의 010-1234-5678, hello@example.com, 900101-1234567'), '문의 010-****-5678, he***@example.com, 900101-*******');
  assert.ok(config.excluded.some(e => e.column === '고객연락처'));
  assert.ok(!JSON.stringify(data).includes('010-0000'));
});
test('CSV: 따옴표, 줄바꿈, 한글 인코딩을 읽어요', () => {
  assert.deepEqual(csv('이름,메모\r\n"가, 나","줄\n바꿈 ""인용"""\r\n').rows[1], ['가, 나', '줄\n바꿈 "인용"']);
  const euckr = Buffer.from([0xb0, 0xa1, 0x2c, 0xb3, 0xaa, 0x0a, 0x31, 0x2c, 0x32]);
  assert.deepEqual(readCsv(ab(euckr), 'a.csv').rows, [['가', '나'], ['1', '2']]);
});
test('예시 카페: 중심 자료, 연결, 합계가 원본과 같아요', () => {
  assert.equal(config.main, '판매'); assert.equal(config.primary, '판매금액');
  assert.deepEqual(config.dims, ['매장명', '메뉴명', '주문방식', '지역']);
  assert.equal(E.rows.length, raw.length);
  assert.equal(E.value(E.rows, '판매금액'), raw.reduce((a, r) => a + +r[6], 0));
  assert.ok(data.checks.find(c => c.table === '판매').sums.every(s => s.ok));
  for (const d of config.dims) assert.equal(E.group(E.rows, d).reduce((a, g) => a + g.values['판매금액'], 0), E.value(E.rows, '판매금액'));
  const star = raw.filter(r => r[2] === 'S01' && r[1] >= '2026-03' && r[1] < '2026-06').reduce((a, r) => a + +r[6], 0);
  assert.equal(E.value(E.select({ from: '2026-03', to: '2026-05', dims: { 매장명: '별빛점' } }), '판매금액'), star);
});
test('합계가 다르면 알려요. 읽지 못한 값은 0으로 바꾸지 않아요', () => {
  const s = [csv('품목,금액\n가,100\n나,오류\n다,300\n라,1\n마,1\n바,1\n사,1\n아,1\n자,1\n차,1\n카,1\n합계,999\n')], c = draftConfig(s, 'x').config, d = buildData(c, s);
  assert.equal(d.tables['자료'][1]['금액'], null);
  assert.ok(d.issues.some(i => i.includes('B3'))); assert.ok(d.issues.some(i => i.includes('원본 합계 행과 달라요')));
});
test('금액이 없는 자료는 건수로 화면을 만들어요', async () => {
  const s = await load('class-signups'), { config: c } = draftConfig(s, '배움터'), e = makeEngine(c, buildData(c, s));
  assert.equal(c.primary, '건수'); assert.equal(e.value(e.rows, '건수'), 160); assert.ok(!c.tables[0].fields.some(f => f.key === '신청자명'));
});
test('챗봇: 예시는 모두 답하고, 모르는 말은 되물어요', () => {
  for (const q of examples(E)) assert.equal(ask(E, q, noFilter()).status, 'ok', q);
  const june = raw.filter(r => r[1].startsWith('2026-06') && r[2] === 'S01').reduce((a, r) => a + +r[6], 0);
  assert.ok(ask(E, '6월 별빛점 판매금액 얼마야?', noFilter()).title.includes(june.toLocaleString('ko-KR')));
  for (const x of ['달나라점', '가을이', '이도', '겨울 한정']) assert.equal(ask(E, x + ' 판매금액', noFilter()).status, 'clarify', x);
  assert.ok(ask(E, '달나라점 판매금액', noFilter()).title.includes('달나라점'));
  for (const x of ['판매금액이 가장 높은 매장은 어디야?', '별빛점의 판매금액은 얼마인가요?', '8월과 9월 메뉴별 수량 비교해줘']) assert.equal(ask(E, x, noFilter()).status, 'ok', x);
  assert.equal(ask(E, '내년 매출 예측해줘', noFilter()).status, 'unsupported');
  assert.equal(ask(E, '구름점 판매금액', { from: '', to: '', dims: { 매장명: '별빛점' } }).status, 'clarify');
});
test('엑셀: 시트 이름, 날짜 서식, 빈 칸 위치를 지켜요', async () => {
  const parts = { 'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="판매 &amp; 재고" r:id="rId1"/></sheets></workbook>', 'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>', 'xl/sharedStrings.xml': '<sst><si><t>날짜</t></si><si><r><t>금</t></r><r><t>액</t></r></si></sst>', 'xl/styles.xml': '<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>', 'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="A3" s="1"><v>46023</v></c><c r="C3"><f>1+1</f><v>2</v></c></row></sheetData></worksheet>' };
  const locals = [], central = []; let at = 0;
  for (const [name, text] of Object.entries(parts)) { const n = Buffer.from(name), t = Buffer.from(text), z = deflateRawSync(t), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt16LE(n.length, 26); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(t), 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(t.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42); locals.push(h, n, z); central.push(c, n); at += 30 + n.length + z.length; }
  const dir = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(5, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  const [s] = await readXlsx(ab(Buffer.concat([...locals, dir, end])), 'a.xlsx');
  assert.equal(s.name, '판매 & 재고'); assert.deepEqual(s.rows, [['날짜', null, '금액'], [], ['2026-01-01', null, 2]]);
});
test('잠금: 값이 없으면 닫고, 틀리면 막고, 맞으면 열어요', async () => {
  const go = (env, auth) => onRequest({ env, request: new Request('https://x.test/', { headers: auth ? { authorization: 'Basic ' + btoa(auth) } : {} }), next: async () => new Response('ok') }).then(r => r.status), env = { PAGE_USER: 'demo', PAGE_PASS: 'sample-only' };
  assert.deepEqual([await go({}), await go(env), await go(env, 'demo:wrong'), await go(env, 'demo:sample-only')], [503, 401, 401, 200]);
});
test('요청 접수: 다른 사이트와 개인정보가 든 요청은 받지 않아요', async () => {
  const DB = { prepare: () => ({ bind: () => ({ first: async () => ({ n: 0, id: 1 }) }) }) };
  const post = (origin, body) => onRequestPost({ env: { DB }, request: new Request('https://x.test/api/requests', { method: 'POST', headers: { origin }, body: JSON.stringify({ type: '자료 추가', body }) }) }).then(r => r.status);
  assert.deepEqual([await post('https://x.test', '7월 자료를 넣어 주세요'), await post('https://y.test', '7월 자료를 넣어 주세요'), await post('https://x.test', '010-1234-5678로 연락 주세요')], [201, 403, 400]);
});
test('챗봇: 항목 이름과 값이 같아도 뜻에 맞게 읽어요', () => {
  assert.ok(ask(E, '매장별 판매금액', noFilter()).title.startsWith('매장별'));
  assert.ok(ask(E, '판매금액 가장 높은 매장 뭐야?', noFilter()).title.startsWith('별빛점'));
  assert.equal(ask(E, '매장 판매금액', noFilter()).filters.dims['주문방식'], '매장');
  assert.equal(ask(E, '몇 건이야?', noFilter()).title, '건수 480건');
});
test('같은 자료는 CSV, MD, TXT, JSON 어느 형식이어도 값이 같아요', async () => {
  const head = ['판매번호', '판매일', '매장코드', '메뉴코드', '주문방식', '수량(개)', '판매금액'], body = raw.map(r => r.slice(0, 7)), rest = cafe.filter(s => s.name !== '판매'), want = data.tables['판매'];
  const forms = {
    '판매.md': `# 판매\n\n설명 글\n\n| ${head.join(' | ')} |\n|${head.map(() => ' :--- ').join('|')}|\n${body.map(r => `| ${r.join(' | ')} |`).join('\n')}\n`,
    '판매.txt': [head, ...body].map(r => r.join('\t')).join('\n'),
    '판매.json': JSON.stringify(body.map(r => Object.fromEntries(r.map((v, i) => [head[i], i > 4 ? Number(v) : v])))),
    '판매.jsonl': body.map(r => JSON.stringify(Object.fromEntries(r.map((v, i) => [head[i], v])))).join('\n'),
  };
  forms['판매.markdown'] = forms['판매.md'];
  const variants = [...Object.entries(forms), ['판매.txt', [head, ...body].map(r => r.join(' | ')).join('\n')], ['판매.txt', [head, ...body].map(r => r.join('   ')).join('\n')], ['판매.txt', body.map(r => r.map((v, i) => `${head[i]}: ${v}`).join('\n')).join('\n\n')], ['판매.md', body.map(r => r.map((v, i) => `- **${head[i]}**: ${v}`).join('\n')).join('\n\n---\n\n')]];
  for (const [name, text] of variants) {
    const sheets = [...rest, ...await readAny(ab(Buffer.from(text)), name)], d = buildData(config, sheets);
    assert.deepEqual(d.tables['판매'], want, name);
  }
});
test('마크다운: 표가 여러 개면 제목으로 나누고, 합계와 꾸밈 글자를 처리해요', async () => {
  const s = await readAny(ab(Buffer.from('# 모음\n## 가\n|이름|값|\n|---|---|\n|**A**|1|\n|B \\| C|2|\n|**합계**|**3**|\n\n## 나\n이름|값\n--|--\n[링크](https://example.com)|\n')), 'x.md');
  assert.deepEqual(s.map(x => [x.name, x.rows]), [['가', [['이름', '값'], ['A', '1'], ['B | C', '2'], ['합계', '3']]], ['나', [['이름', '값'], ['링크']]]]);
});
test('줄글과 칸이 어긋난 글은 짐작하지 않고 멈춰요', async () => {
  await assert.rejects(readAny(ab(Buffer.from('아침에는 비가 왔고, 손님이 적었고, 빵이 남았다.\n점심에는 해가 떴고, 손님이 늘었고, 빵이 팔렸다.\n저녁에는 바람이 불고, 손님이 줄고, 문을 닫았다.\n')), 'z.txt'), { name: 'NoTable' });
  assert.equal((await readAny(ab(Buffer.from('이름,수량,금액\n가,1,100\n나,2,200\n')), 'y.txt'))[0].rows.length, 3);
  for (const [name, text] of [['a.txt', '오늘 별빛점에서 커피 3잔, 케이크 2개를 팔았다.\n내일은 구름점에 간다, 아마도.\n'], ['b.md', '# 회의\n\n- 매출 이야기\n- 다음 일정\n'], ['c.txt', '이름   수량   금액\n가   1   100\n나      200\n'], ['d.txt', '시각: 오전\n그냥 줄글이에요\n장소: 회의실\n시각: 오후\n'], ['e.json', '{"제목":"글"}']]) await assert.rejects(readAny(ab(Buffer.from(text)), name), { name: 'NoTable' }, name);
  await assert.rejects(readAny(ab(Buffer.from('{"a":')), 'f.json'), /깨져/);
  await assert.rejects(readAny(ab(Buffer.from('x')), 'g.pdf'), /바로 읽을 수 없는/);
});
test('섞인 파일 예시: JSON, MD, TXT를 이어 원본 합계와 맞춰요', async () => {
  const s = await load('mixed-files'), c = draftConfig(s, '초록문구').config, d = buildData(c, s);
  assert.equal(c.main, '주문'); assert.equal(c.primary, '주문금액'); assert.ok(c.dims.includes('상품명'));
  const k = d.checks.find(x => x.table === '주문'); assert.equal(k.loadedRows, 60); assert.ok(k.sums.length && k.sums.every(x => x.ok));
  assert.equal(d.checks.find(x => x.table === '문의').loadedRows, 12);
});
