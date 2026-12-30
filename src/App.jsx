import { LINK_PREFIX, openLink } from './about.js';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Canvas } from '@react-three/fiber';
import { XR, createXRStore, useXRSessionModeSupported } from '@react-three/xr';
import Scene from './Scene.jsx';
import { useTheme } from './useTheme.js';
import { sideBySideEvents } from './SideBySide.jsx';
import { Hud, PerformancePanel, ViewPanel } from './Menu.jsx';
import { headerIcons } from './headerLabel.js';
import { HeaderLabel } from './HeaderLabel.jsx';
import { PERFORMANCE_TOGGLE, setPerf } from './perf.js';
import { usePerformance } from './usePerformance.js';
import { VSync } from './VSync.jsx';
import { getLastInput, subscribeLastInput, watchXRInput } from './controlsGuide.js';
import { PHONE_AR_SESSION_INIT } from './PhoneStereo.jsx';
import { CardboardOverlay, canUseCardboard, enterCardboard, exitCardboard } from './Cardboard.jsx';
import { buildCells } from './Fretboard.jsx';
import { EFFECTS, INSTRUMENTS, loadInstrument, playChord, setBeatGrid, setEffectAmount, setEffectOn, unlockAudio } from './audio.js';
import { NOTE_NAMES, SCALES, TUNINGS, builtChord, chordNotes, chordPitchClasses, keyChordChart, mod12, stockChords } from './music.js';
import { useProgression } from './progression.js';
import { DEFAULT_SETTINGS, loadSavedProgressions, loadSettings, saveSavedProgressions, saveSettings } from './settings.js';
import { startRecording, stopRecording } from './recorder.js';
import { analyze } from './analyze.js';
import { RESET_EFFECTS } from './SideFrames.jsx';
import {
  BEATS_PER_MEASURE,
  BPMS,
  CHORD_PREFIX,
  DROPDOWNS,
  GYRO_SENSITIVITY,
  NESTED_SECTIONS,
  NOTE_TOUCH,
  XR_VIEWS,
  SECTION_PREFIX,
  PICK_PREFIX,
  cycle,
  menuItems,
  MENU_TITLE,
  MENU_TOGGLE,
  dropdownChoices,
  possibleLabels,
  TEXT_SIZE,
  VIBRATION,
  VOLUME,
  XR_RESOLUTION,
  STEREO_CONVERGENCE,
  STEREO_DEPTH,
  STEREO_VIEWS,
  VIEW_ICONS,
  snapToStep,
  viewUnavailable,
} from './menu.js';
import { setVibration } from './Touch.jsx';
import { initSound, playTick, setVolume, wakeSoundInXR } from './sound.js';
import { useViewKeys } from './viewKeys.js';
import { gyroName, gyroSupported, requestGyro, restoreGyro, subscribeGyro } from './gyro.js';
import { gyroUse, orbitUse } from './Gamepad.jsx';
import CameraPanel from './eye/CameraPanel.jsx';
import HeadGuide from './eye/HeadGuide.jsx';
import { useCameraTracking } from './eye/useCameraTracking.js';
import { cameraPanel, useCameraKey } from './cameraPanel.js';
import { ALLOW_CAMERAS, CAMERA_DEFAULTS, CAMERA_TOGGLES } from './eye/options.js';
import { choosePad, useGamepads } from './gamepads.js';

// View Mode: Normal and 3D: SBS (Half, for 3D TVs and projectors; Full, for
// phone viewers like Cardboard) are windowed; Display → 3D Depth and 3D
// Convergence set their eyes.
// The XR views start a session, only from a tap, as browsers require, as in
// the 4D viewer:
//   XR: Headset (headsets) starts an AR session where supported (so every
//   background, passthrough included, can be switched live), otherwise VR.
//   XR: Phone AR / Phone Viewer start one AR session (tracked by ARCore) that
//   the app draws as one view, or two lens-corrected eyes for a phone viewer;
//   switching between the two is live. Phones without AR get a view steered
//   by the motion sensors instead, with the rear camera for passthrough.

// kept as a reference: the store reads it whenever a session starts
const xrOptions = {
  // controllers and hands get ray / touch pointers by default, for the panel
  frameRate: 'high',
  // headset emulator on localhost during development only
  emulate: import.meta.env.DEV ? 'metaQuest3' : false,
  foveation: 0.5,
};
const store = createXRStore(xrOptions);

/**
 * The phone AR session: the library's defaults plus raw camera access, for
 * passthrough in stereo, and the store's overlay element as its DOM overlay,
 * where XR: Phone AR shows the menu.
 */
function enterPhoneAR() {
  xrOptions.customSessionInit = { ...PHONE_AR_SESSION_INIT, domOverlay: { root: store.getState().domOverlayRoot } };
  try {
    return store.enterAR(); // session options are built synchronously here
  } finally {
    xrOptions.customSessionInit = undefined;
  }
}

/** A headset's own browser (Quest, Pico, Wolvic). */
function isHeadsetBrowser() {
  return /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
}

/**
 * Phones and tablets, whose WebXR shows a single view. Detected by the
 * device rather than by WebXR support: some phone browsers also report VR.
 */
function isPhone() {
  if (isHeadsetBrowser()) return false;
  return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && canUseCardboard();
}

/** Play on Measure / Beat: a chord strummed, or just its root, or nothing (`mode` 'chord' | 'root' | 'off'). */
function playSelected(chord, mode, instrument) {
  if (!chord || mode === 'off') return;
  const notes = chordNotes(chord);
  playChord(mode === 'root' ? notes.slice(0, 1) : notes, instrument);
}

const SLIDER_SAVE_DELAY = 500; // ms a FilterFrame slider is still before it's saved

const describe = (e) => `${e?.name ?? 'Error'}${e?.message ? ` - ${e.message}` : ''}`;

