// 완성 mp4의 소리를 되풀어 측정한다: 음량·장면별 레벨·무음·클리핑·스테레오·대역 균형·효과음 싱크 + 스펙트로그램
// 사용: node scripts/listen.mjs <id>   (귀로 듣는 것을 대신하지는 못한다. 측정값만 낸다)
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import {spawnSync} from 'node:child_process';
import {ROOT, pid, timeline, outDir, deliverDir, starts, total, mediaBinaries, loudness} from './lib.mjs';
const id = pid(); const t = timeline(id); const O = outDir(id); const st = starts(t); const spb = 60 / t.bpm; const R = []; const add = (l, r, m) => R.push([l, r, m]);
const mp4 = path.join(deliverDir(id), `${id}.mp4`); if (!fs.existsSync(mp4)) { console.error('먼저 render가 필요합니다'); process.exit(2); }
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
const lufs = loudness(L, Rr);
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
// 싱크 (1) 전체 오프셋: 렌더에 넣은 mix.wav와 MP4 소리를 맞대어 소리 전체가 화면보다 앞서거나 늦는지 잰다
// (2) 효과음별: MP4 = a·배경(음악+다른 효과음) + b·이 효과음(d만큼 이동) 모형으로 맞춘다. 예정 시각 ±10ms 안의 설명량이 전체 최댓값의 90% 이상이면 통과. 배경 항이 음악의 킥을 설명하므로 비슷한 저음 효과음이 킥에 끌려가지 않는다
// 대조군: 같은 자리에 종류가 다른 효과음 파형을 넣어 같은 검사를 한다(틀린 소리가 통과하는 비율). 들림은 원본 대 배경의 첫 60ms 대역별 최대 비. 화면과의 일치는 재지 않는다: 예정 시각이 맞는지는 프레임으로 확인한다
const HIT = ['impact', 'tick', 'pop', 'thud', 'glitch']; let ok = 0, n = 0, rp = 0, RN = 0; const miss = [], masked = [];
const pre = (x) => { const y = new Float32Array(x.length); for (let i = 1; i < x.length; i++) y[i] = x[i] - 0.98 * x[i - 1]; return y; }; const XP = pre(M);
let shift = 0, shiftMs = null, coh = null; const mixF = path.join(ROOT, 'public/projects', id, 'mix.wav');
if (t.music !== null && fs.existsSync(mixF)) {
  const mb = fs.readFileSync(mixF); const mn = Math.floor((mb.length - 44) / 4); const Y = new Float32Array(mn); for (let i = 0; i < mn; i++) Y[i] = (mb.readInt16LE(44 + i * 4) + mb.readInt16LE(46 + i * 4)) / 65536;
  const D = 4; const dec = (q) => { const m = Math.floor(q.length / D), y = new Float32Array(m); for (let i = 0; i < m; i++) { let v = 0; for (let k = 0; k < D; k++) v += q[i * D + k]; y[i] = v / D; } return y; };
  const A = pre(dec(M)), C = pre(dec(Y)), LG = Math.round((0.1 * SR) / D), WW = Math.round((1.5 * SR) / D), sc = new Float64Array(2 * LG + 1); const len = Math.min(A.length, C.length);
  const spots = [0.2, 0.45, 0.7].map((f) => Math.floor(len * f)).filter((s0) => s0 > LG && s0 + WW + LG < len);
  for (const s0 of spots) for (let d = -LG; d <= LG; d++) { let q = 0; for (let k = 0; k < WW; k++) q += A[s0 + d + k] * C[s0 + k]; sc[d + LG] += q; }
  let bd = 0; for (let d = -LG; d <= LG; d++) if (sc[d + LG] > sc[bd + LG]) bd = d;
  const Yp = pre(Y); let best = -1e18; const s1 = spots[1] * D, W1 = SR; for (let d = bd * D - D; d <= bd * D + D; d++) { let q = 0; for (let k = 0; k < W1; k++) q += (XP[s1 + d + k] ?? 0) * Yp[s1 + k]; if (q > best) { best = q; shift = d; } }
  let xx = 0, yy = 0; for (let k = 0; k < W1; k++) { xx += (XP[s1 + shift + k] ?? 0) ** 2; yy += Yp[s1 + k] ** 2; } coh = best / Math.sqrt(xx * yy + 1e-12); shiftMs = (shift / SR) * 1000;
  if (Math.abs(shiftMs) > 20) add('FAIL', 'av-offset', `MP4 소리 전체가 mix.wav보다 ${Math.abs(shiftMs).toFixed(1)}ms ${shiftMs > 0 ? '늦다' : '이르다'}`);
  if (coh < 0.6) add('WARN', 'mix-mismatch', `MP4 소리가 현재 mix.wav와 많이 다르다(상관 ${coh.toFixed(2)}): audio 뒤 다시 render했는지 확인`);
}
const sj = path.join(O, 'sfx-stems.json'), tj = path.join(ROOT, 'src/projects', id, 'timeline.json');
if ((t.sfx ?? []).some((x) => HIT.includes(x.type))) {
  if (!fs.existsSync(sj)) { console.error('중단: sfx-stems.json이 없습니다 → node scripts/audio.mjs ' + id + ' 후 다시 render'); process.exit(1); }
  const J = JSON.parse(fs.readFileSync(sj, 'utf8')); const keys = (t.sfx ?? []).map((x) => x.scene + '@' + x.beat + ' ' + x.type).join('|');
  if (J.sfx.map((x) => x.key).join('|') !== keys) { console.error('중단: timeline의 sfx가 마지막 audio 이후 바뀌었습니다 → audio·render를 다시 실행하세요'); process.exit(1); }
  if (fs.statSync(mp4).mtimeMs < fs.statSync(tj).mtimeMs) add('FAIL', 'stale', 'MP4가 timeline.json보다 오래됐다: 다시 render');
  const fb = fs.readFileSync(path.join(O, 'sfx-stems.f32')); const S = new Float32Array(fb.buffer.slice(fb.byteOffset, fb.byteOffset + fb.length)); const Wn = J.win, cnt = J.sfx.length;
  const bandDb = (w, b) => { const sp = (x) => { const re = new Float64Array(8192), im = new Float64Array(8192); for (let i = 0; i < Math.min(Wn, 0.06 * SR); i++) re[i] = x[i]; fft(re, im); return re.map((v, i) => v * v + im[i] * im[i]); }; const p = sp(w), q = sp(b); let pk = 0; const bands = []; for (let f = 60; f < 12000; f *= 1.414) { let x = 0, y = 0; for (let i = Math.round((f * 8192) / SR); i < Math.round((f * 1.414 * 8192) / SR); i++) { x += p[i]; y += q[i]; } bands.push([x, y]); pk = Math.max(pk, x); } return Math.max(...bands.filter((v) => v[0] > pk * 0.1).map((v) => 10 * Math.log10((v[0] + 1e-9) / (v[1] + 1e-9)))); };
  const FW = Math.min(Wn, Math.round(0.06 * SR)), Lag = Math.round(0.12 * SR);
  // y ≈ a·B + b·w(k−d): 두 항 최소제곱에서 w가 더 설명하는 에너지 비율(rel)이 가장 큰 d
  const fit = (y, B, w, lag) => {
    let Sbb = 0, Sby = 0, Syy = 0; for (let k = 0; k < FW; k++) { Sbb += B[k] * B[k]; Sby += B[k] * y[k]; Syy += y[k] * y[k]; } const e1 = Sbb ? (Sby * Sby) / Sbb : 0;
    const at = (d) => { let Sww = 0, Swy = 0, Swb = 0; for (let k = Math.max(0, d); k < Math.min(FW, FW + d); k++) { const v = w[k - d]; Sww += v * v; Swy += v * y[k]; Swb += v * B[k]; } const den = Sbb * Sww - Swb * Swb; if (!(den > 1e-9 * Math.max(1e-12, Sbb * Sww))) return Sww ? (Swy * Swy) / Sww / (Syy + 1e-12) - (Sbb ? 0 : 0) : -1; return ((Sww * Sby * Sby - 2 * Swb * Sby * Swy + Sbb * Swy * Swy) / den - e1) / (Syy + 1e-12); };
    let bd = 0, bv = -2; for (let d = -lag; d <= lag; d += 8) { const v = at(d); if (v > bv) { bv = v; bd = d; } } for (let d = bd - 8; d <= bd + 8; d++) { const v = at(d); if (v > bv) { bv = v; bd = d; } }
    // 예정 시각 ±10ms 안의 최댓값. 순음에 가까운 소리(tick)는 주기 배수만큼 밀어도 거의 똑같이 맞으므로 전체 최댓값과 90% 이내면 예정 시각과 모순되지 않는 것으로 본다
    const R10 = Math.round(0.01 * SR); let nd = 0, nv = -2; for (let d = -R10; d <= R10; d++) { const v = at(d); if (v > nv) { nv = v; nd = d; } }
    return {ms: (bd / SR) * 1000, rel: bv, nearMs: (nd / SR) * 1000, near: nv};
  };
  // 설명량 1% 이상: showcase·apple-eye에서 틀린 파형 대조군이 2% 기준일 때와 같고(4%·9%) 큰 음악 속 tick도 통과한다
  const MIN = 0.01; const pass = (r) => r.near > MIN && r.near >= r.rel * 0.9; const tpl = (i) => S.slice(i * Wn, i * Wn + Wn);
  J.sfx.forEach((x, i) => {
    if (!HIT.includes(x.type) || x.s0 + shift + Wn > N || x.s0 + shift < 0) return; n++;
    const y = M.slice(x.s0 + shift, x.s0 + shift + Wn), B = S.slice((cnt + i) * Wn, (cnt + i) * Wn + Wn); // 원파형 그대로: 저음 효과음(thud)도 남는다
    const gap = Math.min(...J.sfx.filter((q, j) => j !== i && q.type === x.type).map((q) => Math.abs(q.s0 - x.s0)), 1e9); const lag = Math.max(Math.round(0.02 * SR), Math.min(Lag, Math.floor(gap * 0.45)));
    const r0 = fit(y, B, tpl(i), lag); if (pass(r0)) ok++; else miss.push(`${x.key}(최적 ${r0.ms.toFixed(0)}ms ${(r0.rel * 100).toFixed(1)}% · ±10ms 안 ${(r0.near * 100).toFixed(1)}%)`);
    const db = bandDb(S.slice(i * Wn, i * Wn + Wn), S.slice((cnt + i) * Wn, (cnt + i) * Wn + Wn)); if (db < 0) masked.push(`${x.key}(${db.toFixed(1)}dB)`);
    const others = J.sfx.map((q, j) => j).filter((j) => J.sfx[j].type !== x.type); for (let m = 0; m < Math.min(3, others.length); m++) { const j = others[(i * 7 + m * 5) % others.length]; RN++; if (pass(fit(y, B, tpl(j), lag))) rp++; }
  });
}
const chance = RN ? rp / RN : 0;
if (n && ok / n < 0.75) add('FAIL', 'sync', `타격음 ${n}개 중 ${ok}개만 예정 시각 ±10ms에서 확인`);
if (miss.length) add('WARN', 'sync-miss', `예정 시각에서 확인 못 함(어긋났거나 묻힘): ${miss.slice(0, 8).join(', ')}`);
if (masked.length) add('WARN', 'masked', `모든 주요 대역에서 배경보다 작은 타격음: ${masked.slice(0, 8).join(', ')}`);
if (chance > 0.3) add('WARN', 'weak-control', `틀린 효과음 파형의 통과율 ${(chance * 100).toFixed(0)}%: 싱크 수치를 증거로 쓰기 어렵다`);
const per = t.scenes.map((s, i) => ({id: s.id, e: s.energy ?? 0.5, db: dB(rms(M, Math.round(st[i] * spb * SR), Math.min(N, Math.round((st[i] + s.beats) * spb * SR))))}));
const hi = per.reduce((a, c) => (c.e > a.e ? c : a)), loud = Math.max(...per.map((p) => p.db)); if (hi.db < loud - 2.5) add('WARN', 'climax', `절정 장면 ${hi.id}(${hi.db.toFixed(1)}dB)이 가장 큰 장면보다 ${(loud - hi.db).toFixed(1)}dB 작다`);
// 스펙트로그램
const SW = 1600, SH = 420, px = Buffer.alloc(SW * SH * 3); for (let x = 0; x < SW; x++) { const m = spec[Math.min(T - 1, Math.floor((x / SW) * T))]; for (let y = 0; y < SH; y++) { const f = 30 * (16000 / 30) ** (1 - y / SH); const v = Math.max(0, Math.min(1, (20 * Math.log10(m[Math.min(F / 2 - 1, Math.round((f * F) / SR))] + 1e-6) + 34) / 78)); const k = (y * SW + x) * 3; px[k] = 255 * Math.min(1, v * 1.7); px[k + 1] = 255 * Math.max(0, v * 1.6 - 0.55); px[k + 2] = 255 * Math.max(0.06, Math.sin(v * Math.PI) * 0.5); } }
const X = (bt) => (bt * spb * SR * SW) / N; const svg = Buffer.from(`<svg width="${SW}" height="${SH}">${t.scenes.map((s, i) => `<line x1="${X(st[i])}" x2="${X(st[i])}" y1="0" y2="${SH}" stroke="#fff" opacity=".6"/><text x="${X(st[i]) + 5}" y="15" fill="#fff" font-size="13" font-family="Consolas">${s.id}</text>`).join('')}</svg>`);
await sharp(px, {raw: {width: SW, height: SH, channels: 3}}).composite([{input: svg}]).png().toFile(path.join(O, 'spectrogram.png'));
const fail = R.filter((x) => x[0] === 'FAIL').length; fs.writeFileSync(path.join(O, 'listen.json'), JSON.stringify({id, lufs, peakDb: dB(peak), clip, corr, bands: pct, sync: {ok, n, chance, control: RN, shiftMs, coherence: coh, miss, masked}, scenes: per, issues: R}, null, 1));
console.log(`[listen] ${id} · ${(N / SR).toFixed(2)}초 · ${lufs.toFixed(1)} LUFS · 피크 ${dB(peak).toFixed(1)}dBFS · 클리핑 ${clip} · 좌우상관 ${corr.toFixed(2)} · 전체 오프셋 ${shiftMs === null ? '-' : shiftMs.toFixed(1) + 'ms'} · 타격음 싱크 ${ok}/${n} (틀린 파형 대조군 ${(chance * 100).toFixed(0)}%)`);
console.log('  대역(%):', Object.entries(pct).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')); console.log('  장면 음량:', per.map((p) => `${p.id} ${p.db.toFixed(1)}`).join(' · '));
R.forEach((x) => console.log(`  ${x[0]} ${x[1]} — ${x[2]}`)); console.log('  ' + path.join(O, 'spectrogram.png')); process.exit(fail ? 1 : 0);
