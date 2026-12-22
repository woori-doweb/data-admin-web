// dist 빌드 결과를 서버 없이 더블클릭으로 열 수 있는 HTML 한 개로 합쳐요.
// 사용: node scripts/single.mjs [출력 경로]
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
const dist = path.resolve('dist');
let html = await readFile(path.join(dist, 'index.html'), 'utf8');
const assets = await readdir(path.join(dist, 'assets'));
const mime = { '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const dataUrl = async name => `data:${mime[path.extname(name)] ?? 'application/octet-stream'};base64,${(await readFile(path.join(dist, 'assets', name))).toString('base64')}`;
const inlineAssets = async text => { for (const a of assets) { if (!/\.(js|css)$/.test(a) && text.includes(a)) text = text.split(new RegExp(`(?:\\./|/)?(?:assets/)?${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)).join(await dataUrl(a)); } return text; };
for (const m of [...html.matchAll(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/g)]) html = html.replace(m[0], () => `<style>${''}</style>`.replace('</style>', '') + '__CSS__' + m[1] + '__</style>');
for (const m of [...html.matchAll(/__CSS__([^_]+\.css)__/g)]) { const css = await inlineAssets(await readFile(path.join(dist, 'assets', m[1]), 'utf8')); html = html.replace(m[0], () => css); }
for (const m of [...html.matchAll(/<script type="module"[^>]*src="\.\/assets\/([^"]+)"[^>]*><\/script>/g)]) { const js = (await inlineAssets(await readFile(path.join(dist, 'assets', m[1]), 'utf8'))).replace(/<\/script/g, '<\\/script'); html = html.replace(m[0], ''); html = html.replace('</body>', () => `<script type="module">${js}</script>\n</body>`); }
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');
if (/(?:src|href)="\.\/assets\//.test(html)) throw new Error('합치지 못한 파일이 남았어요');
const out = path.resolve(process.argv[2] ?? path.join(dist, 'single.html'));
await writeFile(out, html);
console.log(`${out} ${(html.length / 1024).toFixed(0)}KB`);
