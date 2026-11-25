import React, {useId} from 'react';
import {random} from 'remotion';
import {getLength, getPointAtLength} from '@remotion/paths';
import {At, ease, useColor, type EaseName, type Track} from '../../kit';

// ── 시간·수식 도우미 (훅이 아니라 순수 함수: 사과 수십 알을 반복문으로 다룬다)
export const clamp = (n: number, a = 0, z = 1) => Math.min(z, Math.max(a, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** at에서 dur 동안 0→1 */
export const go = (b: number, at: number, dur: number, e: EaseName = 'enter') => ease[e](clamp((b - at) / dur));
/** 키프레임 (useTrack과 같은 표기) */
export const kf = (b: number, tr: Track) => {
  if (b <= tr[0][0]) return tr[0][1];
  for (let i = 1; i < tr.length; i++) {
    if (b <= tr[i][0]) return mix(tr[i - 1][1], tr[i][1], ease[tr[i][2] ?? 'move']((b - tr[i - 1][0]) / (tr[i][0] - tr[i - 1][0])));
  }
  return tr[tr.length - 1][1];
};
/** 감쇠 진동: t=0에서 0으로 출발해 흔들리다 멎는다 */
export const ring = (t: number, freq: number, decay: number) => (t <= 0 ? 0 : Math.sin(t * freq * Math.PI * 2) * Math.exp(-decay * t));

// ── 화면 도우미
export const W = 1080;
export const H = 1920;
export const Stage: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <svg viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', overflow: 'visible', ...style}}>{children}</svg>
);
/** 화면 px 좌표 배치 */
export const Put: React.FC<{x: number; y: number; ax?: number; ay?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({x, y, ...r}) => <At x={x / W} y={y / H} {...r} />;

// ── 사과 (중심 0,0 / 반폭 100)
export const SIL = 'M0-77C16-87 44-93 66-82C94-68 105-30 98 8C91 46 72 80 43 92C27 98 13 89 0 89C-13 89-29 99-45 91C-74 77-93 46-99 8C-106-30-96-66-68-80C-44-91-16-87 0-77Z';
const SHADE = 'M112-58C94-8 80 34 26 62C-4 78-40 82-72 70L-60 130 140 130 140-60Z';
const LIT = 'M-30-104C-40-92-34-78-44-62C-60-40-70-8-82 26L-140 30-140-130-30-130Z';
const GLOSS = 'M-66-42L-55-60-45-55-60-26Z';
const GLOSS2 = 'M-66-16L-61-21-59-8-64-2Z';
const DIMPLE = 'M-44-86C-32-68-20-64 0-64C20-64 34-68 46-86C40-66 26-52 2-51C-22-52-38-66-44-86Z';
const STEM = 'M-6-57C-5-76 0-92 7-108L22-113C16-95 8-78 6-57Z';
const STEM_LIT = 'M-6-57C-5-76 0-92 7-108L11-109.5C5-93 0-76-2-57Z';
const VAR = {a: '', b: 'scale(.94 1.06)', c: 'scale(1.05 .93)', d: 'skewX(5) scale(1 .99)'} as const;
export type Tone = 'back' | 'mid' | 'near';
const TONE: Record<Tone, {skin: string; shade: string; lit: string; gloss: number}> = {
  back: {skin: 'skinDeep', shade: 'wine', lit: 'skin', gloss: 0},
  mid: {skin: 'skin', shade: 'skinDeep', lit: 'skinLit', gloss: 1},
  near: {skin: 'skin', shade: 'skinDeep', lit: 'skinLit', gloss: 0},
};
// 석판 점묘: 그늘 경계를 따라 흩어지고 멀수록 작아진다
const bez = (p: number[][], t: number) => [0, 1].map((k) => (1 - t) ** 3 * p[0][k] + 3 * (1 - t) ** 2 * t * p[1][k] + 3 * (1 - t) * t * t * p[2][k] + t ** 3 * p[3][k]);
const EDGE = [[[112, -58], [94, -8], [80, 34], [26, 62]], [[26, 62], [-4, 78], [-40, 82], [-72, 70]]];
const DOTS = [0, 1, 2].map((s) => Array.from({length: 26}, (_, i) => {
  const t = (i + random(`dt${s}-${i}`) * 0.9) / 26;
  const p = t < 0.6 ? bez(EDGE[0], t / 0.6) : bez(EDGE[1], (t - 0.6) / 0.4);
  const d = 3 + 21 * random(`dd${s}-${i}`) ** 1.3;
  const a = mix(-2.75, -1.75, t);
  return {x: p[0] + Math.cos(a) * d, y: p[1] + Math.sin(a) * d, r: 2.5 * (1 - d / 30) + 0.4};
}));

// ── 상처와 1: 꼭짓점 7개를 같은 순서로 갖는다
export const SCAR_PTS = [[-3, -17], [5, -13], [9, 9], [4, 30], [-1, 2], [-10, -6], [-19, -8]];
export const ONE_PTS = [[0.5, -50], [23.8, -50], [23.8, 50], [-1.2, 50], [-1.2, -26.8], [-24, -13.2], [-24, -34.9]];
export const SCAR_AT = {x: 17, y: -11, rot: 46};
export const poly = (a: number[][], b: number[][] = a, t = 0) => `M${a.map((p, i) => `${mix(p[0], b[i][0], t).toFixed(2)} ${mix(p[1], b[i][1], t).toFixed(2)}`).join('L')}Z`;

export type ScarPose = {rot?: number; scale?: number};
/** 껍질이 안 찍혀 속이 드러난 짧은 획. 아래에 들린 껍질 한 겹 */
export const Scar: React.FC<ScarPose> = ({rot = 0, scale = 1}) => {
  const col = useColor();
  const d = poly(SCAR_PTS);
  return (
    <g transform={`translate(${SCAR_AT.x} ${SCAR_AT.y}) rotate(${SCAR_AT.rot + rot}) scale(${scale})`} strokeLinejoin="round">
      <path d={d} transform="translate(2.2 .6)" fill={col('skinDeep')} stroke={col('skinDeep')} strokeWidth={10} />
      <path d={d} fill={col('accent2')} stroke={col('accent2')} strokeWidth={2} />
    </g>
  );
};

export type AppleProps = {x: number; y: number; r: number; rot?: number; v?: keyof typeof VAR; tone?: Tone; stem?: boolean; sx?: number; sy?: number; trap?: string; trapW?: number; scar?: ScarPose | null; dots?: number; opacity?: number};
/** 빛은 화면에 고정된다: 실루엣·꼭지·홈·상처만 돌고 면분할은 제자리 */
export const Apple: React.FC<AppleProps> = ({x, y, r, rot = 0, v = 'a', tone = 'mid', stem = true, sx = 1, sy = 1, trap = 'bg', trapW = 6, scar = null, dots = 0, opacity = 1}) => {
  const col = useColor();
  const id = 'ap' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const k = r / 100;
  const t = TONE[tone];
  const tf = `rotate(${rot}) ${VAR[v]}`;
  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(k * sx).toFixed(4)} ${(k * sy).toFixed(4)})`} opacity={opacity}>
      <clipPath id={id}><path d={SIL} transform={tf} /></clipPath>
      <g transform={tf}>
        <path d={SIL} fill={col(trap)} stroke={col(trap)} strokeWidth={(2 * trapW) / k} strokeLinejoin="round" />
        {stem ? <path d={STEM} fill={col(trap)} stroke={col(trap)} strokeWidth={(1.4 * trapW) / k} strokeLinejoin="round" /> : null}
      </g>
      <g clipPath={`url(#${id})`}>
        <rect x={-150} y={-150} width={300} height={300} fill={col(t.skin)} />
        <path d={LIT} fill={col(t.lit)} />
        <path d={SHADE} fill={col(t.shade)} />
        {DOTS[dots % 3].map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={col(t.shade)} />)}
        <path d={GLOSS} fill={col('gloss')} opacity={t.gloss} />
        <path d={GLOSS2} fill={col('gloss')} opacity={t.gloss} />
        <g transform={tf}><path d={DIMPLE} fill={col(t.shade)} /></g>
      </g>
      {stem ? (
        <g transform={tf}>
          <path d={STEM} fill={col('stem')} />
          <path d={STEM_LIT} fill={col('stemLit')} />
        </g>
      ) : null}
      {scar ? <g transform={tf}><Scar {...scar} /></g> : null}
    </g>
  );
};

