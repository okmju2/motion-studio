// Blender 3D 샷을 렌더해 Remotion이 쓰는 클립으로 만든다.
// 사용: node scripts/blender.mjs <id> <shot> [--scene <장면id>] [--beats N | --frames N]
//        [--preview] [--still 0,30,59] [--draft] [--save] [--fresh]
//   샷 스크립트: src/projects/<id>/blender/<shot>.py  (blender/mskit.py 사용)
//   길이: --frames > --beats > --scene(기본: shot과 같은 이름의 장면) → 장면 길이 + 다음 전환 길이(장면 Sequence와 같다)
//   --preview  Workbench로 구도만(프레임당 1초 미만). 클립을 만들지 않는다
//   --still    지정 프레임만 렌더해 out/<id>/blender/<shot>/still-NNNN.png. 클립을 만들지 않는다
//   --draft    절반 해상도·낮은 샘플. 클립은 만들지만 납품 전 반드시 --draft 없이 다시 뽑는다
//   이어 렌더: 같은 스크립트·설정의 렌더가 중간에 끊겼으면 끝난 프레임 다음부터 자동으로 잇는다. --fresh면 처음부터
//   결과: PNG out/<id>/blender/<shot>/NNNN.png → public/projects/<id>/blender/<shot>.webm (투명 배경이면 알파 포함)
//         + out/<id>/blender/<shot>-strip.png (8프레임 필름스트립)
import fs from 'node:fs'; import path from 'node:path'; import {execFileSync, spawnSync} from 'node:child_process';
import {ROOT, arg, pid, timeline, outDir, b2f, mediaBinaries, shotKey, kitKey, sceneFrames, clipDir} from './lib.mjs';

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
  const sid = arg('scene') || shotName; frames = sceneFrames(t, sid);
  if (frames === null) { console.error(`길이를 정할 수 없음: 장면 '${sid}'이 없습니다. --scene/--beats/--frames 중 하나를 주세요`); process.exit(2); }
}

const O = path.join(outDir(id), 'blender', shotName); fs.mkdirSync(O, {recursive: true});
const preview = !!arg('preview'); const still = arg('still'); const draft = !!arg('draft');
const single = preview || still;
const B = findBlender();
// 이어 렌더. 조건(스크립트·도우미·길이·화질·Blender)이 모두 같을 때만 잇고, 하나라도 다르면 옛 프레임을 지운다
const key = shotKey(id, shotName, t), kit = kitKey(id, shotName); const stamp = path.join(O, 'render.json'), lock = path.join(O, 'render.pid'); let from = 0;
if (!single) {
  if (fs.existsSync(lock)) { const p = fs.readFileSync(lock, 'utf8').trim(); // 실행기만 죽고 Blender가 남아 같은 폴더에 쓰고 있을 수 있다
    const alive = process.platform === 'win32' ? /blender\.exe/i.test(spawnSync('tasklist', ['/FI', `PID eq ${p}`, '/NH'], {encoding: 'utf8'}).stdout ?? '') : spawnSync('ps', ['-p', p]).status === 0;
    if (alive) { console.error(`[blender] 중단: ${shotName}을 이미 렌더 중인 Blender가 있습니다(PID ${p}). 끝난 뒤 다시 실행하면 이어집니다`); process.exit(1); } fs.rmSync(lock, {force: true}); }
  const want = JSON.stringify({key, kit, frames, draft, blender: B});
  const whole = (f) => { try { const b = fs.readFileSync(f); return b.length > 20 && b.subarray(b.length - 8, b.length - 4).toString('latin1') === 'IEND'; } catch { return false; } };
  if (!arg('fresh') && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === want) while (from < frames && whole(path.join(O, String(from).padStart(4, '0') + '.png'))) from++;
  for (const f of fs.readdirSync(O)) if (/^\d{4}\.png$/.test(f) && Number(f.slice(0, 4)) >= from) fs.rmSync(path.join(O, f)); // 옛 프레임·쓰다 만 프레임이 섞이지 않게
  fs.writeFileSync(stamp, want);
}

const kitDir = path.join(ROOT, 'blender');
const bargs = ['-b', '--factory-startup', '--python-exit-code', '1',
  '--python-expr', `import sys; sys.path.insert(0, r'${kitDir}')`, '--python', script, '--',
  '--fps', String(t.fps), '--bpm', String(t.bpm), '--w', String(t.width), '--h', String(t.height), '--frames', String(frames), '--out', O];
if (preview) bargs.push('--preview', '--still', String(still && still !== true ? still : [0, Math.floor(frames / 2), frames - 1].join(',')));
else if (still) bargs.push('--still', String(still));
if (draft || preview) bargs.push('--draft');
if (arg('save')) bargs.push('--save');
if (from) bargs.push('--start', String(from));

