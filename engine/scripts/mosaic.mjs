// Blender 샷을 'n칸 모자이크' 클립으로 만든다(칸 하나 = 같은 색 정사각형, 가장자리 보간 없음).
// 사용: node scripts/mosaic.mjs <id> <shot> 16,32,64   → public/projects/<id>/blender/<shot>-m16.webm …
// 원본은 out/<id>/blender/<shot>/NNNN.png(무손실, 알파 유지). blender.mjs로 최종 클립을 만든 뒤 실행한다.
// n은 가로 칸 수. 세로 칸 = n × 높이/너비가 정수여야 칸이 정사각형이다(1920×1080이면 16의 배수).
import fs from 'node:fs'; import path from 'node:path'; import {execFileSync} from 'node:child_process';
import {ROOT, pid, timeline, outDir, mediaBinaries} from './lib.mjs';
const id = pid(); const shot = process.argv[3]; const ns = String(process.argv[4] ?? '').split(',').map(Number).filter(Boolean);
if (!shot || !ns.length) { console.error('사용법: node scripts/mosaic.mjs <id> <shot> 16,32,64'); process.exit(2); }
const t = timeline(id); const src = path.join(outDir(id), 'blender', shot);
const meta = JSON.parse(fs.readFileSync(path.join(src, 'meta.json'), 'utf8'));
if (fs.existsSync(path.join(src, 'render.json'))) { console.error(`${shot}: 렌더가 끝나지 않았다. blender.mjs를 다시 실행해 마친다`); process.exit(2); }
if (meta.preview || meta.stills) { console.error(`${shot}: 마지막 실행이 preview/still이다. blender.mjs로 클립을 먼저 만든다`); process.exit(2); }
const ff = (() => { const d = mediaBinaries(); return d ? path.join(d, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg') : 'ffmpeg'; })();
const pub = path.join(ROOT, 'public/projects', id, 'blender');
for (const n of ns) {
  const rows = (n * t.height) / t.width; if (!Number.isInteger(rows)) { console.error(`n=${n}: 세로 칸 ${rows}가 정수가 아니다`); process.exit(2); }
  const out = path.join(pub, `${shot}-m${n}.webm`);
  execFileSync(ff, ['-v', 'error', '-y', '-framerate', String(t.fps), '-i', path.join(src, '%04d.png'),
    '-vf', `scale=${n}:${rows}:flags=area,scale=${t.width}:${t.height}:flags=neighbor,scale=out_color_matrix=bt709:out_range=tv`,
    '-c:v', 'libvpx-vp9', '-pix_fmt', meta.transparent ? 'yuva420p' : 'yuv420p', '-crf', '18', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '3',
    '-auto-alt-ref', '0', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out], {stdio: 'inherit'});
  const rec = path.join(pub, shot + '.json'); if (fs.existsSync(rec)) { const j = JSON.parse(fs.readFileSync(rec, 'utf8')); j.mosaics = [...new Set([...(j.mosaics ?? []), n])]; fs.writeFileSync(rec, JSON.stringify(j, null, 1)); } // 원본 샷을 다시 뽑으면 비워진다 → 오래된 모자이크를 check가 잡는다
  console.log(`[mosaic] ${out} (${n}×${rows}칸)`);
}
