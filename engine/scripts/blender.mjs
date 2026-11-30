// Blender 3D 샷을 렌더해 Remotion이 쓰는 클립으로 만든다.
// 사용: node scripts/blender.mjs <id> <shot> [--scene <장면id>] [--beats N | --frames N]
//        [--preview] [--still 0,30,59] [--draft] [--save]
//   샷 스크립트: src/projects/<id>/blender/<shot>.py  (blender/mskit.py 사용)
//   길이: --frames > --beats > --scene(기본: shot과 같은 이름의 장면) → 장면 길이 + 다음 전환 길이(장면 Sequence와 같다)
//   --preview  Workbench로 구도만(프레임당 1초 미만). 클립을 만들지 않는다
//   --still    지정 프레임만 렌더해 out/<id>/blender/<shot>/still-NNNN.png. 클립을 만들지 않는다
//   --draft    절반 해상도·낮은 샘플. 클립은 만들지만 납품 전 반드시 --draft 없이 다시 뽑는다
//   결과: PNG out/<id>/blender/<shot>/NNNN.png → public/projects/<id>/blender/<shot>.webm (투명 배경이면 알파 포함)
//         + out/<id>/blender/<shot>-strip.png (8프레임 필름스트립)
import fs from 'node:fs'; import path from 'node:path'; import {execFileSync, spawnSync} from 'node:child_process';
import {ROOT, arg, pid, timeline, outDir, b2f, starts, mediaBinaries} from './lib.mjs';

const id = pid(); const shotName = process.argv[3];
if (!shotName || shotName.startsWith('--')) { console.error('사용법: node scripts/blender.mjs <id> <shot> [--scene s] [--preview|--still 0,30|--draft]'); process.exit(2); }
const t = timeline(id);
const script = path.join(ROOT, 'src/projects', id, 'blender', shotName + '.py');
if (!fs.existsSync(script)) { console.error('샷 스크립트 없음: ' + script); process.exit(2); }

const findBlender = () => {
  if (process.env.BLENDER_PATH && fs.existsSync(process.env.BLENDER_PATH)) return process.env.BLENDER_PATH;
  const roots = ['C:/Program Files/Blender Foundation', 'C:/Program Files (x86)/Steam/steamapps/common'];
  const found = [];
  for (const r of roots) { if (!fs.existsSync(r)) continue; for (const d of fs.readdirSync(r)) { const exe = path.join(r, d, 'blender.exe'); if (fs.existsSync(exe)) found.push(exe); } }
  found.sort((a, b) => b.localeCompare(a, undefined, {numeric: true}));
  if (found[0]) return found[0];
  if (spawnSync('blender', ['--version']).status === 0) return 'blender';
  console.error('Blender를 찾지 못했습니다. BLENDER_PATH 환경변수에 blender.exe 경로를 넣으세요'); process.exit(2);
};

// 길이
let frames;
if (arg('frames')) frames = Number(arg('frames'));
else if (arg('beats')) frames = b2f(Number(arg('beats')), t);
else {
  const sid = arg('scene') || shotName; const i = t.scenes.findIndex((s) => s.id === sid);
  if (i < 0) { console.error(`길이를 정할 수 없음: 장면 '${sid}'이 없습니다. --scene/--beats/--frames 중 하나를 주세요`); process.exit(2); }
  const st = starts(t); const len = b2f(st[i] + t.scenes[i].beats, t) - b2f(st[i], t);
  const next = t.scenes[i + 1]?.in; const tr = next && next.type !== 'cut' ? b2f(next.beats ?? 1, t) : 0;
  frames = len + tr;
}

const O = path.join(outDir(id), 'blender', shotName); fs.mkdirSync(O, {recursive: true});
const preview = !!arg('preview'); const still = arg('still'); const draft = !!arg('draft');
const single = preview || still;
if (!single) for (const f of fs.readdirSync(O)) if (/^\d{4}\.png$/.test(f)) fs.rmSync(path.join(O, f)); // 옛 프레임이 섞이지 않게

