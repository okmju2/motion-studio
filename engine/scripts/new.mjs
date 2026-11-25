// 새 프로젝트 뼈대. 사용: node scripts/new.mjs <영문-id> [--size 1920x1080|1080x1920|1080x1080] [--fps 30|60]
import fs from 'node:fs'; import path from 'node:path'; import {ROOT, arg} from './lib.mjs';
const id = process.argv[2]; if (!/^[a-z0-9][a-z0-9-]*$/.test(id ?? '')) { console.error('id는 영문 소문자·숫자·하이픈만'); process.exit(2); }
const d = path.join(ROOT, 'src/projects', id); if (fs.existsSync(d)) { console.error('이미 있는 프로젝트: ' + id); process.exit(2); }
const [w, h] = String(arg('size', '1920x1080')).split('x').map(Number); const fps = Number(arg('fps', 30));
fs.mkdirSync(path.join(d, 'scenes'), {recursive: true}); fs.mkdirSync(path.join(ROOT, 'public/projects', id), {recursive: true});
const W = (f, s) => fs.writeFileSync(path.join(d, f), s);
W('timeline.json', JSON.stringify({id, title: id, fps, width: w, height: h, bpm: 112, safe: h > w ? {x: 0.07, y: 0.12} : {x: 0.05, y: 0.06}, scenes: [{id: 'hook', beats: 6, energy: 0.4, hold: [4]}], music: {style: 'pulse', root: 'A', mode: 'minor', progression: [0, 5, 2, 6]}, narration: null, sfx: [{scene: 'hook', beat: 0, type: 'impact'}]}, null, 2));
W('theme.ts', `import {defineTheme} from '../../kit';\n\n// art-director가 style.md에 따라 채운다\nexport const theme = defineTheme({\n  name: '${id}',\n  color: {bg: '#101010', bg2: '#1C1C1C', ink: '#F5F2EA', dim: '#A8A49A', accent: '#FF5B2E', accent2: '#F2C14E', line: '#333230', surface: '#1F1E1C'},\n});\n`);
W('project.tsx', `import {defineProject, type Timeline} from '../../kit';\nimport timeline from './timeline.json';\nimport {theme} from './theme';\nimport {Hook} from './scenes/hook';\n\nexport default defineProject({timeline: timeline as unknown as Timeline, theme, scenes: {hook: Hook}});\n`);
W('scenes/hook.tsx', `import React from 'react';\nimport {At, Camera, Layer, T} from '../../../kit';\n\nexport const Hook: React.FC = () => (\n  <Camera scale={[[0, 1], [6, 1.06, 'settle']]}>\n    <Layer depth={1}>\n      <At x={0.12} y={0.5} ay={0.5}><T role="display" at={0}>{'제목을\\n*여기에*'}</T></At>\n    </Layer>\n  </Camera>\n);\n`);
console.log('생성: ' + d);
