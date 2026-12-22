// 데이터만 보고 설정 초안을 만들어요. 디자인은 여기서 정하지 않아요. 화면 엔진이 이미 갖고 있어요.
import type { Cell, Sheet } from './sheets.ts';
import { COUNT, cleanHead, isTotal, toDate, toNumber, type Config, type Derived, type Field, type Kpi, type Table } from './dataset.ts';

const PRIVATE = /주민|생년월일|전화|연락처|휴대|핸드폰|이메일|e-?mail|주소|계좌|카드번호|비밀번호|여권|외국인등록|^(이름|성명|담당자|작성자|신청자|주문자|수령인|받는\s?분|예금주)$|(고객|담당자?|신청자|수강생|회원|직원|환자|보호자|대표자?|주문자|작성자|수령인)\s?(이름|성명|명)$/i;
const IDLIKE = /(번호|코드|ID|순번|일련|우편)$|^(no\.?|lot|sku)$/i;
const AVERAGE = /단가|환율|율$|률$|비율|평균|점수|평점|나이|연령/;
const MONEY = /금액|매출|매입|비용|원가|단가|가격|운임|관세|수수료|급여|이익|손익|요금|결제|예산|입금|출금|공급가|부가세|세액|잔액|기타비/;
const FOREIGN = /USD|EUR|JPY|CNY|달러|유로|엔화|위안/i;
const filled = (v: Cell | undefined) => v !== null && v !== undefined;

function headerRow(rows: Cell[][]) {
  let best = 0, score = 0;
  rows.slice(0, 15).forEach((r, i) => {
    const vals = r.filter(filled), words = vals.filter(v => typeof v === 'string' && toNumber(v) === null && toDate(v) === null).length;
    if (vals.length < 2) return;
    const next = rows[i + 1]?.filter(filled).length ?? 0, s = words - (vals.length - words) * 2 + Math.min(next, vals.length) * .5 - i * .1;
    if (s > score) { score = s; best = i + 1; }
  });
  return best;
}
// 「판매수량(개)」처럼 괄호에 적힌 단위를 떼요.
function split(h: string) {
  const m = h.match(/^(.+?)\s*[([（]([^)\]）]{1,12})[)\]）]$/), unit = m?.[2].trim();
  return m ? { label: m[1].trim(), unit: unit === 'KRW' ? '원' : unit } : { label: h, unit: undefined };
}

