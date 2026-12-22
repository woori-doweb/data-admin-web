// 규칙형 자료 챗봇. 질문을 밖으로 보내지 않고, 모르는 말이 섞이면 계산하지 않고 되물어요.
import { COUNT } from './dataset.ts';
import type { Engine, Filters, Group } from './engine.ts';

export type Answer = { status: 'ok' | 'empty' | 'clarify' | 'unsupported'; title: string; lines: string[]; formula?: string; filters?: Filters };
const flat = (s: string) => s.toLowerCase().replace(/[\s·,()"'‘’“”?!.]/g, '');
// 뜻에 영향을 주지 않는 말. 여기에 없는 말이 남으면 되물어요.
const STOP = /얼마나|얼마|알려줘|알려주세요|보여줘|보여주세요|인가요|이에요|예요|입니까|입니다|인지|이야|이니|가장|제일|최고|최대|최저|최소|많은|많이|높은|낮은|적은|작은|합계|총합|총|전체|모두|몇건|몇개|몇|건수|비교|순위|순서|현황|기준|조건|해줘|해주세요|무엇|뭐야|뭐|어디|누구|어느|어떤|언제|거야|나요|까지|부터|에서|으로|동안|대해|대한|그리고|이랑|하고/g;
// 조사는 낱말 끝에서 한 번만 떼요. 여러 번 떼면 모르는 이름을 놓칠 수 있어요.
const TAIL = /(좀|과|와|의|은|는|이|가|을|를|에|로|도|만|별|야|곳|것|달|월|년)$/;

export function ask(engine: Engine, input: string, screen: Filters): Answer {
  const { config, months, options } = engine, q = flat(input);
  const guide = [`지표: ${config.measures.join(', ')}`, ...(config.dims.length ? [`항목: ${config.dims.join(', ')}`] : [])];
  if (/왜|원인|이유|예측|전망|추천|앞으로|내년|다음달|어떻게해야/.test(q)) return { status: 'unsupported', title: '자료에서 바로 계산할 수 있는 질문만 답해요.', lines: ['원인, 예측, 추천은 추정하지 않아요. 기간, 항목, 지표를 넣어 다시 물어봐 주세요.'] };
  const f: Filters = { from: screen.from, to: screen.to, dims: { ...screen.dims } };
  let rest = q;

  // 1. 기간
  const picks = [...rest.matchAll(/(20\d\d)[년-](\d{1,2})월?/g)].map(m => `${m[1]}-${m[2].padStart(2, '0')}`);
  rest = rest.replace(/(20\d\d)[년-](\d{1,2})월?/g, ' ');
  for (const m of [...rest.matchAll(/(?<!\d)(\d{1,2})월/g)].map(x => x[1].padStart(2, '0'))) {
    const hit = months.filter(x => x.endsWith(`-${m}`));
    if (hit.length > 1) return { status: 'clarify', title: `${+m}월 자료가 여러 해에 있어요.`, lines: [`연도까지 적어 주세요: ${hit.map(x => `${x.slice(0, 4)}년 ${+m}월`).join(', ')}`] };
    if (!hit.length) return { status: 'empty', title: `${+m}월 자료가 없어요.`, lines: [`자료 기간은 ${engine.period()}예요.`] };
    picks.push(hit[0]);
  }
  rest = rest.replace(/(?<!\d)\d{1,2}월/g, ' ');
  const year = rest.match(/(20\d\d)년/);
  if (year && !picks.length) { picks.push(`${year[1]}-01`, `${year[1]}-12`); rest = rest.replace(year[0], ' '); }
  if (picks.length) { picks.sort(); f.from = picks[0]; f.to = picks.at(-1)!; }

  // 2. 항목, 값, 지표. 긴 말부터 찾아 다른 이름의 일부를 잘못 집지 않아요.
  const best = /가장|제일|최고|최대|많은|높은|최저|최소|낮은|적은|작은/.test(q), low = /최저|최소|낮은|적은|작은/.test(q);
  const short = (d: string) => flat(d).replace(/명$/, ''), named: Record<string, string[]> = {};
  let by = '', measure = '', about = '';
  type Token = { n: string; rank: number; hit: () => void };
  const tokens: Token[] = [
    ...['월별', '매월', '추이'].map((n): Token => ({ n, rank: 0, hit: () => { by = 'month'; } })),
    ...config.measures.map((m): Token => ({ n: flat(m), rank: 0, hit: () => { measure ||= m; } })),
    ...Object.entries(config.aliases ?? {}).map(([a, m]): Token => ({ n: flat(a), rank: 0, hit: () => { measure ||= m; } })),
    ...config.dims.flatMap((d): Token[] => [flat(d), short(d)].flatMap((n, i) => [{ n: `${n}별`, rank: 0, hit: () => { by ||= d; } }, { n, rank: i && !best ? 2 : 0, hit: () => { about ||= d; } }])),
    ...config.dims.flatMap(d => options[d].map((v): Token => ({ n: flat(v), rank: 1, hit: () => { (named[d] ??= []).push(v); } }))),
  ];
  for (const t of tokens.filter(t => t.n.length > 1).sort((a, b) => b.n.length - a.n.length || a.rank - b.rank)) if (rest.includes(t.n)) { t.hit(); rest = rest.replaceAll(t.n, ' '); }
  if (best) by ||= about;
  if (!measure && /몇건|건수|몇개/.test(q)) measure = COUNT;
  const unknown = rest.replace(STOP, ' ').split(/\s+/).map(w => w.replace(TAIL, '')).filter(Boolean);
  if (unknown.length) return { status: 'clarify', title: `「${unknown.join(', ')}」을 자료에서 찾지 못했어요.`, lines: guide };
  for (const [d, v] of Object.entries(named)) if (screen.dims[d] && !(v.length === 1 && v[0] === screen.dims[d])) return { status: 'clarify', title: `화면 조건과 질문의 「${d}」 항목이 달라요.`, lines: [`화면은 ${screen.dims[d]}, 질문은 ${v.join(', ')}예요. 화면 조건을 초기화하고 다시 물어봐 주세요.`] };
  if (!measure && !by && !Object.keys(named).length && !picks.length) return { status: 'clarify', title: '무엇을 계산할지 알려 주세요.', lines: guide };

  // 3. 계산
  measure ||= config.primary;
  let rows = engine.select({ ...f, dims: { ...f.dims, ...Object.fromEntries(Object.entries(named).filter(([, v]) => v.length === 1).map(([d, v]) => [d, v[0]])) } });
  for (const [d, v] of Object.entries(named)) { if (v.length === 1) f.dims[d] = v[0]; else { rows = rows.filter(r => v.includes(String(r[d]))); by ||= d; } }
  if (!rows.length) return { status: 'empty', title: '조건에 맞는 자료가 없어요.', lines: [engine.scope(f)] };
  const how = measure === COUNT ? '자료 행 수' : `${measure}의 ${engine.meta(measure).agg === 'avg' ? '단순 평균' : '합계'}`;
  const many = Object.values(named).filter(v => v.length > 1).map(v => v.join(', '));
  const formula = `${[engine.scope(f), ...many].join(' · ')} · ${rows.length.toLocaleString('ko-KR')}건 · ${how}`;
  if (best && !by) by = /언제|달/.test(q) ? 'month' : config.overview.rank || 'month';
  if (!by) return { status: 'ok', title: `${measure} ${engine.showM(engine.value(rows, measure), measure)}`, lines: [`${engine.scope(f)} 기준이에요.`], formula, filters: f };
  const plain = by === 'month' && !best, sorted = (plain ? engine.group(rows, by) : engine.top(engine.group(rows, by), measure)).filter(g => g.values[measure] !== null);
  if (low) sorted.reverse();
  if (!sorted.length) return { status: 'empty', title: `「${measure}」 값이 비어 있어요.`, lines: [engine.scope(f)] };
  const line = (g: Group, i: number) => `${plain ? '' : `${i + 1}. `}${g.name} ${engine.showM(g.values[measure], measure)}`;
  return {
    status: 'ok', title: best ? line(sorted[0], 0).slice(3) : `${by === 'month' ? '월' : short(by)}별 ${measure}`,
    lines: [...sorted.slice(0, 12).map(line), ...(sorted.length > 12 ? [`외 ${sorted.length - 12}개는 화면에서 볼 수 있어요.`] : [])], formula, filters: f,
  };
}

export function examples(engine: Engine): string[] {
  const { config, months, options } = engine, d = config.overview.rank, m = config.primary, last = months.at(-1);
  return [
    d && `${d.replace(/명$/, '')}별 ${m} 알려줘`,
    last && `${last.slice(0, 4)}년 ${+last.slice(5)}월 ${m} 얼마야?`,
    d && options[d]?.[0] && `${options[d][0]} ${m} 알려줘`,
    months.length > 1 && `월별 ${m} 추이 보여줘`,
    d && `${m} 가장 높은 ${d} 뭐야?`,
  ].filter((x): x is string => !!x);
}
