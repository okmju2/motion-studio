import {defineProject, type Timeline} from '../../kit';
import timeline from './timeline.json';
import {theme} from './theme';
import {Hook} from './scenes/hook';
import {PhotoScene} from './scenes/photo';
import {Line} from './scenes/line';
import {Box} from './scenes/box';
import {End, SeamPhoto} from './scenes/end';

export default defineProject({
  timeline: timeline as unknown as Timeline,
  theme,
  scenes: {hook: Hook, photo: PhotoScene, line: Line, box: Box, end: End},
  overlay: SeamPhoto,
});
