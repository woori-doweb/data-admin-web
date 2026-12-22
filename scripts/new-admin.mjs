// 데이터로 관리자웹 프로젝트를 한 번에 만들어요. Windows, macOS, Linux에서 같아요.
// node scripts/new-admin.mjs --name "가상카페" --data ./판매.xlsx --out ./cafe-admin [--mode web|google|both]
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const fail = m => { console.error(m); process.exit(1); };
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) fail(`Node.js 22.18 이상이 필요해요. 지금은 ${process.versions.node}이에요. https://nodejs.org 에서 LTS를 설치해 주세요.`);
const opt = { name: '', out: '', mode: 'web', data: [] }, argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) { const k = argv[i].replace(/^--/, ''); if (!(k in opt)) fail(`모르는 옵션이에요: ${argv[i]}`); while (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) { const v = argv[++i]; if (k === 'data') opt.data.push(v); else opt[k] = v; } }
if (!opt.name || !opt.out || !opt.data.length) fail('사용: node scripts/new-admin.mjs --name "이름" --data <자료 파일 또는 폴더> --out <새 폴더> [--mode web|google|both]');
if (!['web', 'google', 'both'].includes(opt.mode)) fail('--mode는 web, google, both 중 하나예요.');
const out = resolve(opt.out), template = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'template');
if (existsSync(out)) fail(`이미 있는 폴더예요. 덮어쓰지 않아요: ${out}`);
const ok = /\.(xlsx|xlsm|csv|tsv|txt|md|markdown|json|jsonl|ndjson)$/i, found = opt.data.flatMap(p => { const f = resolve(p); if (!existsSync(f)) fail(`파일을 찾지 못했어요: ${f}`); return statSync(f).isDirectory() ? readdirSync(f).map(x => join(f, x)).filter(x => statSync(x).isFile()) : [f]; }).filter(f => !/^(~\$|\.)/.test(basename(f)));
const files = found.filter(f => ok.test(f)), other = found.filter(f => !ok.test(f)).map(f => basename(f));
if (!files.length) fail(`바로 읽을 수 있는 자료가 없어요. 엑셀(.xlsx), CSV, TXT, MD, JSON을 넣어 주세요.${other.length ? ` 다른 형식(${other.join(', ')})은 AI에게 표로 옮겨 달라고 부탁해 주세요.` : ''}`);
if (other.length) console.log(`읽지 않은 파일: ${other.join(', ')} (필요하면 AI에게 표로 옮겨 달라고 부탁해 주세요.)`);
const names = files.map(f => basename(f).toLowerCase()), same = names.find((x, i) => names.indexOf(x) !== i);
if (same) fail(`이름이 같은 파일이 있어요: ${same}. 이름을 다르게 바꿔 주세요.`);

cpSync(template, out, { recursive: true, filter: s => !/[\\/]template[\\/](node_modules|dist|out|source)([\\/]|$)/.test(s) });
renameSync(join(out, 'gitignore.txt'), join(out, '.gitignore'));
mkdirSync(join(out, 'source'));
for (const f of files) cpSync(f, join(out, 'source', basename(f)));

const run = (cmd, args, shell = false) => { const r = spawnSync(cmd, args, { cwd: out, stdio: 'inherit', shell }); if (r.error) fail(r.error.message); return r.status; };
console.log('\n[1/3] 필요한 부품을 설치해요. 처음에는 조금 걸려요.');
if (run('npm ci --no-audit --no-fund --loglevel=error', [], true)) fail('npm 설치에 실패했어요. 인터넷 연결을 확인해 주세요.');
console.log('\n[2/3] 자료를 읽고 원본과 대조해요.\n');
const read = run(process.execPath, ['scripts/prepare.mjs', '--draft', opt.name]);
if (read === 1) fail('자료를 읽지 못했어요. 위 안내를 확인해 주세요.');
console.log('\n[3/3] 화면을 만들어요.');
for (const m of opt.mode === 'both' ? ['web', 'google'] : [opt.mode]) if (run(process.execPath, ['scripts/build.mjs', m])) fail('화면을 만들지 못했어요. 위 오류를 확인해 주세요.');
console.log(`\n프로젝트 폴더: ${out}\n자료 점검 결과: ${join(out, 'out', 'data-report.md')}`);
if (read === 2) console.log('주의: 원본 합계와 다른 값이 있어요. 점검 결과를 먼저 확인해 주세요.');
