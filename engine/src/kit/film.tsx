import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ease} from './ease';
import {ThemeProvider, type Theme} from './theme';
import {TimeProvider, b2f, sceneStart, type Timeline, type Transition} from './time';
import {Grain, Vignette} from './surface';
import {loadFonts} from './fonts';

loadFonts();

/** textOnly: 검수용. 다른 층을 모두 숨기고 글자 획만 흰 바탕에 검게 그린다(가림 없는 '있어야 할 획'). noText: 검수용. 글자 획만 투명하게 그린다(마커·배경은 그대로). verify가 글자 있는 프레임과 비교해 획 픽셀을 찾는다 */
export type FilmProps = {qa: boolean; analysis: boolean; noText?: boolean; textOnly?: boolean};
export type Project = {timeline: Timeline; theme: Theme; scenes: Record<string, React.FC>; overlay?: React.FC};
export const defineProject = (p: Project) => ({...p, Component: ((props: FilmProps) => <Film project={p} {...props} />) as React.FC<FilmProps>});

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const dirVec = {left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1]} as const;

/** 와이프 경계(화면 폭 %). 색면과 장면 교체가 같은 값을 쓴다 */
const wipeEdge = (tr: Transition, t: number) => { const e = 132 - 178 * ease.swift(t); return tr.dir === 'right' ? 100 - e : e; };
const SKEW = Math.tan((9 * Math.PI) / 180);

