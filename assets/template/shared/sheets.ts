// 엑셀(.xlsx)과 CSV를 읽어요. 외부 라이브러리 없이 Node와 브라우저에서 같은 코드로 돌아요.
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

export function readCsv(buf: ArrayBuffer, file: string): Sheet {
  const b = new Uint8Array(buf);
  let s: string;
  if (b[0] === 0xff && b[1] === 0xfe) s = new TextDecoder('utf-16le').decode(b);
  else { try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { s = new TextDecoder('euc-kr').decode(b); } }
  s = s.replace(/^\ufeff/, '');
  const head = s.split('\n', 1)[0], sep = ['\t', ',', ';'].map(c => [c, head.split(c).length] as const).sort((x, y) => y[1] - x[1])[0][0];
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
  return { file, name: file.replace(/^.*[\\/]/, '').replace(/\.\w+$/, ''), rows, notes: q ? ['따옴표가 닫히지 않은 칸이 있어요. 행 수를 확인해 주세요.'] : [] };
}

export async function readAny(buf: ArrayBuffer, file: string): Promise<Sheet[]> {
  if (/\.(csv|tsv|txt)$/i.test(file)) return [readCsv(buf, file)];
  if (/\.xlsx$/i.test(file)) return readXlsx(buf, file);
  throw Error(`${file}: .xlsx, .csv, .tsv만 읽을 수 있어요. .xls나 .xlsm은 .xlsx로 저장해 주세요.`);
}