function useMusicState() {
  // the music settings and progression start as they were left (see settings.js)
  const [saved] = useState(loadSettings);
  const [instrument, setInstrument] = useState(saved.instrument);
  const [scale, setScale] = useState(saved.scale);
  const [key, setKey] = useState(saved.key);
  const [tuning, setTuning] = useState(saved.tuning);
  const [quantize, setQuantize] = useState(saved.quantize); // steps per beat notes wait for (0: off)
  const [effects, setEffects] = useState(saved.effects); // the FilterFrame's effects switched in: id -> true (see EFFECTS)
  const [velocity, setVelocity] = useState(saved.velocity); // notes as loud as they're struck hard
  const [noteTouch, setNoteTouch] = useState(saved.noteTouch); // which notes sound at a touch and show bright: { chord, scale, off }
  const [playOnSelect, setPlayOnSelect] = useState(saved.playOnSelect); // Play on Measure: played on selecting a chord, and as each measure starts: 'off' | 'root' | 'chord'
  const [playOnBeat, setPlayOnBeat] = useState(saved.playOnBeat); // Play on Beat: played on each beat
  const [background, setBackground] = useState(saved.background); // 'solid' | 'skybox' | 'passthrough'
  const [volume, setVolumeLevel] = useState(saved.volume); // Accessibility: the interface's sounds (the menu tick)
  const [textSize, setTextSize] = useState(saved.textSize); // ...the panels' text and icons, a multiplier
  // ...being dragged: only its label shows the new size, until it's let go (the panels growing under
  // the pointer as it moved would move the slider under it too), as in physics-sandbox-threejs
  const [textSizeDragged, setTextSizeDragged] = useState(null);
  const textSizeDrag = useRef(null);
  const commitTextSize = useCallback(() => {
    const v = textSizeDrag.current;
    if (v == null) return;
    textSizeDrag.current = null;
    setTextSizeDragged(null);
    setTextSize(v);
  }, []);
  useEffect(() => {
    if (textSizeDragged == null) return;
    // (let go anywhere: the slider may not hear it)
    window.addEventListener('pointerup', commitTextSize);
    window.addEventListener('pointercancel', commitTextSize);
    return () => {
      window.removeEventListener('pointerup', commitTextSize);
      window.removeEventListener('pointercancel', commitTextSize);
    };
  }, [textSizeDragged != null, commitTextSize]); // eslint-disable-line react-hooks/exhaustive-deps
  const [vibration, setVibrationAmount] = useState(saved.vibration); // ...the controllers' haptics (see Touch.jsx)
  const [controllerGuide, setControllerGuide] = useState(saved.controllerGuide); // ...XR labels on the controllers' buttons
  const [vsync, setVSync] = useState(saved.vsync); // Display: frames paced by the display (see VSync.jsx)
  const [xrResolution, setXrResolution] = useState(saved.xrResolution); // Display: the headset's framebuffer scale
  const [stereoDepth, setStereoDepth] = useState(saved.stereoDepth); // ...3D Depth (3D: SBS)
  const [stereoConvergence, setStereoConvergence] = useState(saved.stereoConvergence); // ...3D Convergence, metres
  const [orbit, setOrbit] = useState(saved.orbit); // Controls → Orbit: 'user' | 'object' (Scene.jsx, Gamepad.jsx)
  const [gamepad, setGamepad] = useState(saved.gamepad); // Controls → Gamepad: the one last used, or one chosen (see gamepads.js)
  const [gyroTurning, setGyroTurning] = useState(saved.gyroTurning); // Controls: a gamepad's gyro turns the view (see gyro.js)
  const [gyroSensitivity, setGyroSensitivity] = useState(saved.gyroSensitivity); // ...how far
  const [camera, setCamera] = useState(() => Object.fromEntries(Object.keys(CAMERA_DEFAULTS).map((id) => [id, saved[id]]))); // Controls: Camera Tracking's (eye/options.js)
  const [menuOpen, setMenuOpen] = useState(true); // shared by the windowed and XR panels
  const [sections, setSections] = useState({ music: true }); // the menu's sections open: id -> true (see menu.js)
  const [dropdown, setDropdown] = useState(null); // the dropdown whose list is open
  const [bpm, setBpm] = useState(saved.bpm);
  const [beatsPerMeasure, setBeatsPerMeasure] = useState(saved.beatsPerMeasure);
  const [progression, setProgression] = useState(saved.progression); // chords: { root, type, modifier }, see music.js
  const [draft, setDraft] = useState(saved.draft); // the chord Add Chord adds: { degree, alteration, type, modifier }, see music.js
  const [savedProgressions, setSavedProgressions] = useState(loadSavedProgressions); // saved by name: see settings.js
  const [naming, setNaming] = useState(null); // the name being typed for Save, or null
  const [saveError, setSaveError] = useState(null); // why the last Save didn't, or null
  // a new key moves the progression with it: every chord's root by the same interval
  const keyWas = useRef(key);
  useEffect(() => {
    const interval = key - keyWas.current;
    keyWas.current = key;
    if (interval) setProgression((p) => p.map((chord) => ({ ...chord, root: mod12(chord.root + interval) })));
  }, [key]);
  // the FilterFrame's sliders, effect id -> 0..1: they move every frame while dragged, so they're no state (see SideFrames.jsx)
  const effectAmounts = useRef(saved.effectAmounts);
  const latest = useRef(null); // the settings as they are now, for saving the sliders with
  latest.current = { instrument, scale, key, tuning, quantize, effects, background, velocity, noteTouch, playOnSelect, playOnBeat, bpm, beatsPerMeasure, progression, draft, savedProgressions, volume, textSize, vibration, controllerGuide, vsync, xrResolution, stereoDepth, stereoConvergence, orbit, gamepad, gyroTurning, gyroSensitivity, ...camera };
  const save = useCallback(() => saveSettings({ ...latest.current, effectAmounts: effectAmounts.current }), []);
  useEffect(save, [save, instrument, scale, key, tuning, quantize, effects, background, velocity, noteTouch, playOnSelect, playOnBeat, bpm, beatsPerMeasure, progression, draft, volume, textSize, vibration, controllerGuide, vsync, xrResolution, stereoDepth, stereoConvergence, orbit, gamepad, gyroTurning, gyroSensitivity, camera]);
  // a slider moved: heard at once, and saved once it's been still a moment
  const saveTimer = useRef(null);
  const slideEffect = useCallback(
    (id, amount) => {
      effectAmounts.current[id] = amount;
      setEffectAmount(id, amount);
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(save, SLIDER_SAVE_DELAY);
    },
    [save],
  );
  // the sliders as they were left
  useEffect(() => {
    for (const [id, amount] of Object.entries(effectAmounts.current)) setEffectAmount(id, amount);
  }, []);

  const actions = useMemo(
    () => ({
      nextInstrument: (step = 1) => setInstrument((i) => cycle(INSTRUMENTS, i, step)),
      nextScale: (step = 1) => setScale((s) => cycle(SCALES, s, step)),
      nextKey: (step = 1) => setKey((k) => (k + step + 12) % 12),
      nextTuning: (step = 1) => setTuning((t) => cycle(TUNINGS, t, step)),
      toggleEffect: (id) => setEffects((e) => ({ ...e, [id]: !e[id] })),
      toggleEcho: () => setEffects((e) => ({ ...e, echo: !e.echo })),
      /** Every effect switched out (see App for the sliders). */
      clearEffects: () => setEffects(DEFAULT_SETTINGS.effects),
      toggleVelocity: () => setVelocity((v) => !v),
      /** Music → Chord / Scale / Off-scale Notes: `key` 'chord' | 'scale' | 'off' sounding at a touch, or not. */
      toggleNoteTouch: (key) => setNoteTouch((t) => ({ ...t, [key]: !t[key] })),
      toggleControllerGuide: () => setControllerGuide((v) => !v),
      toggleVSync: () => setVSync((v) => !v),
      toggleOrbit: () => setOrbit((v) => (v === 'object' ? 'user' : 'object')),
      setGamepad,
      toggleGyroTurning: () => setGyroTurning((v) => !v),
      setCamera: (change) => setCamera((c) => ({ ...c, ...change })),
      /** Accessibility's sliders: Volume, Text Size and Vibration (see menu.js), each kept on its steps. */
      commitTextSize,
      slide: (id, value) => {
        if (id === 'volume') setVolumeLevel(snapToStep(value, VOLUME));
        else if (id === 'textSize') setTextSizeDragged((textSizeDrag.current = snapToStep(value, TEXT_SIZE))); // (taken on release: commitTextSize)
        else if (id === 'vibration') setVibrationAmount(snapToStep(value, VIBRATION));
        else if (id === 'xrResolution') setXrResolution(snapToStep(value, XR_RESOLUTION));
        else if (id === 'stereoDepth') setStereoDepth(snapToStep(value, STEREO_DEPTH));
        else if (id === 'stereoConvergence') setStereoConvergence(snapToStep(value, STEREO_CONVERGENCE));
        else if (id === 'gyroSensitivity') setGyroSensitivity(snapToStep(value, GYRO_SENSITIVITY));
      },
      toggleMenu: () => setMenuOpen((v) => !v),
      toggleSection: (id) => {
        // one open at a time per level, to save the panel's height (threejs-ui): opening one closes the others
        // beside it; a section within another (Music → Chord) leaves the one it's in open
        const within = NESTED_SECTIONS[id];
        setSections((s) => (within ? { [within]: s[within], [id]: !s[id] } : { [id]: !s[id] }));
        setDropdown(null);
      },
      toggleDropdown: (id) => setDropdown((d) => (d === id ? null : id)),
      closeDropdown: () => setDropdown(null),
      /** A choice from a dropdown's list (see dropdownChoices), which then closes. */
      pick: (id, choice) => {
        ({
          instrument: setInstrument,
          quantize: setQuantize,
          playOnSelect: setPlayOnSelect,
          playOnBeat: setPlayOnBeat,
          scale: setScale,
          key: setKey,
          tuning: setTuning,
          bpm: setBpm,
          beats: setBeatsPerMeasure,
          // a degree's triad: its root unaltered, its quality the triad's
          degree: ({ step, chord }) => setDraft((d) => ({ ...d, degree: step, alteration: 0, type: chord.type })),
          alteration: (alteration) => setDraft((d) => ({ ...d, alteration })),
          quality: (type) => setDraft((d) => ({ ...d, type })),
          modifier: (modifier) => setDraft((d) => ({ ...d, modifier })),
          background: setBackground,
        })[id](choice);
        setDropdown(null);
      },
      addChord: (chord) => setProgression((p) => [...p, chord]),
      clearProgression: () => setProgression([]),
      /** Moves the chord at `from` to `to`, the others closing up around it. */
      moveChordTo: (from, to) =>
        setProgression((p) => {
          if (from === to || !p[from] || to < 0 || to >= p.length) return p;
          const next = [...p];
          next.splice(to, 0, ...next.splice(from, 1));
          return next;
        }),
      /**
       * Takes on what Analyze heard ({ bpm, beatsPerMeasure, key, scale,
       * chords }): the nearest tempo on offer, the meter, the key and scale,
       * and its chords as the progression (as they are: the key change mustn't move them).
       */
      applyAnalysis: (result) => {
        keyWas.current = result.key;
        setKey(result.key);
        setBpm(BPMS.reduce((best, b) => (Math.abs(b - result.bpm) < Math.abs(best - result.bpm) ? b : best)));
        setBeatsPerMeasure(BEATS_PER_MEASURE.includes(result.beatsPerMeasure) ? result.beatsPerMeasure : 4);
        setScale(SCALES.find((s) => s.id === result.scale) ?? SCALES[0]);
        setProgression(result.chords);
        setDropdown(null);
      },
      /** Replaces the progression with a stock one in `key`, and switches to its scale. */
      applyStock: (stock, key) => {
        setProgression(stockChords(stock, key));
        setScale(SCALES.find((s) => s.id === stock.scale));
        setDropdown(null);
      },
      removeChord: (index) => setProgression((p) => p.filter((_, i) => i !== index)),
      /** Save's name field opens, holding `name` to start from; typed into, it's `name`. */
      startNaming: (name) => {
        setNaming(name);
        setSaveError(null);
        setDropdown(null);
      },
      nameProgression: setNaming,
      cancelNaming: () => setNaming(null),
      /** Deletes the saved progression at `index`; the last one gone, Load's list closes. */
      deleteSavedProgression: (index) => {
        const next = latest.current.savedProgressions.filter((_, i) => i !== index);
        saveSavedProgressions(next); // smaller than before, so it always fits
        setSavedProgressions(next);
        setSaveError(null);
        if (!next.length) setDropdown(null);
      },
      /**
       * Saves the progression and its key as `name`: in place
       * of one already so named, else after the rest. If the browser won't
       * store it, nothing is saved and the panel says so.
       */
      saveProgression: (name) => {
        const { key, progression, savedProgressions: list } = latest.current;
        const entry = { name: name.trim(), key, chords: progression };
        const at = list.findIndex((p) => p.name === entry.name);
        const next = at < 0 ? [...list, entry] : list.map((p, i) => (i === at ? entry : p));
        if (!saveSavedProgressions(next)) {
          setSaveError(`Couldn't save "${entry.name}": this browser won't store it (its storage is full, or blocked for this site).`);
          return;
        }
        setSavedProgressions(next);
        setNaming(null);
        setSaveError(null);
      },
      /** Takes on a saved progression: its key, and its chords (as they are: the key change mustn't move them). The scale and tempo stay. */
      loadProgression: (saved) => {
        keyWas.current = saved.key;
        setKey(saved.key);
        setProgression(saved.chords);
        setDropdown(null);
      },
    }),
    [],
  );
  const state = {
    instrument,
    scale,
    key,
    tuning,
    quantize,
    effects,
    velocity,
    noteTouch,
    playOnSelect,
    playOnBeat,
    background,
    menuOpen,
    sections,
    dropdown,
    bpm,
    beatsPerMeasure,
    progression,
    draft,
    savedProgressions,
    naming,
    saveError,
    volume,
    textSize,
    textSizeDragged,
    vibration,
    controllerGuide,
    vsync,
    xrResolution,
    stereoDepth,
    stereoConvergence,
    orbit,
    gamepad,
    gyroTurning,
    gyroSensitivity,
    ...camera,
  };
  return [state, actions, { effectAmounts, slideEffect }];
}

