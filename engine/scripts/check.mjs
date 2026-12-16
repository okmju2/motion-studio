// 정적 검사: 렌더 전에 코드와 타임라인의 결함을 잡는다. 사용: node scripts/check.mjs <id>
import fs from 'node:fs'; import path from 'node:path'; import {spawnSync} from 'node:child_process';
import {ROOT, pid, timeline, outDir, trBeats, total, clipIssues} from './lib.mjs';
const id = pid(); const t = timeline(id); const dir = path.join(ROOT, 'src/projects', id);
const R = []; const add = (level, rule, msg, where = '') => R.push({level, rule, msg, where});
// 제작 프롬프트(Phase 0): 기획 전에 요청을 목표·조건·톤·위험·성공 조건으로 바꾼 문서. workflow/production-prompt.md
{ const pp = path.join(ROOT, '..', 'artifacts', id, '00-prompt.md');
  if (!fs.existsSync(pp)) add('WARN', 'no-prompt', 'artifacts/<id>/00-prompt.md(제작 프롬프트)가 없다. workflow/production-prompt.md 형식으로 먼저 쓴다');
  else { const txt = fs.readFileSync(pp, 'utf8'); const miss = ['## 한 줄 목표', '## 톤', '## 이번 영상의 위험', '## 성공 조건'].filter((h) => !txt.includes(h));
    if (miss.length) add('WARN', 'prompt-incomplete', `제작 프롬프트에 ${miss.join(', ')} 절이 없다`); } }
// 초기 화면 검수(Phase 2.5): 전체 장면을 만들기 전에 대표 화면 3장과 핵심 동작 러프를 비평받은 기록
{ const ep = path.join(ROOT, '..', 'artifacts', id, '02-early-check.md'); const ok = fs.existsSync(ep) && /판정\**\s*[::]\s*\**\s*통과/.test(fs.readFileSync(ep, 'utf8'));
  if (!ok) add('WARN', 'no-early-check', fs.existsSync(ep) ? '02-early-check.md에 "판정: 통과"가 없다. 지적을 고치고 다시 본다' : 'artifacts/<id>/02-early-check.md(초기 화면 검수)가 없다. verify --frames 세 장과 --strip 하나를 전체 구현 전에 비평받는다'); }