// ── 더미 배치 (월드 = hook 화면 좌표)
export type Spec = {id: string; x: number; y: number; r: number; rot: number; v: keyof typeof VAR; tone: Tone; stem: boolean; row: 'back' | 'mid' | 'near'};
const A = (id: string, x: number, y: number, r: number, rot: number, v: Spec['v'], stem: 0 | 1, tone: Tone = 'mid', row: Spec['row'] = 'mid'): Spec => ({id, x, y, r, rot, v, tone, stem: !!stem, row});
export const PILE: Spec[] = [
  A('L1', -80, 640, 130, 24, 'b', 1, 'back', 'back'),
  A('R1', 1090, 560, 135, -30, 'a', 1, 'back', 'back'),
  A('B1', 70, 945, 140, -18, 'c', 1, 'back', 'back'),
  A('B2', 300, 930, 135, 26, 'a', 1, 'back', 'back'),
  A('B3', 520, 960, 140, -34, 'd', 1, 'back', 'back'),
  A('B4', 760, 940, 135, 12, 'b', 1, 'back', 'back'),
  A('B5', 985, 950, 145, -22, 'a', 0, 'back', 'back'),
  A('M1', -10, 1170, 150, 34, 'b', 1),
  A('M2', 215, 1150, 155, -12, 'a', 1),
  A('M3', 430, 1130, 150, 22, 'c', 1),
  A('M4', 880, 1120, 150, -26, 'd', 1),
  A('M5', 1070, 1230, 150, 18, 'a', 1),
  A('F1', 110, 1390, 165, -36, 'd', 1),
  A('F2', 395, 1420, 165, 16, 'b', 1),
  A('F3', 905, 1400, 160, -8, 'c', 1),
  A('S', 650, 1290, 178, 0, 'a', 1),
  A('G1', -20, 1640, 160, 28, 'a', 1),
  A('G2', 260, 1660, 170, -24, 'c', 0),
  A('G5', 1080, 1640, 160, -32, 'b', 1),
  A('G4', 820, 1650, 170, 30, 'd', 0),
  A('G3', 560, 1625, 165, 68, 'a', 0),
  A('H1', 110, 1890, 160, -14, 'b', 1, 'near', 'near'),
  A('H2', 420, 1900, 165, 36, 'a', 0, 'near', 'near'),
  A('H3', 720, 1900, 165, -30, 'd', 1, 'near', 'near'),
  A('H4', 1000, 1890, 160, 10, 'c', 1, 'near', 'near'),
];
export const S = PILE.find((a) => a.id === 'S')!;
export type Pose = {x?: number; y?: number; rot?: number; sx?: number; sy?: number};
export const Pile: React.FC<{row?: Spec['row']; specs?: Spec[]; pose?: (a: Spec) => Pose; scar?: ScarPose; trap?: string}> = ({row, specs = PILE, pose, scar = {}, trap}) => (
  <>
    {specs.map((a, i) => {
      const p = pose ? pose(a) : {};
      return row && a.row !== row ? null : <Apple key={a.id} {...a} {...p} trap={trap} dots={i} scar={a.id === 'S' ? scar : null} />;
    })}
  </>
);

