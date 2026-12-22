// 설정(admin.config.json)과 원본 시트를 받아 화면용 자료와 대조 결과를 만들어요.
import type { Cell, Sheet } from './sheets.ts';

export type FieldType = 'text' | 'number' | 'money' | 'percent' | 'date';
export type Field = { key: string; source: string; type: FieldType; role: 'id' | 'date' | 'dim' | 'measure' | 'text'; unit?: string; agg?: 'sum' | 'avg' };
export type Lookup = { on: string; table: string; take: string[] };
export type Derived = { key: string; type: FieldType; unit?: string; agg?: 'sum' | 'avg'; op: 'mul' | 'div' | 'add' | 'sub'; of: [string, string] };
export type Table = { key: string; label: string; sheet: string; headerRow: number; id?: string; date?: string; fields: Field[]; lookups?: Lookup[]; derived?: Derived[] };
export type Kpi = { label: string; measure: string; agg?: 'sum' | 'avg' | 'distinct' | 'ratio'; by?: string; hint: string; highlight?: boolean };
export type Config = {
  brand: { mark: string; sub: string; title: string; description: string; badge: string; footTitle: string; footNote: string; chat: string; logo: string; studio: string };
  main: string; dims: string[]; measures: string[]; primary: string;
  overview: { kpis: Kpi[]; rank: string };
  compare: string[];
  tables: Table[];
  options: { upload: boolean; chat: boolean; requests: boolean };
  excluded: { sheet: string; column: string; reason: string }[];
  ledgerUrl?: string;
  aliases?: Record<string, string>;
};
export type Value = string | number | null;
export type Row = Record<string, Value>;
export type Check = { table: string; sourceRows: number; loadedRows: number; blankRows: number; totalRows: number; sums: { field: string; loaded: number; sourceTotal: number | null; ok: boolean | null }[] };
export type Data = { tables: Record<string, Row[]>; checks: Check[]; issues: string[]; builtAt: string };

export const COUNT = '건수';

export function toNumber(v: Cell | undefined): number | null {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return null;
  let s = v.trim();
  const neg = /^\(.*\)$/.test(s) || /^[△▲-]/.test(s);
  s = s.replace(/^\((.*)\)$/, '$1').replace(/^[△▲+-]\s*/, '').replace(/^[₩$￦]\s*/, '').replace(/\s*(원|건|개|명|%|KRW|USD)$/i, '');
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s) || /^0\d/.test(s)) return null;
  return Number(s.replace(/,/g, '')) * (neg ? -1 : 1);
}

export function toDate(v: Cell | undefined): string | null {
  if (typeof v === 'number') v = String(v);
  if (typeof v !== 'string') return null;
  const s = v.trim();
  const m = s.match(/^((?:19|20)\d\d)\s*[-./년]\s*(\d{1,2})(?:\s*[-./월]\s*(\d{1,2})?\s*[일.]?)?(?:\s*\(.\))?(?:[T\s].*)?$/) ?? s.match(/^((?:19|20)\d\d)(\d\d)(\d\d)$/);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = m[3] ? +m[3] : 0, p = (n: number) => String(n).padStart(2, '0');
  if (mo < 1 || mo > 12) return null;
  if (!m[3]) return `${y}-${p(mo)}`;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return d && t.getUTCMonth() === mo - 1 ? `${y}-${p(mo)}-${p(d)}` : null;
}

// 글 속에 섞인 개인정보는 늘 가려요.
export const mask = (s: string) => s
  .replace(/(?<!\d)(\d{6})\s?-\s?[1-8]\d{6}(?!\d)/g, '$1-*******')
  .replace(/(?<!\d)(01[016789])[-.\s]?\d{3,4}[-.\s]?(\d{4})(?!\d)/g, '$1-****-$2')
  .replace(/([\w.+-]{1,2})[\w.+-]*@([\w-]+\.[\w.-]+)/g, '$1***@$2');

export const cleanHead = (v: Cell | undefined) => v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim();
export const isTotal = (row: Cell[]) => { const first = row.find(c => c !== null && c !== undefined); return typeof first === 'string' && /^(합\s*계|총\s*계|소\s*계|총\s*합\s*계?|total|sum)$/i.test(first.trim()); };
const col = (i: number) => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.5, Math.abs(b) * 1e-9);