export function draftConfig(sheets: Sheet[], name: string): { config: Config; notes: string[] } {
  const links = new Map<string, number>();
  const notes: string[] = [], excluded: Config['excluded'] = [], tables: Table[] = [];
  const stat = new Map<string, { rows: number; values: Map<string, Set<string>> }>();
  for (const s of sheets) {
    const hr = headerRow(s.rows);
    if (!hr) { notes.push(`「${s.name}」: 표를 찾지 못해 뺐어요. ${s.notes[0] ?? ''}`.trim()); continue; }
    const head = s.rows[hr - 1].map(cleanHead), body = s.rows.slice(hr).filter(r => r.some(filled) && !isTotal(r));
    if (!body.length) { notes.push(`「${s.name}」: 자료 행이 없어 뺐어요.`); continue; }
    if (tables.some(t => t.sheet === s.name)) { notes.push(`「${s.name}」: 같은 이름의 자료가 있어 두 번째는 뺐어요.`); continue; }
    const fields: Field[] = [], used = new Set<string>([COUNT]), values = new Map<string, Set<string>>();
    head.forEach((h, i) => {
      if (!h || head.indexOf(h) !== i) return;
      const { label, unit } = split(h);
      if (PRIVATE.test(label)) { excluded.push({ sheet: s.name, column: h, reason: '개인정보일 수 있어 기본으로 뺐어요' }); return; }
      const vals = body.map(r => r[i]).filter(filled);
      if (!vals.length) { excluded.push({ sheet: s.name, column: h, reason: '값이 모두 비어 있어요' }); return; }
      const share = (fn: (v: Cell | undefined) => unknown) => vals.filter(v => fn(v) !== null).length / vals.length, set = new Set(vals.map(v => String(v).trim()));
      let key = label;
      while (used.has(key)) key += '_2';
      used.add(key); values.set(key, set);
      const idish = IDLIKE.test(label), period = /년도|연도|^년$|^월$|분기|기수|차수|학년/.test(label), base = { key, source: h };
      if (!idish && share(toDate) >= .9 && (typeof vals[0] !== 'number' || /일|date|날짜/i.test(label))) fields.push({ ...base, type: 'date', role: 'date' });
      else if (!idish && !period && share(toNumber) >= .9) {
        const foreign = FOREIGN.test(h), money = MONEY.test(label) && !foreign, pct = /율$|률$|%/.test(h) && !/환율/.test(h);
        fields.push({ ...base, type: pct ? 'percent' : money ? 'money' : 'number', role: 'measure', ...(unit ? { unit } : money && !pct ? { unit: '원' } : {}), agg: AVERAGE.test(label) ? 'avg' : 'sum' });
      } else {
        const long = vals.reduce<number>((a, v) => a + String(v).length, 0) / vals.length > 40;
        fields.push({ ...base, type: 'text', role: idish ? 'id' : !long && set.size > 1 && set.size <= 60 && (set.size <= 12 || set.size < vals.length * .7) ? 'dim' : 'text' });
      }
    });
    if (!fields.length) continue;
    const id = fields.find((f, i) => f.type === 'text' && values.get(f.key)!.size === body.length && (f.role === 'id' || i === 0)), date = fields.find(f => f.role === 'date');
    if (id) id.role = 'id';
    tables.push({ key: s.name, label: s.name, sheet: s.name, headerRow: hr, ...(id ? { id: id.key } : {}), ...(date ? { date: date.key } : {}), fields });
    stat.set(s.name, { rows: body.length, values });
  }
  if (!tables.length) throw Error('표로 읽을 수 있는 자료가 없어요. 첫 줄에 열 이름이 있는 표를 넣어 주세요.');
  const distinct = (t: string, k: string) => stat.get(t)!.values.get(k)?.size ?? 0;
  // 같은 번호를 쓰는 시트끼리 이름을 이어 줘요.
  for (const t of tables) for (const f of t.fields) {
    if (f.type !== 'text' || f.key === t.id) continue;
    const ref = tables.find(r => r !== t && r.id === f.key && [...stat.get(t.key)!.values.get(f.key)!].every(v => stat.get(r.key)!.values.get(r.id!)!.has(v)));
    if (!ref) continue;
    const have = [...t.fields.map(x => x.key), ...(t.lookups ?? []).flatMap(l => l.take)];
    const take = ref.fields.filter(x => x.key !== ref.id && x.type === 'text' && distinct(ref.key, x.key) > 1 && !have.includes(x.key)).map(x => x.key).slice(0, 4);
    f.role = 'id'; links.set(t.key, (links.get(t.key) ?? 0) + 1);
    if (take.length) (t.lookups ??= []).push({ on: f.key, table: ref.key, take });
  }
  // 수량과 단가만 있으면 금액을 계산해요.
  for (const t of tables) {
    const ms = t.fields.filter(f => f.role === 'measure');
    if (ms.some(f => f.type === 'money' && f.agg === 'sum')) continue;
    const price = ms.find(f => /단가|가격/.test(f.key)), qty = ms.find(f => /수량/.test(f.key));
    if (!price || !qty) continue;
    const key = price.key.replace(/단가|가격/, '') + '금액', d: Derived = { key, type: price.type, ...(price.unit ? { unit: price.unit } : {}), agg: 'sum', op: 'mul', of: [qty.key, price.key] };
    (t.derived ??= []).push(d);
    notes.push(`「${t.label}」: ${key} = ${qty.key} × ${price.key}로 계산해요. 맞는지 확인해 주세요.`);
  }
  const measuresOf = (t: Table) => [...(t.derived ?? []), ...t.fields.filter(f => f.role === 'measure')];
  const weigh = (t: Table) => stat.get(t.key)!.rows ** .5 * (t.date ? 3 : 1) * (1 + measuresOf(t).filter(m => m.agg !== 'avg').length) * (1 + (links.get(t.key) ?? 0) * .5);
  const main = [...tables].sort((a, b) => weigh(b) - weigh(a))[0];
  const size = (k: string) => { const l = main.lookups?.find(x => x.take.includes(k)); return l ? distinct(l.table, k) : distinct(main.key, k); };
  // 연결된 시트마다 대표 이름 하나, 중심 자료의 항목, 나머지 순서로 골라 한쪽에 몰리지 않게 해요.
  const lists = (main.lookups ?? []).map(l => l.take), own = main.fields.filter(f => f.role === 'dim').map(f => f.key);
  const dims = [...lists.map(l => l[0]), ...own, ...lists.flatMap(l => l.slice(1))].filter(k => size(k) > 1).slice(0, 4);
  const all = measuresOf(main), sums = all.filter(m => m.agg !== 'avg');
  const src = sheets.find(s => s.name === main.sheet)!, head = src.rows[main.headerRow - 1].map(cleanHead);
  const volume = (k: string) => { const i = head.indexOf(main.fields.find(f => f.key === k)?.source ?? ''); return i < 0 ? Infinity : src.rows.slice(main.headerRow).filter(r => !isTotal(r)).reduce((a, r) => a + Math.abs(toNumber(r[i]) ?? 0), 0); };
  const primary = [...sums].sort((a, b) => Number(b.type === 'money') - Number(a.type === 'money') || volume(b.key) - volume(a.key))[0]?.key ?? COUNT;
  const measures = [...new Set([primary, ...sums.map(m => m.key), COUNT, ...all.filter(m => m.agg === 'avg').map(m => m.key)])].slice(0, 6);
  const second = sums.find(m => m.key !== primary)?.key;
  const kpis: Kpi[] = [{ label: `${main.label} 건수`, measure: COUNT, hint: '조회 조건에 맞는 자료 수' }];
  const kinds = (d: string): Kpi => ({ label: `${d} 수`, measure: COUNT, agg: 'distinct', by: d, hint: '자료에 나온 종류 수' });
  if (second) kpis.push({ label: second, measure: second, hint: '조회 조건의 합계' });
  else if (dims[0]) kpis.push(kinds(dims[0]));
  if (primary !== COUNT) kpis.push({ label: primary, measure: primary, hint: '조회 조건의 합계', highlight: true }, { label: `건당 ${primary}`, measure: primary, agg: 'ratio', hint: `${primary} ÷ 건수` });
  else for (const d of dims.slice(1, 3)) kpis.push(kinds(d));
  const rank = dims.find(d => /제품|상품|품목|과정|서비스|항목/.test(d) && size(d) >= 3 && size(d) <= 20) ?? dims.find(d => size(d) >= 3 && size(d) <= 20) ?? dims[0] ?? '';
  const mark = name.replace(/\s+/g, ' ').trim();
  if (excluded.some(e => /개인정보/.test(e.reason))) notes.push('개인정보로 보이는 열은 뺐어요(excluded). 꼭 필요하면 사용자 확인을 받고 fields에 넣어요.');
  return {
    notes,
    config: {
      brand: { mark, sub: '관리자', title: `${mark} 대시보드`, description: `${main.label} 자료를 기간과 항목별로 살펴보세요.`, badge: `${main.label} 자료`, footTitle: '관리자웹', footNote: '제공 자료 기준', chat: '자료 챗봇', logo: [...mark.replace(/\s/g, '')].slice(0, 2).join('').toUpperCase(), studio: 'Data & DB Studio' },
      main: main.key, dims, measures, primary, overview: { kpis, rank }, compare: dims.slice(0, 3), tables,
      options: { upload: true, chat: true, requests: false }, excluded,
    },
  };
}