function useKeyboard(actions, player) {
  useEffect(() => {
    const keymap = {
      Space: player.toggle,
      KeyP: player.toggle,
      Escape: player.stop,
      Enter: actions.toggleMenu,
      NumpadEnter: actions.toggleMenu,
    };
    // with Alt, the options (S alone strums: Gamepad.jsx)
    const altKeymap = {
      KeyI: actions.nextInstrument,
      KeyS: actions.nextScale,
      KeyK: actions.nextKey,
      KeyT: actions.nextTuning,
      KeyE: actions.toggleEcho,
    };
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.target.closest?.('input, select, textarea')) return;
      const action = (e.altKey ? altKeymap : keymap)[e.code];
      if (!action) return;
      e.preventDefault();
      action(e.shiftKey ? -1 : 1);
    };
    // a focused button would also take the space bar as a click, on its key up
    const onKeyUp = (e) => {
      if (e.code === 'Space' && !e.target.closest?.('input, select, textarea')) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [actions, player.toggle, player.stop]);
}

/**
 * The number keys choose a chord by scale degree, as if chosen on the
 * ChordFrame: 1 the I chord, 2 the ii... its 7th with Shift. A degree with no
 * chord in the chart (see keyChordChart), or beyond the scale, does nothing.
 */
function useDegreeKeys(chart, scale, chooseChord) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea')) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (!digit) return;
      e.preventDefault();
      const step = scale.steps[Number(digit[1]) - 1];
      const row = chart.find((r) => r.step === step);
      const chord = row && (e.shiftKey ? row.seventh : row.triad);
      if (chord) chooseChord(chord);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chart, scale, chooseChord]);
}

