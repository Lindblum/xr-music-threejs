import themeSvg from 'lineicons/assets/svgs/regular/colour-palette-3.svg?raw';
import themeLightSvg from 'lineicons/assets/svgs/regular/sun-1.svg?raw';
import themeDarkSvg from 'lineicons/assets/svgs/regular/moon-half-right-5.svg?raw';
import themeGreenSvg from 'lineicons/assets/svgs/regular/leaf-1.svg?raw';
import themePinkSvg from 'lineicons/assets/svgs/regular/heart.svg?raw';
import music from 'lineicons/assets/svgs/regular/music.svg?raw';
import sliders from 'lineicons/assets/svgs/regular/sliders-horizontal-square-2.svg?raw';
import arrowLeft from 'lineicons/assets/svgs/regular/arrow-left.svg?raw';
import arrowRight from 'lineicons/assets/svgs/regular/arrow-right.svg?raw';
import chevronDown from 'lineicons/assets/svgs/regular/chevron-down.svg?raw';
import chevronUp from 'lineicons/assets/svgs/regular/chevron-up.svg?raw';
import check from 'lineicons/assets/svgs/regular/check.svg?raw';
import volume from 'lineicons/assets/svgs/regular/volume-high.svg?raw';
import volumeMute from 'lineicons/assets/svgs/regular/volume-mute.svg?raw';
import gear from 'lineicons/assets/svgs/regular/gear-1.svg?raw';
import picture from 'lineicons/assets/svgs/regular/gallery.svg?raw';
import globe from 'lineicons/assets/svgs/regular/globe-1.svg?raw';
import play from 'lineicons/assets/svgs/regular/play.svg?raw';
import pause from 'lineicons/assets/svgs/regular/pause.svg?raw';
import plus from 'lineicons/assets/svgs/regular/plus.svg?raw';
import trash from 'lineicons/assets/svgs/regular/trash-3.svg?raw';
import stopwatch from 'lineicons/assets/svgs/regular/stopwatch.svg?raw';
import layers from 'lineicons/assets/svgs/regular/layers-1.svg?raw';
import arrowUp from 'lineicons/assets/svgs/regular/arrow-upward.svg?raw';
import arrowDown from 'lineicons/assets/svgs/regular/arrow-downward.svg?raw';
import floppyDisk from 'lineicons/assets/svgs/regular/floppy-disk-1.svg?raw';
import folder from 'lineicons/assets/svgs/regular/folder-1.svg?raw';
import gamepad from 'lineicons/assets/svgs/regular/game-pad-modern-1.svg?raw';
import gauge from 'lineicons/assets/svgs/regular/gauge-1.svg?raw';
import mouse from 'lineicons/assets/svgs/regular/mouse-2.svg?raw';
import { orbitObject, orbitUser } from './orbitIcons.js';
import { cameraIcons } from './eye/icons.js';

// Lineicons ship with a fixed fill; recolour to follow the surrounding text
// and size to the font.
const recolour = (svg) =>
  svg
    .replace(/fill="#323544"/g, 'fill="currentColor"')
    .replace(/\swidth="\d+"\sheight="\d+"/, ' width="1.25em" height="1.25em" aria-hidden="true"');

// The free Lineicons set has no VR headset (its "oculus" icon is the brand
// wordmark) and nothing for scales, key signatures or echo, so these are
// drawn to match: 24px grid, 1.5px rounded strokes.
const headset = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M5.5 7h13A2.5 2.5 0 0 1 21 9.5v5a2.5 2.5 0 0 1-2.5 2.5h-3.13a1.5 1.5 0 0 1-1.3-.76l-.77-1.35a1.5 1.5 0 0 0-2.6 0l-.77 1.35a1.5 1.5 0 0 1-1.3.76H5.5A2.5 2.5 0 0 1 3 14.5v-5A2.5 2.5 0 0 1 5.5 7Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M3 11.5H1.75M21 11.5h1.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

const monitor = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="2.75" y="4.25" width="18.5" height="12" rx="1.75" stroke="currentColor" stroke-width="1.5"/>
<path d="M12 16.25v3.5M8.5 19.75h7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// 3D: SBS: the screen split in two, an eye in each half
const monitorSbs = monitor.replace(
  '</svg>',
  `<path d="M12 6v8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="7.4" cy="10.25" r="1.4" fill="currentColor"/>
<circle cx="16.6" cy="10.25" r="1.4" fill="currentColor"/>
</svg>`,
);

