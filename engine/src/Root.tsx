import React from 'react';
import {Composition} from 'remotion';
import {totalBeats, b2f, type defineProject} from './kit';

type P = ReturnType<typeof defineProject>;
// src/projects/*/project.tsx 를 자동으로 찾는다. 등록 코드를 고칠 필요가 없다.
declare const require: {context: (d: string, r: boolean, f: RegExp) => {keys(): string[]; (k: string): {default: P}}};
const ctx = require.context('./projects', true, /^\.\/[^/]+\/project\.tsx$/);

export const Root: React.FC = () => (
  <>
    {ctx.keys().map((k) => {
      const p = ctx(k).default;
      const t = p.timeline;
      return <Composition key={t.id} id={t.id} component={p.Component} width={t.width} height={t.height} fps={t.fps} durationInFrames={Math.max(1, b2f(totalBeats(t), t))} defaultProps={{qa: false, analysis: false}} />;
    })}
  </>
);
