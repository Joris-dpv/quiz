// Versleutelt de kerstquiz (quiz-data.js + media/) naar data.enc.json.
// Gebruik:  node tools/versleutel.mjs "wachtwoord"
// quiz-data.js en media/ staan bewust NIET in git: alleen de versleutelde versie wordt gepubliceerd.
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import vm from 'node:vm';
import path from 'node:path';

const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pw = process.argv[2];
if (!pw || pw.length < 12) { console.error('Geef een wachtwoord van minstens 12 tekens mee.'); process.exit(1); }

const ctx = { window: {} };
vm.runInNewContext(readFileSync(path.join(dir, 'quiz-data.js'), 'utf8'), ctx);
const quiz = ctx.window.KERSTQUIZ;
const media = {};
for (const r of quiz.rounds) for (const q of r.questions) if (q.image) {
  const type = q.image.endsWith('.png') ? 'image/png' : 'image/jpeg';
  media[q.image] = `data:${type};base64,` + readFileSync(path.join(dir, q.image)).toString('base64');
}
const b64 = (u) => Buffer.from(u).toString('base64');
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const iter = 310000;
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base,
  { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ quiz, media })));
writeFileSync(path.join(dir, 'data.enc.json'), JSON.stringify({ v: 1, iter, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) }));
console.log('data.enc.json geschreven');
