import React, {useId} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {T, useBeat, useColor} from '../../../kit';
import {BOX, C0, CROP, FOCUS, Photo, Put, REST_PUSH, S, SIL, Stage, WIN_TOP, ZOOM, clamp, go, kf, mix, pushed, ring, toWin, type Pose, type Spec} from '../motif';
import {SEAM, WIN_RISE, seamOn, winOpen} from '../seam';

// 줄: 1 x y w h. 원본은 장면 끝까지 제자리에 남고, 값은 복제가 들고 내려간다
const ROW_Y = 452;
const CELL = [132, 296, 460, 624, 788];
const EDGE = [84, 214, 378, 542, 706, 844];
const LIT = [0.5, 1.3, 1.6, 2.72, 3.0]; // 밑줄 칸이 노랑이 되는 시각
const AX = {x: 560, y: 1132}; // 카메라 기준점 = 박스 중심
const DIM = {w: 1492, h: 902}; // 치수선 자리(박스가 1.08배로 넘칠 때도 태그에 닿지 않는다)
// 복제가 꽂히는 자리(카메라 적용 전)와 시각. off = 사라지는 구간
const TAGS = [
  {ch: 'x', cell: 1, x: BOX.cx, y: 806, t0: 1.04, t1: 1.3, off: [3.0, 3.2]},
  {ch: 'y', cell: 2, x: 215, y: 1132, t0: 1.26, t1: 1.5, off: [3.0, 3.2]},
  {ch: 'w', cell: 3, x: BOX.cx, y: DIM.w, t0: 2.5, t1: 2.72, off: [3.3, 3.6]},
  {ch: 'h', cell: 4, x: DIM.h, y: 1132, t0: 2.74, t1: 3.0, off: [3.3, 3.6]},
];
const ZEROS = [
  {id: 'M3', x: 185, y: 960, at: 5.0},
  {id: 'M4', x: 915, y: 925, at: 5.2},
  {id: 'F2', x: 185, y: 1330, at: 5.35},
  {id: 'F3', x: 915, y: 1305, at: 5.5},
];