/** Turns sound on at the first tap or key press, which browsers need before playing it. */
function useAudioUnlock() {
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  }, []);
}

/** The selected instrument's sample: 'loading', { note } (its recorded pitch), or 'error'. */
function useInstrument(name) {
  const [loaded, setLoaded] = useState({});
  useEffect(() => {
    let live = true;
    loadInstrument(name).then(
      (sample) => live && setLoaded((l) => ({ ...l, [name]: sample })),
      (e) => {
        console.error(`[xr-music] could not load ${name}`, e);
        if (live) setLoaded((l) => ({ ...l, [name]: 'error' }));
      },
    );
    return () => {
      live = false;
    };
  }, [name]);
  return loaded[name] ?? 'loading';
}

function useXRSupport() {
  const vr = useXRSessionModeSupported('immersive-vr');
  const ar = useXRSessionModeSupported('immersive-ar');
  return { vr, ar, checked: vr !== undefined || ar !== undefined };
}

const getSessionActive = () => store.getState().session != null;
const getSessionMode = () => store.getState().mode ?? null;

/**
 * The menu on the screen, in front of whatever view is showing: the windowed
 * panel, or in XR: Phone AR the same panel over the camera. A touch on it
 * belongs to it, not to the AR session (no XR select), and `pressing` says
 * a finger is on it, so gaze play doesn't take it for one held on the view.
 */
