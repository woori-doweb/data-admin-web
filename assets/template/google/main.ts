// 구글형 화면. 집계는 독립 웹형과 같은 shared/engine.ts를 써요.
import { COUNT, type Config, type Data, type Row, type Table } from '../shared/dataset.ts';
import { makeEngine, noFilter, text, type Filters } from '../shared/engine.ts';

declare const Chart: any;
const { config, data } = (window as any).__P as { config: Config; data: Data };
const E = makeEngine(config, data), { main, rows, months } = E, { dims, measures, primary, brand, overview } = config;
const el = (id: string) => document.getElementById(id) as any;
const esc = (v: unknown) => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const num = (n: number) => n.toLocaleString('ko-KR'), short = (d: string) => d.replace(/명$/, '');
const PALETTE = ['#4f46e5', '#ea580c', '#0891b2', '#db2777', '#16a34a', '#ca8a04', '#7c3aed', '#e11d48', '#0f766e', '#2563eb', '#9333ea', '#475569', '#65a30d', '#f59e0b', '#0ea5e9', '#be123c'];
const TAGS = ['bg-indigo-50 text-indigo-700', 'bg-sky-50 text-sky-700', 'bg-emerald-50 text-emerald-700', 'bg-amber-50 text-amber-700'];
const card = (title: string, note: string, body: string) => `<div class="card-elevated rounded-2xl p-5"><h3 class="text-base font-bold text-slate-900">${title}</h3><p class="text-xs text-slate-500 mb-4">${note}</p>${body}</div>`;
const amount = (s: string, color: string) => { const [, n, unit] = s.match(/^(-?[\d,.]+)(.*)$/) ?? ['', s, '']; return `<span class="text-2xl 2xl:text-3xl font-extrabold ${color} font-mono-num">${esc(n)}</span><span class="text-xs font-semibold text-slate-500">${esc(unit)}</span>`; };
const canvas = (id: string, label: string) => `<div class="h-64 w-full"><canvas id="${id}" role="img" aria-label="${esc(label)}"></canvas></div>`;
const head = (title: string, desc: string, extra = '') => `<header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><div><h2 class="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">${title}</h2><p class="text-sm text-slate-500 mt-0.5">${desc}</p></div>${extra}</header>`;
const thead = (cols: [string, boolean][]) => `<thead class="bg-slate-50 text-xs text-slate-500 border-b border-slate-200"><tr>${cols.map(([c, r]) => `<th class="px-3 py-2 whitespace-nowrap ${r ? 'text-right' : 'text-left'}">${esc(c)}</th>`).join('')}</tr></thead>`;
const box = 'mt-1 w-full px-2 py-2 rounded-lg border border-slate-300';

const views: [string, string][] = [['overview', '종합 분석 대시보드'], ['database', 'DB 탐색기'], ...(months.length > 1 ? [['timeline', '월별 타임라인'] as [string, string]] : []), ...(dims.length ? [['analysis', '항목별 분석'] as [string, string]] : []), ['schema', 'DB 스키마 & 내보내기']];
el('mainNav').innerHTML = views.map(([v, n], i) => `<button data-view="${v}" class="nav-item ${i ? '' : 'active'} flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-transparent text-sm text-slate-600 hover:bg-slate-50 transition whitespace-nowrap"><span>${i + 1}. ${n.replace('&', '&amp;')}</span></button>`).join('');
el('sidePeriod').textContent = months.length ? `${E.period()} (${months.length}개월)` : `자료 반영 ${data.builtAt}`;
el('sideSummary').innerHTML = config.tables.map(t => [t.label, `${num(data.tables[t.key].length)} 건`]).concat(measures.filter(m => m !== COUNT && E.meta(m).agg !== 'avg').slice(0, 3).map(m => [m, E.showM(E.value(rows, m), m)])).map(([k, v]) => `<div class="flex justify-between gap-2"><span>${esc(k)}</span><span class="font-mono-num font-semibold text-slate-900">${esc(v)}</span></div>`).join('');

