// What each input does here, for Options → Controls (controlsGuide.js draws it) and the
// XR Control Guides (Scene's guideTexts starts from xrTexts).

/** What each part of `hand`'s XR controller does at rest: { componentId: text }. */
export const xrTexts = (hand) => ({
  'xr-standard-trigger': 'Select · slide\nHeld: every note sounds',
  'xr-standard-squeeze': 'Grab · bend a note\n×2: Dock / undock panels\n×3: Summon panels',
  'xr-standard-thumbstick': hand === 'left' ? 'Move' : 'Turn\nOn the menu: ↕ Scroll',
  menu: hand === 'left' ? 'Leave XR' : '',
});

/** Each input's controls (see controlsGuide.js). The gamepad's are Gamepad.jsx's, windowed. */
export const CONTROLS = {
  mk: {
    mouse: {
      left: 'Click a note: play it\nDrag across notes: strum\nDrag elsewhere: look round (Orbit: Object: orbit)',
      middle: 'Drag: pan',
      wheel: 'Zoom',
      right: 'Drag: look round',
    },
    keys: [
      { keys: ['Space', '/', 'P'], action: 'Play / pause' },
      { keys: ['Esc'], action: 'Stop' },
      { keys: ['1', '–', '9'], action: 'The key’s chord on that degree (Shift: its 7th)' },
      { keys: ['S'], action: 'Strum: each row’s first bright note from the cursor’s column up' },
      { keys: ['Alt', 'I'], action: 'Next instrument (Shift: previous)' },
      { keys: ['Alt', 'S'], action: 'Next scale (Shift: previous)' },
      { keys: ['Alt', 'K'], action: 'Next key (Shift: previous)' },
      { keys: ['Alt', 'T'], action: 'Next tuning (Shift: previous)' },
      { keys: ['Alt', 'E'], action: 'Echo on / off' },
      { keys: ['Enter'], action: 'Options' },
      { keys: ['Alt', 'C'], action: 'Camera Tracking' },
      { keys: ['Alt', '2'], action: 'View Mode: Normal (2D)' },
      { keys: ['Alt', '3'], action: 'View Mode: 3D: SBS (Half)' },
      { keys: ['Alt', 'P'], action: 'Performance on / off' },
    ],
  },
  touch: {
    tap: 'Tap a note: play it',
    drag: 'Drag across notes: strum; elsewhere: look round',
    pinch: 'Pinch: zoom',
    twoDrag: 'Two-finger drag: pan',
  },
  pad: {
    L: 'Move (level, the way you face)\nOptions: step',
    L3: 'Twice as fast (till the stick’s let go)',
    R3: 'Head Tracking / Turning: home is here',
    R: 'Look round, or orbit (Controls → Orbit; the reticle touching a bright note plays it)',
    A: 'Play the note aimed at (held: strum across); choose the chord aimed at\nOptions: press',
    RT: 'Play, as hard as it’s pulled',
    B: 'Stop\nOptions: back a level / out',
    X: 'Play / pause',
    Y: 'Strum: each row’s first bright note from the column aimed at up',
    LB: 'Previous chord of the key',
    RB: 'Next chord of the key',
    start: 'Options',
    dpad: '↑ / ↓: rise / sink\n← / →: instrument\nOptions: step, ← / → a slider',
  },
  xr: { left: xrTexts('left'), right: xrTexts('right') },
};
