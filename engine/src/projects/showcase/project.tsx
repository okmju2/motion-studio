import {defineProject, type Timeline} from '../../kit';
import timeline from './timeline.json';
import {theme} from './theme';
import {Marks} from './motif';
import {Hook} from './scenes/hook';
import {Same} from './scenes/same';
import {Why} from './scenes/why';
import {Plan, Look, Motion, Sound, Check} from './scenes/process';
import {Align, End} from './scenes/finale';

export default defineProject({
  timeline: timeline as unknown as Timeline,
  theme,
  scenes: {hook: Hook, same: Same, why: Why, plan: Plan, look: Look, move: Motion, sound: Sound, check: Check, align: Align, end: End},
  overlay: Marks,
});