export function buildData(config: Config, sheets: Sheet[]): Data {
  const tables: Record<string, Row[]> = {}, checks: Check[] = [], issues: string[] = [];
  for (const t of config.tables) {
    const found = sheets.filter(s => s.name === t.sheet);
    if (!found.length) throw Error(`「${t.sheet}」 시트(또는 같은 이름의 CSV)를 찾지 못했어요.`);
    if (found.length > 1) throw Error(`「${t.sheet}」 이름의 자료가 ${found.length}개예요. 하나만 넣어 주세요.`);
    const sheet = found[0];
    sheet.notes.forEach(n => issues.push(`${t.label}: ${n}`));
    const head = (sheet.rows[t.headerRow - 1] ?? []).map(cleanHead);
    const at = t.fields.map(f => {
      const hits = head.flatMap((h, i) => h === f.source ? [i] : []);
      if (!hits.length) throw Error(`「${t.sheet}」 시트에 「${f.source}」 열이 없어요. 열 이름을 확인해 주세요.`);
      if (hits.length > 1) issues.push(`${t.label}: 「${f.source}」 열이 ${hits.length}개라서 첫 열만 썼어요.`);
      return hits[0];
    });
    const rows: Row[] = [], bad = new Map<string, string[]>(), totals: Cell[][] = [];
    let blank = 0, sourceRows = 0;
    sheet.rows.slice(t.headerRow).forEach((raw, i) => {
      if (raw.every(c => c === null || c === undefined)) { blank++; return; }
      if (isTotal(raw)) { totals.push(raw); return; }
      sourceRows++;
      const row: Row = {};
      t.fields.forEach((f, k) => {
        const v = raw[at[k]] ?? null;
        const out = v === null ? null : f.type === 'text' ? mask(String(v).trim()) : f.type === 'date' ? toDate(v) : toNumber(v);
        if (v !== null && out === null) bad.set(f.key, [...(bad.get(f.key) ?? []), col(at[k]) + (t.headerRow + i + 1)]);
        row[f.key] = out;
      });
      rows.push(row);
    });
    for (const [k, cells] of bad) issues.push(`${t.label}: 「${k}」에서 읽지 못한 값 ${cells.length}칸(${cells.slice(0, 5).join(', ')}${cells.length > 5 ? ' 등' : ''})은 빈 값으로 뒀어요.`);
    if (t.id) {
      const seen = new Set<Value>(), dup = new Set<Value>();
      for (const r of rows) { const v = r[t.id]; if (v !== null && seen.has(v)) dup.add(v); seen.add(v); }
      if (dup.size) issues.push(`${t.label}: 「${t.id}」 중복 ${dup.size}종(${[...dup].slice(0, 3).join(', ')})이 있어요. 행은 지우지 않았어요.`);
    }
    tables[t.key] = rows;
    const grand = totals.length === 1 ? totals[0] : null;
    if (totals.length > 1) issues.push(`${t.label}: 소계·합계 행이 ${totals.length}개라서 집계에서만 빼고 원본 합계와 대조하지 않았어요.`);
    checks.push({
      table: t.label, sourceRows, loadedRows: rows.length, blankRows: blank, totalRows: totals.length,
      sums: t.fields.flatMap((f, k) => {
        if (f.role !== 'measure' || f.agg === 'avg') return [];
        const loaded = rows.reduce((a, r) => a + (Number(r[f.key]) || 0), 0), total = grand ? toNumber(grand[at[k]]) : null;
        return [{ field: f.key, loaded, sourceTotal: total, ok: total === null ? null : close(loaded, total) }];
      }),
    });
  }
  const n = (v: number) => v.toLocaleString('ko-KR');
  for (const c of checks) for (const s of c.sums) if (s.ok === false) issues.push(`${c.table}: 「${s.field}」 합계가 원본 합계 행과 달라요(읽은 값 ${n(s.loaded)}, 원본 ${n(s.sourceTotal!)}).`);
  // 다른 시트의 이름을 붙여요. 두 번 돌려 두 단계 연결까지 받아요.
  for (let pass = 0; pass < 2; pass++) for (const t of config.tables) for (const l of t.lookups ?? []) {
    const ref = config.tables.find(x => x.key === l.table);
    if (!ref?.id) throw Error(`${t.label}: 연결할 「${l.table}」 자료의 번호 열이 없어요.`);
    const map = new Map(tables[l.table].map(r => [r[ref.id!], r]));
    let miss = 0;
    for (const r of tables[t.key]) { const hit = map.get(r[l.on]); if (!hit && r[l.on] !== null) miss++; for (const k of l.take) r[k] = hit?.[k] ?? null; }
    if (pass && miss) issues.push(`${t.label}: 「${l.on}」 중 ${miss}건은 「${ref.label}」에서 찾지 못했어요.`);
  }
  for (const t of config.tables) for (const d of t.derived ?? []) for (const r of tables[t.key]) {
    const [a, b] = d.of.map(k => r[k]);
    r[d.key] = typeof a !== 'number' || typeof b !== 'number' || (d.op === 'div' && !b) ? null : d.op === 'mul' ? a * b : d.op === 'div' ? a / b : d.op === 'add' ? a + b : a - b;
  }
  return { tables, checks, issues, builtAt: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) };
}
