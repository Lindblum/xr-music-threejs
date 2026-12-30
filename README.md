# Fretboard XR

A fretboard of note cubes you play by touch in WebXR, or with the mouse on desktop. Built with [three.js](https://threejs.org), React, [@react-three/fiber](https://r3f.docs.pmnd.rs) and [@react-three/xr](https://pmndrs.github.io/xr/).

![Fretboard XR: the Music menu beside the fretboard](docs/screenshot.png)

## Features

- **Fretboard**: one cube per string and fret, coloured by note. Scale notes stand out toward you; the current chord's notes stand out further.
- **Play**: touch cubes with controller tips, fingertips or a grabbable guitar pick. On desktop, hover (scale notes) or click and drag to strum (any note). Phones play by gaze.
- **Sound**: 13 sampled instruments, auto-tuned on load, plus four synth waves. Echo, quantize and velocity sensitivity.
- **Progressions**: 13 stock progressions or build your own from degree triads, alterations, qualities and 7th/6th/add9 modifiers. Drag to reorder, play/pause/stop, and optionally hear each chord as it lands.
- **XR**: grab, move, scale and rotate the board; bend notes by pulling along the frets; a hand-held menu panel you can dock to either controller or the board; haptics on every touch.
- **Views**: solid, skybox or passthrough backgrounds; side-by-side 3D; phone AR and phone-viewer stereo.
- **Performance** (`Alt+P`): the gauge button (top left, above the VR button; in XR on the left controller, above View) shows frame rate, CPU and GPU load, draw calls, triangles, resolution and cache; it never pauses anything, and starts closed.
- **Header Label**, top middle (in XR, low in front of your chest): the view, orbit and input icons, then the instrument, key and scale.

Settings and the progression persist in a cookie.

## Keys

| Key | Action |
| --- | --- |
| `Space` / `P` | Play / pause progression |
| `Esc` | Stop |
| `S` | Strum: on each row, the first bright (touch-to-play) note at or above the cursor's column |
| `Alt+I` / `Alt+Shift+I` | Next / previous instrument |
| `Alt+K`, `Alt+S`, `Alt+T`, `Alt+E` | Cycle key, scale, tuning, echo |
| `Enter` | Show / hide the panel |
| `Alt+C` | Camera Tracking (a camera chosen) |
| `Alt+P` | Performance on / off |

## Mouse and gamepad

Drag the mouse (or one finger) on empty space to look round, turning in place; drag across notes to strum. Right-drag looks round too, over the notes as well (and with Orbit: Object); middle-drag pans, the wheel zooms.

A gamepad works windowed (in XR the controllers do):

| Control | Scene | Options |
| --- | --- | --- |
| Left stick | Move (L3: twice as fast till it's let go) | Step |
| Right stick | Look round: the reticle touching a bright (touch-to-play) note plays it | |
| A | Play the note under the reticle (held: strum across); choose a chord | Press |
| RT | Play, as hard as it's pulled | |
| B | Stop | Back a level / out |
| X | Play / pause | |
| Y / Triangle | Strum: on each row, the first bright (touch-to-play) note at or above the column under the reticle (or the mouse's cursor, if that was last in use) | |
| LB / RB | Previous / next chord of the key | |
| D-pad | ↑ ↓ rise / sink, ← → instrument | Step, ← → a slider |
| R3 | Head Tracking / Turning: home is here | |
| Start | Options | Close Options |

With a PlayStation or Switch Pro pad in Chrome or Edge, Options → Controls → Gyro Controller and Gyro Turning let you aim by turning the pad.

### Camera Tracking

The webcam as a control, windowed (`src/eye/`, threejs-ui's shared files; read on this device with MediaPipe's face landmarker, never sent). Options → Controls: **Camera** picks it; **Camera Tracking** (`Alt+C`) opens its panel, with the picture, Set Home Position and the finer settings; **Head Tracking** leans the view the way your head moves from home; **Head Turning** turns it with your face, and back, on top of where the controls point it. R3 on a gamepad, or the panel, sets home.

## Develop

```sh
npm install
npm run dev        # http://localhost:5174, with a Quest 3 emulator
npm run dev:xr     # HTTPS on your LAN for a real headset
npm run build      # static site in dist/
```

Pushes to `master` deploy `dist/` to GitHub Pages.