// 3D: SBS (Full): the split screen with a whole, unsqueezed eye in each half
const monitorSbsFull = monitor.replace(
  '</svg>',
  `<path d="M12 6v8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="7.4" cy="10.25" r="2.4" stroke="currentColor" stroke-width="1.5"/>
<circle cx="16.6" cy="10.25" r="2.4" stroke="currentColor" stroke-width="1.5"/>
</svg>`,
);

// 3D Depth: two frames offset, one before the other (the two eyes' views), as grid-game-threejs draws it
const stereoDepth = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M4.57 7.87H14.48V17.78H4.57Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M9.52 7.87V5.4H19.43V15.3H14.48" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.55"/>
</svg>`;

// 3D Convergence: two eyes' lines of sight meeting at a point, as grid-game-threejs draws it
const stereoConvergence = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="6.63" cy="18.19" r="1.44" stroke="currentColor" stroke-width="1.5"/>
<circle cx="17.37" cy="18.19" r="1.44" stroke="currentColor" stroke-width="1.5"/>
<path d="M7.25 16.54 12 5.81l4.75 10.73" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="12" cy="5.81" r="1.03" fill="currentColor"/>
</svg>`;

// Phone views: a phone, and a phone turned sideways in a viewer (two lenses)
const phone = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="6.75" y="2.75" width="10.5" height="18.5" rx="2" stroke="currentColor" stroke-width="1.5"/>
<path d="M10.75 18.25h2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

const phoneViewer = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="2.75" y="6.75" width="18.5" height="10.5" rx="2" stroke="currentColor" stroke-width="1.5"/>
<path d="M12 6.75v10.5" stroke="currentColor" stroke-width="1.5"/>
<circle cx="7.4" cy="12" r="2.1" stroke="currentColor" stroke-width="1.5"/>
<circle cx="16.6" cy="12" r="2.1" stroke="currentColor" stroke-width="1.5"/>
</svg>`;

// Display: the screen, as Normal view's
const display = monitor;

// Solid background: a filled rectangle
const solid = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="2.75" y="5" width="18.5" height="14" rx="1.5" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.5"/>
</svg>`;

// Scale: notes climbing a staff
const scale = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M1.5 6.5h21M1.5 12h21M1.5 17.5h21" stroke="currentColor" stroke-width="1" stroke-opacity="0.4"/>
<ellipse cx="5" cy="17.5" rx="3" ry="2.2" transform="rotate(-20 5 17.5)" fill="currentColor"/>
<ellipse cx="12" cy="12" rx="3" ry="2.2" transform="rotate(-20 12 12)" fill="currentColor"/>
<ellipse cx="19" cy="6.5" rx="3" ry="2.2" transform="rotate(-20 19 6.5)" fill="currentColor"/>
</svg>`;

// Key: a sharp sign, as in a key signature
const keySignature = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M9.5 3.5v17.5M14.5 3v17.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<path d="M5 10.25l14-2.5M5 16.75l14-2.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

// Echo: a sound and its repeats, each fainter and shorter
const echo = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M3.5 3.5v17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
<path d="M9 6.5v11" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.75"/>
<path d="M14.5 9v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.5"/>
<path d="M20 10.75v2.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.3"/>
</svg>`;

// Echo off: the sound alone, then silence
const echoOff = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M3.5 3.5v17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
<path d="M8.5 12h12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="1.5 3" stroke-opacity="0.6"/>
</svg>`;

// Stop: a square, outlined like Lineicons' play and pause
const stop = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="5.75" y="5.75" width="12.5" height="12.5" rx="2" stroke="currentColor" stroke-width="1.5"/>
</svg>`;

// Beats per measure: a bar of four beats, the first accented
const beats = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M2 4v16M22 4v16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<path d="M6 7v10" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
<path d="M10 10v4M14 10v4M18 10v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
</svg>`;

// Velocity: bars rising, as a note struck harder sounds louder
const velocity = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M4 19v-3M9 19v-6M14 19v-9M19 19V5" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"/>
</svg>`;

