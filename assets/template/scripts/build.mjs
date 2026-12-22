// node scripts/build.mjs web      독립 웹형: dist/ 폴더와 out/web.html(파일 하나)
// node scripts/build.mjs google   구글형: out/google-preview.html, out/google-login.html, out/ledger-*.csv
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const mode = process.argv[2] ?? 'web';
const run = (...args) => { const r = spawnSync(process.execPath, args, { stdio: 'inherit' }); if (r.status !== 0) process.exit(r.status ?? 1); };
if (!existsSync('src/data.json')) run('scripts/prepare.mjs');
run('scripts/check-design.mjs');
run('node_modules/typescript/bin/tsc', '--noEmit');
if (mode === 'google') run('scripts/google.mjs');
else {
  run('node_modules/vite/bin/vite.js', 'build', '--configLoader', 'native', '--logLevel', 'warn');
  run('scripts/single.mjs', 'out/web.html');
  const { brand } = JSON.parse(readFileSync('admin.config.json', 'utf8'));
  console.log(`완료: ${brand.title} → out/web.html 을 더블클릭해서 여세요.`);
}
