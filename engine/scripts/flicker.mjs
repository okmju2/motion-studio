// 깜빡임 검사. 비평가는 정지 화면만 보므로 시간 방향의 문제는 여기서 잰다.
//   flash   화면이 넓게 번쩍임. WCAG 2.3.1(1초에 3회 초과 금지)의 정의를 근사한다. 공인 분석기(PEAT 등)를 대신하지 않는다
//   red     포화된 빨강의 점멸(같은 기준)
//   shimmer 가는 선·질감이 프레임마다 떨림(같은 자리가 밝아졌다 어두워졌다를 연속 반복)
// verify.mjs가 프레임을 넣어 쓴다. 단독 사용: node scripts/flicker.mjs <id>      납품 MP4를 검사
//                                          node scripts/flicker.mjs --self-test 합성 화면으로 검사기를 검사
import fs from 'node:fs'; import path from 'node:path'; import {spawn} from 'node:child_process'; import {pathToFileURL} from 'node:url';

const LIN = Float32Array.from({length: 256}, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

/** w×h RGB 프레임을 차례로 push하고 result()로 판정을 받는다 */
export const flickerAnalyzer = (w, h, fps) => {
  // 칸은 화면의 1/36(긴 변). 번쩍임은 화면 1/3×1/3 창의 25% 이상이 함께 바뀔 때만 센다(WCAG의 341×256@1024×768)
  const cs = Math.max(1, Math.round(Math.max(w, h) / 36)); const cw = Math.floor(w / cs), ch = Math.floor(h / cs), n = cw * ch; const ww = Math.max(1, Math.round(cw / 3)), wh = Math.max(1, Math.round(ch / 3));
  const tol = Math.max(1, Math.round(fps * 0.1)); // 이 시간 안에 같은 방향으로 바뀐 칸은 함께 바뀐 것으로 본다
  const channel = (minStep, ok) => ({lo: null, hi: null, dir: new Int8Array(n), up: new Int32Array(n).fill(-1e9), dn: new Int32Array(n).fill(-1e9), win: new Map(), hist: Array.from({length: n}, () => []), minStep, ok});
  const lum = channel(0.1, (a, b) => Math.min(a, b) < 0.8), red = channel(20, () => true);
  let i = -1, prev = null, prevSign = null, runs = null; const shim = [], flashes = [], reds = [];
  const step = (c, v, gate) => { // 칸마다 직전 극값에서 minStep 이상 반대로 움직이면 '전환' 하나
    if (!c.lo) { c.lo = v.slice(); c.hi = v.slice(); return 0; }
    for (let k = 0; k < n; k++) { // dir 0: 아직 전환 없음 · 1: 밝아진 상태(hi가 극값) · -1: 어두워진 상태(lo가 극값)
      if (c.dir[k] <= 0 && v[k] < c.lo[k]) c.lo[k] = v[k];
      if (c.dir[k] >= 0 && v[k] > c.hi[k]) c.hi[k] = v[k];
      if (c.dir[k] <= 0 && v[k] - c.lo[k] >= c.minStep && c.ok(v[k], c.lo[k]) && gate(k)) { c.dir[k] = 1; c.up[k] = i; c.hi[k] = v[k]; c.hist[k].push(i); }
      else if (c.dir[k] >= 0 && c.hi[k] - v[k] >= c.minStep && c.ok(v[k], c.hi[k]) && gate(k)) { c.dir[k] = -1; c.dn[k] = i; c.lo[k] = v[k]; c.hist[k].push(i); }
      while (c.hist[k].length && i - c.hist[k][0] >= fps) c.hist[k].shift();
    }
    // 번쩍임 = 같은 자리가 '함께' 밝아졌다 어두워지는 것. 두 조건의 작은 쪽을 쓴다.
    //  ① 창의 25% 이상이 한 방향으로 바뀌고 반대로 바뀐 칸은 그 1/3 이하 — 무늬가 지나가면 밝아지는 칸과 어두워지는 칸이 섞인다
    //  ② 창의 25% 이상인 칸이 각자 그 횟수만큼 실제로 바뀌었다 — 매번 다른 칸이 바뀐 것은 번쩍임이 아니다
    let worst = 0; const need = 0.25 * ww * wh;
    for (let y = 0; y + wh <= ch; y += Math.max(1, wh >> 1)) for (let x = 0; x + ww <= cw; x += Math.max(1, ww >> 1)) {
      let a = 0, b = 0; const cnt = []; for (let yy = y; yy < y + wh; yy++) for (let xx = x; xx < x + ww; xx++) { const k = yy * cw + xx; if (i - c.up[k] < tol) a++; if (i - c.dn[k] < tol) b++; cnt.push(c.hist[k].length); }
      const id = y * 1000 + x; const W = c.win.get(id) ?? {last: 0, at: []}; c.win.set(id, W);
      const dir = a >= need && a >= 3 * b ? 1 : b >= need && b >= 3 * a ? -1 : 0; if (dir && dir !== W.last) { W.last = dir; W.at.push(i); }
      while (W.at.length && i - W.at[0] >= fps) W.at.shift(); if (W.at.length > worst) { cnt.sort((p, q) => q - p); worst = Math.max(worst, Math.min(W.at.length, cnt[Math.ceil(need) - 1])); }
    }
    return worst;
  };
  return {
    push(rgb) {
      i++; const L = new Float32Array(n), Rd = new Float32Array(n), sat = new Float32Array(n);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { let r = 0, g = 0, b = 0; for (let yy = y * cs; yy < (y + 1) * cs; yy++) for (let xx = x * cs; xx < (x + 1) * cs; xx++) { const o = (yy * w + xx) * 3; r += LIN[rgb[o]]; g += LIN[rgb[o + 1]]; b += LIN[rgb[o + 2]]; } const q = cs * cs, k = y * cw + x; r /= q; g /= q; b /= q; L[k] = 0.2126 * r + 0.7152 * g + 0.0722 * b; Rd[k] = Math.max(0, (r - g - b) * 320); sat[k] = r / Math.max(1e-4, r + g + b); }
      const ps = red.sat; red.sat = sat; flashes.push(step(lum, L, () => true)); reds.push(step(red, Rd, (k) => sat[k] >= 0.8 || (ps && ps[k] >= 0.8)));
      // 떨림: 화소 밝기 변화의 부호가 4프레임 넘게 매번 뒤집히는 화소의 비율
      const g = new Uint8Array(w * h); for (let k = 0, o = 0; k < g.length; k++, o += 3) g[k] = (rgb[o] * 54 + rgb[o + 1] * 183 + rgb[o + 2] * 19) >> 8;
      let cnt = 0; if (prev) { const s = new Int8Array(g.length); runs ??= new Uint8Array(g.length); for (let k = 0; k < g.length; k++) { const v = g[k] - prev[k]; s[k] = v > 12 ? 1 : v < -12 ? -1 : 0; runs[k] = s[k] && prevSign && prevSign[k] === -s[k] ? Math.min(250, runs[k] + 1) : 0; if (runs[k] >= 4) cnt++; } prevSign = s; } prev = g; shim.push(cnt / g.length);
    },
    result() {
      const peak = (a) => { let m = 0, at = 0; a.forEach((v, k) => { if (v > m) { m = v; at = k; } }); return {m, at}; };
      const f = peak(flashes), r = peak(reds), s = peak(shim); const sec = shim.filter((v) => v >= 0.01).length / fps; // 판정과 같은 1% 이상인 프레임만
      // 전환 두 번(밝아짐+어두워짐) = 번쩍임 한 번
      return {flash: {perSec: f.m / 2, frame: f.at}, red: {perSec: r.m / 2, frame: r.at}, shimmer: {area: +(s.m * 100).toFixed(2), seconds: +sec.toFixed(2), frame: s.at}};
    },
  };
};

/** 판정. 1초 3회 초과 = FAIL, 정확히 3회 = WARN. 떨림은 화면 1% 이상이 0.2초 넘게 = WARN */
export const flickerIssues = (r) => {
  const out = [];
  for (const [k, name] of [['flash', '화면이 넓게'], ['red', '포화된 빨강이']]) if (r[k].perSec >= 3) out.push({level: r[k].perSec > 3 ? 'FAIL' : 'WARN', rule: k === 'red' ? 'red-flash' : 'flash', frame: r[k].frame, msg: `${name} 1초에 ${r[k].perSec}회 번쩍인다(3회 이하여야 한다). 번쩍임 수를 줄이거나, 면적·명암 차이를 줄인다`});
  if (r.shimmer.area >= 1 && r.shimmer.seconds >= 0.2) out.push({level: 'WARN', rule: 'shimmer', frame: r.shimmer.frame, msg: `화면의 ${r.shimmer.area}%가 ${r.shimmer.seconds}초 동안 프레임마다 떨린다. 움직이는 가는 선·촘촘한 무늬를 굵게 하거나 간격·대비를 줄인다`});
  return out;
};

const selfTest = () => {
  const w = 320, h = 180, fps = 30; const run = (fn, sec = 2) => { const a = flickerAnalyzer(w, h, fps); for (let i = 0; i < fps * sec; i++) { const b = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y, i); for (let k = 0; k < 3; k++) b[(y * w + x) * 3 + k] = c[k]; } a.push(b); } return a.result(); };
  const g = (v) => [v, v, v]; const blink = (hz) => (x, y, i) => g(Math.floor((i / fps) * hz * 2) % 2 ? 230 : 20); const rules = (r) => flickerIssues(r).map((x) => x.level + ' ' + x.rule).join(',') || '없음';
  const cases = [
    ['정지 화면', () => g(120), (r) => rules(r) === '없음'],
    ['1초 2회 전체 점멸', blink(2), (r) => !rules(r).includes('FAIL')],
    ['1초 5회 전체 점멸', blink(5), (r) => rules(r).includes('FAIL flash')],
    ['1초 5회, 화면 2% 크기', (x, y, i) => (x < 45 && y < 25 ? blink(5)(x, y, i) : g(20)), (r) => !rules(r).includes('flash')],
    ['1초 5회, 명암 차 작음', (x, y, i) => g(Math.floor(i / 3) % 2 ? 120 : 110), (r) => !rules(r).includes('flash')],
    ['빨강 점멸 1초 5회', (x, y, i) => (Math.floor(i / 3) % 2 ? [255, 0, 0] : [0, 0, 0]), (r) => rules(r).includes('red-flash')],
    ['한 번의 장면 컷', (x, y, i) => g(i < 30 ? 20 : 230), (r) => rules(r) === '없음'],
    ['천천히 밝아짐', (x, y, i) => g(20 + i * 3), (r) => rules(r) === '없음'],
    ['큰 원이 지나감', (x, y, i) => g((x - i * 6) ** 2 + (y - 90) ** 2 < 2500 ? 230 : 20), (r) => rules(r) === '없음'],
    ['굵은 줄무늬가 빠르게 흐름', (x, y, i) => g(Math.floor((x + i * 9) / 40) % 2 ? 220 : 20), (r) => !rules(r).includes('flash')],
    ['부챗살이 회전함', (x, y, i) => g(Math.sin(Math.atan2(y - 90, x - 160) * 8 + i * 0.5) > 0 ? 220 : 20), (r) => !rules(r).includes('flash')],
    ['흐르는 줄무늬 위로 점멸', (x, y, i) => (Math.floor(i / 3) % 2 ? g(235) : g(Math.floor((x + i * 9) / 40) % 2 ? 60 : 10)), (r) => rules(r).includes('FAIL flash')],
    ['화면 1/4이 1초 5회 점멸', (x, y, i) => (x < 160 && y < 90 ? blink(5)(x, y, i) : g(20)), (r) => rules(r).includes('FAIL flash')],
    ['1화소 줄무늬가 떨림', (x, y, i) => g(y > 60 && y < 120 && (y + i) % 2 ? 200 : 60), (r) => rules(r).includes('shimmer')],
  ];
  let bad = 0; for (const [name, fn, ok] of cases) { const r = run(fn); const pass = ok(r); if (!pass) bad++; console.log(`${pass ? '통과' : '실패'} ${name} → ${rules(r)} (번쩍임 ${r.flash.perSec}/초, 빨강 ${r.red.perSec}/초, 떨림 ${r.shimmer.area}%)`); } process.exit(bad ? 1 : 0);
};

