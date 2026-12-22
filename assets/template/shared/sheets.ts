// 엑셀, CSV, TXT, 마크다운, JSON에서 표를 읽어요. 외부 라이브러리 없이 Node와 브라우저에서 같은 코드로 돌아요.
export type Cell = string | number | boolean | null;
export type Sheet = { file: string; name: string; rows: Cell[][]; notes: string[] };

const LIMIT = { entries: 400, bytes: 200_000_000 };
const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unesc = (s: string) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : named[name] ?? all);
const attr = (tag: string, name: string) => { const m = tag.match(new RegExp('(?:^|\\s)(?:\\w+:)?' + name + '="([^"]*)"')); return m ? unesc(m[1]) : null; };

async function inflate(data: Uint8Array, size: number) {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const out = new Uint8Array(await new Response(stream).arrayBuffer());
  if (out.length !== size) throw Error('엑셀 파일의 압축 크기가 맞지 않아요. 다시 저장한 파일을 써 주세요.');
  return out;
}

async function unzip(buf: ArrayBuffer) {
  const b = new Uint8Array(buf), d = new DataView(buf);
  let e = b.length - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('.xlsx 형식이 아니거나 암호가 걸린 파일이에요. 암호를 풀고 .xlsx로 저장해 주세요.');
  const count = d.getUint16(e + 10, true);
  let p = d.getUint32(e + 16, true), total = 0;
  if (count > LIMIT.entries) throw Error('엑셀 파일 안의 부품이 너무 많아요.');
  const files = new Map<string, () => Promise<string>>();
  for (let i = 0; i < count; i++) {
    if (d.getUint32(p, true) !== 0x02014b50) throw Error('엑셀 파일 목록이 손상됐어요.');
    const method = d.getUint16(p + 10, true), packed = d.getUint32(p + 20, true), size = d.getUint32(p + 24, true), n = d.getUint16(p + 28, true), at = d.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + n));
    p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    if (!/\.(xml|rels)$/.test(name)) continue;
    total += size;
    if (total > LIMIT.bytes) throw Error('엑셀 파일이 너무 커요.');
    const start = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), raw = b.slice(start, start + packed);
    // 이름표 앞의 접두어(x:row 등)를 떼서 저장 프로그램이 달라도 같은 방식으로 읽어요.
    files.set(name, async () => new TextDecoder().decode(method === 8 ? await inflate(raw, size) : raw).replace(/<(\/?)\w+:(?=\w)/g, '<$1'));
  }
  return files;
}

const pad = (n: number) => String(n).padStart(2, '0');
function serialDate(v: number, base1904: boolean) {
  const t = new Date(Math.round((v + (base1904 ? 1462 : 0) - 25569) * 86400) * 1000);
  const day = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  return v % 1 ? `${day} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}` : day;
}

