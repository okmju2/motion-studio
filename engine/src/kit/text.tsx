import React from 'react';
import {interpolateColors} from 'remotion';
import {ease, type EaseName} from './ease';
import {useBeat, useU} from './time';
import {useTheme, useColor, type Role, type FontKey} from './theme';

export type Reveal = 'mask' | 'rise' | 'blur' | 'weight' | 'spread' | 'type' | 'none';
type Tok = {c: string; hi: boolean};
const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** "문장에서 *강조어*만 별표" → 강조. 줄바꿈은 \n 으로 직접 통제한다. */
const parse = (s: string): Tok[][] =>
  s.split('\n').map((line) => {
    let hi = false;
    const out: Tok[] = [];
    for (const c of Array.from(line)) {
      if (c === '*') { hi = !hi; continue; }
      out.push({c, hi});
    }
    return out;
  });

export type TProps = {
  children: string;
  role?: Role;
  at?: number;
  dur?: number;
  out?: number;
  outDur?: number;
  reveal?: Reveal;
  by?: 'char' | 'word' | 'line';
  stagger?: number;
  e?: EaseName;
  color?: string;
  hi?: string;
  hiStyle?: 'color' | 'marker' | 'outline';
  size?: number;
  weight?: number;
  tracking?: number;
  leading?: number;
  font?: FontKey;
  align?: 'left' | 'center' | 'right';
  style?: React.CSSProperties;
  /** 장식 글자. 안전영역·대비·가독시간 검사에서 제외된다. 정보를 담으면 안 된다. */
  deco?: boolean;
};
/** 화면의 모든 글자는 T(또는 Count)로만 쓴다. 검수기가 T 밖의 글자를 오류로 잡는다. */
export const T: React.FC<TProps> = ({children, role = 'title', at = 0, dur = 1.25, out, outDur = 0.6, reveal = 'mask', by, stagger, e = 'enter', color = 'ink', hi = 'accent', hiStyle = 'color', size, weight, tracking, leading, font, align = 'left', style, deco}) => {
  const th = useTheme();
  const col = useColor();
  const u = useU();
  const b = useBeat();
  const ts = th.type[role];
  const lines = parse(children);
  const unit = by ?? (role === 'display' || role === 'title' || role === 'label' ? 'char' : 'line');
  const total = unit === 'char' ? lines.flat().length : unit === 'word' ? children.split(/\s+/).length : lines.length;
  // 글자 수가 많을수록 간격을 좁혀 전체 등장이 늘어지지 않게 한다
  const st = stagger ?? Math.min(unit === 'line' ? 0.16 : unit === 'word' ? 0.12 : 0.055, 1.1 / Math.max(total, 1));
  const W = weight ?? ts.weight;
  const trk = tracking ?? ts.tracking;
  const prog = (i: number) => ({
    p: ease[e](clamp((b - at - i * st) / dur)),
    x: out === undefined ? 0 : ease.exit(clamp((b - out - i * st * 0.35) / outDur)),
  });
  const unitStyle = (i: number): React.CSSProperties => {
    const {p, x} = prog(i);
    const base: React.CSSProperties = {display: 'inline-block', whiteSpace: 'pre'};
    if (reveal === 'mask') return {...base, transform: `translateY(${(1 - p) * 118 - x * 118}%) rotate(${(1 - p) * 5}deg)`, transformOrigin: '0% 100%'};
    if (reveal === 'rise') return {...base, opacity: Math.min(1, p * 1.4) * (1 - x), transform: `translateY(${(1 - p) * 0.55 - x * 0.35}em)`};
    if (reveal === 'blur') return {...base, opacity: p * (1 - x), filter: p < 0.999 || x > 0 ? `blur(${(1 - p) * 0.28 + x * 0.2}em)` : undefined, transform: `translateY(${(1 - p) * 0.12}em) scale(${1 + (1 - p) * 0.14})`};
    if (reveal === 'weight') return {...base, opacity: Math.min(1, p * 2) * (1 - x), fontWeight: Math.round(100 + (W - 100) * p)};
    if (reveal === 'spread') return {...base, opacity: Math.min(1, p * 1.6) * (1 - x), letterSpacing: `${trk + (1 - p) * 0.5}em`};
    if (reveal === 'type') return {...base, opacity: b >= at + i * st && x < 0.5 ? 1 : 0};
    return {...base, opacity: 1 - x};
  };
  let ci = 0;
  let wi = 0;
  const glyph = (tok: Tok, st2: React.CSSProperties, key: React.Key, idx: number) => {
    const extra: React.CSSProperties = !tok.hi
      ? {}
      : hiStyle === 'color'
        ? {color: interpolateColors(clamp(prog(idx).p), [0, 1], [col(color), col(hi)])}
        : hiStyle === 'outline'
          ? {color: 'transparent', WebkitTextStroke: `${u(3)}px ${col(hi)}`}
          : {};
    return <span key={key} style={{...st2, ...extra}}>{tok.c}</span>;
  };
  const renderLine = (line: Tok[], li: number) => {
    // 단어 단위로 묶어 한글이 단어 중간에서 끊기지 않게 한다
    const words: Tok[][] = [[]];
    line.forEach((t) => {
      if (t.c === ' ') words.push([t], []);
      else words[words.length - 1].push(t);
    });
    return words.filter((w) => w.length).map((w, k) => {
      const isSpace = w[0].c === ' ';
      if (unit === 'char') return <span key={k} style={{display: 'inline-block', whiteSpace: 'pre'}}>{w.map((t, j) => { const i = ci++; return glyph(t, unitStyle(i), j, i); })}</span>;
      const i = unit === 'word' ? (isSpace ? wi : wi++) : li;
      return <span key={k} style={unitStyle(i)}>{w.map((t, j) => glyph(t, {display: 'inline'}, j, i))}</span>;
    });
  };
  const markerP = (li: number) => ease.move(clamp((b - at - dur * 0.6 - li * 0.15) / 0.8));
  return (
    <div style={{fontFamily: th.font[font ?? ts.font], fontSize: u(size ?? ts.size), fontWeight: W, letterSpacing: `${trk}em`, lineHeight: leading ?? ts.leading, color: col(color), textAlign: align, fontFeatureSettings: "'tnum'", wordBreak: 'keep-all', whiteSpace: 'nowrap', ...style}}>
      {lines.map((line, li) => (
        <div key={li} style={{display: 'flex', justifyContent: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start'}}>
          <div style={{position: 'relative', overflow: reveal === 'mask' ? 'hidden' : 'visible', padding: '0.06em 0.05em 0.09em', margin: '-0.06em -0.05em -0.09em'}}>
            <span {...(deco ? {'data-deco': ''} : {'data-qa': 'text'})} data-role={role} style={{display: 'inline-block', position: 'relative', zIndex: 1}}>
              {hiStyle === 'marker' && line.some((t) => t.hi) ? <span style={{position: 'absolute', left: '-0.06em', right: '-0.06em', bottom: '0.06em', height: '0.36em', background: col(hi), zIndex: -1, transform: `scaleX(${markerP(li)})`, transformOrigin: '0 50%'}} /> : null}
              {renderLine(line, li)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

/** 숫자 카운트업. 자릿수가 흔들리지 않도록 고정폭 숫자 사용 */
export const Count: React.FC<Omit<TProps, 'children' | 'reveal' | 'by'> & {from?: number; to: number; decimals?: number; prefix?: string; suffix?: string; countDur?: number}> = ({from = 0, to, decimals = 0, prefix = '', suffix = '', countDur = 2, at = 0, ...r}) => {
  const b = useBeat();
  const p = ease.enter(clamp((b - at) / countDur));
  const s = (from + (to - from) * p).toLocaleString('ko-KR', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});
  return <T {...r} at={at} reveal="rise" by="line">{`${prefix}${s}${suffix}`}</T>;
};
