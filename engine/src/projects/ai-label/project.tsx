import {defineProject, type Timeline} from '../../kit';
import timeline from './timeline.json';
import {theme} from './theme';
import {Hook} from './scenes/hook';
import {Law} from './scenes/law';
import {Who} from './scenes/who';
import {Deep} from './scenes/deep';
import {Other} from './scenes/other';
import {Grace} from './scenes/grace';
import {End} from './scenes/end';

export default defineProject({timeline: timeline as unknown as Timeline, theme, scenes: {hook: Hook, law: Law, who: Who, deep: Deep, other: Other, grace: Grace, end: End}});