const t0 = Date.now();
console.log(`[blender] ${shotName} · ${frames}프레임 · ${preview ? 'preview' : still ? 'still ' + still : draft ? 'draft' : 'final'}${from ? ` · ${from}프레임부터 이어서` : ''}`);
const r = from && from === frames ? {status: 0, stdout: '', stderr: ''} : spawnSync(B, bargs, {encoding: 'utf8', maxBuffer: 1 << 28});
const lines = (r.stdout + r.stderr).split(/\r?\n/);
// GPU가 도중에 고장 나면 Blender는 정상 종료하지만 그 뒤 프레임이 멈춘 그림으로 채워진다(vacuum-flask section, 2026-12-16). 성공으로 넘기지 않는다
const GPU = /Shadow buffer full|device lost|GPU_?\w* (?:error|failed)|out of (?:video |GPU )?memory/i; const gpuBad = lines.filter((l) => GPU.test(l)).length;
for (const l of lines) if (/\[mskit\]|Error|Traceback|^\s+File "|Exception/.test(l) && !/CUEW|HIPEW/.test(l) && !GPU.test(l) && !/\| Saved:/.test(l)) console.log('  ' + l);
if (gpuBad > 10) { fs.rmSync(stamp, {force: true}); console.error(`[blender] 실패: 렌더 중 GPU 오류 ${gpuBad}건(그림자 버퍼 등). 중간부터 그림이 멈췄을 수 있어 프레임을 쓰지 않습니다. 다른 렌더가 없는 상태에서 같은 명령을 다시 실행하세요(처음부터 다시 뽑습니다)`); process.exit(1); }
if (gpuBad) console.log(`  [경고] GPU 오류 ${gpuBad}건: 필름스트립에서 그림자가 빠진 프레임이 없는지 본다`);
if (r.status !== 0) { console.error(`[blender] 실패 (코드 ${r.status}). 위 Traceback을 보세요. Traceback이 없으면 중간에 끊긴 것이니 같은 명령을 다시 실행하면 이어집니다`); process.exit(1); }

const ffmpeg = (() => { const d = mediaBinaries(); return d ? path.join(d, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg') : 'ffmpeg'; })();
const meta = JSON.parse(fs.readFileSync(path.join(O, 'meta.json'), 'utf8'));
if (single) {
  const fs_ = (meta.stills ?? []).map((f) => path.join(O, `still-${String(f).padStart(4, '0')}.png`)); fs_.forEach((f) => console.log('  ' + f));
  // 시트: 투명 샷은 테마 배경색 위에 얹어 한 장으로 모은다(투명 PNG를 그냥 열면 검은 바탕이라 그림자와 외곽선이 안 보인다)
  const th = path.join(ROOT, 'src/projects', id, 'theme.ts'); const bg = ((fs.existsSync(th) && fs.readFileSync(th, 'utf8').match(/\bbg\s*:\s*['"]#([0-9a-fA-F]{6})['"]/)?.[1]) || 'FFFFFF');
  const cols = t.height > t.width ? 4 : 2, W = t.height > t.width ? 480 : 960, H = 2 * Math.round((W * t.height) / t.width / 2), n = fs_.length; const sheet = path.join(outDir(id), 'blender', shotName + '-stills.png');
  const one = fs_.map((_, i) => `[${i}:v]format=rgba,split[p${i}][q${i}];[p${i}]drawbox=c=0x${bg}:t=fill:replace=1[r${i}];[r${i}][q${i}]overlay=format=auto,format=rgb24,scale=${W}:${H}[s${i}]`).join(';');
  const grid = n > 1 ? ';' + fs_.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${n}:fill=0x808080:layout=${fs_.map((_, i) => `${(i % cols) * (W + 6)}_${Math.floor(i / cols) * (H + 6)}`).join('|')}` : ';[s0]null';
  if (n) { execFileSync(ffmpeg, ['-v', 'error', '-y', ...fs_.flatMap((f) => ['-i', f]), '-filter_complex', one + grid, '-frames:v', '1', '-update', '1', sheet], {stdio: 'inherit'}); console.log(`[blender] 시트(배경 #${bg}) ${sheet}`); }
  process.exit(0);
}

const n = fs.readdirSync(O).filter((f) => /^\d{4}\.png$/.test(f)).length;
if (n !== frames) { console.error(`[blender] 프레임 수 불일치: ${n}/${frames}`); process.exit(1); }

// 클립: VP9 WebM 한 형식. 투명이면 yuva420p(알파), 아니면 yuv420p. bt709 태그로 Remotion과 색을 맞춘다
const pubDir = clipDir(id); fs.mkdirSync(pubDir, {recursive: true});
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
// 제작 기록. check·render가 초안·오래된 클립을 막는 근거. 클립과 함께 남도록 클립 옆에 둔다(out/은 지워질 수 있다)
fs.writeFileSync(path.join(pubDir, shotName + '.json'), JSON.stringify({draft, frames, length: arg('frames') || arg('beats') ? 'custom' : 'scene', scene: arg('scene') || shotName, key, kit, at: new Date().toISOString(), mosaics: []}, null, 1));
fs.rmSync(path.join(O, 'clip.json'), {force: true}); fs.rmSync(stamp, {force: true});
