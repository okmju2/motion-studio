import path from 'node:path'; import fs from 'node:fs'; import {fileURLToPath} from 'node:url';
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
