import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ease} from './ease';
import {ThemeProvider, type Theme} from './theme';
import {TimeProvider, b2f, sceneStart, type Timeline, type Transition} from './time';
import {Grain, Vignette} from './surface';
import {loadFonts} from './fonts';

loadFonts();

export type FilmProps = {qa: boolean; analysis: boolean};
export type Project = {timeline: Timeline; theme: Theme; scenes: Record<string, React.FC>; overlay?: React.FC};
export const defineProject = (p: Project) => ({...p, Component: ((props: FilmProps) => <Film project={p} {...props} />) as React.FC<FilmProps>});

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const dirVec = {left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1]} as const;

/** 와이프 경계(화면 폭 %). 색면과 장면 교체가 같은 값을 쓴다 */
const wipeEdge = (tr: Transition, t: number) => { const e = 132 - 178 * ease.swift(t); return tr.dir === 'right' ? 100 - e : e; };
const SKEW = Math.tan((9 * Math.PI) / 180);

const incoming = (tr: Transition, t: number, aspect: number): React.CSSProperties => {
  const p = ease.swift(t);
  const [dx, dy] = dirVec[tr.dir ?? 'left'];
  switch (tr.type) {
    case 'iris': return {clipPath: `circle(${ease.move(t) * 125}% at ${(tr.x ?? 0.5) * 100}% ${(tr.y ?? 0.5) * 100}%)`};
    case 'push': return {transform: `translate(${dx * (1 - p) * 100}%, ${dy * (1 - p) * 100}%)`};
    case 'wipe': {
      const x = wipeEdge(tr, t);
      const k = (SKEW / aspect) * 50;
      return {clipPath: tr.dir === 'right' ? `polygon(0 0, ${x + k}% 0, ${x - k}% 100%, 0 100%)` : `polygon(${x + k}% 0, 200% 0, 200% 100%, ${x - k}% 100%)`};
    }
    case 'zoom': return {opacity: clamp((t - 0.42) / 0.2), transform: `scale(${0.72 + 0.28 * ease.enter(clamp((t - 0.35) / 0.65))})`};
    case 'fade': return {opacity: ease.move(t)};
    case 'shutter': return {opacity: t >= 0.5 ? 1 : 0};
    default: return {};
  }
};
const outgoing = (tr: Transition, t: number, bg: string): React.CSSProperties => {
  const p = ease.swift(t);
  const [dx, dy] = dirVec[tr.dir ?? 'left'];
  switch (tr.type) {
    case 'push': return {transform: `translate(${-dx * p * 34}%, ${-dy * p * 34}%) scale(${1 - p * 0.04})`, filter: `brightness(${1 - p * 0.45})`, boxShadow: `0 0 0 100px ${bg}`}; // 축소로 드러나는 가장자리도 같이 어두워지게
    case 'iris': return {transform: `scale(${1 + ease.move(t) * (tr.zoom ?? 0.07)})`};
    case 'wipe': return {transform: `translateX(${(tr.dir === 'right' ? 1 : -1) * p * 5}%)`};
    case 'zoom': {
      const k = ease.exit(clamp(t / 0.6));
      return {transform: `scale(${1 + k * 1.9})`, filter: `blur(${k * 14}px)`, opacity: 1 - clamp((t - 0.42) / 0.2)};
    }
    case 'shutter': return {opacity: t < 0.5 ? 1 : 0};
    default: return {};
  }
};
/** 전환 위에 얹는 색면. 컷의 물성을 만든다 */
const TransitionOverlay: React.FC<{tr: Transition; frames: number; theme: Theme}> = ({tr, frames, theme}) => {
  const t = clamp(useCurrentFrame() / frames);
  const c = theme.color[tr.color ?? 'accent'] ?? tr.color;
  if (tr.type === 'wipe') {
    const right = tr.dir === 'right';
    return (
      <AbsoluteFill style={{overflow: 'hidden'}}>
        {[0, 1].map((i) => {
          const x = wipeEdge(tr, t);
          const pos = i === 0 ? x - 13 : right ? x - 24 : x + 19;
          return <div key={i} style={{position: 'absolute', top: 0, bottom: 0, left: `${pos}%`, width: `${i ? 5 : 26}%`, background: i ? theme.color.ink : c, transform: 'skewX(-9deg)'}} />;
        })}
      </AbsoluteFill>
    );
  }
  if (tr.type === 'shutter') {
    return (
      <AbsoluteFill style={{flexDirection: 'row'}}>
        {Array.from({length: 7}, (_, i) => {
          const a = ease.swift(clamp((t - i * 0.022) / 0.36));
          const z = ease.swift(clamp((t - 0.5 - i * 0.022) / 0.36));
          return <div key={i} style={{flex: 1, marginRight: -1, background: c, transform: `scaleY(${z > 0 ? 1 - z : a})`, transformOrigin: z > 0 ? '50% 0' : '50% 100%'}} />;
        })}
      </AbsoluteFill>
    );
  }
  return null;
};

const SceneBox: React.FC<{inTr?: Transition; outTr?: Transition; inF: number; outF: number; lenF: number; bg: string; children: React.ReactNode}> = ({inTr, outTr, inF, outF, lenF, bg, children}) => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  let style: React.CSSProperties = {};
  if (inTr && inF > 0 && f < inF) style = {...style, ...incoming(inTr, clamp(f / inF), width / height)};
  if (outTr && outF > 0 && f >= lenF) style = {...style, ...outgoing(outTr, clamp((f - lenF) / outF), bg)};
  return <AbsoluteFill style={{background: bg, overflow: 'hidden', ...style}}>{children}</AbsoluteFill>;
};