// Chord: three notes stacked on one stem
const chord = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<ellipse cx="9" cy="19" rx="3" ry="2.2" transform="rotate(-20 9 19)" fill="currentColor"/>
<ellipse cx="9" cy="13.5" rx="3" ry="2.2" transform="rotate(-20 9 13.5)" fill="currentColor"/>
<ellipse cx="9" cy="8" rx="3" ry="2.2" transform="rotate(-20 9 8)" fill="currentColor"/>
<path d="M11.75 18.5V2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// Progression: chords one after another along a line
const progression = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M1.5 20.5h21" stroke="currentColor" stroke-width="1" stroke-opacity="0.4"/>
<rect x="2.5" y="11" width="4.5" height="7" rx="1" fill="currentColor"/>
<rect x="9.75" y="6" width="4.5" height="12" rx="1" fill="currentColor" fill-opacity="0.75"/>
<rect x="17" y="9" width="4.5" height="9" rx="1" fill="currentColor" fill-opacity="0.5"/>
</svg>`;

// Instruments. A synth shows the wave its oscillator plays, one period of it;
// a sample shows a recorded clip, an uneven waveform that swells and fades.
const wave = (d) => `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const sine = wave('M2.5 12c2.4-7.5 7.1-7.5 9.5 0s7.1 7.5 9.5 0');
const triangle = wave('M2.5 12 7.25 5l9.5 14 4.75-7');
const sawtooth = wave('M2.5 16.5 12 7.5v9l9.5-9v9');
const square = wave('M2.5 12V6.5H12v11h9.5V12');
const sample = wave('M3 11v2M6 9v6M9 5v14M12 7.5v9M15 9.5v5M18 10.75v2.5M21 11.5v1');
// Record: a filled dot; Analyze: a waveform under a magnifying glass
const record = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="12" cy="12" r="6.5" fill="currentColor"/>
</svg>`;
const analyze = wave('M2.5 12h1.5M6 9v6M9 7v10M12 10v4M14.5 14.5a4.5 4.5 0 1 0 0-.01M17.75 17.75 21.5 21.5');

// Vibration: a controller between buzz marks; off, the marks gone and a slash through it
const vibrationBody = `<rect x="8" y="4" width="8" height="16" rx="2.5" stroke="currentColor" stroke-width="1.5"/>`;
const vibrationOn = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
${vibrationBody}
<path d="M4.75 8.5 3 10.25l1.75 1.75L3 13.75l1.75 1.75M19.25 8.5 21 10.25l-1.75 1.75L21 13.75l-1.75 1.75" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const vibrationOff = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
${vibrationBody}
<path d="M3.5 3.5l17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// Controls: a gamepad, as grid-game-threejs's (its outline, D-pad and two buttons)
const controls = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M7.2 7.2h9.6l3.84 1.44 1.92 7.2-2.4 2.88-4.32-3.36H8.16l-4.32 3.36-2.4-2.88 1.92-7.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M7.2 9.6v3.36M5.52 11.28h3.36" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="15.84" cy="10.32" r="1" fill="currentColor"/>
<circle cx="17.76" cy="12.48" r="1" fill="currentColor"/>
</svg>`;

// Accessibility: a figure with open arms, in a circle (grid-game-threejs's, drawn on this grid; the same in every project)
const accessibility = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="12" cy="12" r="9.6" stroke="currentColor" stroke-width="1.5"/>
<circle cx="12" cy="6.5" r="1.5" fill="currentColor"/>
<path d="M6.25 9.6h11.5M12 9.6v4.3M9.1 18.7l2.9-4.8 2.9 4.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// About: an i in a circle (the circle as Accessibility's; the same in every project)
const about = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="12" cy="12" r="9.6" stroke="currentColor" stroke-width="1.5"/>
<circle cx="12" cy="7.5" r="1" fill="currentColor"/>
<path d="M12 11.1v5.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// VSync, as in grid-game-threejs: a display with a frame edge running
// straight down it, or, off, torn: the edge jumping sideways halfway down
const vsyncOn = monitor.replace(
  '</svg>',
  `<path d="M10.5 6.75v7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`,
);
const vsyncOff = monitor.replace(
  '</svg>',
  `<path d="M9.5 6.75v3.5M13.5 10.25v3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<path d="M6 10.25h12" stroke="currentColor" stroke-width="1" stroke-opacity="0.45" stroke-linecap="round"/>
</svg>`,
);

// XR Resolution: a pixel grid, its cells finer toward one corner (grid-game-threejs's, drawn on this grid)
const xrResolution = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="3.85" y="3.85" width="16.3" height="16.3" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M12 3.85v16.3M3.85 12h16.3" stroke="currentColor" stroke-width="1.5"/>
<path d="M7.9 3.85V12M3.85 7.9H12" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.5"/>
</svg>`;

// Text Size: a big A beside a small one (the same in every project)
const textSize = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M2.75 19.25 8 4.75l5.25 14.5M4.6 14.25h6.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M14.25 19.25 17.75 10l3.5 9.25M15.5 16.25h4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// XR Control Guides: a gamepad, struck through when off (as in 4d-viewer-threejs)
const controllerGuideOn = recolour(gamepad);
const controllerGuideOff = recolour(gamepad).replace(
  '</svg>',
  `<path d="M3.5 3.5 20.5 20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`,
);