export const Box: React.FC = () => {
  const b = useBeat();
  const f = useCurrentFrame();
  const col = useColor();
  const cutId = 'dk' + useId().replace(/[^a-zA-Z0-9]/g, '');

  // ── 사진 창: line 끝에서 시작한 상승을 이어받고, 마지막에 한 장으로 모인다
  const open = winOpen(f + SEAM.boxStartF);
  const shrink = go(b, 5.98, 1.0, 'move');
  const s = mix(1, SEAM.from.k / ZOOM, shrink);
  const lx = mix(C0.x, SEAM.from.cx, shrink) - s * C0.x;
  const ly = mix(C0.y, SEAM.from.cy, shrink) - s * C0.y;
  // 카메라: x·y에서 한 단씩 조이고, h에서 4프레임에 1.2까지 밀어 넣는다
  const cam = kf(b, [[0, 1], [1.28, 1], [1.42, 1.03, 'enter'], [1.6, 1.03], [1.74, 1.06, 'enter'], [2.5, 1.06], [3.0, 1.02, 'move'], [3.18, 1.24, 'linear'], [3.7, 1.09, 'move'], [5.9, 1.1, 'linear'], [6.6, 1, 'move']]);
  const jolt = ring(b - 1.6, 3, 8) * 10 * clamp((2 - b) / 0.12) + ring(b - 3, 2.6, 6) * 18 + ring(b - 4.04, 2.6, 6) * 8;
  // 창 윗변은 어떤 카메라·축소에서도 화면 y 734 위로 올라가지 않는다(끝에는 원래 사진 윗변)
  const clipTop = Math.max(CROP.y, S.y + (AX.y + ((WIN_TOP - ly) / s - AX.y) / cam - FOCUS.y) / ZOOM);
  /** 카메라 층 좌표 → 화면 */
  const scr = (x: number, y: number) => ({x: lx + s * (AX.x + (x - AX.x) * cam), y: ly + s * (AX.y + (y - AX.y) * cam + jolt)});

  // ── 이웃 사과: 움츠림 → 밀려남 → 안착
  const amt = kf(b, [[2.5, 0], [2.96, -24, 'move'], [3.02, -24], [3.18, 210, 'linear'], [3.7, REST_PUSH - 8, 'move'], [3.95, REST_PUSH, 'move']]);
  const spin = kf(b, [[2.5, 0], [2.96, -3, 'move'], [3.18, 18, 'linear'], [3.95, 0, 'move']]);
  const swell = kf(b, [[2.5, 0], [2.96, -0.035, 'move'], [3.18, 0.05, 'linear'], [3.7, 0, 'move']]); // S
  const pose = (a: Spec): Pose => {
    const p = pushed(a, amt, spin);
    const z = ZEROS.find((q) => q.id === a.id);
    const sq = z ? kf(b, [[z.at - 0.12, 0], [z.at, 1, 'exit'], [z.at + 0.4, 0.35, 'move'], [5.95, 0.35], [6.5, 0, 'move']]) : 0;
    const me = a.id === 'S' ? swell : 0;
    return {...p, sx: 1 + sq * 0.025 + me, sy: 1 - sq * 0.07 + me};
  };

  // ── 십자 → 띠 → 박스
  const vy = go(b, 1.28, 0.22, 'exit'); // 세로선이 내리꽂힌다
  const hx = kf(b, [[1.46, 215], [1.6, BOX.cx, 'exit'], [1.64, BOX.cx], [1.86, 1180, 'enter']]);
  const lineW = kf(b, [[3.0, 5], [3.2, 0, 'move']]);
  const dot = kf(b, [[1.58, 0], [1.66, 30, 'enter'], [1.92, 14, 'move'], [2.98, 14], [3.0, 14], [3.11, 84, 'linear'], [3.18, 88, 'linear'], [3.5, 14, 'settle']]); // 열릴 때 굵게 찍혔다가 제 굵기로 준다
  const swellLine = b > 2.98 ? (dot - 14) * 0.4 : 0; // 밑줄도 박스와 같은 굵기 변화를 나눠 갖는다: 한 줄 = 박스 하나
  const hw = kf(b, [[2.7, 0.5], [2.9, BOX.hw * 1.04, 'enter'], [2.98, BOX.hw, 'move']]);
  const hh = kf(b, [[2.97, 0.5], [3.05, BOX.hh * 0.42, 'linear'], [3.11, BOX.hh * 0.84, 'linear'], [3.18, BOX.hh * 1.08, 'linear'], [3.5, BOX.hh * 0.985, 'move'], [3.7, BOX.hh, 'move']]);
  const rect = {x: BOX.cx - hw, y: BOX.cy - hh, width: hw * 2, height: hh * 2, fill: 'none'};
  // 치수선: 박스와 같은 변수
  const dimW = kf(b, [[2.68, 0], [2.74, 5, 'move'], [3.3, 5], [3.6, 0, 'move']]);
  const dimH = kf(b, [[2.94, 0], [3.0, 5, 'move'], [3.3, 5], [3.6, 0, 'move']]);
  const dim = (w: number, horiz: boolean, at: number, half: number) => {
    const c = horiz ? BOX.cx : BOX.cy;
    const tick = 14 * (w / 5);
    const one = (o: number, fill: string) => {
      const t = w + o * 2;
      // [축 방향 시작·길이, 직각 방향 시작·길이]: 몸통 하나와 양끝 눈금 둘
      const parts = [[c - half - o, half * 2 + o * 2, at - t / 2, t], [c - half - t / 2, t, at - tick - o, tick * 2 + o * 2], [c + half - t / 2, t, at - tick - o, tick * 2 + o * 2]];
      return parts.map(([u, l, v, h], i) => <rect key={fill + i} x={horiz ? u : v} y={horiz ? v : u} width={horiz ? l : h} height={horiz ? h : l} fill={col(fill)} />);
    };
    return <g>{one(w, 'bg')}{one(0, 'ink')}</g>;
  };
  const dark = kf(b, [[3.03, 0], [3.18, 0.86, 'linear'], [3.7, 0.74, 'move'], [4.6, 0.74], [5.5, 0, 'move']]);

  // ── 실 → 이름표: 줄의 1에서 내려와 판에 닿으면 판이 펴진다
  const end = scr(BOX.x0 - 7, BOX.y0 - BOX.stripH / 2);
  const v1 = end.y - 578;
  const h1 = end.x - CELL[0];
  const len = Math.min(v1 * go(b, 3.5, 0.22, 'exit') + h1 * go(b, 3.72, 0.12, 'enter'), (v1 + h1) * (1 - go(b, 5.92, 0.28, 'move')));
  const tv = Math.min(len, v1);
  const th = Math.max(0, len - v1);
  const plate = go(b, 3.84, 0.2, 'overshoot') * (1 - go(b, 6.4, 0.3, 'exit'));
  const name = clamp((b - 3.92) / 0.1) * (1 - clamp((b - 6.2) / 0.2));
  const answer = go(b, 3.3, 0.2, 'enter');

  return (
    <AbsoluteFill style={{background: col('bg'), overflow: 'hidden'}}>
      {/* 카메라 층 */}
      <div style={{position: 'absolute', inset: 0, opacity: seamOn(f + 1e-6, 'box') ? 0 : 1}}>
        <div style={{position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${lx}px, ${ly}px) scale(${s})`}}>
          <div style={{position: 'absolute', inset: 0, transformOrigin: '51.85% 58.96%', transform: `translate(0, ${(1 - open) * WIN_RISE + jolt}px) scale(${cam})`}}>
            <Stage>
              <Photo cx={C0.x} cy={C0.y} k={ZOOM} clipTop={clipTop} border={mix(8, 28, shrink)} pose={pose} scar={{}}>
                <g transform={`translate(650 1290) scale(${1 / ZOOM}) translate(${-FOCUS.x} ${-FOCUS.y})`}>
                  {/* 박스가 열리면 박스 밖 인쇄가 한 단 어두워진다: 시선이 S 한 알에 남는다 */}
                  <clipPath id={cutId + 'a'}><path clipRule="evenodd" d={SIL + 'M-2000-2000H2000V2000H-2000Z'} transform={`translate(${FOCUS.x} ${FOCUS.y}) scale(${(S.r * ZOOM * (1 + swell)) / 100})`} /></clipPath>
                  <clipPath id={cutId + 'b'}><path clipRule="evenodd" d={`M-900-900H2600V3000H-900ZM${BOX.cx - hw} ${BOX.cy - hh}H${BOX.cx + hw}V${BOX.cy + hh}H${BOX.cx - hw}Z`} /></clipPath>
                  <g clipPath={`url(#${cutId}a)`}><g clipPath={`url(#${cutId}b)`}>
                    <rect x={-400} y={toWin(0, clipTop).y} width={1900} height={2000 - toWin(0, clipTop).y} fill={col('bg')} opacity={dark} />
                  </g></g>
                  {/* 가로세로 줄: x 세로, y 가로 */}
                  <rect x={BOX.cx - lineW * 1.5} y={806} width={lineW * 3} height={1140 * vy} fill={col('bg')} />
                  <rect x={215} y={BOX.cy - lineW * 1.5} width={Math.max(0, hx - 215)} height={lineW * 3} fill={col('bg')} />
                  <rect x={BOX.cx - lineW / 2} y={806} width={lineW} height={1140 * vy} fill={col('ink')} />
                  <rect x={215} y={BOX.cy - lineW / 2} width={Math.max(0, hx - 215)} height={lineW} fill={col('ink')} />
                  {dim(dimW, true, DIM.w, hw)}
                  {dim(dimH, false, DIM.h, hh)}
                  <rect {...rect} stroke={col('bg')} strokeWidth={dot > 1 ? dot + 10 : 0} />
                  <rect {...rect} stroke={col('accent')} strokeWidth={dot} />
                  <rect x={BOX.x0 - 12} y={BOX.y0 - BOX.stripH * plate - 5} width={plate > 0.01 ? (BOX.strip + 17) * mix(0.2, 1, plate) : 0} height={BOX.stripH * plate} fill={col('bg')} />
                  {ZEROS.map((z) => {
                    const p = kf(b, [[z.at - 0.12, 0], [z.at + 0.14, 1, 'overshoot'], [6.3, 1], [6.75, 0, 'exit']]);
                    return <circle key={z.id} cx={z.x} cy={z.y} r={58 * p} fill={col('skinDeep')} />;
                  })}
                </g>
              </Photo>
            </Stage>
            {/* 이름표 판 */}
            <div style={{position: 'absolute', left: BOX.x0 - 7, top: BOX.y0 - BOX.stripH, width: BOX.strip + 7, height: BOX.stripH, background: col('accent'), transformOrigin: '0 100%', transform: `perspective(700px) rotateX(${(1 - plate) * -90}deg) scaleX(${mix(0.2, 1, plate)})`, opacity: plate > 0.01 ? 1 : 0}} />
            <Put x={325} y={BOX.y0 - BOX.stripH / 2} ay={0.5} style={{opacity: name}}><T role="label" at={-9} reveal="none" color="bg">{'damaged_apple'}</T></Put>
            {ZEROS.map((z) => {
              const p = kf(b, [[z.at - 0.06, 0], [z.at + 0.16, 1, 'overshoot'], [6.3, 1], [6.7, 0, 'exit']]);
              return <Put key={z.id} x={z.x} y={z.y} ax={0.5} ay={0.5} style={{opacity: clamp(p)}}><div style={{transform: `scale(${mix(1.5, 1, clamp(p))})`}}><T role="heading" size={84} weight={850} leading={1} at={-9} reveal="none">{'0'}</T></div></Put>;
            })}
          </div>
        </div>
      </div>

      {/* 고정 층: 한 줄이 / 1 x y w h / 박스 하나. push로 밀려나는 동안 어두워지는 남청에 가라앉는다 */}
      <div style={{position: 'absolute', inset: 0, opacity: 1 - clamp((b - 7.34) / 0.26)}}>
      <Stage>
        {/* 실 */}
        <rect x={CELL[0] - 9} y={WIN_TOP - 14} width={18} height={Math.max(0, 578 + tv - WIN_TOP + 14 + (th > 0 ? 9 : 0))} fill={col('bg')} />
        <rect x={CELL[0] - 9} y={end.y - 9} width={th > 0 ? 9 + th : 0} height={18} fill={col('bg')} />
        <rect x={CELL[0] - 5} y={578} width={10} height={tv + (th > 0 ? 5 : 0)} fill={col('accent')} opacity={tv > 0.5 ? 1 : 0} />
        <rect x={CELL[0] - 5} y={end.y - 5} width={th > 0 ? 5 + th : 0} height={10} fill={col('accent')} />
        {/* 밑줄 */}
        <rect x={EDGE[0]} y={570} width={(EDGE[5] - EDGE[0]) * go(b, 0.05, 0.52, 'enter')} height={4} fill={col('line')} />
        {LIT.map((t, i) => {
          const p = go(b, t, 0.14, 'enter');
          const c = (EDGE[i] + EDGE[i + 1]) / 2;
          const half = ((EDGE[i + 1] - EDGE[i]) / 2 + 0.6) * p; // 0.6: 칸 사이 실선 틈을 메운다
          return <rect key={i} x={c - half} y={566} width={half * 2} height={12 + swellLine} fill={col('accent')} />;
        })}
      </Stage>
      <Put x={82} y={240}><T role="title" size={104} at={0.1} dur={0.45} by="line">{'한 줄이'}</T></Put>
      <Put x={CELL[0]} y={ROW_Y} ax={0.5} ay={0.5}><T role="display" size={168} leading={0.8} color="accent" at={-9} reveal="none">{'1'}</T></Put>
      {TAGS.map((t, i) => {
        const x = mix(CELL[0], CELL[t.cell], go(b, 0.02 + (3 - i) * 0.06, 0.37, 'enter'));
        return <Put key={t.ch} x={x} y={ROW_Y} ax={0.5} ay={0.5} style={{opacity: clamp((x - CELL[0] - 90) / 24)}}><T role="label" font="mono" size={168} weight={700} leading={1} at={-9} reveal="none">{t.ch}</T></Put>;
      })}
      <Put x={1000} y={596} ax={1} style={{opacity: clamp((b - 3.3) / 0.08)}}><div style={{transform: `translateY(${(1 - answer) * -24}px)`}}><T role="title" size={104} at={-9} reveal="none" align="right">{'박스 하나'}</T></div></Put>
      {/* 복제: 줄에서 떨어져 나와 사진에 꽂힌다 */}
      {TAGS.map((t) => {
        const mv = go(b, t.t0, t.t1 - t.t0, 'exit');
        const to = scr(t.x, t.y);
        const gone = go(b, t.off[0], t.off[1] - t.off[0], 'move');
        const hit = ring(b - t.t1, 2.2, 8);
        // 원본 글자와 겹치면 얼룩처럼 보인다: 밑줄 바로 아래에서 태그로 돋아나 내려간다
        const born = go(b, t.t0, 0.12, 'enter');
        return (
          <Put key={t.ch} x={mix(CELL[t.cell], to.x, mv)} y={mix(mix(572, 626, born), to.y, mv)} ax={0.5} ay={0.5} style={{opacity: b >= t.t0 && gone < 1 ? 1 : 0}}>
            <div style={{position: 'relative', width: 84, height: 84, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${(1 + hit * 0.22) * (1 - gone) * mix(1, cam, mv) * born})`}}>
              <div style={{position: 'absolute', inset: 0, background: col('bg'), border: `4px solid ${col('ink')}`, boxSizing: 'border-box'}} />
              <div style={{position: 'relative', top: -2}}><T role="label" font="mono" size={52} weight={700} leading={1} at={-9} reveal="none">{t.ch}</T></div>
            </div>
          </Put>
        );
      })}
      </div>
    </AbsoluteFill>
  );
};