export async function readXlsx(buf: ArrayBuffer, file: string): Promise<Sheet[]> {
  const zip = await unzip(buf), text = async (n: string) => (await zip.get(n)?.()) ?? '';
  const wb = await text('xl/workbook.xml');
  if (!wb) throw Error('엑셀 통합문서를 찾지 못했어요.');
  const base1904 = /date1904="(1|true)"/.test(wb);
  const rels = new Map([...(await text('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b[^>]*>/g)].map(m => [attr(m[0], 'Id'), attr(m[0], 'Target') ?? '']));
  const inner = (s: string) => [...s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(m => unesc(m[1] ?? '')).join('');
  const shared = [...(await text('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => inner(m[1] ?? ''));
  const styles = await text('xl/styles.xml');
  const custom = new Map([...styles.matchAll(/<numFmt\b[^>]*>/g)].map(m => [Number(attr(m[0], 'numFmtId')), attr(m[0], 'formatCode') ?? '']));
  const isDate = [...(styles.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/)?.[0] ?? '').matchAll(/<xf\b[^>]*>/g)].map(m => {
    const id = Number(attr(m[0], 'numFmtId')), code = (custom.get(id) ?? '').replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '');
    return (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) || /[yd]/i.test(code);
  });
  const out: Sheet[] = [];
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const name = attr(m[0], 'name') ?? '', target = rels.get(attr(m[0], 'id')) ?? '', notes: string[] = [];
    const doc = await text(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    if (!doc) continue;
    if (/hidden/i.test(attr(m[0], 'state') ?? '')) { out.push({ file, name, rows: [], notes: ['숨긴 시트라서 읽지 않았어요.'] }); continue; }
    const rows: Cell[][] = [];
    let noCache = 0, errors = 0, seq = 0;
    for (const r of doc.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const no = Number(attr(r[1], 'r')) || seq + 1, row: Cell[] = [];
      seq = no;
      let at = -1;
      for (const c of (r[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1], 'r')?.match(/^[A-Z]+/)?.[0];
        at = ref ? [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : at + 1;
        const t = attr(c[1], 't') ?? 'n', body = c[2] ?? '', v = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1];
        let val: Cell = null;
        if (t === 'inlineStr') val = inner(body);
        else if (v === undefined) { if (/<f\b/.test(body)) noCache++; }
        else if (t === 's') val = shared[+v] ?? null;
        else if (t === 'str' || t === 'd') val = unesc(v);
        else if (t === 'b') val = v === '1';
        else if (t === 'e') errors++;
        else { const n = Number(v); val = !Number.isFinite(n) ? null : isDate[Number(attr(c[1], 's') ?? 0)] && n > 0 ? serialDate(n, base1904) : n; }
        row[at] = typeof val === 'string' && !val.trim() ? null : val;
      }
      rows[no - 1] = Array.from(row, x => x ?? null);
    }
    if (noCache) notes.push(`계산값이 저장되지 않은 수식 ${noCache}칸은 빈 값이에요. 엑셀에서 열어 저장한 뒤 다시 넣어 주세요.`);
    if (errors) notes.push(`오류 값(#N/A 등) ${errors}칸은 빈 값으로 읽었어요.`);
    if (/<mergeCell\b/.test(doc)) notes.push('병합된 칸이 있어요. 첫 칸에만 값이 있으니 확인해 주세요.');
    out.push({ file, name, rows: Array.from(rows, r => r ?? []), notes });
  }
  return out;
}

function decode(buf: ArrayBuffer) {
  const b = new Uint8Array(buf);
  let s: string;
  if (b[0] === 0xff && b[1] === 0xfe) s = new TextDecoder('utf-16le').decode(b);
  else { try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { s = new TextDecoder('euc-kr').decode(b); } }
  return s.replace(/^\ufeff/, '');
}
const baseName = (file: string) => file.replace(/^.*[\\/]/, '').replace(/\.\w+$/, '');

function parseRows(s: string, sep: string) {
  const rows: Cell[][] = [];
  let row: Cell[] = [], f = '', q = false;
  const cell = () => { row.push(f.trim() ? f : null); f = ''; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && !f) q = true;
    else if (c === sep) cell();
    else if (c === '\n') { cell(); rows.push(row); row = []; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { cell(); rows.push(row); }
  return { rows, open: q };
}

export function readCsv(buf: ArrayBuffer, file: string): Sheet {
  const s = decode(buf), head = s.split('\n', 1)[0], sep = ['\t', ',', ';'].map(c => [c, head.split(c).length] as const).sort((x, y) => y[1] - x[1])[0][0], { rows, open } = parseRows(s, sep);
  return { file, name: baseName(file), rows, notes: open ? ['따옴표가 닫히지 않은 칸이 있어요. 행 수를 확인해 주세요.'] : [] };
}

// 표로 볼 근거가 없으면 짐작하지 않고 멈춰요. 줄글은 AI가 표로 옮긴 뒤 원문과 대조해야 해요.
export class NoTable extends Error {
  constructor(file: string) { super(`${file}: 표로 읽을 수 있는 모양이 아니에요. 줄글이라면 AI에게 "이 파일을 표로 옮긴 뒤 원문과 대조해 줘"라고 부탁해 주세요.`); this.name = 'NoTable'; }
}

const plain = (s: string) => { const v = s.replace(/<br\s*\/?>/gi, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|~~|`)(.*?)\1/g, '$2').replace(/\\([|*_`~\\])/g, '$1').trim(); return v || null; };
const mdCells = (line: string) => line.trim().replace(/^\|/, '').replace(/(^|[^\\])\|$/, '$1').split(/(?<!\\)\|/).map(plain);
const isRule = (line: string | undefined) => !!line && line.includes('-') && line.includes('|') && /^\s*\|?(\s*:?-+:?\s*\|)*\s*:?-*:?\s*$/.test(line);

// 마크다운 표. 표 바로 위의 제목을 자료 이름으로 써요.
function mdTables(s: string, file: string): Sheet[] {
  const lines = s.split(/\r?\n/), out: Sheet[] = [];
  let title = '', fence = false, outside = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) { outside++; continue; }
    const h = line.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (h) { title = plain(h[1]) ?? ''; continue; }
    if (!line.includes('|') || !isRule(lines[i + 1])) { if (line.trim()) outside++; continue; }
    const head = mdCells(line), rows: Cell[][] = [head];
    let odd = 0;
    for (i += 2; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) { const c = mdCells(lines[i]); if (c.length !== head.length) odd++; rows.push(c); }
    i--;
    out.push({ file, name: title, rows, notes: odd ? [`칸 수가 열 이름과 다른 줄이 ${odd}개 있어요. 원문을 확인해 주세요.`] : [] });
  }
  if (out.length === 1) out[0].name = baseName(file);
  const used = new Set<string>();
  for (const t of out) { const base = t.name || baseName(file); let n = base, k = 2; while (used.has(n)) n = `${base}_${k++}`; used.add(n); t.name = n; }
  if (out.length && outside) out[0].notes.push(`표 밖의 글 ${outside}줄은 읽지 않았어요.`);
  return out;
}

// 「이름: 값」이 되풀이되는 기록. 빈 줄이나 첫 이름이 다시 나오면 다음 건으로 봐요.
function records(s: string, file: string): Sheet | null {
  const lines = s.split(/\r?\n/).filter(l => !/^\s*(#{1,6}\s.*|[-=*_]{3,}\s*)$/.test(l)), pairs = lines.map(l => l.match(/^\s*(?:[-*•]\s+)?([^:：|]{1,30}?)\s*[:：]\s*(.*)$/));
  const filled = lines.filter(l => l.trim()).length, hit = pairs.filter(Boolean).length;
  if (hit < 4 || hit !== filled) return null;
  const items: Map<string, Cell>[] = [];
  let now = new Map<string, Cell>();
  const push = () => { if (now.size) items.push(now); now = new Map(); };
  for (const m of pairs) { if (!m) { push(); continue; } const k = plain(m[1]) ?? ''; if (now.has(k)) push(); now.set(k, plain(m[2])); }
  push();
  const keys = [...new Set(items.flatMap(r => [...r.keys()]))], first = [...items[0].keys()][0];
  if (items.length < 2 || keys.length < 2 || items.some(r => !r.has(first))) return null;
  const partial = items.filter(r => r.size < keys.length).length;
  return { file, name: baseName(file), rows: [keys, ...items.map(r => keys.map(k => r.get(k) ?? null))], notes: partial ? [`항목이 빠진 기록이 ${partial}건 있어 빈 값으로 뒀어요.`] : [] };
}

export function readText(buf: ArrayBuffer, file: string): Sheet[] {
  const s = decode(buf), md = mdTables(s, file);
  if (md.length) return md;
  if (/^\s*[[{]/.test(s)) { try { return jsonSheets(s, file); } catch { /* JSON이 아니면 아래 방법으로 읽어요 */ } }
  const kv = records(s, file);
  if (kv) return [kv];
  if (!/\.(md|markdown)$/i.test(file)) {
    // 쉼표는 줄글에도 흔해서 세 칸 이상이고 문장처럼 끝나는 칸이 없을 때만 표로 봐요.
    const prose = (rows: Cell[][]) => rows.length < 3 || rows[0].length < 3 || rows.some(r => r.some(c => /[.!?。]\s*$|[가-힣]{2,}(다|요|음|함)\s*$/.test(String(c ?? '')) && String(c).trim().includes(' '))) || rows[0].some(c => c === null || String(c).trim().length > 20);
    for (const sep of ['\t', '|', ';', ',']) {
      const { rows, open } = parseRows(s, sep), full = rows.filter(r => r.some(c => c !== null)), width = full[0]?.length ?? 0;
      if (!open && full.length > 1 && width > 1 && full.every(r => r.length === width) && !(/[;,]/.test(sep) && prose(full))) return [{ file, name: baseName(file), rows, notes: [] }];
    }
    // 빈칸으로 줄을 맞춘 표는 빈 값이 있으면 칸이 밀리므로 모든 줄의 칸 수가 같을 때만 읽어요.
    const wide = s.split(/\r?\n/).filter(l => l.trim() && !/^[\s\-=+]+$/.test(l)).map(l => l.trim().split(/\s{2,}/));
    if (wide.length > 2 && wide[0].length > 1 && wide.every(r => r.length === wide[0].length)) return [{ file, name: baseName(file), rows: wide, notes: ['빈칸으로 맞춘 표로 읽었어요. 열이 맞는지 확인해 주세요.'] }];
  }
  throw new NoTable(file);
}

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);
function flat(o: Json, head = '', out = new Map<string, Cell>()) {
  for (const [k, v] of Object.entries(o)) {
    if (isObj(v)) flat(v, `${head}${k}.`, out);
    else out.set(head + k, v === null || v === undefined || v === '' ? null : typeof v === 'number' || typeof v === 'boolean' ? v : Array.isArray(v) ? v.map(x => isObj(x) ? JSON.stringify(x) : String(x)).join(', ') || null : String(v));
  }
  return out;
}
function jsonSheets(s: string, file: string): Sheet[] {
  let v: unknown;
  try { v = JSON.parse(s); } catch (e) { const lines = s.split(/\r?\n/).filter(l => l.trim()); if (lines.length < 2) throw e; v = lines.map(l => JSON.parse(l)); }
  const sheet = (list: unknown, name: string): Sheet | null => {
    if (!Array.isArray(list) || !list.length) return null;
    if (list.every(isObj)) { const rows = list.map(o => flat(o)), keys = [...new Set(rows.flatMap(r => [...r.keys()]))]; return { file, name, rows: [keys, ...rows.map(r => keys.map(k => r.get(k) ?? null))], notes: [] }; }
    if (list.length > 1 && list.every(Array.isArray)) return { file, name, rows: (list as unknown[][]).map(r => r.map(c => c === null || c === '' ? null : typeof c === 'number' || typeof c === 'boolean' ? c : String(c))), notes: [] };
    return null;
  };
  const out = Array.isArray(v) ? [sheet(v, baseName(file))] : isObj(v) ? Object.entries(v).map(([k, x]) => sheet(x, k)) : [], ok = out.filter(x => x !== null);
  if (!ok.length) throw new NoTable(file);
  return ok;
}

export const READABLE = /\.(xlsx|xlsm|csv|tsv|txt|md|markdown|json|jsonl|ndjson)$/i;
export async function readAny(buf: ArrayBuffer, file: string): Promise<Sheet[]> {
  if (/\.(csv|tsv)$/i.test(file)) return [readCsv(buf, file)];
  if (/\.xls[xm]$/i.test(file)) return readXlsx(buf, file);
  if (/\.(txt|md|markdown)$/i.test(file)) return readText(buf, file);
  if (/\.(json|jsonl|ndjson)$/i.test(file)) { try { return jsonSheets(decode(buf), file); } catch (e) { throw e instanceof NoTable ? e : Error(`${file}: JSON 형식이 깨져 있어요.`); } }
  throw Error(`${file}: 바로 읽을 수 없는 형식이에요. 엑셀, CSV, TXT, MD, JSON은 바로 읽고, 다른 형식은 AI에게 표로 옮겨 달라고 부탁해 주세요.`);
}
