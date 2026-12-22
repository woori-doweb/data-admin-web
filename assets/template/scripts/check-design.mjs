// 디자인 파일이 기준과 같은지 확인해요. 달라지면 빌드를 멈춰요.
// 사용자가 디자인 변경을 요청했을 때만: node scripts/check-design.mjs --accept
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const lock = 'design.lock.json', files = ['src/preset.css', 'src/base.css', 'src/app.css', 'src/admin.css', 'src/chatWindow.ts', 'src/assets/fonts/PretendardVariable.woff2', 'google/shell.html'];
const hash = async f => { const b = await readFile(f); return createHash('sha256').update(f.endsWith('.woff2') ? b : b.toString('utf8').replace(/\r\n/g, '\n')).digest('hex'); };
const now = Object.fromEntries(await Promise.all(files.map(async f => [f, await hash(f)])));
if (process.argv.includes('--accept')) { await writeFile(lock, JSON.stringify(now, null, 2) + '\n'); console.log('디자인 기준을 새로 저장했어요.'); process.exit(0); }
const saved = JSON.parse(await readFile(lock, 'utf8')), bad = files.filter(f => saved[f] !== now[f]);
if (bad.length) { console.error(`디자인 파일이 기준과 달라요: ${bad.join(', ')}\n원래 파일로 되돌리거나, 요청받은 변경이면 --accept로 기준을 바꿔 주세요.`); process.exit(1); }
console.log(`디자인 기준 일치: ${files.length}개 파일`);