export const Film: React.FC<FilmProps & {project: Project}> = ({project, qa, analysis}) => {
  const {timeline: t, theme, scenes, overlay: Overlay} = project;
  const trF = (tr?: Transition) => (tr && tr.type !== 'cut' ? b2f(tr.beats ?? 1, t) : 0);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.color.bg}}>
        {t.scenes.map((s, i) => {
          const Scene = scenes[s.id];
          if (!Scene) throw new Error(`장면 컴포넌트 없음: ${s.id}`);
          const from = b2f(sceneStart(t, i), t);
          const len = b2f(sceneStart(t, i) + s.beats, t) - from;
          const next = t.scenes[i + 1]?.in;
          return (
            <Sequence key={s.id} name={s.id} from={from} durationInFrames={len + trF(next)}>
              <TimeProvider t={t} beats={s.beats} analysis={analysis}>
                <SceneBox inTr={s.in} outTr={next} inF={trF(s.in)} outF={trF(next)} lenF={len} bg={theme.color.bg}><Scene /></SceneBox>
              </TimeProvider>
            </Sequence>
          );
        })}
        {t.scenes.map((s, i) => (trF(s.in) > 0 ? <Sequence key={'o' + s.id} from={b2f(sceneStart(t, i), t)} durationInFrames={trF(s.in)}><TransitionOverlay tr={s.in!} frames={trF(s.in)} theme={theme} /></Sequence> : null))}
        <TimeProvider t={t} beats={0} analysis={analysis}>
          {Overlay ? <Overlay /> : null}
          <Vignette amount={theme.vignette} />
          <Grain amount={theme.grain} />
        </TimeProvider>
      </AbsoluteFill>
      {t.music !== null && !qa && !analysis ? <Audio src={staticFile(`projects/${t.id}/mix.wav`)} /> : null}
      {t.narration && !qa && !analysis ? <Audio src={staticFile(`projects/${t.id}/${t.narration.file}`)} volume={t.narration.gain ?? 1} /> : null}
      {qa ? <Probe /> : null}
    </ThemeProvider>
  );
};

/** 검수용 탐침: 화면 글자의 위치·크기·투명도를 JSON으로 콘솔에 남긴다 */
const Probe: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  // 레이아웃이 확정된 뒤 재야 하므로 글꼴 로딩과 두 프레임을 기다린다
  useLayoutEffect(() => {
    const handle = delayRender('QA 측정');
    void document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      if (ref.current) measure(ref.current.parentElement!);
      continueRender(handle);
    })));
  }, [frame]);
  const measure = (stage: HTMLElement) => {
    const host = stage.getBoundingClientRect();
    const k = host.width ? width / host.width : 1;
    const chain = (el: Element | null, fn: (e: Element) => void) => { for (let e = el; e && e !== stage; e = e.parentElement) fn(e); };
    const opacityOf = (el: Element) => { let o = 1; chain(el, (e) => { o *= parseFloat(getComputedStyle(e).opacity || '1'); }); return o; };
    const texts = Array.from(stage.querySelectorAll('[data-qa="text"]')).map((el) => {
      const r = el.getBoundingClientRect();
      let s = 1;
      chain(el, (e) => { const tf = getComputedStyle(e).transform; if (tf && tf !== 'none') { const m = new DOMMatrix(tf); s *= Math.hypot(m.a, m.b) || 1; } });
      const leaf = Array.from(el.querySelectorAll('span')).filter((x) => x.children.length === 0 && x.textContent?.trim());
      // mask 등장·퇴장은 투명도가 아니라 부모의 잘림으로 숨으므로, 잘린 비율만큼 보이지 않는 것으로 친다
      const clip = el.parentElement && getComputedStyle(el.parentElement).overflow === 'hidden' ? el.parentElement.getBoundingClientRect() : null;
      const seen = (x: Element) => { if (!clip) return 1; const q = x.getBoundingClientRect(); return q.height ? Math.max(0, Math.min(q.bottom, clip.bottom) - Math.max(q.top, clip.top)) / q.height : 1; };
      const opacity = leaf.length ? leaf.reduce((a, x) => a + opacityOf(x) * seen(x), 0) / leaf.length : opacityOf(el);
      return {text: el.textContent ?? '', role: el.getAttribute('data-role'), x: (r.left - host.left) * k, y: (r.top - host.top) * k, w: r.width * k, h: r.height * k, font: parseFloat(getComputedStyle(el).fontSize) * s, opacity};
    });
    const stray: string[] = [];
    const w = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const s = w.currentNode.textContent?.trim();
      const pe = w.currentNode.parentElement!;
      if (s && !['STYLE', 'SCRIPT'].includes(pe.tagName) && !pe.closest('[data-qa="text"],[data-deco]')) stray.push(s.slice(0, 40));
    }
    console.log('QA_PROBE ' + JSON.stringify({frame, width, height, texts, stray, fontOk: document.fonts.check("700 40px 'Pretendard Variable'", '가')}));
  };
  return <div ref={ref} style={{display: 'none'}} />;
};
