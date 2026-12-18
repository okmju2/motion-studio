// 렌더 검수: 정지 프레임(레이아웃·대비·가독) + 전 구간 움직임 분석 + 비평용 이미지 생성
// 사용: node scripts/verify.mjs <id> [--stills] [--strip 시작비트 끝비트] [--still 비트] [--frames 비트,비트,비트]
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
import {renderStill, renderFrames, openBrowser} from '@remotion/renderer';
import {ROOT, arg, pid, timeline, outDir, b2f, starts, total, trBeats, build, comp} from './lib.mjs';
import {flickerAnalyzer, flickerIssues} from './flicker.mjs';
const id = pid(); const t = timeline(id); const O = outDir(id); const st = starts(t); const FR = b2f(total(t), t);
// 브라우저 하나를 열어 모든 렌더가 같이 쓴다(렌더마다 새로 띄우면 그 시간이 대부분이다)
const browser = await openBrowser('chrome', {chromiumOptions: {gl: 'angle'}, logLevel: 'error'});
const log = {logLevel: 'error', chromiumOptions: {gl: 'angle'}, puppeteerInstance: browser};
const finish = async (code) => { done = true; await browser.close({silent: true}).catch(() => {}); process.exit(code); };
// 중간에 죽으면 옛 결과를 새 결과로 오해하지 않도록 검사 시작 때 지운다
if (!arg('still') && !arg('strip') && !arg('frames')) for (const f of ['verify.json', ...(arg('stills') ? [] : ['motion.json', 'motion-energy.png', 'contact-sheet.png', 'flicker.png'])]) fs.rmSync(path.join(O, f), {force: true});
let done = false; process.on('exit', (c) => { if (!done) console.error(`[verify] 완료 전에 종료됨(코드 ${c}). 결과를 쓰지 말고 다시 실행하세요`); });
const serveUrl = await build();
const R = []; const add = (level, rule, msg, where = '') => R.push({level, rule, msg, where});

// ── 단발: 특정 비트 한 장 (작업 중 확인용)
if (arg('still')) {
  const c = await comp(serveUrl, id, {}, {puppeteerInstance: browser}); const b = Number(arg('still')); const f = path.join(O, `still-${b}.png`);
  await renderStill({composition: c, serveUrl, frame: Math.min(FR - 1, b2f(b, t)), output: f, inputProps: {qa: false, analysis: false}, ...log});
  console.log(f); await finish(0);
}
// ── 단발: 초기 화면 검수용(전체 장면을 만들기 전). 대표 화면을 원본 크기로 저장하고, 나란히·작게 본 시트를 만든다
if (arg('frames')) {
  const bs = String(arg('frames')).split(',').map(Number); if (bs.some((b) => !(b >= 0 && b <= total(t)))) { console.error(`--frames 비트가 잘못됐습니다(0~${total(t)}): ${arg('frames')}`); await finish(2); }
  const E = path.join(O, 'early'); fs.rmSync(E, {recursive: true, force: true}); fs.mkdirSync(E, {recursive: true}); const c = await comp(serveUrl, id, {}, {puppeteerInstance: browser}); const big = [], small = [], lab = [];
  for (const b of bs) { const f = path.join(E, `frame-${b}.png`); await renderStill({composition: c, serveUrl, frame: Math.min(FR - 1, b2f(b, t)), output: f, inputProps: {qa: false, analysis: false}, ...log}); big.push(await sharp(f).resize(t.width > t.height ? 640 : 360).png().toBuffer()); small.push(await sharp(f).resize(t.width > t.height ? 200 : 110).png().toBuffer()); lab.push(`${b}b`); console.log(f); }
  await sheet(big, path.join(E, 'sheet.png'), Math.min(3, bs.length), lab); await sheet(small, path.join(E, 'small.png'), bs.length); console.log(path.join(E, 'sheet.png') + '\n' + path.join(E, 'small.png')); await finish(0);
}
// ── 단발: 구간 필름스트립 (전환·등장의 움직임 확인용)
if (arg('strip')) {
  const i = process.argv.indexOf('--strip'); const [a, z] = [Number(process.argv[i + 1]), Number(process.argv[i + 2])]; const span = b2f(z, t) - b2f(a, t); const n = Math.max(2, Math.min(12, span + 1)); const labels = []; // 12프레임보다 짧으면 있는 프레임만
  const c = await comp(serveUrl, id, {}, {puppeteerInstance: browser}); const cells = [];
  for (let k = 0; k < n; k++) { const fr = Math.min(FR - 1, Math.round(b2f(a, t) + ((b2f(z, t) - b2f(a, t)) * k) / (n - 1))); const {buffer} = await renderStill({composition: c, serveUrl, frame: fr, scale: 0.33, inputProps: {qa: false, analysis: false}, ...log}); cells.push(buffer); labels.push(`F${fr}`); }
  const f = path.join(O, `strip-${a}-${z}.png`); await sheet(cells, f, t.width > t.height ? 4 : 6, labels); console.log(f); await finish(0);
}

