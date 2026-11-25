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
export const outDir = (id) => { const d = path.join(ROOT, 'out', id); fs.mkdirSync(d, {recursive: true}); return d; };
export const b2f = (b, t) => Math.round((b * 60 * t.fps) / t.bpm);
export const starts = (t) => { let a = 0; return t.scenes.map((s) => { const x = a; a += s.beats; return x; }); };
export const total = (t) => t.scenes.reduce((a, s) => a + s.beats, 0);
export const trBeats = (s) => (s?.in && s.in.type !== 'cut' ? s.in.beats ?? 1 : 0);
export const build = () => bundle({entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public'), outDir: path.join(ROOT, 'out/.bundle')}); // 임시 폴더에 번들이 쌓이지 않게 한 곳을 재사용
export const comp = (serveUrl, id, inputProps) => selectComposition({serveUrl, id, inputProps: {qa: false, analysis: false, ...inputProps}, logLevel: 'error'});

export const mediaBinaries = () => {
  const local = path.join(ROOT, '.tools', 'remotion-binaries');
  const configured = process.env.MOTION_STUDIO_BINARIES_DIR;
  const dir = configured ? path.resolve(configured) : local;
  const suffix = process.platform === 'win32' ? '.exe' : '';
  if (['ffmpeg', 'ffprobe', 'remotion'].every((name) => fs.existsSync(path.join(dir, name + suffix)))) return dir;
  if (configured) throw new Error('MOTION_STUDIO_BINARIES_DIR must contain ffmpeg, ffprobe and the Remotion compositor.');
  return undefined;
};