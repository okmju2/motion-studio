// 최종 렌더. 검수(check·verify)가 FAIL 0일 때만 진행한다. 사용: node scripts/render.mjs <id> [--draft] [--force]
import {execFileSync} from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import {renderMedia} from '@remotion/renderer';
import {ROOT, arg, pid, timeline, outDir, deliverDir, build, comp, mediaBinaries, clipIssues, newestVisual} from './lib.mjs';
const id = pid(); const t = timeline(id); const O = outDir(id); const draft = !!arg('draft');
if (!draft && !arg('force')) {
  const src = newestVisual(id); // 프로젝트 코드 + 공용 키트 + 화면 소재(Blender 클립·이미지)
  const clips = clipIssues(id, t).filter((x) => x.level === 'FAIL');
  if (clips.length) { console.error('중단: 쓸 수 없는 Blender 클립'); clips.forEach((x) => console.error(`  ${x.rule} ${x.where} — ${x.msg}`)); process.exit(1); }
  for (const n of ['check', 'verify']) {
    const f = path.join(O, n + '.json');
    if (!fs.existsSync(f)) { console.error(`중단: ${n}을 먼저 실행하세요`); process.exit(1); }
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (j.fail) { console.error(`중단: ${n} FAIL ${j.fail}건`); process.exit(1); }
    if (n === 'verify' && !j.full) { console.error('중단: --stills 없는 전체 verify가 필요합니다'); process.exit(1); }
    if (fs.statSync(f).mtimeMs < src.mtime) { console.error(`중단: ${n} 이후 소스가 바뀌었습니다(${src.file}). 다시 실행하세요`); process.exit(1); }
  }
}
if (t.music !== null && !fs.existsSync(path.join(ROOT, 'public/projects', id, 'mix.wav'))) { console.error(`중단: 소리가 없습니다 → node scripts/audio.mjs ${id}`); process.exit(1); }
if (!draft && !arg('force') && t.music !== null && fs.statSync(path.join(ROOT, 'public/projects', id, 'mix.wav')).mtimeMs < fs.statSync(path.join(ROOT, 'src/projects', id, 'timeline.json')).mtimeMs) { console.error(`중단: 타임라인이 바뀐 뒤 소리를 다시 만들지 않았습니다 → node scripts/audio.mjs ${id}`); process.exit(1); }
const binariesDirectory = mediaBinaries();
const serveUrl = await build(); const c = await comp(serveUrl, id); const file = draft ? path.join(O, `${id}-draft.mp4`) : path.join(deliverDir(id), `${id}.mp4`); /* 최종본만 결과물 폴더로 */ const t0 = Date.now(); let last = -1;
const intermediate = binariesDirectory ? path.join(O, path.basename(file, '.mp4') + '-encoding.mkv') : file;
try {
  await renderMedia({binariesDirectory, composition: c, serveUrl, codec: binariesDirectory ? 'h264-mkv' : 'h264', outputLocation: intermediate, inputProps: {qa: false, analysis: false}, crf: draft ? 26 : 18, ...(draft ? {} : {encodingMaxRate: '16M', encodingBufferSize: '32M'}), x264Preset: draft ? 'veryfast' : 'slow', pixelFormat: 'yuv420p', colorSpace: 'bt709', imageFormat: 'jpeg', jpegQuality: draft ? 80 : 97, scale: draft ? 0.5 : 1, audioCodec: binariesDirectory ? 'pcm-16' : 'aac', audioBitrate: '256k', concurrency: 6, logLevel: 'error', chromiumOptions: {gl: 'angle'}, onProgress: ({progress}) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`  ${p * 10}%`); } }});
  if (binariesDirectory) {
    const ffmpeg = path.join(binariesDirectory, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
    const staged = path.join(O, path.basename(file, '.mp4') + '-encoding.mp4');
    try {
      execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', intermediate, '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', staged], {stdio: 'inherit'});
      fs.renameSync(staged, file);
    } finally {
      fs.rmSync(staged, {force: true});
    }
  }
} finally {
  if (binariesDirectory) fs.rmSync(intermediate, {force: true});
}
console.log(`[render] ${file} · ${(fs.statSync(file).size / 1e6).toFixed(1)}MB · ${((Date.now() - t0) / 1000).toFixed(0)}초 소요`);
