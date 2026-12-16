// 참고 이미지와 렌더를 같은 크기로 나란히 놓고 색·명암을 잰다. 사용: node scripts/refcompare.mjs <참고.png|jpg> <렌더.png> [--bg #F4EFE6] [--out 파일.png]
//   그림: 윗줄 = 원본 색, 아랫줄 = 흑백으로 흐린 것(명암 덩어리만). 왼쪽 참고, 오른쪽 렌더
//   글: 각 그림의 대표 색 6개와 면적, 밝기 분포(어두운 5% · 중간 · 밝은 5%)
//   투명 렌더(알파 PNG)는 --bg 색 위에 얹어 비교한다. 유사도 점수는 내지 않는다: 판단은 그림을 보고 한다
import fs from 'node:fs'; import path from 'node:path'; import {execFileSync} from 'node:child_process'; import {arg, mediaBinaries} from './lib.mjs';
const [ref, ren] = process.argv.slice(2, 4);
if (!ref || !ren || ref.startsWith('--') || ren.startsWith('--')) { console.error('사용법: node scripts/refcompare.mjs <참고 이미지> <렌더 이미지> [--bg #hex] [--out 파일.png]'); process.exit(2); }
for (const f of [ref, ren]) if (!fs.existsSync(f)) { console.error('파일 없음: ' + f); process.exit(2); }
const bg = String(arg('bg', '#FFFFFF')); if (!/^#[0-9a-f]{6}$/i.test(bg)) { console.error('--bg는 #RRGGBB 형식: ' + bg); process.exit(2); }
const d = mediaBinaries(); const ffmpeg = d ? path.join(d, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg') : 'ffmpeg';
const out = path.resolve(String(arg('out', path.join(path.dirname(ren), path.basename(ren, path.extname(ren)) + '-ref.png'))));
if ([ref, ren].some((f) => path.resolve(f) === out)) { console.error('--out이 입력 파일과 같습니다'); process.exit(2); }
const W = 960, H = 540, c = bg.replace('#', '0x');
// 비율이 다르면 잘라 내지 않고 여백을 둔다(구도 비교가 목적). 여백은 중간 회색이라 화면색과 헷갈리지 않는다
const onBg = (i) => `[${i}:v]format=rgba,split[p${i}][q${i}];[p${i}]drawbox=c=${c}:t=fill:replace=1[r${i}];[r${i}][q${i}]overlay=format=auto,format=rgb24`;
const fit = (i, o) => `${onBg(i)},scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:0x808080,setsar=1,split[${o}][${o}0];[${o}0]hue=s=0,gblur=sigma=14,format=rgb24[${o}g]`;
execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', ref, '-i', ren, '-filter_complex', `${fit(0, 'a')};${fit(1, 'b')};[a][b]hstack[t];[ag][bg]hstack[u];[t][u]vstack`, '-frames:v', '1', '-update', '1', out], {stdio: 'inherit'});
const hex = (p) => '#' + p.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const measure = (f) => {
  const b = execFileSync(ffmpeg, ['-v', 'error', '-i', f, '-filter_complex', `${onBg(0)},scale=128:72:flags=area`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {maxBuffer: 1 << 26});
  const px = []; for (let i = 0; i + 2 < b.length; i += 3) px.push([b[i], b[i + 1], b[i + 2]]);
  const dist = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  const C = [px[0]]; while (C.length < 6) { let far = 0, best = px[0]; for (const p of px) { const m = Math.min(...C.map((q) => dist(p, q))); if (m > far) { far = m; best = p; } } if (!far) break; C.push(best); } // 가장 먼 색부터: 매번 같은 결과
  let n = []; for (let k = 0; k < 12; k++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of px) { let j = 0; C.forEach((q, i) => { if (dist(p, q) < dist(p, C[j])) j = i; }); S[j][0] += p[0]; S[j][1] += p[1]; S[j][2] += p[2]; S[j][3]++; } S.forEach((s, i) => { if (s[3]) C[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }); n = S.map((s) => s[3]); }
  const L = px.map((p) => (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 2.55).sort((a, z) => a - z); const q = (t) => L[Math.floor(t * (L.length - 1))].toFixed(0);
  return {pal: C.map((x, i) => [hex(x), (100 * n[i]) / px.length]).sort((a, z) => z[1] - a[1]).map(([h, s]) => `${h} ${s.toFixed(0)}%`).join(' · '), lum: `어두운 5% ${q(0.05)} · 중간 ${q(0.5)} · 밝은 5% ${q(0.95)}`};
};
for (const [n, f] of [['참고', ref], ['렌더', ren]]) { const m = measure(f); console.log(`[refcompare] ${n} 색 ${m.pal}\n             밝기(0~100) ${m.lum}`); }
console.log(`[refcompare] ${out}`);