// ── 사진: 월드를 잘라 낸 한 장
export const CROP = {x: 0, y: 780, w: 1080, h: 1110, cx: 540, cy: 1335};
const BORDER = 28;
/** 찾은 뒤의 박스(월드 좌표). box 장면의 화면 좌표 303–817 × 869–1396 과 같다 */
export const ZOOM = 1.35;
export const FOCUS = {x: 560, y: 1150};
export const toWin = (wx: number, wy: number) => ({x: FOCUS.x + (wx - S.x) * ZOOM, y: FOCUS.y + (wy - S.y) * ZOOM});
/** 확대 상태에서 사진 중심의 화면 위치(line 끝과 box가 함께 쓴다) */
export const C0 = toWin(CROP.cx, CROP.cy);
/** 사진 창 윗변의 화면 y. 카메라가 커져도 이 자리에 머문다 */
export const WIN_TOP = 734;
export const clipFor = (cam: number) => S.y + (1132 + (WIN_TOP - 1132) / cam - FOCUS.y) / ZOOM;
export const BOX = {x0: 303, x1: 817, y0: 869, y1: 1396, cx: 560, cy: 1132.5, hw: 257, hh: 263.5, strip: 452, stripH: 84};
const win = (x: number, y: number) => ({x: S.x + (x - FOCUS.x) / ZOOM, y: S.y + (y - FOCUS.y) / ZOOM});

/** 박스가 열릴 때 이웃이 밀려나는 방향(월드). amt는 화면(box 장면) px */
export const pushed = (a: Spec, amt: number, spin = 0): Pose => {
  if (a.id === 'S') return {};
  const c = win(BOX.cx, BOX.cy);
  const dx = a.x - c.x;
  const dy = a.y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  const near = clamp(1.25 - d / 620, 0.12, 1);
  return {x: a.x + (dx / d) * (amt / ZOOM) * near, y: a.y + (dy / d) * (amt / ZOOM) * near, rot: a.rot + spin * near * (dx > 0 ? 1 : -1)};
};
export const REST_PUSH = 30;

/** 노랑 박스. 사진에 붙은 결과 */
export const FoundBox: React.FC = () => {
  const col = useColor();
  const a = win(BOX.x0, BOX.y0);
  const z = win(BOX.x1, BOX.y1);
  const rect = {x: a.x, y: a.y, width: z.x - a.x, height: z.y - a.y, fill: 'none'};
  return (
    <g>
      <rect {...rect} stroke={col('bg')} strokeWidth={24 / ZOOM} />
      <rect {...rect} stroke={col('accent')} strokeWidth={14 / ZOOM} />
    </g>
  );
};

