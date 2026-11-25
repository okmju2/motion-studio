// 글꼴·그레인·렌더 브라우저 준비 (1회)
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
import {ensureBrowser} from '@remotion/renderer'; import {ROOT} from './lib.mjs';
const F = path.join(ROOT, 'public/kit/fonts'); fs.mkdirSync(F, {recursive: true});
const cp = (a, b) => fs.copyFileSync(path.join(ROOT, 'node_modules', a), path.join(F, b));
cp('pretendard/dist/web/variable/woff2/PretendardVariable.woff2', 'PretendardVariable.woff2');
cp('@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', 'JetBrainsMono.woff2');
const serif = 'C:/Windows/Fonts/NotoSerifKR-VF.ttf';
if (fs.existsSync(serif)) fs.copyFileSync(serif, path.join(F, 'NotoSerifKR.ttf')); else console.log('주의: Noto Serif KR 없음');
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
// 밝고 어두운 알갱이를 알파로 담아 어떤 배경에서도 밴딩을 가린다
const N = 512, buf = Buffer.alloc(N * N * 4);
for (let i = 0; i < N * N; i++) { const v = (rnd() + rnd() + rnd() - 1.5) / 1.5; buf.fill(v > 0 ? 255 : 0, i * 4, i * 4 + 3); buf[i * 4 + 3] = Math.round(Math.abs(v) * 255); }
await sharp(buf, {raw: {width: N, height: N, channels: 4}}).png().toFile(path.join(ROOT, 'public/kit/grain.png'));
await ensureBrowser({logLevel: 'error'}); console.log('준비 완료');
