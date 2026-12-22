// 구글형 HTML과 원장 CSV를 만들어요. 로그인 값은 환경변수로만 받고 파일이나 화면에 남기지 않아요.
//   ADMIN_ID, ADMIN_PW  → out/google-login.html(자료를 암호화한 게시용). 없으면 미리보기만 만들어요.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { webcrypto as wc } from 'node:crypto';
import { build } from 'vite';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const config = JSON.parse(await readFile('admin.config.json', 'utf8')), data = JSON.parse(await readFile('src/data.json', 'utf8')), { brand } = config;
const [made] = [await build({ configFile: false, logLevel: 'warn', build: { write: false, copyPublicDir: false, target: 'es2022', lib: { entry: 'google/main.ts', name: 'AdminWeb', formats: ['iife'], fileName: 'main' } } })].flat();
const js = made.output[0].code.replace(/<\/script/gi, '<\\/script');
const fill = { TITLE: brand.title, LOGO: brand.logo, STUDIO: brand.studio, MARK: brand.mark };
const shell = (await readFile('google/shell.html', 'utf8')).replace(/\{\{(\w+)\}\}/g, (_, k) => esc(fill[k]));
const json = JSON.stringify({ config, data }), page = (gate, scripts) => shell.replace('<!--LOGIN_GATE-->', () => gate).replace('<!--SCRIPTS-->', () => scripts);
await mkdir('out', { recursive: true });
await writeFile('out/google-preview.html', page('', `<script>window.__P=${json.replace(/</g, '\\u003c')};</script>\n<script>${js}</script>`));
console.log('미리보기: out/google-preview.html (암호화하지 않았으니 게시하지 마세요)');

const q = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
for (const [i, t] of config.tables.entries()) { const cols = t.fields.map(f => f.key); await writeFile(`out/ledger-${i + 1}.csv`, '\ufeff' + [cols.map(q).join(','), ...data.tables[t.key].map(r => cols.map(c => q(r[c])).join(','))].join('\r\n')); console.log(`원장: out/ledger-${i + 1}.csv ← ${t.label} ${data.tables[t.key].length}행`); }

const id = process.env.ADMIN_ID?.trim(), pw = process.env.ADMIN_PW;
if (!id || !pw) { console.log('게시용 파일은 만들지 않았어요. ADMIN_ID, ADMIN_PW 환경변수를 넣고 다시 실행하세요.'); process.exit(0); }
if (pw.length < 10) { console.error('비밀번호는 10자 이상으로 정해 주세요. 파일을 내려받아 맞춰 볼 수 있어서 짧으면 위험해요.'); process.exit(1); }
const ITER = 600000, salt = wc.getRandomValues(new Uint8Array(16)), iv = wc.getRandomValues(new Uint8Array(12)), b64 = b => Buffer.from(b).toString('base64');
const base = await wc.subtle.importKey('raw', new TextEncoder().encode(`${id}\n${pw}`), 'PBKDF2', false, ['deriveKey']);
const key = await wc.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const ct = await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, gzipSync(json, { level: 9 }));
const box = JSON.stringify({ salt: b64(salt), iv: b64(iv), ct: b64(ct) }), input = 'mt-1 w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm';
const gate = `<div id="loginGate" style="position:fixed;inset:0;z-index:100;background:#f8fafc;display:flex;align-items:center;justify-content:center;padding:16px">
<form id="loginForm" class="card-elevated rounded-2xl p-7 w-full" style="max-width:360px" autocomplete="on">
<div class="flex items-center gap-3 mb-5"><div class="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-extrabold text-sm">${esc(brand.logo)}</div><div><span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 block">${esc(brand.studio)}</span><h1 class="text-base font-extrabold text-slate-900">${esc(brand.mark)}</h1></div></div>
<label class="block text-xs font-semibold text-slate-500 mb-3">아이디<input id="lgId" name="username" autocomplete="username" class="${input}" required></label>
<label class="block text-xs font-semibold text-slate-500 mb-4">비밀번호<input id="lgPw" name="password" type="password" autocomplete="current-password" class="${input}" required></label>
<p id="lgErr" role="alert" class="text-xs text-rose-600 mb-3" style="display:none">아이디 또는 비밀번호가 올바르지 않아요.</p>
<button id="lgBtn" type="submit" class="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">로그인</button>
<p class="mt-4 text-[11px] text-slate-400">자료는 로그인 정보로 암호화되어 있어 맞는 정보를 넣어야만 열려요.</p></form></div>`;
const login = `<script type="text/plain" id="mainCode">${js}</script>
<script>(function(){const E=${box};const d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),g=i=>document.getElementById(i);
g('loginForm').addEventListener('submit',async e=>{e.preventDefault();const b=g('lgBtn');g('lgErr').style.display='none';b.disabled=true;b.textContent='확인 중…';
try{const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(g('lgId').value.trim()+'\\n'+g('lgPw').value),'PBKDF2',false,['deriveKey']);
const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:d(E.salt),iterations:${ITER},hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
const z=await crypto.subtle.decrypt({name:'AES-GCM',iv:d(E.iv)},key,d(E.ct));window.__P=JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}catch(x){g('lgErr').style.display='block';b.disabled=false;b.textContent='로그인';g('lgPw').value='';return}
g('loginGate').remove();const m=document.createElement('script');m.textContent=g('mainCode').textContent;document.body.appendChild(m)})})();</script>`;
const html = page(gate, login);
// 게시본에 자료 값이 그대로 남지 않았는지 확인해요.
const values = Object.values(data.tables).flat().slice(0, 2000).flatMap(r => Object.values(r)).filter(v => typeof v === 'string' && v.length >= 6);
const leak = [...new Set(values)].filter(v => html.includes(v));
if (leak.length) { console.error(`게시본에 자료 값 ${leak.length}개가 그대로 보여 중단했어요. brand 문구에 자료 값을 쓰지 않았는지 확인하세요.`); process.exit(1); }
await wc.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
await writeFile('out/google-login.html', html);
console.log(`게시용: out/google-login.html (${(html.length / 1048576).toFixed(2)}MB, 암호화 확인, salt ${b64(salt).slice(0, 8)})`);