const select = (id: string, label: string, values: string[]) => `<label class="text-xs font-semibold text-slate-500">${esc(label)}<select id="${id}" class="${box}"><option value="">전체</option>${values.map(v => `<option>${esc(v)}</option>`).join('')}</select></label>`;
const trend = months.length > 0 ? 'month' : overview.rank, rankDim = overview.rank, second = dims.find(d => d !== rankDim);
el('views').innerHTML = `
<section id="view-overview" class="view-section active space-y-6">
  ${head(esc(brand.title), `${esc(E.period())} · ${esc(main.label)} ${num(rows.length)}건 분석`, '<button data-view="database" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition">전체 DB 테이블 조회 →</button>')}
  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">${overview.kpis.map((k, i) => `<div class="card-elevated rounded-2xl p-5"><div class="flex items-center justify-between text-xs font-semibold text-slate-500"><span>${esc(k.label)}</span><span class="px-2 py-0.5 rounded-full ${TAGS[i % 4]}">${k.agg === 'ratio' ? '평균' : k.agg === 'distinct' ? '종류' : '전체'}</span></div><div class="mt-2 flex items-baseline gap-2">${amount(E.kpi(rows, k), k.highlight ? 'text-emerald-600' : 'text-slate-900')}</div><div class="mt-2 text-xs text-slate-500">${esc(k.hint)}</div></div>`).join('')}</div>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
    ${trend ? card(`① ${trend === 'month' ? '월별' : `${esc(short(trend))}별`} ${esc(primary)}`, `<span id="c1note"></span> · 막대를 누르면 DB 탐색기로 이동`, canvas('c1', `${primary} 추이`)) : ''}
    ${rankDim ? card(`② ${esc(short(rankDim))}별 ${esc(primary)}`, '<span id="c2note"></span> · 값이 큰 순서 · 막대를 누르면 DB 탐색기로 이동', canvas('c2', `${rankDim}별 ${primary}`)) : ''}
    ${second && trend === 'month' ? card(`③ ${esc(short(second))}별 월간 흐름`, `${esc(primary)} 상위 5개 항목 · <span id="c3note"></span>`, canvas('c3', `${second}별 월간 흐름`)) : ''}
    ${second ? card(`④ ${esc(short(second))}별 구성`, `${esc(primary)} 비중`, canvas('c4', `${second}별 구성`)) : ''}
  </div>
</section>
<section id="view-database" class="view-section space-y-4">
  ${head('DB 탐색기', '원본에서 읽은 자료를 한 행씩 보여요. 행을 누르면 전체 항목이 열려요.')}
  <div class="flex flex-wrap gap-2" id="tableChips">${config.tables.map(t => `<button class="chip" data-table="${esc(t.key)}">${esc(t.label)} <span class="font-mono-num">${num(data.tables[t.key].length)}</span></button>`).join('')}</div>
  <div class="card-elevated rounded-2xl p-4 grid grid-cols-2 md:grid-cols-4 gap-2 items-end">
    <label class="col-span-2 text-xs font-semibold text-slate-500">검색어<input id="fQ" type="text" placeholder="자료 안의 글자나 숫자" class="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300" /></label>
    <div id="mainFilters" class="contents">${months.length > 1 ? select('fFrom', '시작월', months) + select('fTo', '종료월', months) : ''}${dims.map((d, i) => select(`fD${i}`, d, E.options[d])).join('')}</div>
    <div class="flex gap-2"><button data-act="reset" class="flex-1 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100">초기화</button><button data-act="csv-now" class="flex-1 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-700">CSV</button></div>
  </div>
  <div class="flex items-center justify-between text-xs text-slate-500"><span id="dbCount" role="status"></span><div class="flex items-center gap-1" id="pager"></div></div>
  <div class="card-elevated rounded-2xl overflow-x-auto"><table class="w-full text-sm" id="dbTable"></table></div>
</section>
<section id="view-timeline" class="view-section space-y-6">
  ${head('월별 타임라인', '월마다 어떤 항목이 늘고 줄었는지 봐요.', dims.length ? `<label class="text-xs font-semibold text-slate-500">항목<select id="tDim" class="mt-1 block px-3 py-2 rounded-lg border border-slate-300 bg-white">${dims.map(d => `<option>${esc(d)}</option>`).join('')}</select></label>` : '')}
  <div class="card-elevated rounded-2xl p-5 overflow-x-auto"><h3 class="text-base font-bold text-slate-900">월 × 항목 히트맵</h3><p class="text-xs text-slate-500 mb-3" id="heatNote"></p><table class="text-xs w-full" id="heatmap"></table></div>
</section>
<section id="view-analysis" class="view-section space-y-6">
  ${head('항목별 분석', '기준과 지표를 바꿔 가며 비교하세요. 행을 누르면 DB 탐색기로 이동해요.')}
  <div class="flex flex-wrap gap-2" id="dimChips">${dims.map(d => `<button class="chip" data-dim="${esc(d)}">${esc(short(d))}별</button>`).join('')}</div>
  ${card('<span id="aTitle"></span>', '<span id="aNote"></span>', '<div class="h-80"><canvas id="cA" role="img" aria-label="항목별 비교"></canvas></div>')}
  <div class="flex justify-end text-xs text-slate-500"><label class="font-semibold">지표 <select id="aMeasure" class="ml-1 px-2 py-1.5 rounded-lg border border-slate-300 bg-white">${measures.map(m => `<option>${esc(m)}</option>`).join('')}</select></label></div>
  <div class="card-elevated rounded-2xl overflow-x-auto"><table class="w-full text-sm" id="aTable"></table></div>
</section>
<section id="view-schema" class="view-section space-y-6">
  ${head('DB 스키마 &amp; 내보내기', '자료 구조와 원본 대조 결과예요.')}
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <div class="space-y-6">${config.tables.map(t => `<div class="card-elevated rounded-2xl p-5"><h3 class="text-base font-bold text-slate-900 mb-3">${esc(t.label)}</h3><table class="w-full text-xs"><tbody class="divide-y divide-slate-100">${E.columns(t).map(c => { const lk = t.lookups?.find(l => l.take.includes(c.key)), dv = t.derived?.find(d => d.key === c.key); return `<tr><td class="py-2 pr-3 font-semibold text-indigo-700">${esc(c.key)}</td><td class="py-2 pr-3 text-slate-500">${{ text: '글자', number: '숫자', money: '금액', percent: '비율', date: '날짜' }[c.type]}${c.unit ? ` · ${esc(c.unit)}` : ''}</td><td class="py-2 text-slate-700">${lk ? `「${esc(lk.on)}」로 「${esc(lk.table)}」에서 가져옴` : dv ? `${esc(dv.of[0])} ${{ mul: '×', div: '÷', add: '+', sub: '−' }[dv.op]} ${esc(dv.of[1])}` : '원본 열'}</td></tr>`; }).join('')}</tbody></table></div>`).join('')}</div>
    <div class="card-elevated rounded-2xl p-5 space-y-3 text-sm text-slate-700 self-start">
      <h3 class="text-base font-bold text-slate-900">원본 대조</h3>
      <ul class="list-disc pl-5 space-y-1 text-xs">${data.checks.map(c => { const done = c.sums.filter(s => s.ok !== null); return `<li>${esc(c.table)}: 원본 ${num(c.sourceRows)}행, 읽은 자료 ${num(c.loadedRows)}행${done.length ? `, 합계 ${done.filter(s => s.ok).length}/${done.length}개 일치` : ', 원본에 합계 행 없음'}</li>`; }).join('')}</ul>
      ${data.issues.length ? `<h3 class="text-base font-bold text-slate-900 pt-2">확인할 점</h3><ul class="list-disc pl-5 space-y-1 text-xs">${data.issues.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${/^https:\/\/docs\.google\.com\//.test(config.ledgerUrl ?? '') ? `<h3 class="text-base font-bold text-slate-900 pt-2">원장</h3><p class="text-xs"><a class="text-indigo-700 underline" target="_blank" rel="noopener noreferrer" href="${esc(config.ledgerUrl)}">Google Sheets 원장 열기</a></p>` : ''}
      <div class="pt-3 flex flex-wrap gap-2">${config.tables.map(t => `<button data-csv="${esc(t.key)}" class="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:bg-slate-100">${esc(t.label)} CSV</button>`).join('')}<button data-act="json" class="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">전체 JSON</button></div>
    </div>
  </div>
</section>`;

// 내보내기
let timer = 0;
function toast(msg: string) { const b = el('toastBox'); el('toastMsg').textContent = msg; b.classList.replace('hidden', 'flex'); clearTimeout(timer); timer = window.setTimeout(() => b.classList.replace('flex', 'hidden'), 2200); }
function download(name: string, body: string, type: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function csv(t: Table, list: Row[]) {
  // 엑셀이 수식으로 실행할 수 있는 글자는 앞에 작은따옴표를 붙여요.
  const q = (v: unknown) => { let s = v === null || v === undefined ? '' : String(v); if (typeof v === 'string' && /^[=+@\-\t]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }, cols = E.columns(t).map(c => c.key);
  download(`${t.label}_${list.length}.csv`, '\ufeff' + [cols.map(q).join(','), ...list.map(r => cols.map(c => q(r[c])).join(','))].join('\r\n'), 'text/csv;charset=utf-8'); toast(`${t.label} ${num(list.length)}건을 내려받았어요`);
}

// DB 탐색기
let table = main, page = 0, found: Row[] = rows;
const PER = 50;
function filters(): Filters { const f = noFilter(); if (months.length > 1) { f.from = el('fFrom').value; f.to = el('fTo').value; } dims.forEach((d, i) => { f.dims[d] = el(`fD${i}`).value; }); return f; }
function search() {
  const q = el('fQ').value.trim().toLowerCase(), base = table === main ? E.select(filters()) : data.tables[table.key];
  found = q ? base.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q))) : base; page = 0; draw();
}
function draw() {
  const cols = E.columns(table), pages = Math.max(1, Math.ceil(found.length / PER)), right = (c: (typeof cols)[number]) => !['text', 'date'].includes(c.type);
  document.querySelectorAll<HTMLElement>('[data-table]').forEach(b => b.classList.toggle('on', b.dataset.table === table.key));
  el('mainFilters').style.display = table === main ? 'contents' : 'none';
  el('dbCount').innerHTML = `조회 결과 <b class="font-mono-num text-slate-800">${num(found.length)}</b>건 / 전체 ${num(data.tables[table.key].length)}건`;
  el('dbTable').innerHTML = thead(cols.map(c => [c.key, right(c)])) + `<tbody class="divide-y divide-slate-100">${found.slice(page * PER, page * PER + PER).map((r, i) => `<tr tabindex="0" data-row="${page * PER + i}" class="hover:bg-indigo-50/40 cursor-pointer">${cols.map(c => `<td class="px-3 py-2 text-[13px] ${right(c) ? 'text-right font-mono-num whitespace-nowrap' : ''}">${esc(E.show(r[c.key], c.type, c.unit))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="px-3 py-10 text-center text-slate-400">조건에 맞는 자료가 없어요.</td></tr>`}</tbody>`;
  const b = (act: string, label: string, off: boolean) => `<button data-act="${act}" ${off ? 'disabled' : ''} class="px-2 py-1 rounded border border-slate-300 bg-white disabled:opacity-40">${label}</button>`;
  el('pager').innerHTML = `${b('prev', '이전', page === 0)}<span class="px-2 font-mono-num">${page + 1} / ${pages}</span>${b('next', '다음', page >= pages - 1)}`;
}
function clear() { el('fQ').value = ''; if (months.length > 1) { el('fFrom').value = ''; el('fTo').value = ''; } dims.forEach((_, i) => { el(`fD${i}`).value = ''; }); }
function jump(pick: Record<string, string>) { clear(); table = main; for (const [k, v] of Object.entries(pick)) { if (k === 'month') { if (months.length > 1 && months.includes(v)) { el('fFrom').value = v; el('fTo').value = v; } } else el(`fD${dims.indexOf(k)}`).value = v; } search(); show('database'); }
let back: HTMLElement | null = null;
function openRow(i: number) { const r = found[i]; back = document.activeElement as HTMLElement; el('rowTitle').textContent = `${table.label} ${table.id ? text(r[table.id]) : ''}`.trim(); el('rowBody').innerHTML = `<table class="w-full text-sm"><tbody class="divide-y divide-slate-100">${E.columns(table).map(c => `<tr><th class="py-2 pr-3 text-left text-xs text-slate-500 align-top whitespace-nowrap">${esc(c.key)}</th><td class="py-2 text-slate-800">${esc(E.show(r[c.key], c.type, c.unit))}</td></tr>`).join('')}</tbody></table>`; el('rowModal').classList.replace('hidden', 'flex'); el('rowModal').querySelector('button').focus(); }
function closeRow() { if (el('rowModal').classList.contains('hidden')) return; el('rowModal').classList.replace('flex', 'hidden'); back?.focus(); }
function show(v: string) { document.querySelectorAll('.view-section').forEach(s => s.classList.toggle('active', s.id === `view-${v}`)); document.querySelectorAll<HTMLElement>('.nav-item').forEach(n => { const on = n.dataset.view === v; n.classList.toggle('active', on); if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); }); window.scrollTo({ top: 0 }); if (v === 'analysis') analysis(); if (v === 'timeline') heat(); }

// 차트
Chart.defaults.font.family = "'Noto Sans KR', sans-serif"; Chart.defaults.font.size = 11; Chart.defaults.color = '#64748b'; Chart.defaults.animation = false;
const axis = (gs: { values: Record<string, number | null> }[], m: string) => E.scale(Math.max(0, ...gs.map(g => Math.abs(g.values[m] ?? 0))), m);
function bar(id: string, by: string, gs: ReturnType<typeof E.group>, m: string, horizontal: boolean, colors: string | string[]) {
  const s = axis(gs, m), ticks = { callback: (v: number) => (v / s.by).toLocaleString('ko-KR') };
  return new Chart(el(id), { type: 'bar', data: { labels: gs.map(g => g.name), datasets: [{ data: gs.map(g => g.values[m]), backgroundColor: colors, borderRadius: 4 }] }, options: { indexAxis: horizontal ? 'y' : 'x', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c: any) => E.showM(c.raw, m) } } }, scales: horizontal ? { x: { ticks }, y: { grid: { display: false } } } : { x: { grid: { display: false } }, y: { ticks } }, onClick: (_: unknown, hit: { index: number }[]) => { if (hit.length) jump({ [by]: gs[hit[0].index].name }); } } });
}
if (trend) { const gs = trend === 'month' ? E.group(rows, 'month') : E.top(E.group(rows, trend), primary).slice(0, 12); el('c1note').textContent = `단위: ${axis(gs, primary).label}`; bar('c1', trend, gs, primary, false, '#4f46e5'); }
if (rankDim) { const gs = E.top(E.group(rows, rankDim), primary).slice(0, 10); el('c2note').textContent = `단위: ${axis(gs, primary).label}`; bar('c2', rankDim, gs, primary, true, gs.map((_, i) => PALETTE[i % PALETTE.length])); }
if (second) {
  const gs = E.top(E.group(rows, second), primary);
  if (trend === 'month') { const s = axis(gs.flatMap(g => E.group(g.rows, 'month')), primary); el('c3note').textContent = `단위: ${s.label}`; new Chart(el('c3'), { type: 'line', data: { labels: months, datasets: gs.slice(0, 5).map((g, i) => { const by = new Map(E.group(g.rows, 'month').map(x => [x.name, x.values[primary]])); return { label: g.name, data: months.map(m => by.get(m) ?? 0), borderColor: PALETTE[i], backgroundColor: PALETTE[i], tension: .3 }; }) }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: (c: any) => `${c.dataset.label} ${E.showM(c.raw, primary)}` } } }, scales: { x: { grid: { display: false } }, y: { ticks: { callback: (v: number) => (v / s.by).toLocaleString('ko-KR') } } } } }); }
  const cut = gs.slice(0, 7), other = gs.slice(7).reduce((a, g) => a + (g.values[primary] ?? 0), 0), parts = [...cut.map(g => ({ n: g.name, v: g.values[primary] ?? 0 })), ...(other ? [{ n: '그 밖', v: other }] : [])];
  new Chart(el('c4'), { type: 'doughnut', data: { labels: parts.map(p => p.n), datasets: [{ data: parts.map(p => p.v), backgroundColor: parts.map((p, i) => p.n === '그 밖' ? '#cbd5e1' : PALETTE[i]), borderWidth: 2 }] }, options: { maintainAspectRatio: false, cutout: '58%', plugins: { legend: { position: 'right', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: (c: any) => `${c.label} ${E.showM(c.raw, primary)}` } } } } });
}
function heat() {
  if (!dims.length) return;
  const d = el('tDim').value, gs = E.top(E.group(rows, d), primary).slice(0, 12), by = gs.map(g => new Map(E.group(g.rows, 'month').map(x => [x.name, x.values[primary]]))), s = axis(by.flatMap(m => [...m.values()].map(v => ({ values: { [primary]: v } }))), primary), max = Math.max(1e-9, ...by.flatMap(m => [...m.values()].map(v => v ?? 0)));
  const all = new Map(E.group(rows, 'month').map(g => [g.name, g.values[primary]]));
  el('heatNote').textContent = `셀 숫자 = 해당 월 ${primary} (단위: ${s.label}) · 셀을 누르면 DB 탐색기로 이동해요.`;
  el('heatmap').innerHTML = `<thead><tr><th class="px-2 py-1 text-left text-slate-500">월</th>${gs.map(g => `<th class="px-1 py-1 text-slate-500 font-semibold whitespace-nowrap">${esc(g.name)}</th>`).join('')}<th class="px-2 py-1 text-right text-slate-500">전체</th></tr></thead><tbody>${[...months].reverse().map(m => `<tr><td class="px-2 py-0.5 font-mono-num text-slate-600 whitespace-nowrap">${m}</td>${gs.map((g, i) => { const v = by[i].get(m) ?? 0, al = v > 0 ? .08 + .85 * v / max : 0; return `<td class="p-0.5"><button class="heat-cell w-full" data-month="${m}" data-value="${esc(g.name)}" title="${esc(`${m} ${g.name} ${E.showM(v, primary)}`)}" style="background:rgba(79,70,229,${al.toFixed(2)});color:${al > .5 ? '#fff' : '#334155'}">${v ? (v / s.by).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : '·'}</button></td>`; }).join('')}<td class="px-2 font-mono-num text-slate-500 text-right whitespace-nowrap">${esc(E.showM(all.get(m), primary))}</td></tr>`).join('')}</tbody>`;
}
let aDim = dims[0], aChart: any;
function analysis() {
  const m = el('aMeasure').value, gs = E.top(E.group(rows, aDim), m);
  document.querySelectorAll<HTMLElement>('[data-dim]').forEach(b => b.classList.toggle('on', b.dataset.dim === aDim));
  el('aTitle').textContent = `${short(aDim)}별 ${m}`; el('aNote').textContent = `상위 20개 · 단위: ${axis(gs, m).label}`; aChart?.destroy(); aChart = bar('cA', aDim, gs.slice(0, 20), m, true, '#4f46e5');
  el('aTable').innerHTML = thead([['#', false], [aDim, false], ...measures.map((x): [string, boolean] => [E.meta(x).agg === 'avg' ? `${x} 평균` : x, true])]) + `<tbody class="divide-y divide-slate-100">${gs.map((g, i) => `<tr tabindex="0" data-pick="${esc(g.name)}" class="hover:bg-slate-50 cursor-pointer"><td class="px-3 py-2 font-mono-num text-xs text-slate-400">${i + 1}</td><td class="px-3 py-2 font-semibold text-slate-800">${esc(g.name)}</td>${measures.map(x => `<td class="px-3 py-2 text-right font-mono-num whitespace-nowrap">${esc(E.showM(g.values[x], x))}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

document.addEventListener('click', e => {
  if (e.target === el('rowModal')) return closeRow();
  const b = (e.target as Element).closest<HTMLElement>('[data-view],[data-act],[data-table],[data-csv],[data-row],[data-month],[data-dim],[data-pick]'); if (!b) return;
  const d = b.dataset;
  if (d.view) show(d.view);
  else if (d.table) { table = config.tables.find(t => t.key === d.table)!; search(); }
  else if (d.csv) csv(config.tables.find(t => t.key === d.csv)!, data.tables[d.csv]);
  else if (d.row) openRow(+d.row);
  else if (d.month) jump({ month: d.month, [el('tDim').value]: d.value! });
  else if (d.dim) { aDim = d.dim; analysis(); }
  else if (d.pick) jump({ [aDim]: d.pick });
  else if (d.act === 'csv') csv(main, rows);
  else if (d.act === 'csv-now') csv(table, found);
  else if (d.act === 'json') { download(`${brand.mark}.json`, JSON.stringify(data.tables), 'application/json'); toast('전체 자료를 JSON으로 내려받았어요'); }
  else if (d.act === 'reset') { clear(); search(); }
  else if (d.act === 'prev') { page--; draw(); }
  else if (d.act === 'next') { page++; draw(); }
  else if (d.act === 'close') closeRow();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeRow(); if (e.key === 'Enter' && (e.target as Element).matches('tr[tabindex]')) (e.target as HTMLElement).click(); });
el('fQ').addEventListener('input', search);
el('mainFilters').addEventListener('change', search);
el('tDim')?.addEventListener('change', heat);
el('aMeasure')?.addEventListener('change', analysis);
draw();
