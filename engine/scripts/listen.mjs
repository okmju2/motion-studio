// 완성 mp4의 소리를 되풀어 측정한다: 음량·장면별 레벨·무음·클리핑·스테레오·대역 균형·효과음 싱크 + 스펙트로그램
// 사용: node scripts/listen.mjs <id>   (귀로 듣는 것을 대신하지는 못한다. 측정값만 낸다)
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import {spawnSync} from 'node:child_process';
import {ROOT, pid, timeline, outDir, starts, total, mediaBinaries} from './lib.mjs';
const id = pid(); const t = timeline(id); const O = outDir(id); const st = starts(t); const spb = 60 / t.bpm; const R = []; const add = (l, r, m) => R.push([l, r, m]);
const mp4 = path.join(O, `${id}.mp4`); if (!fs.existsSync(mp4)) { console.error('먼저 render가 필요합니다'); process.exit(2); }
const tmp = path.join(O, 'listen.wav');
const bin = mediaBinaries();
const ffmpeg = bin ? path.resolve(bin, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg') : process.execPath;
const prefix = bin ? [] : [path.join(ROOT, 'node_modules/@remotion/cli/remotion-cli.js'), 'ffmpeg'];
if (fs.existsSync(tmp)) fs.rmSync(tmp);
const r = spawnSync(ffmpeg, [...prefix, '-v', 'error', '-y', '-i', mp4, '-vn', '-ar', '44100', '-ac', '2', '-f', 'wav', tmp], {cwd: ROOT, encoding: 'utf8', timeout: 90000});
if (r.status !== 0 || !fs.existsSync(tmp)) { console.error('소리 트랙을 꺼내지 못했습니다\n' + (r.error?.message ?? r.stderr ?? r.status)); process.exit(1); }
const b = fs.readFileSync(tmp); fs.rmSync(tmp); let o = 12; while (b.toString('ascii', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
const off = o + 8; const SR = 44100; const N = Math.floor((b.length - off) / 4); const L = new Float32Array(N), Rr = new Float32Array(N), M = new Float32Array(N);
for (let i = 0; i < N; i++) { L[i] = b.readInt16LE(off + i * 4) / 32768; Rr[i] = b.readInt16LE(off + i * 4 + 2) / 32768; M[i] = (L[i] + Rr[i]) / 2; }
const dB = (x) => 20 * Math.log10(x + 1e-9); const rms = (a, s, e) => { let q = 0; for (let i = s; i < e; i++) q += a[i] * a[i]; return Math.sqrt(q / Math.max(1, e - s)); };
// ITU-R BS.1770 K-가중 통합 음량(LUFS, 게이트 포함). 계수는 48k용이므로 44.1k에 맞춰 다시 계산한다
const biquad = (x, [b0, b1, b2, a1, a2]) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
const shelf = () => { const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196; const K = Math.tan((Math.PI * f0) / SR), Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K; return [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0]; };
const hpf = () => { const f0 = 38.13547087602444, Q = 0.5003270373238773; const K = Math.tan((Math.PI * f0) / SR), d = 1 + K / Q + K * K; return [1, -2, 1, (2 * (K * K - 1)) / d, (1 - K / Q + K * K) / d]; };
const kl = biquad(biquad(L, shelf()), hpf()), kr = biquad(biquad(Rr, shelf()), hpf()); const bl = []; const BS = Math.round(0.4 * SR), HS = Math.round(0.1 * SR);
for (let s = 0; s + BS <= N; s += HS) bl.push(rms(kl, s, s + BS) ** 2 + rms(kr, s, s + BS) ** 2);
const lk = (z) => -0.691 + 10 * Math.log10(z + 1e-12); const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const g1 = bl.filter((z) => lk(z) > -70); const g2 = g1.filter((z) => lk(z) > lk(mean(g1)) - 10); const lufs = lk(mean(g2));
let peak = 0, clip = 0; for (let i = 0; i < N; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); peak = Math.max(peak, v); if (v > 0.995) clip++; }
let sl = 0, sr = 0, slr = 0; for (let i = 0; i < N; i++) { sl += L[i] ** 2; sr += Rr[i] ** 2; slr += L[i] * Rr[i]; } const corr = slr / Math.sqrt(sl * sr + 1e-12);
const want = total(t) * spb; if (Math.abs(N / SR - want) > 0.15) add('FAIL', 'length', `소리 ${(N / SR).toFixed(2)}초 ≠ 영상 ${want.toFixed(2)}초`);
if (clip > 5) add('FAIL', 'clipping', `클리핑 표본 ${clip}개`); if (lufs > -11) add('WARN', 'loud', `${lufs.toFixed(1)} LUFS: 크다(권장 -16~-12)`); if (lufs < -20) add('WARN', 'quiet', `${lufs.toFixed(1)} LUFS: 작다`);
if (corr < 0) add('WARN', 'phase', `좌우 상관 ${corr.toFixed(2)}: 모노 재생에서 소리가 사라질 수 있다`); if (corr > 0.985) add('WARN', 'mono', '거의 모노: 공간감이 없다');
if (Math.abs(dB(Math.sqrt(sl / N)) - dB(Math.sqrt(sr / N))) > 2) add('WARN', 'balance', '좌우 음량 차 2dB 초과');
let run = 0; const W = Math.round(0.05 * SR); for (let s = 0; s + W <= N; s += W) { if (rms(M, s, s + W) < 0.0015) run += 0.05; else { if (run > 0.6) add('WARN', 'silence', `${((s / SR) - run).toFixed(1)}초부터 ${run.toFixed(1)}초 무음`); run = 0; } }
// FFT
const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const a = (-2 * Math.PI) / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2; const x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } } };
const F = 2048, hop = 441; const T = Math.floor((N - F) / hop); const spec = []; for (let k = 0; k < T; k++) { const re = new Float64Array(F), im = new Float64Array(F); for (let i = 0; i < F; i++) re[i] = M[k * hop + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / F)); fft(re, im); const m = new Float32Array(F / 2); for (let i = 0; i < F / 2; i++) m[i] = Math.hypot(re[i], im[i]); spec.push(m); }
const band = (lo, hi) => { let e = 0; const a = Math.round((lo * F) / SR), z = Math.round((hi * F) / SR); for (const m of spec) for (let i = a; i < z; i++) e += m[i] ** 2; return e; };
const B = {저역: band(20, 150), 중저역: band(150, 600), 중역: band(600, 2500), 고역: band(2500, 8000), 초고역: band(8000, 18000)}; const sum = Object.values(B).reduce((x, y) => x + y, 0); const pct = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, (100 * v) / sum]));
if (pct.저역 > 88) add('WARN', 'boomy', `저역 ${pct.저역.toFixed(0)}%: 휴대폰 스피커에서는 거의 안 들린다`); if (pct.고역 + pct.초고역 < 0.3) add('WARN', 'dull', '고역이 거의 없어 먹먹하다');
// 싱크: 타격성 효과음 시각 ±60ms 안에 대역별 에너지 상승이 있는가
const flux = spec.map((m, k) => { if (!k) return 0; let x = 0; for (let i = 3; i < 900; i++) x += Math.max(0, Math.log1p(m[i] * 8) - Math.log1p(spec[k - 1][i] * 8)); return x; });
const sorted = flux.slice().sort((a, c) => a - c); const med = sorted[Math.floor(T / 2)]; const HIT = ['impact', 'tick', 'pop', 'thud', 'glitch']; let ok = 0, n = 0; const miss = [];
for (const x of t.sfx ?? []) { if (!HIT.includes(x.type)) continue; const time = (st[t.scenes.findIndex((s) => s.id === x.scene)] + x.beat) * spb; const c = Math.round((time * SR - F / 2) / hop); let best = 0, at = 0; for (let k = c - 6; k <= c + 6; k++) if ((flux[k] ?? 0) > best) { best = flux[k]; at = k; } if (time > N / SR - 0.1 || time < 0.03) continue; n++; if (best > med * 1.8) ok++; else miss.push(`${x.scene}@${x.beat} ${x.type}`); }
let rp = 0; const RN = 400; for (let j = 0; j < RN; j++) { const c = 20 + Math.floor((((j * 0.618034) % 1)) * (T - 40)); let best = 0; for (let k = c - 6; k <= c + 6; k++) best = Math.max(best, flux[k]); if (best > med * 1.8) rp++; } const chance = rp / RN; // 무작위 시점의 통과율(대조군)
if (n && ok / n < 0.75) add('FAIL', 'sync', `타격음 ${n}개 중 ${ok}개만 제 위치에서 검출`); if (miss.length) add('WARN', 'masked', `묻힌 타격음: ${miss.slice(0, 8).join(', ')}`);
const per = t.scenes.map((s, i) => ({id: s.id, e: s.energy ?? 0.5, db: dB(rms(M, Math.round(st[i] * spb * SR), Math.min(N, Math.round((st[i] + s.beats) * spb * SR))))}));
const hi = per.reduce((a, c) => (c.e > a.e ? c : a)), loud = Math.max(...per.map((p) => p.db)); if (hi.db < loud - 2.5) add('WARN', 'climax', `절정 장면 ${hi.id}(${hi.db.toFixed(1)}dB)이 가장 큰 장면보다 ${(loud - hi.db).toFixed(1)}dB 작다`);
// 스펙트로그램
const SW = 1600, SH = 420, px = Buffer.alloc(SW * SH * 3); for (let x = 0; x < SW; x++) { const m = spec[Math.min(T - 1, Math.floor((x / SW) * T))]; for (let y = 0; y < SH; y++) { const f = 30 * (16000 / 30) ** (1 - y / SH); const v = Math.max(0, Math.min(1, (20 * Math.log10(m[Math.min(F / 2 - 1, Math.round((f * F) / SR))] + 1e-6) + 34) / 78)); const k = (y * SW + x) * 3; px[k] = 255 * Math.min(1, v * 1.7); px[k + 1] = 255 * Math.max(0, v * 1.6 - 0.55); px[k + 2] = 255 * Math.max(0.06, Math.sin(v * Math.PI) * 0.5); } }
const X = (bt) => (bt * spb * SR * SW) / N; const svg = Buffer.from(`<svg width="${SW}" height="${SH}">${t.scenes.map((s, i) => `<line x1="${X(st[i])}" x2="${X(st[i])}" y1="0" y2="${SH}" stroke="#fff" opacity=".6"/><text x="${X(st[i]) + 5}" y="15" fill="#fff" font-size="13" font-family="Consolas">${s.id}</text>`).join('')}</svg>`);
await sharp(px, {raw: {width: SW, height: SH, channels: 3}}).composite([{input: svg}]).png().toFile(path.join(O, 'spectrogram.png'));
const fail = R.filter((x) => x[0] === 'FAIL').length; fs.writeFileSync(path.join(O, 'listen.json'), JSON.stringify({id, lufs, peakDb: dB(peak), clip, corr, bands: pct, sync: {ok, n}, scenes: per, issues: R}, null, 1));
console.log(`[listen] ${id} · ${(N / SR).toFixed(2)}초 · ${lufs.toFixed(1)} LUFS · 피크 ${dB(peak).toFixed(1)}dBFS · 클리핑 ${clip} · 좌우상관 ${corr.toFixed(2)} · 타격음 싱크 ${ok}/${n} (무작위 대조군 ${(chance * 100).toFixed(0)}%)`);
console.log('  대역(%):', Object.entries(pct).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')); console.log('  장면 음량:', per.map((p) => `${p.id} ${p.db.toFixed(1)}`).join(' · '));
R.forEach((x) => console.log(`  ${x[0]} ${x[1]} — ${x[2]}`)); console.log('  ' + path.join(O, 'spectrogram.png')); process.exit(fail ? 1 : 0);