const incoming = (tr: Transition, t: number, w: number, h: number): React.CSSProperties => {
  const aspect = w / h;
  const p = ease.swift(t);
  const [dx, dy] = dirVec[tr.dir ?? 'left'];
  switch (tr.type) {
    case 'iris': {
      // clip-path는 원 가장자리 안티앨리어싱에서 장면 상자 배경이 섞여 1px 선이 남는다. 1.5px로 부드럽게 끝나는 마스크를 쓴다
      const r = ease.move(t) * 1.25 * Math.hypot(w, h) / Math.SQRT2; const at = `${(tr.x ?? 0.5) * 100}% ${(tr.y ?? 0.5) * 100}%`;
      const m = r <= 0 ? 'linear-gradient(transparent, transparent)' : `radial-gradient(circle at ${at}, #000 ${Math.max(0, r - 0.75)}px, transparent ${r + 0.75}px)`;
      return {maskImage: m, WebkitMaskImage: m};
    }
    case 'push': return {transform: `translate(${dx * (1 - p) * 100}%, ${dy * (1 - p) * 100}%)`};
    case 'wipe': {
      const x = wipeEdge(tr, t);
      const k = (SKEW / aspect) * 50;
      return {clipPath: tr.dir === 'right' ? `polygon(0 0, ${x + k}% 0, ${x - k}% 100%, 0 100%)` : `polygon(${x + k}% 0, 200% 0, 200% 100%, ${x - k}% 100%)`};
    }
    case 'zoom': return {opacity: clamp((t - 0.42) / 0.2), transform: `scale(${0.72 + 0.28 * ease.enter(clamp((t - 0.35) / 0.65))})`};
    case 'fade': return {opacity: ease.move(t)};
    case 'shutter': return {opacity: t >= 0.5 ? 1 : 0};
    case 'whip': {
      // 빠른 팬: 새 장면이 진행 방향에서 들이친다. 속도가 가장 빠른 가운데에서 흐림과 늘어짐이 최대
      const v = Math.sin(Math.PI * clamp(t)); const sx = dx ? 1 + v * 0.18 : 1, sy = dy ? 1 + v * 0.18 : 1;
      return {transform: `translate(${dx * (1 - p) * 100}%, ${dy * (1 - p) * 100}%) scale(${sx}, ${sy})`, filter: `blur(${v * 10}px)`};
    }
    case 'slats': {
      // 띠 n개가 번갈아 양옆에서 엇갈려 닫힌다. 띠마다 반 박 정도 어긋난다
      const n = tr.n ?? 6; const layers = Array.from({length: n}, (_, j) => { const w = ease.move(clamp((t - j * (0.3 / n)) / 0.55)) * 100; /* 0.85에 모두 닫힌다: 느린 꼬리가 남으면 가장자리에 조각이 남아 고장처럼 보인다 */ return {w, left: j % 2 === 0}; });
      const img = layers.map(() => 'linear-gradient(#000,#000)').join(',');
      return {maskImage: img, WebkitMaskImage: img, maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat',
        maskSize: layers.map((l) => `${l.w}% ${100 / n + 0.4}%`).join(','), WebkitMaskSize: layers.map((l) => `${l.w}% ${100 / n + 0.4}%`).join(','),
        maskPosition: layers.map((l, j) => `${l.left ? 0 : 100}% ${n > 1 ? (j * 100) / (n - 1) : 0}%`).join(','), WebkitMaskPosition: layers.map((l, j) => `${l.left ? 0 : 100}% ${n > 1 ? (j * 100) / (n - 1) : 0}%`).join(',')};
    }
    default: return {};
  }
};
const outgoing = (tr: Transition, t: number): React.CSSProperties => {
  const p = ease.swift(t);
  const [dx, dy] = dirVec[tr.dir ?? 'left'];
  switch (tr.type) {
    // 축소하지 않는다: 줄이면 양옆으로 장면 밖(루트 배경)이 비친다. 깊이는 밀림과 어두워짐으로만 낸다
    case 'push': return {transform: `translate(${-dx * p * 34}%, ${-dy * p * 34}%)`, filter: `brightness(${1 - p * 0.45})`};
    case 'iris': return {transform: `scale(${1 + ease.move(t) * (tr.zoom ?? 0.07)})`};
    case 'wipe': return {transform: `translateX(${(tr.dir === 'right' ? 1 : -1) * p * 5}%)`};
    case 'zoom': {
      const k = ease.exit(clamp(t / 0.6));
      return {transform: `scale(${1 + k * 1.9})`, filter: `blur(${k * 14}px)`, opacity: 1 - clamp((t - 0.42) / 0.2)};
    }
    case 'shutter': return {opacity: t < 0.5 ? 1 : 0};
    case 'whip': { const v = Math.sin(Math.PI * clamp(t)); return {transform: `translate(${-dx * p * 100}%, ${-dy * p * 100}%) scale(${dx ? 1 + v * 0.18 : 1}, ${dy ? 1 + v * 0.18 : 1})`, filter: `blur(${v * 10}px)`}; }
    case 'slats': return {transform: `scale(${1 + ease.move(t) * 0.04})`, filter: `brightness(${1 - ease.move(t) * 0.12})`};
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
  if (inTr && inF > 0 && f < inF) style = {...style, ...incoming(inTr, clamp(f / inF), width, height)};
  if (outTr && outF > 0 && f >= lenF) style = {...style, ...outgoing(outTr, clamp((f - lenF) / outF))};
  return <AbsoluteFill style={{background: bg, overflow: 'hidden', ...style}}>{children}</AbsoluteFill>;
};

/** 아직 만들지 않은 장면. 그 장면을 그릴 때만 멈춘다(초기 화면 검수에서는 대표 장면만 먼저 만든다) */
const MissingScene: React.FC<{id: string}> = ({id}) => { throw new Error(`장면 컴포넌트 없음: ${id}`); };

export const Film: React.FC<FilmProps & {project: Project}> = ({project, qa, analysis, noText, textOnly}) => {
  const {timeline: t, theme, scenes, overlay: Overlay} = project;
  const trF = (tr?: Transition) => (tr && tr.type !== 'cut' ? b2f(tr.beats ?? 1, t) : 0);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.color.bg}}>
        {t.scenes.map((s, i) => {
          const Scene = scenes[s.id];
          const from = b2f(sceneStart(t, i), t);
          const len = b2f(sceneStart(t, i) + s.beats, t) - from;
          const next = t.scenes[i + 1]?.in;
          return (
            <Sequence key={s.id} name={s.id} from={from} durationInFrames={len + trF(next)}>
              <TimeProvider t={t} beats={s.beats} analysis={analysis} scene={s.id}>
                <SceneBox inTr={s.in} outTr={next} inF={trF(s.in)} outF={trF(next)} lenF={len} bg={theme.color.bg}>{Scene ? <Scene /> : <MissingScene id={s.id} />}</SceneBox>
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
      {noText ? <style>{'[data-qa="text"],[data-qa="text"] *,[data-deco],[data-deco] *{color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important}'}</style> : null}
      {textOnly ? <style>{'html,body{background:#fff!important}body *{visibility:hidden!important;background:transparent!important;box-shadow:none!important}[data-qa="text"] *:not(:has(*)){visibility:visible!important;color:#000!important;-webkit-text-stroke-color:#000!important;text-shadow:none!important;filter:none!important}'}</style> : null}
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
      // 글자 단위(한 자·한 단어·한 줄) 상자: verify가 단위마다 획이 보이는지와 대비를 잰다
      const units = leaf.map((x) => { const q = x.getBoundingClientRect(); return {c: x.textContent ?? '', x: (q.left - host.left) * k, y: (q.top - host.top) * k, w: q.width * k, h: q.height * k, o: opacityOf(x) * seen(x)}; });
      return {text: el.textContent ?? '', role: el.getAttribute('data-role'), x: (r.left - host.left) * k, y: (r.top - host.top) * k, w: r.width * k, h: r.height * k, font: parseFloat(getComputedStyle(el).fontSize) * s, opacity, units};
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
