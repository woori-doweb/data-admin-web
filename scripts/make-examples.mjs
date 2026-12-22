// examples 폴더의 가상 자료를 다시 만들어요. 이름, 번호, 금액은 모두 지어낸 값이에요.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'examples');
let seed = 20260101; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], p = (n, w = 2) => String(n).padStart(w, '0');
const save = (dir, name, rows) => { mkdirSync(join(root, dir), { recursive: true }); writeFileSync(join(root, dir, `${name}.csv`), '\ufeff' + rows.map(r => r.join(',')).join('\r\n') + '\r\n'); };

const stores = [['S01', '별빛점', '동부'], ['S02', '구름점', '동부'], ['S03', '바람점', '서부'], ['S04', '햇살점', '서부'], ['S05', '노을점', '남부']];
const menus = [['M01', '아메리카노', '커피', 4500], ['M02', '카페라테', '커피', 5200], ['M03', '바닐라라테', '커피', 5800], ['M04', '레몬에이드', '음료', 6000], ['M05', '자몽티', '음료', 5900], ['M06', '치즈케이크', '디저트', 7200], ['M07', '스콘', '디저트', 4200]];
save('cafe-sales', '매장', [['매장코드', '매장명', '지역'], ...stores]);
save('cafe-sales', '메뉴', [['메뉴코드', '메뉴명', '분류'], ...menus.map(m => m.slice(0, 3))]);
const sales = [];
for (let i = 1; i <= 480; i++) { const month = 1 + Math.floor(rnd() * 12), s = stores[Math.min(4, Math.floor(rnd() * rnd() * 6))], m = menus[Math.min(6, Math.floor(rnd() * 7 * (0.55 + rnd() * 0.45)))], qty = 5 + Math.floor(rnd() * 40 * (month > 5 && month < 9 ? 1.5 : 1)); sales.push([`2026-${p(month)}-${p(1 + Math.floor(rnd() * 28))}`, s[0], m[0], pick(['매장', '포장', '배달']), qty, qty * m[3], `010-0000-${p(i, 4)}`]); }
sales.sort((a, b) => a[0].localeCompare(b[0]));
save('cafe-sales', '판매', [['판매번호', '판매일', '매장코드', '메뉴코드', '주문방식', '수량(개)', '판매금액', '고객연락처'], ...sales.map((r, i) => [`T${p(i + 1, 4)}`, ...r]), ['합계', '', '', '', '', sales.reduce((a, r) => a + r[4], 0), sales.reduce((a, r) => a + r[5], 0), '']]);

const classes = ['엑셀 첫걸음', '사진 정리', '글쓰기 교실', '생활 영상'], rows = [];
for (let i = 1; i <= 160; i++) rows.push([`A${p(i, 3)}`, `2026-${p(3 + Math.floor(rnd() * 6))}-${p(1 + Math.floor(rnd() * 28))}`, pick(classes), pick(['온라인', '강의실']), pick(['10대', '20대', '30대', '40대', '50대 이상']), pick(['신청', '수료', '수료', '취소']), `가상신청자${i}`]);
save('class-signups', '수강신청', [['신청번호', '신청일', '과정명', '수업방식', '연령대', '상태', '신청자명'], ...rows]);
console.log('예시 자료를 만들었어요.');

// 형식이 서로 다른 파일을 한 화면으로 잇는 예시예요.
const text = (name, s) => { mkdirSync(join(root, 'mixed-files'), { recursive: true }); writeFileSync(join(root, 'mixed-files', name), s); };
const goods = [['G01', '초록 공책', '노트', 3500], ['G02', '구름 볼펜', '필기구', 1800], ['G03', '별 스티커', '꾸미기', 2500], ['G04', '숲 달력', '노트', 12000]], orders = [], asks = [];
text('상품.json', JSON.stringify(goods.map(([상품코드, 상품명, 분류]) => ({ 상품코드, 상품명, 분류 })), null, 2) + '\n');
for (let i = 1; i <= 60; i++) { const g = pick(goods), n = 1 + Math.floor(rnd() * 9); orders.push([`B${p(i, 3)}`, `2026-${p(1 + Math.floor((i - 1) / 10))}-${p(1 + Math.floor(rnd() * 28))}`, g[0], pick(['온라인', '매장']), n, n * g[3]]); }
const won = v => v.toLocaleString('en-US'), add = k => orders.reduce((a, r) => a + r[k], 0);
text('주문.md', `# 초록문구 주문 기록\n\n지어낸 예시예요. 아래 표만 화면에 들어가요.\n\n| 주문번호 | 주문일 | 상품코드 | 판매처 | 수량(개) | 주문금액 |\n|---|---|---|---|---:|---:|\n${orders.map(r => `| ${[...r.slice(0, 5), won(r[5])].join(' | ')} |`).join('\n')}\n| **합계** | | | | ${add(4)} | **${won(add(5))}** |\n`);
for (let i = 1; i <= 12; i++) asks.push(`문의번호: Q${p(i)}\n문의일: 2026-${p(1 + Math.floor((i - 1) / 2))}-${p(1 + Math.floor(rnd() * 28))}\n상품코드: ${pick(goods)[0]}\n문의유형: ${pick(['배송', '교환', '재고'])}\n처리상태: ${pick(['완료', '진행'])}`);
text('문의.txt', asks.join('\n\n') + '\n');
