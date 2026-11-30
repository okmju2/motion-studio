import {defineProject, type Timeline} from '../../kit';
import timeline from './timeline.json';
import {theme} from './theme';
import {Bars, Stack} from './scenes';

export default defineProject({timeline: timeline as unknown as Timeline, theme, scenes: {bars: Bars, stack: Stack}});
