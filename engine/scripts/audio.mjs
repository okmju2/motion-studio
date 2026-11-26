// 음악·효과음 합성: timeline.json의 music/sfx를 읽어 public/projects/<id>/mix.wav 를 만든다. 저작권 문제 없는 순수 합성음.
// music.style: pulse | cinematic | minimal   music.file을 주면 그 wav(44.1k/16bit)를 배경으로 쓰고 효과음만 얹는다.
import fs from 'node:fs'; import path from 'node:path';
import {ROOT, pid, timeline, starts, total, outDir, loudness} from './lib.mjs';
const id = pid(); const t = timeline(id); const SR = 44100; const spb = 60 / t.bpm; const st = starts(t);
const LEN = Math.ceil(total(t) * spb * SR) + SR * 0; const TAU = Math.PI * 2;
const bus = () => [new Float32Array(LEN), new Float32Array(LEN)];
const mus = bus(), fx = bus(), send = bus(), kickEnv = new Float32Array(LEN).fill(1);
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const put = (b, i, v, pan = 0, rev = 0) => { if (i < 0 || i >= LEN) return; const l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); b[0][i] += v * l; b[1][i] += v * r; if (rev) { send[0][i] += v * l * rev; send[1][i] += v * r * rev; } };
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
// 상태변수 필터
const svf = () => { let lo = 0, bd = 0; return (x, fc, q = 0.7) => { const f = 2 * Math.sin(Math.PI * Math.min(fc, 9000) / SR); lo += f * bd; const hi = x - lo - q * bd; bd += f * hi; return {lo, bd, hi}; }; };
const gen = (b, at, dur, fn, {pan = 0, rev = 0, gain = 1} = {}) => { const s0 = Math.round(at * SR), n = Math.round(dur * SR); for (let i = 0; i < n; i++) { const s = i / SR; put(b, s0 + i, fn(s, s / dur, i) * gain, typeof pan === 'function' ? pan(s / dur) : pan, rev); } };
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5));
// ── 악기
const kick = (at, g = 1) => { let ph = 0; gen(mus, at, 0.34, (s) => { ph += (44 + 120 * Math.exp(-s * 38)) / SR; return Math.tanh(Math.sin(TAU * ph) * 1.6) * Math.exp(-s * 9) + rnd() * Math.exp(-s * 420) * 0.25; }, {gain: 0.62 * g}); const s0 = Math.round(at * SR); for (let i = 0; i < 0.24 * SR && s0 + i < LEN; i++) if (s0 + i >= 0) kickEnv[s0 + i] = Math.min(kickEnv[s0 + i], 0.35 + 0.65 * (i / (0.24 * SR)) ** 1.4); };
const clap = (at, g = 1) => { const f = svf(); gen(mus, at, 0.22, (s) => { const e = Math.exp(-s * 26) + (s < 0.03 ? Math.exp(-((s % 0.01) * 320)) * 0.7 : 0); return f(rnd(), 1750, 0.55).bd * e; }, {gain: 0.3 * g, rev: 0.25}); };
const hat = (at, g = 1, open = false, pan = 0.15) => { const f = svf(); gen(mus, at, open ? 0.16 : 0.05, (s) => f(rnd(), 8200, 0.8).hi * Math.exp(-s * (open ? 24 : 85)), {gain: 0.1 * g, pan}); };
const pluck = (at, m, g = 1, pan = 0, br = 1) => { const f = svf(); const fr = mtof(m); gen(mus, at, 0.65, (s) => { const x = saw(fr * s) * 0.5 + saw(fr * 1.006 * s) * 0.5 + Math.sin(TAU * fr * s) * 0.4; return f(x, 300 + 3600 * br * Math.exp(-s * 11), 0.55).lo * Math.exp(-s * 6.5); }, {gain: 0.17 * g, pan, rev: 0.4}); };
const bass = (at, m, dur, g = 1) => { const f = svf(); const fr = mtof(m); gen(mus, at, dur, (s, k) => { const e = Math.min(1, s * 120) * Math.min(1, (1 - k) * 14); return f(saw(fr * s) * 0.45 + Math.sin(TAU * fr * s) * 0.85, 240 + 520 * Math.exp(-s * 8), 0.6).lo * e; }, {gain: 0.34 * g}); };
const pad = (at, notes, dur, g = 1, br = 0.5) => notes.forEach((m, j) => [-1, 1].forEach((side) => { const f = svf(); const fr = mtof(m) * (1 + side * 0.0028); const ph = Math.abs(rnd()); gen(mus, at, dur + 0.35, (s, k) => { const e = Math.min(1, s / 0.55) * Math.min(1, (1 - k) * 5); return f(saw(fr * s + ph), 420 + 1500 * br + 260 * Math.sin(TAU * 0.13 * s + j), 0.7).lo * e; }, {gain: 0.052 * g, pan: side * 0.65, rev: 0.45}); }));
const bell = (at, m, g = 1, pan = 0) => { const fr = mtof(m); gen(mus, at, 1.6, (s) => (Math.sin(TAU * fr * s + 1.8 * Math.exp(-s * 5) * Math.sin(TAU * fr * 3.01 * s)) * Math.exp(-s * 3.2)), {gain: 0.1 * g, pan, rev: 0.6}); };
// ── 효과음
const SFX = {
  impact: (at, g, p) => { let ph = 0; gen(fx, at, 1.5, (s) => { ph += (34 + 70 * Math.exp(-s * 9)) / SR; return Math.tanh(Math.sin(TAU * ph) * 2) * Math.exp(-s * 3.2); }, {gain: 0.55 * g, pan: p}); const f = svf(); gen(fx, at, 0.9, (s) => f(rnd(), 900 + 2600 * Math.exp(-s * 12), 0.8).lo * Math.exp(-s * 8), {gain: 0.4 * g, pan: p, rev: 0.6}); },
  whoosh: (at, g, p) => { const f = svf(); gen(fx, at - 0.22, 0.6, (s, k) => { const e = Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 2.2; return f(rnd(), 350 + 4200 * Math.sin(Math.PI * k) ** 1.5, 0.45).bd * e; }, {gain: 0.4 * g, pan: (k) => Math.max(-0.8, Math.min(0.8, p + (k - 0.5) * 1.3)), rev: 0.25}); },
  swish: (at, g, p) => { const f = svf(); gen(fx, at - 0.05, 0.22, (s, k) => f(rnd(), 2200 + 4200 * k, 0.5).bd * Math.sin(Math.PI * k) ** 2, {gain: 0.28 * g, pan: p, rev: 0.15}); },
  riser: (at, g, p) => { const f = svf(); const D = 2 * spb; gen(fx, at - D, D, (s, k) => f(rnd(), 300 + 6500 * k ** 2, 0.4).bd * k ** 2.4 + Math.sin(TAU * (180 * s + 170 * k * s)) * k ** 3 * 0.14, {gain: 0.34 * g, pan: p, rev: 0.3}); },
  tick: (at, g, p) => { gen(fx, at, 0.05, (s) => Math.sin(TAU * 2400 * s) * Math.exp(-s * 130) + rnd() * Math.exp(-s * 500) * 0.4, {gain: 0.2 * g, pan: p, rev: 0.1}); },
  pop: (at, g, p) => { let ph = 0; gen(fx, at, 0.14, (s) => { ph += (330 + 720 * Math.min(1, s * 18)) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 34); }, {gain: 0.34 * g, pan: p, rev: 0.15}); },
  shimmer: (at, g, p) => [0, 4, 7, 12, 16].forEach((x, i) => { const fr = mtof(84 + x); gen(fx, at + i * 0.05, 1.3, (s) => Math.sin(TAU * fr * s) * Math.exp(-s * 3.6) * Math.min(1, s * 200), {gain: 0.05 * g, pan: p + (i - 2) * 0.22, rev: 0.8}); }),
  glitch: (at, g, p) => { for (let k = 0; k < 7; k++) { const fr = 200 + Math.abs(rnd()) * 2600; gen(fx, at + k * 0.034, 0.024, (s) => Math.sign(Math.sin(TAU * fr * s)), {gain: 0.09 * g, pan: p + rnd() * 0.5}); } },
  thud: (at, g, p) => { let ph = 0; gen(fx, at, 0.28, (s) => { ph += (58 + 90 * Math.exp(-s * 40)) / SR; return Math.sin(TAU * ph) * Math.exp(-s * 15); }, {gain: 0.5 * g, pan: p}); },
  reverse: (at, g, p) => { const f = svf(); const D = spb; gen(fx, at - D, D, (s, k) => f(rnd(), 1200 + 2000 * k, 0.6).bd * Math.exp((k - 1) * 5), {gain: 0.36 * g, pan: p, rev: 0.4}); },
};
// ── 편곡
const m = t.music; const beatTotal = total(t);
if (m && !m.file) {
  const ROOTS = {C: 48, 'C#': 49, D: 50, 'D#': 51, E: 52, F: 53, 'F#': 54, G: 43, 'G#': 44, A: 45, 'A#': 46, B: 47};
  const SC = {minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11]}[m.mode] ?? [0, 2, 3, 5, 7, 8, 10];
  const r0 = ROOTS[m.root] ?? 45; const deg = (d) => r0 + SC[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const en = (b) => { let i = t.scenes.length - 1; while (i > 0 && st[i] > b + 1e-6) i--; return t.scenes[i].energy ?? 0.5; };
  const arpPat = [0, 2, 4, 7, 4, 2, 7, 9];
  for (let bar = 0; bar * 4 < beatTotal; bar++) {
    const d0 = m.progression[bar % m.progression.length]; const B = bar * 4; const E = en(B); const chord = [0, 2, 4, 6].map((x) => deg(d0 + x) + 12); const dur = Math.min(4, beatTotal - B) * spb;
    pad(B * spb, chord.slice(0, E > 0.5 ? 4 : 3), dur, m.style === 'cinematic' ? 1.5 : 0.95, 0.2 + E * 0.8);
    if (m.style === 'cinematic') bass(B * spb, deg(d0) - 12, dur, 0.8);
    for (let q = 0; q < 16 && B + q / 4 < beatTotal; q++) {
      const b = B + q / 4; const e = en(b); const at = b * spb; const beat = q / 4;
      if (m.style === 'pulse') {
        if (e >= 0.4 && q % 4 === 0) kick(at, 0.75 + e * 0.3);
        if (e >= 0.6 && (q === 4 || q === 12)) clap(at, 0.6 + e * 0.5);
        if (e >= 0.5 && q % 4 === 2) hat(at, 0.7 + e * 0.6, e > 0.7);
        if (e >= 0.75 && q % 2 === 1) hat(at, 0.45, false, -0.2);
        if (e >= 0.4 && [0, 3, 6, 10, 14].includes(q)) bass(at, deg(d0) - 12, spb * 0.42, 0.75 + e * 0.35);
        if (e >= 0.25 && (e > 0.6 || q % 2 === 0)) pluck(at, deg(d0 + arpPat[(q + bar * 3) % 8]) + 24, (0.45 + e * 0.6) * (q % 4 === 0 ? 1 : 0.72), Math.sin(q * 1.9) * 0.45, 0.35 + e * 0.75);
      } else if (m.style === 'minimal') {
        if (e >= 0.55 && beat % 2 === 0) kick(at, 0.6);
        if (e >= 0.5 && q % 4 === 2) hat(at, 0.5);
        if ([0, 6, 10].includes(q)) pluck(at, deg(d0 + arpPat[(q + bar) % 8]) + 24, 0.5 + e * 0.5, Math.sin(q) * 0.4, 0.4 + e * 0.4);
        if (q === 0 || (q === 8 && e > 0.5)) bell(at, deg(d0 + 4) + 24, 0.8, -0.2);
      } else {
        if (e >= 0.55 && (q === 0 || q === 10)) kick(at, 1.1);
        if (e >= 0.8 && q % 4 === 0) kick(at, 0.8);
        if (q === 0) bell(at, deg(d0 + 4) + 24, 0.9, 0.2);
        if (e >= 0.5 && q % 2 === 0) pluck(at, deg(d0 + arpPat[q / 2 % 8]) + 12, 0.5 + e * 0.4, Math.sin(q) * 0.5, 0.25 + e * 0.5);
      }
    }
  }
  for (let i = 0; i < LEN; i++) { const k = m.style === 'pulse' ? 0.3 + 0.7 * kickEnv[i] : 0.65 + 0.35 * kickEnv[i]; mus[0][i] *= k; mus[1][i] *= k; }
}
if (m?.file) { const wav = fs.readFileSync(path.join(ROOT, 'public/projects', id, m.file)); let off = 12; let ch = 2; while (off < wav.length) { const tag = wav.toString('ascii', off, off + 4), sz = wav.readUInt32LE(off + 4); if (tag === 'fmt ') { ch = wav.readUInt16LE(off + 10); if (wav.readUInt32LE(off + 12) !== SR || wav.readUInt16LE(off + 22) !== 16) throw new Error('music.file은 44.1kHz 16bit wav여야 합니다'); } if (tag === 'data') { const n = Math.min(LEN, Math.floor(sz / 2 / ch)); for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) mus[c][i] += wav.readInt16LE(off + 8 + (i * ch + Math.min(c, ch - 1)) * 2) / 32768; break; } off += 8 + sz + (sz & 1); } }
// 정적: music.mutes [[시작비트, 끝비트], …] 구간에서 음악과 그 잔향 입력만 20ms 경사로 끈다(효과음은 그대로)
for (const [a, z] of m?.mutes ?? []) { const ramp = 0.02 * SR; for (let i = Math.max(0, Math.round(a * spb * SR - ramp)); i < Math.min(LEN, Math.round(z * spb * SR + ramp)); i++) { const g = 1 - Math.max(0, Math.min(1, (i - a * spb * SR) / ramp + 1, (z * spb * SR - i) / ramp + 1)); for (const b of [mus, send]) { b[0][i] *= g; b[1][i] *= g; } } }
// 효과음별 원본(마스터 전)을 남긴다. listen이 MP4에서 각 소리가 어느 시각에 나는지 교차상관으로 찾는 기준이다
const WIN = Math.round(0.12 * SR); const tpl = [];
let n = 0; for (const x of t.sfx ?? []) { const i = t.scenes.findIndex((s) => s.id === x.scene); if (i < 0 || !SFX[x.type]) { console.error(`알 수 없는 sfx: ${x.scene}/${x.type} (가능: ${Object.keys(SFX).join(', ')})`); process.exit(1); } const at = (st[i] + x.beat) * spb, s0 = Math.round(at * SR); const b0 = [0, 1].map((c) => fx[c].slice(Math.max(0, s0), s0 + WIN)); SFX[x.type](at, x.gain ?? 1, x.pan ?? 0); const w = new Float32Array(WIN); for (let k = 0; k < b0[0].length; k++) w[k] = (fx[0][s0 + k] - b0[0][k] + fx[1][s0 + k] - b0[1][k]) / 2; tpl.push({key: `${x.scene}@${x.beat} ${x.type}`, type: x.type, time: at, s0, w}); n++; }
// ── 리버브 (Schroeder)
for (let c = 0; c < 2; c++) {
  const inp = send[c], out = new Float32Array(LEN);
  for (const [dl, fb] of [[1557, 0.8], [1617, 0.79], [1491, 0.81], [1422, 0.82], [1277, 0.83], [1356, 0.8]]) { const L = dl + c * 23, buf = new Float32Array(L); let p = 0, lp = 0; for (let i = 0; i < LEN; i++) { const y = buf[p]; lp = y * 0.72 + lp * 0.28; buf[p] = inp[i] + lp * fb; out[i] += y / 6; p = p + 1 === L ? 0 : p + 1; } }
  for (const L of [225, 556, 441]) { const buf = new Float32Array(L + c * 7); let p = 0; for (let i = 0; i < LEN; i++) { const b = buf[p], y = -out[i] * 0.5 + b; buf[p] = out[i] + b * 0.5; out[i] = y; p = p + 1 === buf.length ? 0 : p + 1; } }
  send[c] = out;
}
// ── 믹스·마스터
const mg = (m?.gain ?? 1) * (t.narration ? 0.4 : 1); const L = new Float32Array(LEN), Rr = new Float32Array(LEN); const outs = [L, Rr]; let peak = 0;
for (let c = 0; c < 2; c++) { let hp = 0, px = 0; for (let i = 0; i < LEN; i++) { let v = mus[c][i] * mg + fx[c][i] + send[c][i] * 0.55; hp = 0.9965 * (hp + v - px); px = v; v = Math.tanh(hp * 1.35); const fi = Math.min(1, i / (SR * 0.003)), fo = Math.min(1, (LEN - i) / (SR * 0.7)); outs[c][i] = v * fi * fo ** 1.5; peak = Math.max(peak, Math.abs(outs[c][i])); } }
// 기본은 피크 0.89(-1dBFS) 정규화. timeline의 lufs(목표 음량)가 있으면 그보다 커지지 않게 낮춘다
let gain = peak ? 0.89 / peak : 1; const full = loudness(L, Rr) + 20 * Math.log10(gain); if (typeof t.lufs === 'number' && full > t.lufs) gain *= 10 ** ((t.lufs - full) / 20);
let hot = 0; for (let i = 0; i < LEN; i++) for (let c = 0; c < 2; c++) if (Math.abs(outs[c][i]) > 0.9) hot++; const buf = Buffer.alloc(44 + LEN * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + LEN * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(LEN * 4, 40);
let rms = 0, clip = 0, top = 0; for (let i = 0; i < LEN; i++) for (let c = 0; c < 2; c++) { const v = outs[c][i] * gain; rms += v * v; top = Math.max(top, Math.abs(v)); if (Math.abs(v) > 0.985) clip++; buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + (i * 2 + c) * 2); }
const dir = path.join(ROOT, 'public/projects', id); fs.mkdirSync(dir, {recursive: true}); fs.writeFileSync(path.join(dir, 'mix.wav'), buf);
const db = 10 * Math.log10(rms / (LEN * 2) + 1e-12);
console.log(`[audio] mix.wav ${(LEN / SR).toFixed(1)}초 · RMS ${db.toFixed(1)}dB · ${(loudness(L, Rr) + 20 * Math.log10(gain)).toFixed(1)} LUFS · 샘플 피크 ${(20 * Math.log10(top)).toFixed(1)}dBFS · 클리핑 ${clip} · 마스터 포화(tanh 0.9 초과) ${((100 * hot) / (LEN * 2)).toFixed(2)}% · 효과음 ${n}개`);
const od = outDir(id); const bg = tpl.map(({s0, w}) => { const b = new Float32Array(WIN); for (let k = 0; k < WIN && s0 + k < LEN; k++) b[k] = ((mus[0][s0 + k] + mus[1][s0 + k]) * mg + fx[0][s0 + k] + fx[1][s0 + k]) / 2 - w[k]; return b; });
const f32 = Buffer.concat([...tpl.map((x) => x.w), ...bg].map((a) => Buffer.from(a.buffer))); fs.writeFileSync(path.join(od, 'sfx-stems.f32'), f32); fs.writeFileSync(path.join(od, 'sfx-stems.json'), JSON.stringify({win: WIN, sr: SR, sfx: tpl.map(({key, type, time, s0}) => ({key, type, time, s0}))}));
if (db > -11 || db < -26) console.log('  WARN 음량이 권장 범위(-26~-11dB RMS)를 벗어남: music.gain / sfx gain 조정');