async function sheet(bufs, file, cols, labels = []) {
  const m = await sharp(bufs[0]).metadata(); const W = m.width, H = m.height, g = 8; const rows = Math.ceil(bufs.length / cols);
  const comps = []; bufs.forEach((input, i) => { const left = g + (i % cols) * (W + g), top = g + Math.floor(i / cols) * (H + g); comps.push({input, left, top}); if (labels[i]) comps.push({input: Buffer.from(`<svg width="${W}" height="26"><rect width="${Math.min(W, labels[i].length * 9 + 14)}" height="24" fill="#000" opacity=".75"/><text x="7" y="17" font-family="Consolas" font-size="14" fill="#fff">${labels[i]}</text></svg>`), left, top}); });
  await sharp({create: {width: cols * (W + g) + g, height: rows * (H + g) + g, channels: 3, background: '#777'}}).composite(comps).png().toFile(file);
}

// ── 1) 정지 프레임 레이아웃 검사
const safe = t.safe ?? {x: 0.05, y: 0.06};
// 플랫폼 UI가 덮는 자리(화면 비율 [x0, y0, x1, y1]). "shorts" = 아래 25%(채널명·제목·구독), 아래쪽 절반의 오른쪽 192px(좋아요·댓글·공유 버튼 줄)
const UI_PRESET = {shorts: [[0, 0.75, 1, 1], [1 - 192 / 1080, 0.5, 1, 1]]};
const uiRects = typeof t.ui === 'string' ? UI_PRESET[t.ui] ?? [] : t.ui ?? [];
const cq = await comp(serveUrl, id, {qa: true, analysis: false}, {puppeteerInstance: browser});
// 컴포넌트는 selectComposition 때의 props를 받으므로 글자 없는 그림용 구성을 따로 고른다
const cg = await comp(serveUrl, id, {qa: false, analysis: false, noText: true}, {puppeteerInstance: browser}); const co = await comp(serveUrl, id, {qa: false, analysis: false, textOnly: true}, {puppeteerInstance: browser});
const holdDir = path.join(O, 'holds'); fs.rmSync(holdDir, {recursive: true, force: true}); fs.mkdirSync(holdDir, {recursive: true});
const short = Math.min(t.width, t.height);
// 모든 hold의 세 그림(검수용·글자 투명·글자만)을 먼저 함께 그린다. 같은 브라우저에서 hold 3개(탭 9개)씩 동시에
const shot = async (i, h) => { const s = t.scenes[i]; const frame = Math.min(FR - 1, b2f(st[i] + h, t)); const file = path.join(holdDir, `${String(i + 1).padStart(2, '0')}-${s.id}-${h}.png`); let probe = null;
  const [, g, o] = await Promise.all([renderStill({composition: cq, serveUrl, frame, output: file, inputProps: {qa: true, analysis: false}, ...log, onBrowserLog: (l) => { if (l.text.startsWith('QA_PROBE ')) { const p = JSON.parse(l.text.slice(9)); if (p.frame === frame) probe = p; } }}),
    renderStill({composition: cg, serveUrl, frame, inputProps: {qa: false, analysis: false, noText: true}, ...log}), renderStill({composition: co, serveUrl, frame, inputProps: {qa: false, analysis: false, textOnly: true}, ...log})]);
  return {file, probe, gb: g.buffer, ob: o.buffer}; };
