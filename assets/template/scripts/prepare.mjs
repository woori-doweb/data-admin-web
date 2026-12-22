// source 폴더의 자료를 읽어 설정 초안과 화면용 자료를 만들어요.
// node scripts/prepare.mjs                    설정을 그대로 두고 자료만 다시 읽기
// node scripts/prepare.mjs --draft "이름"      설정 초안 새로 만들기(기존 설정은 .bak으로 남김)
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { NoTable, READABLE, readAny } from '../shared/sheets.ts';
import { buildData } from '../shared/dataset.ts';
import { draftConfig } from '../shared/draft.ts';

const files = (await readdir('source')).filter(f => READABLE.test(f) && !f.startsWith('~$')).sort();
if (!files.length) { console.error('source 폴더에 엑셀, CSV, TXT, MD, JSON 파일을 넣어 주세요.'); process.exit(1); }
const sheets = [], skipped = [], read = [];
for (const f of files) {
  const b = await readFile(`source/${f}`);
  try { sheets.push(...await readAny(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), f)); read.push(f); }
  catch (e) { if (!(e instanceof NoTable)) { console.error(e.message); process.exit(1); } skipped.push(e.message); }
}
if (!sheets.length) { console.error(skipped.join('\n')); process.exit(1); }

const at = process.argv.indexOf('--draft'), path = 'admin.config.json';
let notes = [];
if (at > 0 || !existsSync(path)) {
  if (existsSync(path)) await copyFile(path, `${path}.bak`);
  const d = draftConfig(sheets, process.argv[at + 1] && at > 0 ? process.argv[at + 1] : '관리자웹');
  notes = d.notes;
  await writeFile(path, JSON.stringify(d.config, null, 2) + '\n');
}
const config = JSON.parse(await readFile(path, 'utf8')), data = buildData(config, sheets), n = v => v.toLocaleString('ko-KR');
await writeFile('src/data.json', JSON.stringify(data));
await mkdir('out', { recursive: true });
const report = [
  `# 자료 점검 결과 (${data.builtAt})`, '', `- 읽은 파일: ${read.join(', ')}`, `- 중심 자료: ${config.main} / 대표 지표: ${config.primary}`, `- 항목: ${config.dims.join(', ') || '없음'}`, '',
  '## 원본 대조', '', '| 자료 | 원본 행 | 읽은 행 | 빈 행 | 합계 행 | 합계 대조 |', '|---|---:|---:|---:|---:|---|',
  ...data.checks.map(c => `| ${c.table} | ${n(c.sourceRows)} | ${n(c.loadedRows)} | ${n(c.blankRows)} | ${n(c.totalRows)} | ${c.sums.map(s => `${s.field} ${n(s.loaded)}${s.ok === null ? '(원본 합계 없음)' : s.ok ? '(일치)' : `(다름: 원본 ${n(s.sourceTotal)})`}`).join(', ') || '-'} |`),
  '', '## 확인할 점', '', ...([...skipped.map(s => `읽지 않은 파일 - ${s}`), ...data.issues, ...notes].map(s => `- ${s}`).concat(skipped.length + data.issues.length + notes.length ? [] : ['- 없음'])),
  '', '## 화면에서 뺀 열', '', ...(config.excluded.length ? config.excluded.map(e => `- ${e.sheet} / ${e.column}: ${e.reason}`) : ['- 없음']), '',
].join('\n');
await writeFile('out/data-report.md', report);
console.log(report);
if (data.checks.some(c => c.sums.some(s => s.ok === false))) process.exitCode = 2;
