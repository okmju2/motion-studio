// 이음새 검사: 장면 경계마다 앞뒤 프레임을 한 줄로 모으고, 경계에서 움직임과 그림이 이어지는지 잰다. 사용: node scripts/joints.mjs <id>
//   결과 그림 out/<id>/joints.png: 첫 줄 = 영상의 첫 프레임, 이후 한 줄에 경계 하나. 컷이면 −12·−4·−1 | 0·+4·+12, 전환이면 시작 전·25·50·75%·끝·끝+8
//   판정(컷만): 이어짐 = 앞뒤 그림이 거의 같다 / 움직임 위 = 앞이나 뒤가 움직이는 중이다 / 멈춘 컷 = 양쪽 다 멈춘 채 다른 그림으로 바뀐다(슬라이드처럼 보인다)
//   숫자는 0~255 밝기의 프레임 사이 평균 차이(160px로 줄여 잼). 좋고 나쁨의 점수가 아니라 어디를 볼지 알려 주는 표시다
import path from 'node:path'; import sharp from 'sharp'; import {renderStill, openBrowser} from '@remotion/renderer';
import {pid, timeline, outDir, b2f, starts, total, trBeats, build, comp} from './lib.mjs';
const SAME = 2.0, STILL = 0.35; // SAME 이하: 같은 그림 / STILL 미만: 멈춤
const id = pid(); const t = timeline(id); const O = outDir(id); const st = starts(t); const FR = b2f(total(t), t);
const browser = await openBrowser('chrome', {chromiumOptions: {gl: 'angle'}, logLevel: 'error'}); const serveUrl = await build(); const c = await comp(serveUrl, id, {}, {puppeteerInstance: browser});
const cache = new Map(); const at = (f) => { f = Math.max(0, Math.min(FR - 1, f)); if (!cache.has(f)) cache.set(f, renderStill({composition: c, serveUrl, frame: f, scale: 0.33, inputProps: {qa: false, analysis: true}, logLevel: 'error', chromiumOptions: {gl: 'angle'}, puppeteerInstance: browser}).then((r) => r.buffer)); return cache.get(f); };
const grey = async (f) => sharp(await at(f)).resize(160).greyscale().raw().toBuffer(); const diff = async (a, b) => { const [x, y] = [await grey(a), await grey(b)]; let s = 0; for (let i = 0; i < x.length; i++) s += Math.abs(x[i] - y[i]); return s / x.length; };
const rows = [], notes = []; let still = 0; rows.push({label: '첫 프레임 F0', fr: [0]});
for (let i = 1; i < t.scenes.length; i++) {
  const f0 = b2f(st[i], t), tr = b2f(trBeats(t.scenes[i]), t); const name = `${t.scenes[i - 1].id} → ${t.scenes[i].id}`;
  if (tr) { rows.push({label: `${name} (${t.scenes[i].in.type})`, fr: [f0 - 2, ...[0.25, 0.5, 0.75].map((k) => f0 + Math.round(tr * k)), f0 + tr, f0 + tr + 8]}); notes.push(`${name}: 전환 ${t.scenes[i].in.type} ${tr}프레임 — 그림으로 확인`); continue; }
  rows.push({label: name, fr: [f0 - 12, f0 - 4, f0 - 1, f0, f0 + 4, f0 + 12]});
  const [a, j, b] = [await diff(f0 - 3, f0 - 1) / 2, await diff(f0 - 1, f0), await diff(f0, f0 + 2) / 2];
  const v = j <= SAME ? '이어짐' : Math.max(a, b) >= STILL ? '움직임 위' : '멈춘 컷'; if (v === '멈춘 컷') still++;
  notes.push(`${name}: ${v} (컷 ${j.toFixed(1)} · 앞 움직임 ${a.toFixed(2)} · 뒤 움직임 ${b.toFixed(2)})`);
}
const bufs = []; for (const r of rows) bufs.push(await Promise.all(r.fr.map(at)));
const m = await sharp(bufs[0][0]).metadata(); const W = t.width > t.height ? 400 : 210, H = Math.round((W * m.height) / m.width), g = 6, L = 26; const comps = [];
for (let y = 0; y < rows.length; y++) { const top = g + y * (H + L + g); comps.push({input: Buffer.from(`<svg width="${6 * (W + g)}" height="${L}"><text x="4" y="18" font-family="Malgun Gothic" font-size="15" fill="#fff">${rows[y].label}   ${rows[y].fr.map((f) => 'F' + f).join('  ')}</text></svg>`), left: g, top});
  for (let x = 0; x < bufs[y].length; x++) comps.push({input: await sharp(bufs[y][x]).resize(W, H).png().toBuffer(), left: g + x * (W + g) + (x >= 3 && !rows[y].label.includes('(') ? g * 2 : 0), top: top + L}); }
const out = path.join(O, 'joints.png'); await sharp({create: {width: 6 * (W + g) + g * 4, height: rows.length * (H + L + g) + g, channels: 3, background: '#333'}}).composite(comps).png().toFile(out);
notes.forEach((n) => console.log('[joints] ' + n)); console.log(`[joints] ${id} · 멈춘 컷 ${still}곳${still ? ' → motion-joints 스킬에서 이음새를 고른다' : ''}\n  이미지: ${out}`); await browser.close({silent: true}).catch(() => {}); process.exit(0);