export type PhotoProps = {cx: number; cy: number; k: number; rot?: number; pose?: (a: Spec) => Pose; scar?: ScarPose; shadow?: [number, number]; shadowO?: number; clipTop?: number; border?: number; opacity?: number; found?: boolean; children?: React.ReactNode};
/** 크림 테두리의 사진 한 장. cx,cy는 자르기 중심의 화면 위치 */
export const Photo: React.FC<PhotoProps> = ({cx, cy, k, rot = 0, pose, scar, shadow = [0, 0], shadowO = 1, clipTop = CROP.y, border = BORDER, opacity = 1, found, children}) => {
  const col = useColor();
  const id = 'ph' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const h = CROP.y + CROP.h - clipTop;
  const frame = {x: CROP.x - border, y: clipTop - border, width: CROP.w + border * 2, height: h + border * 2};
  const tf = `rotate(${rot}) scale(${k}) translate(${-CROP.cx} ${-CROP.cy})`;
  return (
    <g opacity={opacity}>
      <g transform={`translate(${cx + shadow[0]} ${cy + shadow[1]}) ${tf}`} opacity={shadowO}><rect {...frame} fill={col('paper2')} /></g>
      <g transform={`translate(${cx} ${cy}) ${tf}`}>
        <clipPath id={id}><rect x={CROP.x} y={clipTop} width={CROP.w} height={h} /></clipPath>
        <rect {...frame} fill={col('surface')} stroke={col('paper2')} strokeWidth={5} />
        <g clipPath={`url(#${id})`}>
          <rect x={CROP.x} y={clipTop} width={CROP.w} height={h} fill={col('bg')} />
          <Pile pose={pose} scar={scar} />
          {found ? <FoundBox /> : null}
        </g>
        {children}
      </g>
    </g>
  );
};

/** 종이에서 오린 화살. 끝이 (x,y) */
export const Cursor: React.FC<{x: number; y: number; scale?: number; rot?: number}> = ({x, y, scale = 1, rot = 0}) => {
  const col = useColor();
  const d = 'M0 0L4 108 32 84 54 132 78 121 56 74 92 70Z';
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`} strokeLinejoin="round">
      <path d={d} fill={col('ink')} stroke={col('ink')} strokeWidth={18} />
      <path d={d} fill={col('bg')} />
    </g>
  );
};

// ── 사과 윤곽 → 숫자 0 (극좌표로 변형)
const N_PT = 96;
const LEN = getLength(SIL);
const RAW = Array.from({length: 400}, (_, i) => { const p = getPointAtLength(SIL, (LEN * i) / 400) ?? {x: 0, y: -77}; return {a: Math.atan2(p.y, p.x), r: Math.hypot(p.x, p.y)}; });
const SIL_R = Array.from({length: N_PT}, (_, i) => {
  const a = -Math.PI + (i / N_PT) * Math.PI * 2;
  return RAW.reduce((m, q) => { const d = Math.abs(Math.atan2(Math.sin(q.a - a), Math.cos(q.a - a))); return d < m.d ? {d, r: q.r} : m; }, {d: 9, r: 0}).r;
});
/** 회전한 사과의 중심에서 바닥까지 거리: 구르는 동안 널에서 뜨거나 파고들지 않게 한다 */
export const footOf = (rot: number, r: number) => RAW.reduce((m, q) => Math.max(m, q.r * Math.sin(q.a + (rot * Math.PI) / 180)), 0) * (r / 100);
const oval = (a: number, w: number, h: number, n: number) => 1 / (Math.abs(Math.cos(a) / w) ** n + Math.abs(Math.sin(a) / h) ** n) ** (1 / n);
/** t=0 사과 윤곽선(반폭 r, 선 굵기 sw) → t=1 숫자 0(바깥 w×h, 안쪽 iw×ih) */
export const zeroPath = (t: number, r: number, sw: number, z: {w: number; h: number; iw: number; ih: number}) => {
  const ringOf = (inner: boolean) => Array.from({length: N_PT}, (_, i) => {
    const a = -Math.PI + (i / N_PT) * Math.PI * 2;
    const from = (SIL_R[i] * r) / 100 - (inner ? sw : 0);
    const to = inner ? oval(a, z.iw, z.ih, 2.5) : oval(a, z.w, z.h, 2.5);
    const q = mix(from, to, t);
    return `${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`;
  }).join('L');
  return `M${ringOf(false)}ZM${ringOf(true)}Z`;
};
