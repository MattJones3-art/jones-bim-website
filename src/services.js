// Visitor stats for the service pages (/4d/ and /bim-coordination/), which use plain scripts: same tracking as the home page.
import { track } from './track.js';
window.track = track;