function ScreenMenu({ menu, notes, pressing, viewToggle, performance }) {
  const layer = useRef(null);
  useEffect(() => {
    const el = layer.current;
    const swallow = (e) => e.preventDefault();
    const up = () => (pressing.current = false);
    el.addEventListener('beforexrselect', swallow);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('beforexrselect', swallow);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [pressing]);
  return (
    <div ref={layer} className="hud-stack" onPointerDown={() => (pressing.current = true)}>
      <Hud menu={menu} notes={notes} />
      <PerformancePanel panel={performance} onSelect={menu.onSelect} />
      {viewToggle && <ViewPanel {...viewToggle} />}
    </div>
  );
}

export default function App() {
  const [state, actions, { effectAmounts, slideEffect }] = useMusicState();
  const perfMenu = usePerformance('xr-music', { vsync: state.vsync });
  const [theme, setTheme] = useTheme('xr-music'); // Options → Display → Theme
  const player = useProgression(state.progression, state.bpm, state.beatsPerMeasure);
  useKeyboard(actions, player);
  // the playing (or paused) chord's notes, raised on the Fretboard; stopped, the key's triad is
  const currentChord = player.index != null ? state.progression[player.index] : null;
  // a chord chosen on the ChordFrame is raised instead, until the progression moves on or the key or scale changes
  const chart = useMemo(() => keyChordChart(state.key, state.scale), [state.key, state.scale]);
  const [chosenChord, setChosenChord] = useState(null);
  useEffect(() => setChosenChord(null), [player.index, player.measure, state.key, state.scale]);
  const raisedChord = chosenChord ?? currentChord;
  // ...on the ChordFrame too, where with neither it's the I chord, the key's triad the Fretboard raises then
  const shownChord = raisedChord ?? (state.scale.chord.length ? chart.find((row) => row.step === 0)?.triad : null) ?? null;
  const chordTones = useMemo(() => raisedChord && chordPitchClasses(raisedChord), [raisedChord]);
  const latestSelect = useRef({});
  latestSelect.current = { mode: state.playOnSelect, instrument: state.instrument };
  const chooseChord = useCallback((chord) => {
    setChosenChord(chord);
    playSelected(chord, latestSelect.current.mode, latestSelect.current.instrument);
  }, []);
  useDegreeKeys(chart, state.scale, chooseChord);
  // Accessibility: the page's panel takes Text Size from this (see styles.css), XR's from Scene; Vibration scales every pulse
  useEffect(() => document.documentElement.style.setProperty('--text-scale', String(state.textSize)), [state.textSize]);
  useEffect(() => {
    setVibration(state.vibration);
  }, [state.vibration]);
  // as the progression plays: Play on Measure's chord (or root) at the top of each measure, Play on Beat's
  // on every beat (on a measure's first, Play on Measure's instead, unless it's Off)
  const strum = useRef({});
  strum.current = { chord: currentChord, instrument: state.instrument, measure: state.playOnSelect, beat: state.playOnBeat };
  useEffect(() => {
    const { chord, instrument, measure, beat } = strum.current;
    if (!player.playing) return;
    playSelected(chord, player.beat === 0 && measure !== 'off' ? measure : beat, instrument);
  }, [player.playing, player.measure, player.beat]);
  useAudioUnlock();
  const sample = useInstrument(state.instrument);
  useEffect(() => {
    for (const [id, on] of Object.entries(state.effects)) setEffectOn(id, on);
  }, [state.effects]);
  // a FilterFrame switch pressed: an effect's switches it in or out; Reset puts every effect back as it started, switched out
  const pressEffectSwitch = useCallback(
    (id) => {
      if (id !== RESET_EFFECTS) return actions.toggleEffect(id);
      for (const { id: effect, amount } of EFFECTS) slideEffect(effect, amount);
      actions.clearEffects();
    },
    [actions, slideEffect],
  );
  // the beat (for the echo and quantizing) and how finely notes are quantized
  useEffect(() => setBeatGrid({ beat: 60 / state.bpm, division: state.quantize }), [state.bpm, state.quantize]);
  const cells = useMemo(() => buildCells(state.tuning, state.key, state.scale), [state.tuning, state.key, state.scale]);

  const support = useXRSupport();
  const sessionActive = useSyncExternalStore(store.subscribe, getSessionActive);
  const input = useSyncExternalStore(subscribeLastInput, getLastInput); // (the input last touched: Options → Controls shows it)
  // Accessibility → Volume: the interface's sounds (the menu tick); the page's first click or key lets them play, in XR (no clicks) the controllers' presses
  useEffect(() => setVolume(state.volume), [state.volume]);
  useEffect(initSound, []);
  useEffect(() => {
    const session = sessionActive && store.getState().session;
    return session ? wakeSoundInXR(session) : undefined;
  }, [sessionActive]);
  // ...and count as the input last touched (see controlsGuide.js)
  useEffect(() => {
    const session = sessionActive && store.getState().session;
    return session ? watchXRInput(session) : undefined;
  }, [sessionActive]);
  // Display → XR Resolution: the store reads it as a session starts; the session's own is fixed from then
  const [xrResolutionActive, setXrResolutionActive] = useState(null);
  useEffect(() => {
    if (!sessionActive) xrOptions.frameBufferScaling = state.xrResolution;
  }, [sessionActive, state.xrResolution]);
  useEffect(() => setXrResolutionActive(sessionActive ? (xrOptions.frameBufferScaling ?? 1) : null), [sessionActive]);
  const sessionMode = useSyncExternalStore(store.subscribe, getSessionMode);
  const xrSupported = Boolean(support.vr || support.ar);
  const phone = useMemo(isPhone, []);
  const headset = useMemo(isHeadsetBrowser, []);
  const passthroughAvailable = Boolean(support.ar) || phone;
  const [screenView, setScreenView] = useState('normal'); // outside XR: 'normal' | 'sbs' | 'sbsFull'
  const [phoneStereo, setPhoneStereo] = useState(true); // phone XR: two lens-corrected eyes
  const [handheld, setHandheld] = useState(false); // the motion-sensor view is showing (phones without AR)
  const holding = useRef(false); // a finger held on the motion-sensor view's screen
  const menuPressed = useRef(false); // a finger on the screen's menu (see ScreenMenu)
  // the last instrument an XR controller chose, for it alone: { hand, instrument, at } (see Scene.jsx)
  const [instrumentChoice, setInstrumentChoice] = useState(null);
  // Analyze: { status: 'idle' | 'recording' | 'recorded' | 'analyzing' | 'done' | 'error', seconds (while recording),
  // recordedSeconds (the recording kept), result, error } (see menu.js); the recording itself, kept for Analyze
  const [analysis, setAnalysis] = useState({ status: 'idle' });
  const recorded = useRef(null);
  const recordingSince = useRef(0);
  useEffect(() => {
    if (analysis.status !== 'recording') return;
    const tick = setInterval(() => setAnalysis((a) => ({ ...a, seconds: (performance.now() - recordingSince.current) / 1000 })), 250);
    return () => clearInterval(tick);
  }, [analysis.status]);
  /** Stop: the recording kept, for Analyze. */
  const finishRecording = () => {
    const take = stopRecording();
    if (!take) return;
    recorded.current = take;
    setAnalysis({ status: 'recorded', recordedSeconds: take.samples.length / take.sampleRate });
  };
  const finishLatest = useRef(finishRecording);
  finishLatest.current = finishRecording;
  /** Record / Stop. A new recording replaces the last, and what was found in it. */
  const toggleRecording = async () => {
    if (analysis.status === 'recording') return finishRecording();
    if (analysis.status === 'analyzing') return;
    try {
      await startRecording({ onLimit: () => finishLatest.current() });
      recorded.current = null;
      recordingSince.current = performance.now();
      setAnalysis({ status: 'recording', seconds: 0 });
    } catch (e) {
      // inside a headset's session the browser may not be able to ask
      const error = sessionActive && /refused/.test(e.message) ? 'Allow the microphone outside XR first' : e.message;
      setAnalysis((a) => ({ status: 'error', error, recordedSeconds: a.recordedSeconds }));
    }
  };
  /** Analyze: the kept recording worked out, once "Analyzing…" has had a frame to show. */
  const analyzeRecording = () => {
    const take = recorded.current;
    if (!take || analysis.status === 'recording' || analysis.status === 'analyzing') return;
    const recordedSeconds = take.samples.length / take.sampleRate;
    setAnalysis({ status: 'analyzing', recordedSeconds });
    setTimeout(() => {
      const result = analyze(take.samples, take.sampleRate);
      setAnalysis(result.error ? { status: 'error', error: result.error, recordedSeconds } : { status: 'done', result, recordedSeconds });
    }, 50);
  };
  const inXR = sessionActive || handheld;
  // derived from the session, so the panel can never disagree with what is showing
  const view = inXR ? (phone ? (phoneStereo ? 'phoneViewer' : 'phoneAR') : 'xr') : screenView;
  // XR: Phone AR shows the page's own menu in front of the scene, rather than a panel in it: over the
  // motion-sensor view, or in an AR session's DOM overlay (without one, the panel in the scene it is)
  const screenMenu = view === 'phoneAR' && (!sessionActive || store.getState().session?.domOverlayState != null);
  const [error, setError] = useState(null);
  // Controls → Gyro Turning: the pad picked before is found again by itself; Gyro Controller picks one (gyro.js)
  const gyro = useSyncExternalStore(subscribeGyro, gyroName);
  const [gyroStatus, setGyroStatus] = useState(null);
  useEffect(() => {
    restoreGyro();
  }, []);
  choosePad(state.gamepad); // (Gamepad.jsx reads only that one)
  const gamepads = useGamepads();
  gyroUse.on = state.gyroTurning && Boolean(gyro) && !inXR; // (the gamepad's frame reads it: Gamepad.jsx)
  orbitUse.on = state.orbit === 'object'; // Controls → Orbit (the right stick reads it: Gamepad.jsx)
  gyroUse.sensitivity = state.gyroSensitivity;
  // Controls → Camera Tracking: the camera, its panel, home (eye/useCameraTracking.js; the view's: HeadCamera.jsx)
  const tracking = useCameraTracking({ app: 'xr-music', settings: state, inXR });
  cameraPanel.open = tracking.open && !inXR;
  const openCameraPanel = () => {
    if (state.menuOpen) actions.toggleMenu();
    tracking.setOpen(true);
  };
  useCameraKey(inXR || !state.camera || tracking.open ? null : openCameraPanel);

  // into an XR view, straight from the tap
  const enterXR = async (stereo) => {
    setError(null);
    let label = 'AR';
    try {
      if (phone && support.ar) await enterPhoneAR();
      else if (phone) {
        enterCardboard({ landscape: stereo }).then((sensors) => {
          if (!sensors) console.warn('[xr-music] motion sensor access denied; the view will not follow the phone');
        });
        setHandheld(true);
      } else if (support.ar) await store.enterAR();
      else {
        label = 'VR';
        await store.enterVR();
      }
      return true;
    } catch (e) {
      console.error(`[xr-music] could not start ${label}`, e);
      setError(`Couldn't start ${label}: ${describe(e)}`);
      return false;
    }
  };
  /**
   * XR Resolution let go at a value other than the session's: the session ends and a new one
   * starts at the new framebuffer size. If the browser wants a fresh tap for it, the next tap
   * anywhere goes back in.
   */
  const restartXR = async () => {
    const session = store.getState().session;
    if (!session || handheld || state.xrResolution === xrResolutionActive) return;
    xrOptions.frameBufferScaling = state.xrResolution;
    const ended = new Promise((resolve) => session.addEventListener('end', resolve, { once: true }));
    session.end();
    await ended;
    if (await enterXR(phoneStereo)) return;
    setError('XR Resolution changed: tap anywhere to go back into XR');
    window.addEventListener(
      'pointerdown',
      () => {
        setError(null);
        enterXR(phoneStereo);
      },
      { once: true, capture: true },
    );
  };
  // out of XR
  const exitXR = () => {
    if (handheld) {
      exitCardboard();
      setHandheld(false);
    }
    store.getState().session?.end();
  };

  // the motion-sensor view: stereo wants landscape, mono can be held either way
  useEffect(() => {
    if (!handheld) return;
    if (phoneStereo) screen.orientation?.lock?.('landscape').catch(() => {});
    else screen.orientation?.unlock?.();
  }, [handheld, phoneStereo]);
  // leaving fullscreen (back gesture, Esc) also leaves the motion-sensor view
  useEffect(() => {
    if (!handheld) return;
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setHandheld(false);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [handheld]);

  /**
   * A menu choice. `source.hand` is the XR controller that made it, if one did:
   * an instrument chosen so is that controller's alone (see Scene.jsx).
   */
  const onSelect = (id, source = {}) => {
    playTick(); // (the menu tick, as in grid-game-threejs: every press; the sliders come by onSlide, so their drags don't)
    if (id === MENU_TOGGLE) actions.toggleMenu();
    else if (id === PERFORMANCE_TOGGLE) perfMenu.toggle();
    else if (id.startsWith(LINK_PREFIX)) openLink(id);
    else if (id.startsWith(SECTION_PREFIX)) actions.toggleSection(id.slice(SECTION_PREFIX.length));
    else if (id.startsWith(PICK_PREFIX)) {
      const [dropdownId, index] = id.slice(PICK_PREFIX.length).split(':');
      const choice = dropdownChoices(env, state)[dropdownId]?.[Number(index)];
      if (choice == null) return; // not a choice, or one this device can't have
      if (dropdownId === 'theme') {
        actions.closeDropdown();
        setTheme(choice);
      } else if (dropdownId === 'view') {
        actions.closeDropdown();
        selectView(choice);
      } else if (choice === ALLOW_CAMERAS) tracking.allow(); // (the browser's prompt; the list stays open, to choose from once they're named)
      else if (dropdownId === 'camera') {
        actions.closeDropdown();
        actions.setCamera({ camera: choice });
      } else if (dropdownId === 'gamepad') {
        actions.closeDropdown();
        actions.setGamepad(choice);
      } else if (dropdownId === 'stock') {
        // playing, it carries on with the new progression from its start; otherwise it's stopped
        if (player.playing) player.select(0);
        else player.stop();
        actions.applyStock(choice, state.key);
      } else if (dropdownId === 'load') {
        // as for a stock progression
        if (player.playing) player.select(0);
        else player.stop();
        actions.loadProgression(choice);
      } else {
        actions.pick(dropdownId, choice);
        if (dropdownId === 'instrument' && sessionActive && (source.hand === 'left' || source.hand === 'right'))
          setInstrumentChoice({ hand: source.hand, instrument: choice, at: performance.now() });
      }
    } else if (DROPDOWNS.includes(id)) actions.toggleDropdown(id);
    else if (id === 'velocity') actions.toggleVelocity();
    else if (NOTE_TOUCH.some((t) => t.id === id)) actions.toggleNoteTouch(NOTE_TOUCH.find((t) => t.id === id).key);
    else if (id === 'controllerGuide') actions.toggleControllerGuide();
    else if (id === 'vsync') actions.toggleVSync();
    else if (id === 'orbit') actions.toggleOrbit();
    else if (id === 'gyroTurning') actions.toggleGyroTurning();
    else if (CAMERA_TOGGLES.includes(id)) actions.setCamera({ [id]: !state[id] });
    else if (id === 'calibrate') openCameraPanel();
    else if (id === 'findGyro') {
      // (the browser's device chooser: it needs a click, so a gamepad's press may be refused)
      setGyroStatus(null);
      requestGyro()
        .then((found) => setGyroStatus(found === '' ? 'No Gyro in It' : null))
        .catch(() => setGyroStatus('Not Found'));
    }
    else if (id === 'play') player.toggle();
    else if (id.startsWith(CHORD_PREFIX)) {
      const index = Number(id.slice(CHORD_PREFIX.length));
      player.select(index);
      // playing, the progression plays it as it lands there (see above)
      if (!player.playing) playSelected(state.progression[index], state.playOnSelect, state.instrument);
    }
    else if (id === 'stop') player.stop();
    else if (id === 'record') toggleRecording();
    else if (id === 'analyze') analyzeRecording();
    else if (id === 'applyAnalysis' && analysis.result) {
      player.stop();
      actions.applyAnalysis(analysis.result);
    }
    else if (id === 'addChord') actions.addChord(builtChord(state.draft, state.key));
    else if (id === 'clearProgression') actions.clearProgression();
    else if (id === 'saveProgression') {
      // a controller in XR has no keyboard to name it with: it's saved under the next free "Progression N"
      const names = new Set(state.savedProgressions.map((p) => p.name));
      let n = state.savedProgressions.length + 1;
      while (names.has(`Progression ${n}`)) n++;
      if ('hand' in source) actions.saveProgression(`Progression ${n}`);
      else actions.startNaming(`Progression ${n}`);
    } else if (id === 'confirmSave' && state.naming?.trim()) actions.saveProgression(state.naming);
    else if (id === 'cancelSave') actions.cancelNaming();
  };
  /** A queued chord dragged to a new place ({ type: 'move', from, to }) or removed ({ type: 'remove', index }). */
  const onQueueEdit = (edit) => {
    if (edit.type === 'move') actions.moveChordTo(edit.from, edit.to);
    else if (edit.type === 'remove') actions.removeChord(edit.index);
  };
  const selectView = (next) => {
    const toXR = XR_VIEWS.includes(next);
    if (toXR) setPhoneStereo(next === 'phoneViewer');
    if (toXR && !inXR) {
      // if the session fails to start, the panel carries on from Normal
      setScreenView('normal');
      enterXR(next === 'phoneViewer');
    } else if (!toXR) {
      if (inXR) exitXR();
      setScreenView(next);
    }
  };

  // which XR path is running, shown on the panels
  const status = !inXR
    ? null
    : handheld
      ? `XR: motion sensors only (no walking), ${phoneStereo ? 'stereo' : 'mono'}`
      : phone
        ? `XR: phone AR, tracked, ${phoneStereo ? 'stereo' : 'mono'}`
        : `XR: headset ${sessionMode === 'immersive-ar' ? 'AR' : 'VR'}`;
  const env = { xrSupported, passthroughAvailable, checking: !support.checked, phone, headset, input, gyro: { supported: gyroSupported(), name: gyro, status: gyroStatus }, gamepads, cameras: tracking.cameras, cameraError: tracking.cameraError };
  // Alt + 2: Normal; Alt + 3: 3D: SBS (Half); Alt + P: Performance
  useViewKeys({
    view,
    views: cameraPanel.open ? [] : dropdownChoices(env, state).view, // (null for those this device can't have)
    pick: (next) => {
      playTick();
      selectView(next);
    },
    performance: () => {
      playTick();
      perfMenu.toggle();
    },
  });
  const labels = useMemo(() => possibleLabels({ xrSupported, passthroughAvailable, phone, headset }), [xrSupported, passthroughAvailable, phone, headset]);
  const menu = {
    title: MENU_TITLE,
    labels,
    status,
    open: state.menuOpen,
    items: menuItems({ ...state, theme, ...(state.textSizeDragged != null && { textSize: state.textSizeDragged }), view, player, analysis, xrResolutionActive }, { ...env, inXR }),
    onSelect,
    // a slider let go: XR Resolution, changed in a session, restarts it at the new size
    onSlide: (id, value, done) => {
      if (!done) actions.slide(id, value);
      else if (id === 'xrResolution') restartXR();
      else if (id === 'textSize') actions.commitTextSize(); // (let go: the panels take the new size)
    },
    onQueueEdit,
    onName: actions.nameProgression,
    // a saved progression dragged out of Load's list ("pick:load:<index>")
    onRemoveOption: (id) => {
      const [dropdownId, index] = id.slice(PICK_PREFIX.length).split(':');
      if (dropdownId === 'load') actions.deleteSavedProgression(Number(index));
    },
  };
  // the View panel's button: back to the Normal view in XR, or into XR: Headset where a headset can be used
  const viewToggle = inXR
    ? { icon: 'monitor', label: 'Normal view', onClick: () => selectView('normal') }
    : !viewUnavailable('xr', env)
      ? { icon: 'vr', label: 'XR: Headset', onClick: () => selectView('xr') }
      : null;
  // what the gamepad does in the scene, besides moving and playing (Gamepad.jsx)
  const padActions = { togglePlay: player.toggle, stop: player.stop, nextInstrument: actions.nextInstrument };
  const cameraTrouble = tracking.open ? null : tracking.error || tracking.cameraError; // (its panel, open, says it itself)
  // what's gone wrong, at the foot of the menu (threejs-ui README, Errors)
  const notes = [
    state.saveError && { text: state.saveError, error: true },
    sample === 'error' && { text: `Couldn't load ${state.instrument}.`, error: true },
    error && { text: error, error: true },
    cameraTrouble && { text: `Camera: ${cameraTrouble}`, error: true },
  ].filter(Boolean);
  menu.notes = notes; // (the XR panel shows them too)
  // the Header Label: the instrument, then the key and scale
  const header = { view: VIEW_ICONS[view], parts: [state.instrument, `${NOTE_NAMES[state.key]} ${state.scale.name}`] };

  return (
    <>
      <Canvas flat dpr={[1, 2]} events={sideBySideEvents} camera={{ position: [-0.5, 1.4, 2.4], fov: 50, near: 0.05, far: 200 }} onCreated={({ gl }) => setPerf({ renderer: gl })}>
        <XR store={store}>
          <VSync vsync={state.vsync} />
          <Scene
            cells={cells}
            chord={chordTones}
            chart={chart}
            selectedChord={shownChord}
            onChord={chooseChord}
            effectAmounts={effectAmounts}
            onEffectSlide={slideEffect}
            onEffectSwitch={pressEffectSwitch}
            state={{ ...state, view, stereo: phoneStereo, handheld, passthrough: state.background === 'passthrough' }}
            menu={menu}
            performance={perfMenu.panel}
            header={header}
            onExitXR={() => selectView('normal')}
            phone={phone}
            holding={holding}
            menuPressed={menuPressed}
            instrumentChoice={instrumentChoice}
            screenMenu={screenMenu}
            padActions={padActions}
            tracking={tracking}
          />
        </XR>
      </Canvas>
      {!inXR && (
        <HeaderLabel
          parts={header.parts}
          icons={headerIcons({ view: header.view, orbit: state.orbit === 'object', input, gyro: gyroUse.on, headTurning: tracking.headTurning, headTracking: tracking.headTracking })}
          sbs={STEREO_VIEWS.includes(view) ? (view === 'sbsFull' ? 'full' : 'half') : null}
        />
      )}
      {!inXR && (
        <>
          <HeadGuide guide={tracking.guide} sbs={STEREO_VIEWS.includes(view) ? (view === 'sbsFull' ? 'full' : 'half') : null} />
          {tracking.open && (
            <CameraPanel key={state.camera} tracker={tracking.tracker} settings={state} onSetting={actions.setCamera} onClose={() => tracking.setOpen(false)} />
          )}
        </>
      )}
      {handheld && <CardboardOverlay split={phoneStereo} onHold={(held) => (holding.current = held)} onExit={exitXR} />}
      {/* the menu on the screen: windowed, or over XR: Phone AR (in the AR session's DOM overlay, or over the motion-sensor view) */}
      {/* (the windowed 3D views draw it in the scene instead, for both eyes: see Scene.jsx) */}
      {((!inXR && !STEREO_VIEWS.includes(view)) || screenMenu) &&
        (sessionActive
          ? createPortal(<ScreenMenu menu={menu} notes={notes} pressing={menuPressed} viewToggle={viewToggle} performance={perfMenu.panel} />, store.getState().domOverlayRoot)
          : <ScreenMenu menu={menu} notes={notes} pressing={menuPressed} viewToggle={viewToggle} performance={perfMenu.panel} />)}
    </>
  );
}