const jobs = t.scenes.flatMap((s, i) => (s.hold ?? [s.beats * 0.7]).map((h) => [i, h])); const shots = new Map(); let next = 0;
await Promise.all(Array.from({length: 3}, async () => { while (next < jobs.length) { const [i, h] = jobs[next++]; shots.set(i + '|' + h, await shot(i, h)); } }));
for (let i = 0; i < t.scenes.length; i++) {
  const s = t.scenes[i]; let chars = 0; const seen = new Set();
  for (const h of s.hold ?? [s.beats * 0.7]) {
    const {file, probe, gb, ob} = shots.get(i + '|' + h);
    const at = `${s.id}@${h}`;
    if (!probe) { add('FAIL', 'probe', '검수 탐침 응답 없음', at); continue; }
    if (!probe.fontOk) add('FAIL', 'font', 'Pretendard 글꼴이 로드되지 않았다', at);
    probe.stray.forEach((x) => add('FAIL', 'stray-text', `T 밖의 글자: "${x}"`, at));
    const vis = probe.texts.filter((x) => x.opacity > 0.25 && x.w > 1 && x.text.trim() && x.x < t.width && x.x + x.w > 0 && x.y < t.height && x.y + x.h > 0);
    const {data, info} = await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject: true});
    // 같은 프레임을 글자 획만 투명하게 다시 그린다. 두 그림이 다른 픽셀 = 실제로 보이는 획, 글자 없는 그림 = 획 바로 뒤 배경
    const ghost = await sharp(gb).removeAlpha().raw().toBuffer();
    const only = await sharp(ob).flatten({background: '#fff'}).removeAlpha().raw().toBuffer();
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    for (const x of vis) {
      const name = `"${x.text.slice(0, 18)}"`;
      if (!seen.has(x.text)) { seen.add(x.text); chars += Array.from(x.text.replace(/\s/g, '')).length; }
      const sx = safe.x * t.width - 2, sy = safe.y * t.height - 2;
      if (x.x < sx || x.y < sy || x.x + x.w > t.width - sx || x.y + x.h > t.height - sy) add('FAIL', 'safe-area', `${name} 안전영역 이탈 (x${x.x.toFixed(0)}~${(x.x + x.w).toFixed(0)}, y${x.y.toFixed(0)}~${(x.y + x.h).toFixed(0)})`, at);
      for (const [a0, b0, a1, b1] of uiRects) if (x.x < a1 * t.width && x.x + x.w > a0 * t.width && x.y < b1 * t.height && x.y + x.h > b0 * t.height) { add('FAIL', 'ui-overlap', `${name} 플랫폼 UI(${t.ui === 'shorts' ? '쇼츠 ' : ''}자막·버튼 자리)에 가린다 (x${x.x.toFixed(0)}~${(x.x + x.w).toFixed(0)}, y${x.y.toFixed(0)}~${(x.y + x.h).toFixed(0)})`, at); break; }
      if (x.font < short * 0.022) add('FAIL', 'small-text', `${name} ${x.font.toFixed(0)}px < ${(short * 0.022).toFixed(0)}px`, at);
      const x0 = Math.max(0, Math.floor(x.x)), x1 = Math.min(info.width, Math.ceil(x.x + x.w)), y0 = Math.max(0, Math.floor(x.y)), y1 = Math.min(info.height, Math.ceil(x.y + x.h));
      // 대비·가림: 글자 단위(한 자, 줄 단위 글자는 글자 한 자 폭 칸)마다 획 픽셀을 찾아 획 색과 그 뒤 배경을 비교한다
      const need = x.font >= short * 0.044 ? 3 : 4.5; const lum = (buf, k) => 0.2126 * lin(buf[k]) + 0.7152 * lin(buf[k + 1]) + 0.0722 * lin(buf[k + 2]);
      const cells = []; for (const u of (x.units?.length ? x.units : [{c: x.text, x: x.x, y: x.y, w: x.w, h: x.h, o: x.opacity}])) { if (!u.c.trim() || u.o < 0.5 || u.w < 1) continue; const ch = Array.from(u.c); const n = ch.length === 1 ? 1 : Math.max(1, Math.round(u.w / x.font)); for (let q = 0; q < n; q++) cells.push({c: ch.length === 1 ? u.c : ch[Math.min(ch.length - 1, Math.floor((q * ch.length) / n))], x: u.x + (u.w * q) / n, y: u.y, w: u.w / n, h: u.h}); }
      // want = 가림 없이 그렸을 때의 획 픽셀(textOnly), ink = 실제 화면에서 글자 때문에 달라진 픽셀. 보이는 비율 = ink∩want / want
      const res = cells.map((c) => { const ink = []; let want = 0, seenPx = 0; for (let yy = Math.max(0, Math.floor(c.y)); yy < Math.min(info.height, Math.ceil(c.y + c.h)); yy++) for (let xx = Math.max(0, Math.floor(c.x)); xx < Math.min(info.width, Math.ceil(c.x + c.w)); xx++) { const k = (yy * info.width + xx) * 3; if (only[k] + only[k + 1] + only[k + 2] > 380) continue; want++; const d = Math.abs(data[k] - ghost[k]) + Math.abs(data[k + 1] - ghost[k + 1]) + Math.abs(data[k + 2] - ghost[k + 2]); if (d > 24) { seenPx++; ink.push([d, lum(data, k), lum(ghost, k)]); } }
        if (want < 12) return {...c, want, vis: null, cr: null}; const vis = seenPx / want; if (ink.length < 12) return {...c, want, vis, cr: null};
        ink.sort((p2, q2) => q2[0] - p2[0]); const core = ink.slice(0, Math.max(6, Math.ceil(ink.length / 2))); const med = (i) => core.map((v) => v[i]).sort((p2, q2) => p2 - q2)[Math.floor(core.length / 2)]; const lt = med(1), lb = med(2);
        return {...c, want, vis, cr: (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05)}; });
      if (process.env.VDBG) console.log(name, JSON.stringify(res.map((r) => [r.c, r.want, r.vis && +r.vis.toFixed(2), r.cr && +r.cr.toFixed(1)])));
      const hidden = res.filter((r) => r.vis !== null && r.vis < 0.7); const part = res.filter((r) => r.vis !== null && r.vis >= 0.7 && r.vis < 0.9);
      if (hidden.length) add('FAIL', 'text-hidden', `${name} 글자 획의 30% 넘게 다른 층에 가렸다: ${hidden.map((r) => r.c + ' ' + Math.round(r.vis * 100) + '%').join(', ')}`, at);
      if (part.length) add('WARN', 'text-part', `${name} 획이 일부 가렸다: ${part.map((r) => r.c + ' ' + Math.round(r.vis * 100) + '%').join(', ')} 보임`, at);
      const low = res.filter((r) => r.cr !== null && r.cr < need); const crs = res.filter((r) => r.cr !== null).map((r) => r.cr);
      if (low.length) add('FAIL', 'contrast', `${name} 획과 바로 뒤 배경의 대비 부족: ${low.slice(0, 8).map((r) => r.c + ' ' + r.cr.toFixed(1)).join(', ')} < ${need}`, at);
      else if (!crs.length && !hidden.length) add('WARN', 'contrast', `${name} 획 픽셀을 찾지 못해 대비를 재지 못했다: hold 이미지로 확인`, at);
    }
    for (let a = 0; a < vis.length; a++) for (let b = a + 1; b < vis.length; b++) { const p = vis[a], q = vis[b]; const ow = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oh = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); if (ow > 4 && oh > Math.min(p.h, q.h) * 0.3) add('FAIL', 'text-overlap', `"${p.text.slice(0, 12)}" ↔ "${q.text.slice(0, 12)}" 겹침`, at); }
    if (new Set(vis.map((x) => Math.round(x.font))).size > 4) add('WARN', 'type-scale', `한 화면 글자 크기 ${new Set(vis.map((x) => Math.round(x.font))).size}종: 4종 이하로`, at);
    const sizes = vis.map((x) => x.font); if (sizes.length > 1 && Math.max(...sizes) / Math.min(...sizes) < 1.6) add('WARN', 'hierarchy', `글자 크기 대비 ${(Math.max(...sizes) / Math.min(...sizes)).toFixed(2)}배: 위계가 약하다`, at);
  }
  const need = chars / 9 + 0.6, have = (s.beats * 60) / t.bpm;
  if (chars && have < need) add('FAIL', 'reading-time', `${chars}자를 읽는 데 ${need.toFixed(1)}초 필요, 장면은 ${have.toFixed(1)}초`, s.id);
}
console.log('[verify] 정지 프레임 검사 완료');