const fromMp4 = async () => {
  const {ROOT, pid, timeline, deliverDir, mediaBinaries} = await import('./lib.mjs'); const id = pid(), t = timeline(id); const mp4 = path.join(deliverDir(id), id + '.mp4'); if (!fs.existsSync(mp4)) { console.error('MP4 없음: ' + mp4); process.exit(2); }
  const k = 240 / Math.min(t.width, t.height); const w = Math.round((t.width * k) / 2) * 2, h = Math.round((t.height * k) / 2) * 2; const bin = mediaBinaries(); const cmd = bin ? path.join(bin, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg') : process.execPath;
  const p = spawn(cmd, [...(bin ? [] : [path.join(ROOT, 'node_modules/@remotion/cli/remotion-cli.js'), 'ffmpeg']), '-v', 'error', '-i', mp4, '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit']});
  const exit = new Promise((r) => p.on('close', r)); const a = flickerAnalyzer(w, h, t.fps), N = w * h * 3; let buf = Buffer.alloc(0), n = 0; for await (const c of p.stdout) { buf = Buffer.concat([buf, c]); while (buf.length >= N) { a.push(buf.subarray(0, N)); buf = buf.subarray(N); n++; } }
  const code = await exit; if (code !== 0 || !n) { console.error(`[flicker] MP4를 읽지 못했습니다(코드 ${code}, ${n}프레임)`); process.exit(1); }
  const r = a.result(), iss = flickerIssues(r); const at = (f) => `${(f / t.fps).toFixed(2)}초(F${f})`;
  console.log(`[flicker] ${id}.mp4 · ${n}프레임 · 번쩍임 최대 ${r.flash.perSec}회/초 ${at(r.flash.frame)} · 빨강 ${r.red.perSec}회/초 · 떨림 최대 ${r.shimmer.area}% · 누적 ${r.shimmer.seconds}초 ${at(r.shimmer.frame)}`); iss.forEach((x) => console.log(`  ${x.level} ${x.rule} ${at(x.frame)} — ${x.msg}`)); process.exit(iss.some((x) => x.level === 'FAIL') ? 1 : 0);
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { if (process.argv.includes('--self-test')) selfTest(); else await fromMp4(); }