const kitDir = path.join(ROOT, 'blender');
const bargs = ['-b', '--factory-startup', '--python-exit-code', '1',
  '--python-expr', `import sys; sys.path.insert(0, r'${kitDir}')`, '--python', script, '--',
  '--fps', String(t.fps), '--bpm', String(t.bpm), '--w', String(t.width), '--h', String(t.height), '--frames', String(frames), '--out', O];
if (preview) bargs.push('--preview', '--still', String(still && still !== true ? still : [0, Math.floor(frames / 2), frames - 1].join(',')));
else if (still) bargs.push('--still', String(still));
if (draft || preview) bargs.push('--draft');
if (arg('save')) bargs.push('--save');

const B = findBlender(); const t0 = Date.now();
console.log(`[blender] ${shotName} · ${frames}프레임 · ${preview ? 'preview' : still ? 'still ' + still : draft ? 'draft' : 'final'}`);
const r = spawnSync(B, bargs, {encoding: 'utf8', maxBuffer: 1 << 28});
const lines = (r.stdout + r.stderr).split(/\r?\n/);
for (const l of lines) if (/\[mskit\]|Error|Traceback|^\s+File "|Exception/.test(l) && !/CUEW|HIPEW/.test(l)) console.log('  ' + l);
if (r.status !== 0) { console.error(`[blender] 실패 (코드 ${r.status}). 위 Traceback을 보세요`); process.exit(1); }

const ffmpeg = (() => { const d = mediaBinaries(); return d ? path.join(d, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg') : 'ffmpeg'; })();
const meta = JSON.parse(fs.readFileSync(path.join(O, 'meta.json'), 'utf8'));
if (single) { for (const f of meta.stills ?? []) console.log('  ' + path.join(O, `still-${String(f).padStart(4, '0')}.png`)); process.exit(0); }

const n = fs.readdirSync(O).filter((f) => /^\d{4}\.png$/.test(f)).length;
if (n !== frames) { console.error(`[blender] 프레임 수 불일치: ${n}/${frames}`); process.exit(1); }

// 클립: VP9 WebM 한 형식. 투명이면 yuva420p(알파), 아니면 yuv420p. bt709 태그로 Remotion과 색을 맞춘다
const pubDir = path.join(ROOT, 'public/projects', id, 'blender'); fs.mkdirSync(pubDir, {recursive: true});
const clip = path.join(pubDir, shotName + '.webm');
execFileSync(ffmpeg, ['-v', 'error', '-y', '-framerate', String(t.fps), '-i', path.join(O, '%04d.png'),
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libvpx-vp9', '-pix_fmt', meta.transparent ? 'yuva420p' : 'yuv420p',
  '-crf', draft ? '30' : '14', '-b:v', '0', '-row-mt', '1', '-deadline', draft ? 'realtime' : 'good', '-cpu-used', draft ? '8' : '2',
  '-auto-alt-ref', '0', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', clip], {stdio: 'inherit'});

// 필름스트립 8칸
const strip = path.join(outDir(id), 'blender', shotName + '-strip.png');
const step = Math.max(1, Math.floor(frames / 8));
execFileSync(ffmpeg, ['-v', 'error', '-y', '-framerate', String(t.fps), '-i', path.join(O, '%04d.png'),
  '-vf', `select='not(mod(n\\,${step}))',scale=480:-1,tile=4x2:padding=4:color=0x808080`, '-frames:v', '1', strip], {stdio: 'inherit'});

console.log(`[blender] ${clip}`);
console.log(`[blender] ${strip}`);
console.log(`[blender] ${frames}프레임 · ${meta.transparent ? '알파' : '불투명'} · ${meta.sec_per_frame}s/프레임 · 총 ${((Date.now() - t0) / 1000).toFixed(0)}초${draft ? ' · DRAFT(납품 전 재렌더 필요)' : ''}`);
fs.writeFileSync(path.join(O, 'clip.json'), JSON.stringify({clip: path.relative(ROOT, clip), draft, frames, at: new Date().toISOString()}));
