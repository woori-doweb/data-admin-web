// Google Sheets 원장과 새 자료를 비교해요. 원장은 쌓기만 하고 기존 행은 고치지 않아요.
// node scripts/ledger.mjs <시트에서 내려받은.csv> <out/ledger-1.csv> <번호 열 이름>
import { readFileSync, writeFileSync } from 'node:fs';
import { readCsv } from '../shared/sheets.ts';

const [, , oldFile, newFile, id] = process.argv;
if (!oldFile || !newFile || !id) { console.error('사용: node scripts/ledger.mjs <시트.csv> <새 원장.csv> <번호 열>'); process.exit(2); }
const load = f => { const b = readFileSync(f), s = readCsv(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), f), head = s.rows[0].map(String), at = head.indexOf(id); if (at < 0) throw Error(`${f}: 「${id}」 열이 없어요.`); return { head, rows: s.rows.slice(1).filter(r => r.some(c => c !== null)), at }; };
const a = load(oldFile), b = load(newFile), norm = v => String(v ?? '').replace(/\s+/g, ' ').trim();
if (a.head.join('|') !== b.head.join('|')) { console.error('열 이름이나 순서가 달라요. 먼저 맞춰 주세요.\n원장: ' + a.head.join(', ') + '\n새 자료: ' + b.head.join(', ')); process.exit(1); }
const old = new Map(a.rows.map(r => [norm(r[a.at]), r])), fresh = b.rows.filter(r => !old.has(norm(r[b.at]))), ids = new Set(b.rows.map(r => norm(r[b.at])));
const changed = b.rows.filter(r => { const o = old.get(norm(r[b.at])); return o && b.head.some((_, i) => norm(o[i]) !== norm(r[i])); }), gone = a.rows.filter(r => !ids.has(norm(r[a.at])));
const q = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
writeFileSync('out/ledger-new-rows.csv', '\ufeff' + [b.head, ...fresh].map(r => b.head.map((_, i) => q(r[i])).join(',')).join('\r\n'));
console.log(`원장 ${a.rows.length}행, 새 자료 ${b.rows.length}행\n추가할 행 ${fresh.length} → out/ledger-new-rows.csv\n값이 달라진 행 ${changed.length}${changed.length ? ` (${changed.slice(0, 5).map(r => r[b.at]).join(', ')})` : ''}\n새 자료에 없는 행 ${gone.length}`);
if (changed.length || gone.length) { console.log('기존 행은 자동으로 고치지 않아요. 사용자에게 먼저 확인하세요.'); process.exitCode = 3; }