let flick = null;
// ── 2) 움직임 분석 (그레인·앰비언트를 끈 저해상도 전 프레임)
if (!arg('stills')) {
  const scale = Math.max(0.1, 240 / Math.min(t.width, t.height)); const D = path.join(O, 'low'); fs.rmSync(D, {recursive: true, force: true}); fs.mkdirSync(D, {recursive: true});
  const ca = await comp(serveUrl, id, {qa: false, analysis: true}, {puppeteerInstance: browser}); const frames = new Array(FR);
  await renderFrames({composition: ca, serveUrl, inputProps: {qa: false, analysis: true}, imageFormat: 'jpeg', jpegQuality: 92, scale, outputDir: null, muted: true, concurrency: 6, ...log, onFrameBuffer: (buf, n) => { frames[n] = buf; }, onStart: () => {}, onFrameUpdate: () => {}});
  const raw = []; for (const f of frames) raw.push(await sharp(f).greyscale().resize(160, null).raw().toBuffer());
  const d = [0]; for (let i = 1; i < FR; i++) { let a = 0; for (let k = 0; k < raw[i].length; k++) a += Math.abs(raw[i][k] - raw[i - 1][k]); d.push(a / raw[i].length); }
  const tr = t.scenes.map((s, i) => [b2f(st[i], t), b2f(st[i] + trBeats(s), t)]); const inTr = (f) => tr.some(([a, b]) => f >= a && f <= b);
  const where = (f) => { const b = (f * t.bpm) / (60 * t.fps); let i = t.scenes.length - 1; while (i > 0 && st[i] > b) i--; return `${t.scenes[i].id}@${(b - st[i]).toFixed(2)}비트`; };
  let run = 0; const limit = Math.round(t.fps * 1.5); const tail = FR - Math.round(t.fps * 2);
  for (let i = 1; i <= FR; i++) { if (i < FR && d[i] < 0.02) run++; else { if (run > limit) add(i - run >= tail ? 'WARN' : 'FAIL', 'frozen', `${(run / t.fps).toFixed(1)}초 동안 정지 화면`, where(i - run)); run = 0; } }
  const hit = (f) => t.scenes.some((s, i) => (s.hits ?? []).some((h) => Math.abs(b2f(st[i] + h, t) - f) <= Math.max(2, b2f(0.12, t))));
  const hiRes = async (f) => { const {buffer} = await renderStill({composition: ca, serveUrl, frame: f, scale: 0.5, imageFormat: 'png', inputProps: {qa: false, analysis: true}, ...log}); return sharp(buffer).greyscale().resize(160, null).raw().toBuffer(); };
  const df = (a, b) => { let x = 0; for (let k = 0; k < a.length; k++) x += Math.abs(a[k] - b[k]); return x / a.length; };
  const cand = [];
  for (let i = 3; i < FR - 3; i++) { if (inTr(i) || hit(i)) continue; const nb = [d[i - 3], d[i - 2], d[i - 1], d[i + 1], d[i + 2], d[i + 3]].sort((a, b) => a - b); if (d[i] > 2.2 && d[i] > nb[4] * 5 + 0.4) cand.push(i); }
  // 저해상도 래스터 잡음을 거르기 위해 후보만 다시 렌더해 확인한다
  for (const i of cand.slice(0, 16)) { const [a, b, c2, e] = [await hiRes(i - 2), await hiRes(i - 1), await hiRes(i), await hiRes(i + 1)]; const m = df(b, c2), n = Math.max(inTr(i - 1) ? 0 : df(a, b), inTr(i + 1) ? 0 : df(c2, e)); // 컷·전환 프레임의 큰 변화는 주변값으로 치지 않는다
 if (m > 2 && m > n * 3 + 0.4) add('FAIL', 'pop', `한 프레임 만에 화면이 튄다 (변화량 ${m.toFixed(1)}, 주변 ${n.toFixed(1)}). 의도한 타격이면 timeline의 hits에 선언`, where(i)); }
  const black = raw.map((r) => { let s = 0; let m = 0; for (const v of r) s += v; s /= r.length; for (const v of r) m += Math.abs(v - s); return m / r.length; });
  let emp = 0; for (let i = 0; i <= FR; i++) { if (i < FR && black[i] < 0.6) emp++; else { if (emp > t.fps * 0.5) add('FAIL', 'empty', `${(emp / t.fps).toFixed(1)}초 동안 빈 화면`, where(i - emp)); emp = 0; } }
  const first = Math.round(t.fps * 0.7); if (d.slice(1, first).reduce((a, b) => a + b, 0) < 2) add('WARN', 'weak-open', '첫 0.7초에 움직임이 거의 없다: 훅이 약하다', where(0));
  const per = t.scenes.map((s, i) => { const a = b2f(st[i], t), z = Math.min(FR, b2f(st[i] + s.beats, t)); const seg = d.slice(a, z); const mean = seg.reduce((x, y) => x + y, 0) / seg.length; const act = seg.filter((v) => v > 0.05).length / seg.length; return {id: s.id, motion: +mean.toFixed(2), active: +(act * 100).toFixed(0), peak: +Math.max(...seg).toFixed(1)}; });
  per.forEach((p) => { if (p.active < 35) add('WARN', 'low-activity', `움직이는 시간 ${p.active}%: 장면 중반 사건을 추가`, p.id); });
  // ── 리듬: 구도 변화(0.5초 사이, 가로 16칸 색 지도). 회전·맥동·드리프트는 거의 잡히지 않고, 위치·크기·개수·색면이 바뀌어야 오른다.
  // 기준값은 지난 납품 6편을 비평 지적과 대조해 정했다(nightline sun·ai-label 대기 구간을 잡고, 합격작 color-rush·apple-eye는 통과)
  const coarse = []; for (const f of frames) coarse.push(await sharp(f).resize(16).removeAlpha().raw().toBuffer());
  const K = Math.round(t.fps * 0.5); const pc = coarse.map((c, i) => (i < K ? 0 : df(c, coarse[i - K])));
  const restF = t.scenes.flatMap((s, i) => (s.rests ?? []).map(([a, z]) => [b2f(st[i] + a, t), b2f(st[i] + z, t) + K]));
  const rested = (f) => restF.some(([a, z]) => f >= a && f <= z);
  // 순간 변화(스파이크): 인접 프레임 차이가 주변의 4배를 넘는 프레임. 모자이크가 쪼개지거나 색이 확 바뀌는 '세부 사건'은
  // 거친 색 지도로는 작게 잡히지만 눈에는 분명한 사건이다. 회전·맥동·드리프트는 연속이라 스파이크가 되지 않는다
  const spike = d.map((v, i) => { if (i < 2 || i > FR - 3) return false; const nb = d.slice(Math.max(1, i - 6), i).concat(d.slice(i + 1, i + 7)).sort((a, b) => a - b); return v > Math.max(1.0, 4 * nb[Math.floor(nb.length / 2)]); });
  const spikeNear = (i, a, z) => { for (let j = Math.max(0, i - a); j <= Math.min(FR - 1, i + z); j++) if (spike[j]) return true; return false; };
  const STALL = 5; let srun = 0;
  for (let i = K; i <= FR; i++) { const quiet = i < FR && pc[i] < STALL && !rested(i) && !spikeNear(i, K, 0); if (quiet) srun++; else { const sec = (srun + K) / t.fps; if (sec >= 1.8) add(sec > 2.5 ? 'FAIL' : 'WARN', 'stall', `${sec.toFixed(1)}초 동안 구도가 거의 그대로다(회전·흔들림만). 구도가 바뀌는 사건을 넣거나, 독해·긴장이면 timeline rests에 적는다`, where(i - srun - K)); srun = 0; } }
  const lvl = t.scenes.map((s, i) => { const a = b2f(st[i] + trBeats(s), t) + K, z = Math.min(FR, b2f(st[i] + s.beats, t)); const seg = pc.slice(a, Math.max(a + 1, z)).sort((x, y) => x - y); return seg[Math.floor(seg.length / 2)] ?? 0; });
  const lmax = Math.max(1e-6, ...lvl); const E = t.scenes.map((s) => s.energy ?? 0.5); const ci = E.indexOf(Math.max(...E));
  if (t.scenes.length > 2 && lvl[ci] < lmax * 0.8) { const top = t.scenes[lvl.indexOf(lmax)].id; add(lvl[ci] < lmax * 0.5 ? 'FAIL' : 'WARN', 'climax', `절정 ${t.scenes[ci].id}의 구도 변화(${lvl[ci].toFixed(1)})가 ${top}(${lmax.toFixed(1)})의 ${Math.round((lvl[ci] / lmax) * 100)}%: 절정이 가장 커야 한다`, t.scenes[ci].id); }
  t.scenes.forEach((s, i) => { const n = lvl[i] / lmax; if (i !== ci && E[i] - n > 0.5) add('WARN', 'under-energy', `계획 energy ${E[i]}인데 측정 ${n.toFixed(2)}: 계획보다 훨씬 조용하다`, s.id); });
  t.scenes.forEach((s, i) => (s.events ?? []).forEach(([b, verb]) => { const f = b2f(st[i] + b, t); const win = pc.slice(Math.min(FR - 1, f + 3), Math.min(FR, f + K + Math.round(t.fps * 0.35))); if (win.length && Math.max(...win) < 6 && !spikeNear(f, 0, K)) add('WARN', 'event-missing', `사건 "${verb}"(${b}비트)이 화면 구도를 거의 바꾸지 않았다(최대 ${Math.max(...win).toFixed(1)})`, `${s.id}@${b}`); }));
  per.forEach((p, i) => { p.composition = +lvl[i].toFixed(1); });
  // ── 깜빡임(flicker.mjs): 비평가는 정지 화면만 보므로 시간 방향의 번쩍임·떨림은 여기서 재서 넘긴다
  const meta = await sharp(frames[0]).metadata(); const measure = async (bufs) => { const a = flickerAnalyzer(meta.width, meta.height, t.fps); for (const f of bufs) a.push(await sharp(f).resize(meta.width, meta.height).removeAlpha().raw().toBuffer()); return a.result(); };
  flick = await measure(frames); const shown = [];
  for (const x of flickerIssues(flick)) {
    const a = x.rule === 'shimmer' ? Math.max(0, x.frame - 8) : Math.max(0, x.frame - t.fps + 1), z = Math.min(FR - 1, x.rule === 'shimmer' ? x.frame + 3 : x.frame);
    // 떨림은 작은 크기로 그릴 때 생긴 잡음일 수 있어, 그 구간만 원본 크기로 다시 그려 줄인 뒤 확인한다
    if (x.rule === 'shimmer') { const hi = []; for (let f = a; f <= z; f++) hi.push((await renderStill({composition: ca, serveUrl, frame: f, imageFormat: 'png', inputProps: {qa: false, analysis: true}, ...log})).buffer); const again = (await measure(hi)).shimmer; flick.shimmer.confirmed = again.area; if (again.area < 1) continue; }
    add(x.level, x.rule, x.msg, where(x.frame)); const step = Math.max(1, Math.ceil((z - a + 1) / 18)); for (let f = a; f <= z; f += step) shown.push([frames[f], `${x.rule} F${f}`]);
  }
  if (shown.length) await sheet(shown.map((s) => s[0]), path.join(O, 'flicker.png'), t.width > t.height ? 6 : 9, shown.map((s) => s[1]));
  for (const k of ['flash', 'red', 'shimmer']) { flick[k].where = where(flick[k].frame); }
  console.log(`[verify] 깜빡임: 번쩍임 최대 ${flick.flash.perSec}회/초 · 빨강 ${flick.red.perSec}회/초 · 떨림 최대 ${flick.shimmer.area}%(${flick.shimmer.seconds}초)`);
  // 에너지 그래프
  const W = 1600, H = 260, mx = Math.max(8, ...d.slice().sort((a, b) => b - a).slice(Math.floor(FR * 0.01), Math.floor(FR * 0.01) + 1)); const X = (f) => (f / FR) * W; const pmx = Math.max(20, ...pc.slice().sort((a, b) => b - a).slice(Math.floor(FR * 0.01), Math.floor(FR * 0.01) + 1));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#111"/>${t.scenes.map((s, i) => `<line x1="${X(b2f(st[i], t))}" x2="${X(b2f(st[i], t))}" y1="0" y2="${H}" stroke="#555"/><text x="${X(b2f(st[i], t)) + 6}" y="18" fill="#bbb" font-size="14" font-family="Consolas">${s.id}</text>`).join('')}<polyline fill="none" stroke="#7CFFB2" stroke-width="1.6" points="${d.map((v, f) => `${X(f).toFixed(1)},${(H - 6 - (Math.min(v, mx) / mx) * (H - 40)).toFixed(1)}`).join(' ')}"/><polyline fill="none" stroke="#FF9F43" stroke-width="2" opacity=".9" points="${pc.map((v, f) => `${X(f).toFixed(1)},${(H - 6 - (Math.min(v, pmx) / pmx) * (H - 40)).toFixed(1)}`).join(' ')}"/><text x="${W - 330}" y="38" fill="#7CFFB2" font-size="13" font-family="Consolas">green: all motion</text><text x="${W - 180}" y="38" fill="#FF9F43" font-size="13" font-family="Consolas">orange: composition</text></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(path.join(O, 'motion-energy.png'));
  // 비평용 콘택트시트: 장면당 6장
  const cells = [], labels = [];
  for (let i = 0; i < t.scenes.length; i++) { const s = t.scenes[i]; for (const k of [0.06, 0.2, 0.36, 0.55, 0.78, 0.97]) { const f = Math.min(FR - 1, b2f(st[i] + s.beats * k, t)); cells.push(await sharp(frames[f]).resize(t.width > t.height ? 320 : 180).jpeg().toBuffer()); labels.push(`${s.id} ${(s.beats * k).toFixed(1)}b`); } }
  await sheet(cells, path.join(O, 'contact-sheet.png'), 6, labels);
  fs.rmSync(D, {recursive: true, force: true});
  fs.writeFileSync(path.join(O, 'motion.json'), JSON.stringify(per, null, 1));
  console.log('[verify] 장면별 움직임:', per.map((p) => `${p.id} ${p.motion}(활동 ${p.active}%, 구도 ${p.composition})`).join(' · '));
}
const fail = R.filter((r) => r.level === 'FAIL').length;
fs.writeFileSync(path.join(O, 'verify.json'), JSON.stringify({id, full: !arg('stills'), when: new Date().toISOString(), fail, warn: R.length - fail, flicker: flick, issues: R}, null, 1));
console.log(`[verify] ${id} · FAIL ${fail} / WARN ${R.length - fail}`); R.forEach((r) => console.log(`  ${r.level} ${r.rule} ${r.where} — ${r.msg}`));
console.log(`  이미지: ${path.join(O, 'contact-sheet.png')} / ${holdDir} / motion-energy.png`);
await finish(fail ? 1 : 0);