const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const RULES = [
  ['FAIL', 'deterministic', /Math\.random|Date\.now|new Date\(|setTimeout|setInterval|requestAnimationFrame/, '프레임마다 값이 달라져 깜빡인다. remotion의 random(seed)·useBeat를 쓴다'],
  ['FAIL', 'no-css-anim', /@keyframes|\btransition\s*:\s*['"`]|\banimation\s*:\s*['"`]/, 'CSS 애니메이션은 렌더에 반영되지 않는다. useAnim/useTrack을 쓴다'],
  ['FAIL', 'color-token', /#[0-9a-fA-F]{3,8}\b(?![^<]*<\/)|\brgba?\(|\bhsla?\(/, '장면 파일에 색을 직접 쓰지 않는다. theme.ts 토큰을 쓴다'],
  ['FAIL', 'font-literal', /fontFamily\s*:/, '글꼴은 T의 font 속성으로만 고른다'],
  ['FAIL', 'emoji', /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, '이모지를 그래픽으로 쓰지 않는다. SVG(Draw)로 그린다'],
  ['WARN', 'linear', /\be=["']linear["']|,\s*['"]linear['"]\s*\)/, '등장·이동에 linear는 기계적이다. 회전·흐름에만 허용'],
  ['WARN', 'px-literal', /(width|height|top|left|right|bottom|gap|padding|margin)\s*:\s*['"]\d{2,}px['"]/, 'px 대신 u()나 비율을 쓴다'],
];
const codes = walk(dir).filter((f) => /\.tsx?$/.test(f));
for (const f of codes) {
  const isTheme = /theme\.tsx?$/.test(f);
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const [lv, rule, re, msg] of RULES) {
      if (isTheme && rule === 'color-token') continue;
      if (re.test(line)) add(lv, rule, msg, `${path.relative(dir, f)}:${i + 1}`);
    }
  });
}
// 테마 대비·금지 조합
const themeF = codes.find((f) => /theme\.tsx?$/.test(f));
if (themeF) {
  const s = fs.readFileSync(themeF, 'utf8'); const get = (k) => s.match(new RegExp(`\\b${k}\\s*:\\s*['"](#[0-9a-fA-F]{6})['"]`))?.[1];
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bg = get('bg');
  if (bg) for (const [k, min] of [['ink', 7], ['dim', 4.5], ['accent', 3]]) { const c = get(k); if (c && cr(bg, c) < min) add('FAIL', 'theme-contrast', `${k} 대비 ${cr(bg, c).toFixed(1)} < ${min}`, 'theme'); }
} else add('FAIL', 'theme-file', 'theme.ts가 없다');
// 타임라인
const sec = (b) => (b * 60) / t.bpm; const T = sec(total(t));
t.scenes.forEach((s, i) => {
  if (!s.hold?.length) add('FAIL', 'hold', `장면 ${s.id}에 hold(검수 시점)가 없다`, 'timeline.json');
  if (sec(s.beats) < 1) add('WARN', 'short-scene', `${s.id} ${sec(s.beats).toFixed(1)}초: 너무 짧다`, 'timeline.json');
  if (sec(s.beats) > 8) add('WARN', 'long-scene', `${s.id} ${sec(s.beats).toFixed(1)}초: 장면 안에서 2~3초마다 새 사건이 있어야 한다`, 'timeline.json');
  if (trBeats(s) > 2) add('WARN', 'slow-transition', `${s.id} 전환이 ${trBeats(s)}비트로 길다`, 'timeline.json');
  for (const h of s.hold ?? []) if (h > s.beats || h < trBeats(s)) add('FAIL', 'hold-range', `${s.id} hold ${h}가 전환 구간이거나 장면 밖`, 'timeline.json');
  const a = t.scenes[i - 1]?.in?.type, b = s.in?.type ?? 'cut';
  if (i > 1 && a === b && b !== 'cut') add('WARN', 'same-transition', `${t.scenes[i - 1].id}→${s.id} 같은 전환(${b}) 연속`, 'timeline.json');
});
// 사건 격자: 구도가 바뀌는 사건 사이 간격 2비트 이하, 넘는 구간은 이유 있는 쉼(rests)으로만
const GAP = 2, REASONS = ['독해', '긴장', '여운'];
const density = t.scenes.map((s, i) => {
  if (!s.events?.length) { add('WARN', 'no-events', `${s.id}에 events(사건 격자)가 없다: 비트시트의 사건을 [[비트, "동사"]]로 옮긴다`, 'timeline.json'); return null; }
  const ev = s.events.map((e) => e[0]).sort((a, b) => a - b); const rests = s.rests ?? [];
  for (const b of ev) if (b < 0 || b > s.beats) add('FAIL', 'event-range', `${s.id} 사건 ${b}비트가 장면 밖`, 'timeline.json');
  for (const [a, z, why] of rests) {
    if (!(z > a) || a < 0 || z > s.beats) add('FAIL', 'rest-range', `${s.id} 쉼 ${a}–${z} 범위 오류`, 'timeline.json');
    if (z - a > 4) add('FAIL', 'rest-long', `${s.id} 쉼 ${a}–${z}가 4비트를 넘는다: 사건을 넣거나 장면을 줄인다`, 'timeline.json');
    if (!REASONS.includes(why)) add('FAIL', 'rest-reason', `${s.id} 쉼 ${a}–${z} 이유 "${why}": ${REASONS.join('·')} 중 하나`, 'timeline.json');
    if (why === '여운' && i !== t.scenes.length - 1) add('WARN', 'rest-reason', `${s.id} '여운' 쉼은 마지막 장면에서만`, 'timeline.json');
  }
  const pts = [0, ...ev, s.beats];
  for (let k = 1; k < pts.length; k++) { const [a, z] = [pts[k - 1], pts[k]]; let free = z - a; for (const [ra, rz] of rests) free -= Math.max(0, Math.min(z, rz) - Math.max(a, ra));
    if (free > GAP + 1e-6) add('FAIL', 'event-gap', `${s.id} ${a}–${z}비트에 사건 없이 ${free.toFixed(1)}비트(쉼 제외): 구도가 바뀌는 사건을 넣거나 이유 있는 쉼으로 적는다`, 'timeline.json'); }
  const rested = rests.reduce((x, [a, z]) => x + Math.max(0, z - a), 0);
  return ev.length / Math.max(0.5, s.beats - rested);
});
const peak = Math.max(...t.scenes.map((s) => s.energy ?? 0.5)); const ci = t.scenes.findIndex((s) => (s.energy ?? 0.5) === peak);
if (density[ci] != null && density.some((d, i) => d != null && i !== ci && d > density[ci] + 1e-6)) add('WARN', 'climax-density', `절정 ${t.scenes[ci].id}의 사건 밀도(${density[ci].toFixed(2)}/비트)가 다른 장면보다 낮다`, 'timeline.json');
const after = t.scenes[ci + 1]; if (t.scenes.length > 4 && after?.events && after.events.length < 2) add('WARN', 'post-climax', `절정 다음 장면 ${after.id}의 사건이 ${after.events.length}개: 에너지가 한꺼번에 꺼진다`, 'timeline.json');
const hits = t.scenes.reduce((a, s) => a + (s.hits?.length ?? 0), 0);
if (hits > 12) add('WARN', 'many-hits', `hits 선언 ${hits}개: 튐을 덮는 용도로 쓰지 않는다`, 'timeline.json');
const fades = t.scenes.filter((s) => s.in?.type === 'fade').length;
if (fades > 1) add('WARN', 'fade-crutch', `fade 전환 ${fades}회: 의미 있는 전환으로 바꾼다`, 'timeline.json');
const E = t.scenes.map((s) => s.energy ?? 0.5);
if (t.scenes.length > 3 && Math.max(...E) - Math.min(...E) < 0.35) add('WARN', 'flat-energy', '장면 energy 차이가 작아 기승전결이 없다', 'timeline.json');
const ids = new Set(t.scenes.map((s) => s.id));
// 다음 장면의 전환이 덮는 꼬리 구간까지는 장면 안으로 본다(영상 끝은 넘지 못한다)
for (const x of t.sfx ?? []) { const s = t.scenes.find((k) => k.id === x.scene); if (!ids.has(x.scene) || x.beat < 0 || x.beat > s.beats + trBeats(t.scenes[t.scenes.indexOf(s) + 1])) add('FAIL', 'sfx-range', `sfx ${x.scene}@${x.beat} 위치 오류`, 'timeline.json'); }
for (const m of t.music?.mutes ?? []) if (!(Array.isArray(m) && m.length === 2 && m[0] >= 0 && m[1] > m[0] && m[1] <= total(t))) add('FAIL', 'mutes', `music.mutes 구간 오류: ${JSON.stringify(m)} (전역 [시작비트, 끝비트])`, 'timeline.json');
if (t.music !== null && (t.sfx ?? []).length < t.scenes.length) add('WARN', 'few-sfx', '효과음이 장면 수보다 적다: 주요 움직임과 전환에 소리를 붙인다', 'timeline.json');
for (const x of clipIssues(id, t)) add(x.level, x.rule, x.msg, 'blender/' + x.where); // 초안·오래됨·짧음
const tsc = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p', ROOT], {encoding: 'utf8'});
if (tsc.status !== 0) tsc.stdout.split('\n').filter((l) => l.includes('error')).slice(0, 20).forEach((l) => add('FAIL', 'typescript', l.trim()));
const fail = R.filter((r) => r.level === 'FAIL').length;
fs.writeFileSync(path.join(outDir(id), 'check.json'), JSON.stringify({id, seconds: T, fail, warn: R.length - fail, issues: R}, null, 1));
console.log(`[check] ${id} · ${T.toFixed(1)}초 · 장면 ${t.scenes.length} · FAIL ${fail} / WARN ${R.length - fail}`);
R.forEach((r) => console.log(`  ${r.level} ${r.rule} ${r.where} — ${r.msg}`));
process.exit(fail ? 1 : 0);