// Controls → Gyro Turning: a gamepad's outline with a turning arrow over it, struck through when
// off (archery-threejs's, as physics-sandbox-threejs's)
const gyroOn = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="M7.2 11.2h9.6l3.84 1.44 1.92 5.2-2.4 2.4-4.32-2.6H8.16l-4.32 2.6-2.4-2.4 1.92-5.2ZM6 6.5a8.5 5 0 0 1 12 0M18 6.5l.4-2.6M18 6.5l-2.6-.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const gyroOff = gyroOn.replace('</svg>', '<path d="M3.5 3.5 20.5 20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>');

// the input last touched, in the Header Label (threejs-ui ICONS.md): a tapping finger, a pair of controllers
const inputIcon = (d) => `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const inputTouch = inputIcon('M9.5 14.75V8.5a1.5 1.5 0 0 1 3 0v4.75l4.4.9a2 2 0 0 1 1.6 2.3l-.5 2.9a3 3 0 0 1-3 2.4h-2.6a3 3 0 0 1-2.4-1.2l-3.3-4.3a1.4 1.4 0 0 1 2.1-1.85ZM6.75 9.9a4.5 4.5 0 1 1 8.5 0');
const inputXR = inputIcon('M10 7.25a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM6.25 7.25h.01M4.5 10.6l1.15 8.2a1.8 1.8 0 0 0 3.55-.5l-1-7.85M21.5 7.25a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM17.75 7.25h.01M19.5 10.6l-1.15 8.2a1.8 1.8 0 0 1-3.55-.5l1-7.85');

const ICONS = {
  ...cameraIcons, // (Camera Tracking's: eye/icons.js)
  theme: recolour(themeSvg),
  themeLight: recolour(themeLightSvg),
  themeDark: recolour(themeDarkSvg),
  themeGreen: recolour(themeGreenSvg),
  themePink: recolour(themePinkSvg),
  inputMouse: recolour(mouse),
  inputTouch,
  inputPad: controls,
  inputXR,
  performance: recolour(gauge), // the Performance panel (LI gauge-1; `load` here being Progression → Load)
  orbitUser, // Controls → Orbit: User
  orbitObject, // Controls → Orbit: Object
  instrument: recolour(music),
  sample,
  record,
  analyze,
  sine,
  triangle,
  sawtooth,
  square,
  scale,
  key: keySignature,
  tuning: recolour(sliders),
  echo,
  echoOff,
  display,
  // Back, and its mirror marking a button that opens a submenu
  back: recolour(arrowLeft),
  forward: recolour(arrowRight),
  // a dropdown, closed and open, and the chosen option in its list
  dropdown: recolour(chevronDown),
  dropdownOpen: recolour(chevronUp),
  check: recolour(check),
  gear: recolour(gear),
  solid,
  skybox: recolour(globe),
  passthrough: recolour(picture),
  monitor,
  monitorSbs,
  monitorSbsFull,
  stereoDepth,
  stereoConvergence,
  vr: headset,
  phone,
  phoneViewer,
  // the progression and its transport
  tempo: recolour(stopwatch),
  beats,
  velocity,
  progression,
  chord,
  modifier: recolour(layers),
  play: recolour(play),
  pause: recolour(pause),
  stop,
  add: recolour(plus),
  remove: recolour(trash),
  earlier: recolour(arrowUp),
  later: recolour(arrowDown),
  // saved progressions
  save: recolour(floppyDisk),
  load: recolour(folder),
  // Accessibility
  accessibility,
  about,
  controls,
  vsyncOn,
  vsyncOff,
  xrResolution,
  soundOn: recolour(volume),
  soundOff: recolour(volumeMute),
  textSize,
  vibrationOn,
  vibrationOff,
  controllerGuideOn,
  controllerGuideOff,
  gyroOn,
  gyroOff,
};

/** An icon as a standalone SVG in a fixed colour, for drawing onto a canvas. */
export function iconSvg(name, color = '#ffffff') {
  return (ICONS[name] ?? '')
    .replace(/currentColor/g, color)
    .replace(/width="1\.25em" height="1\.25em"/, 'width="96" height="96"');
}

export default function Icon({ name }) {
  return <span className="icon" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}
