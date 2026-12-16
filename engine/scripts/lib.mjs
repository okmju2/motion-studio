import path from 'node:path'; import fs from 'node:fs'; import crypto from 'node:crypto'; import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler'; import {selectComposition} from '@remotion/renderer';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const arg = (n, d) => { const i = process.argv.indexOf('--' + n); if (i < 0) return d; const v = process.argv[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
export const pid = () => {
  const id = process.argv[2];
  if (!id || id.startsWith('--')) { console.error('사용법: node scripts/<명령>.mjs <프로젝트id>'); process.exit(2); }
  if (!fs.existsSync(path.join(ROOT, 'src/projects', id, 'timeline.json'))) { console.error(`프로젝트 없음: ${id}  →  node scripts/new.mjs ${id}`); process.exit(2); }
  return id;
};
export const timeline = (id) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/projects', id, 'timeline.json'), 'utf8'));
/** 완성 영상(납품물) 폴더: 작업 파일(out/)과 분리된 motion-studio/결과물/<id>/ */
export const deliverDir = (id) => { const d = path.join(ROOT, '..', '결과물', id); fs.mkdirSync(d, {recursive: true}); return d; };
export const outDir = (id) => { const d = path.join(ROOT, 'out', id); fs.mkdirSync(d, {recursive: true}); return d; };
export const b2f = (b, t) => Math.round((b * 60 * t.fps) / t.bpm);
export const starts = (t) => { let a = 0; return t.scenes.map((s) => { const x = a; a += s.beats; return x; }); };
export const total = (t) => t.scenes.reduce((a, s) => a + s.beats, 0);
export const trBeats = (s) => (s?.in && s.in.type !== 'cut' ? s.in.beats ?? 1 : 0);
// ── Blender 클립이 지금 소스로 만든 것인가 ──
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
/** 샷 스크립트와, 그 스크립트가 불러오는 같은 폴더의 .py(model.py 등). 공용 도우미(mskit·msmodel)는 kitKey가 따로 본다 */
export const shotFiles = (id, shot) => {
  const dir = path.join(ROOT, 'src/projects', id, 'blender'); const seen = new Set();
  const visit = (name) => { const f = path.join(dir, name + '.py'); if (seen.has(f) || !fs.existsSync(f)) return; seen.add(f); for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\s*(?:from\s+(\w+)\s+import|import\s+([\w ,]+))/gm)) for (const n of (m[1] ?? m[2]).split(',')) visit(n.trim().split(/\s+/)[0]); };
  visit(shot); return [...seen].sort();
};
export const shotKey = (id, shot, t) => sha(shotFiles(id, shot).map((f) => path.basename(f) + '\n' + fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')).join('\n') + JSON.stringify([t.fps, t.bpm, t.width, t.height]));
/** 공용 도우미의 지문. msmodel은 그것을 불러오는 샷에만 넣는다. 도우미에 함수를 더해도 그림은 대개 그대로라 바뀌면 FAIL이 아니라 WARN(clip-kit)이다 */
export const kitKey = (id, shot) => { const rd = (n) => fs.readFileSync(path.join(ROOT, 'blender', n + '.py'), 'utf8').replace(/\r\n/g, '\n'); return sha(rd('mskit') + (shotFiles(id, shot).some((f) => /^\s*(from|import)\s+msmodel\b/m.test(fs.readFileSync(f, 'utf8'))) ? rd('msmodel') : '')); };
/** 장면 이름과 같은 샷의 길이 = 장면 + 다음 전환. 장면이 아니면 null */
export const sceneFrames = (t, sid) => { const i = t.scenes.findIndex((s) => s.id === sid); if (i < 0) return null; const a = starts(t)[i]; return b2f(a + t.scenes[i].beats, t) - b2f(a, t) + b2f(trBeats(t.scenes[i + 1]), t); };
export const clipDir = (id) => path.join(ROOT, 'public/projects', id, 'blender');
/** 쓰면 안 되는 Blender 클립 목록. 기록은 클립 옆 <shot>.json(없으면 옛 위치 out/…/clip.json, 그때는 시각으로 비교) */
export const clipIssues = (id, t) => {
  const dir = clipDir(id); const out = []; if (!fs.existsSync(dir)) return out;
  const all = fs.readdirSync(dir).filter((f) => f.endsWith('.webm')).map((f) => f.slice(0, -5));
  const add = (level, rule, msg, where) => out.push({level, rule, msg, where}); const mt = (n) => fs.statSync(path.join(dir, n + '.webm')).mtimeMs;
  for (const shot of all) {
    const redo = `node scripts/blender.mjs ${id} ${shot}`; const m = /^(.+)-m(\d+)$/.exec(shot);
    const read = (n) => { const a = path.join(dir, n + '.json'), b = path.join(ROOT, 'out', id, 'blender', n, 'clip.json'); const f = fs.existsSync(a) ? a : fs.existsSync(b) ? b : null; return f ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
    if (m && all.includes(m[1])) { const base = read(m[1]); if (base?.key ? !(base.mosaics ?? []).includes(+m[2]) : mt(shot) < mt(m[1])) add('FAIL', 'clip-stale', `모자이크가 원본 샷보다 오래됐다 → node scripts/mosaic.mjs ${id} ${m[1]} ${m[2]}`, shot); continue; }
    const files = shotFiles(id, shot); if (!files.length) { add('WARN', 'clip-unknown', '샷 스크립트가 없어 최신인지 확인할 수 없다', shot); continue; }
    const c = read(shot); if (!c) { add('WARN', 'clip-unknown', `제작 기록이 없어 최신인지 확인할 수 없다. 확실하지 않으면 ${redo}`, shot); continue; }
    if (c.draft) add('FAIL', 'clip-draft', `초안 화질(절반 해상도) 클립이다 → ${redo}`, shot);
    const stale = c.key ? c.key !== shotKey(id, shot, t) : files.some((f) => fs.statSync(f).mtimeMs > Date.parse(c.at));
    if (stale) add('FAIL', 'clip-stale', `샷 스크립트나 fps·BPM·크기가 클립을 만든 뒤 바뀌었다 → ${redo}`, shot);
    else if (c.kit && c.kit !== kitKey(id, shot)) add('WARN', 'clip-kit', `공용 도우미(mskit·msmodel)가 바뀐 뒤 다시 렌더하지 않았다. 그림에 영향이 있으면 ${redo}`, shot);
    const need = c.length === 'custom' ? null : sceneFrames(t, c.scene ?? shot);
    if (need !== null && c.frames < need) add('FAIL', 'clip-short', `클립 ${c.frames}프레임 < 장면 ${need}프레임: 끝이 비거나 멈춘다 → ${redo}`, shot);
  }
  return out;
};
/** 검수 뒤에 바뀌면 다시 검수해야 하는 파일: 프로젝트 코드, 공용 키트, 화면 소재. 소리는 화면 검수와 무관해 뺀다 */
export const newestVisual = (id) => {
  let m = 0, file = ''; const walk = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, {withFileTypes: true})) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== '__pycache__') walk(f); } else if (!/\.(wav|mp3)$/i.test(e.name) && !(d === clipDir(id) && e.name.endsWith('.json'))) { const x = fs.statSync(f).mtimeMs; if (x > m) { m = x; file = f; } } } };
  walk(path.join(ROOT, 'src/projects', id)); walk(path.join(ROOT, 'src/kit')); walk(path.join(ROOT, 'public/projects', id)); return {mtime: m, file: path.relative(ROOT, file)};
};
// 소스·public·설정이 마지막 번들 이후 그대로면 번들을 다시 만들지 않는다(명령마다 3~4초 절약). 바뀐 파일이 하나라도 있으면 다시 만든다
const newest = () => { let m = 0, n = 0; const walk = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, {withFileTypes: true})) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else { m = Math.max(m, fs.statSync(f).mtimeMs); n++; } } }; walk(path.join(ROOT, 'src')); walk(path.join(ROOT, 'public')); for (const f of ['package.json', 'remotion.config.ts', 'tsconfig.json']) if (fs.existsSync(path.join(ROOT, f))) m = Math.max(m, fs.statSync(path.join(ROOT, f)).mtimeMs); return m + ':' + n; };
export const build = async () => { const out = path.join(ROOT, 'out/.bundle'), stamp = path.join(out, '.stamp'), key = newest();
  if (fs.existsSync(path.join(out, 'index.html')) && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === key) return out;
  const r = await bundle({entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public'), outDir: out}); fs.writeFileSync(stamp, key); return r; }; // 임시 폴더에 번들이 쌓이지 않게 한 곳을 재사용
export const comp = (serveUrl, id, inputProps, extra = {}) => selectComposition({serveUrl, id, inputProps: {qa: false, analysis: false, ...inputProps}, logLevel: 'error', ...extra});

export const mediaBinaries = () => {
  const local = path.join(ROOT, '.tools', 'remotion-binaries');
  const configured = process.env.MOTION_STUDIO_BINARIES_DIR;
  const dir = configured ? path.resolve(configured) : local;
  const suffix = process.platform === 'win32' ? '.exe' : '';
  if (['ffmpeg', 'ffprobe', 'remotion'].every((name) => fs.existsSync(path.join(dir, name + suffix)))) return dir;
  if (configured) throw new Error('MOTION_STUDIO_BINARIES_DIR must contain ffmpeg, ffprobe and the Remotion compositor.');
  return undefined;
};

// ITU-R BS.1770 K-가중 통합 음량(LUFS, 게이트 포함). 계수는 48k용이므로 44.1k에 맞춰 다시 계산한다
const biquad = (x, [b0, b1, b2, a1, a2]) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
export const loudness = (L, R, SR = 44100) => {
  const shelf = (() => { const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196; const K = Math.tan((Math.PI * f0) / SR), Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K; return [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0]; })();
  const hpf = (() => { const f0 = 38.13547087602444, Q = 0.5003270373238773; const K = Math.tan((Math.PI * f0) / SR), d = 1 + K / Q + K * K; return [1, -2, 1, (2 * (K * K - 1)) / d, (1 - K / Q + K * K) / d]; })();
  const kl = biquad(biquad(L, shelf), hpf), kr = biquad(biquad(R, shelf), hpf); const bl = []; const BS = Math.round(0.4 * SR), HS = Math.round(0.1 * SR);
  const ms = (a, s, e) => { let q = 0; for (let i = s; i < e; i++) q += a[i] * a[i]; return q / Math.max(1, e - s); };
  for (let s = 0; s + BS <= L.length; s += HS) bl.push(ms(kl, s, s + BS) + ms(kr, s, s + BS));
  const lk = (z) => -0.691 + 10 * Math.log10(z + 1e-12); const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const g1 = bl.filter((z) => lk(z) > -70); const g2 = g1.filter((z) => lk(z) > lk(mean(g1)) - 10); return lk(mean(g2));
};
