import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FRETS, SPACING } from './Fretboard.jsx';
import { MENU_TOGGLE, focusRows, snapToStep } from './menu.js';
import { STRUM } from './audio.js';
import { sameChord } from './music.js';
import { PERFORMANCE_TOGGLE } from './perf.js';
import { playTick } from './sound.js';
import { takeGyro } from './gyro.js';
import { recentreHead, unleaned } from './HeadCamera.jsx';
import { chosenPads } from './gamepads.js';
import { cameraPanel } from './cameraPanel.js';
import { getLastInput } from './controlsGuide.js';

// A gamepad, windowed (standard mapping; in XR the controllers are the gamepads, see Grab.jsx). The
// movement and the look are physics-sandbox-threejs's (its Gamepad.jsx):
//
// - The left stick moves you about (level, the way you face), the right looks round (turns the view
//   where it stands); the D-pad's up / down rise and sink. L3 (the left stick pressed in) moves you
//   twice as fast, until the stick's let go (back at rest).
// - A reticle in the middle of the view (shown while the gamepad's the input last touched) aims: A
//   plays the note under it, at full strength, and held, every note the aim passes over (a strum, as
//   the mouse's button held); RT does the same, as hard as it's pulled (how far it got before it
//   stopped). A or RT on a ChordFrame chord chooses it, as a click does. Without them, the reticle
//   touching a touch-to-play note (Options → Music's Chord / Scale / Off-scale Notes, shown bright)
//   sounds it, as the mouse's hover and the gaze do; the others need A or RT.
// - Y strums the board from the column aimed at: on each row, low to high, the first touch-to-play note
//   at that column or above it (a row with none is left out). The reticle aims it, or the mouse's cursor
//   if that was what was last in use (the ring then shown there), till the pad's used for something else.
//   The S key does the same, windowed, gamepad or not.
// - LB / RB: the chord of the key before / after the one raised (the ChordFrame's, in turn).
// - The D-pad's left / right: the instrument before / after (Alt + I, Alt + Shift + I).
// - X: Play / pause; B: Stop (Space / P, Esc).
// - Controls → Gyro Turning: turning the pad itself turns and tilts the view as the right stick looks
//   round (gyro.js, gyroUse), so the reticle aims with it; not while the pad's in the panel.
// - Start steps into Options (opening it), lighting its gear; there, again, it closes Options. In
//   Options the D-pad or the left stick steps through it, as laid out (menu.js's focusRows): up / down
//   a row (round from the bottom to the top), left / right along one, or, on a slider, set it. A
//   presses what's lit, B goes up a level (closes the dropdown or section it's in), and from the top
//   level, back out to the scene.
// - A click in the panel gives it the focus too (the window dimmed beneath it, gamepad or not; the pad
//   then steps on from the item clicked); a click outside it, or the panel closing, takes it away.

const DEAD_ZONE = 0.15;
const MOVE_SPEED = 1.5; // m/s at full tilt (as physics-sandbox's)
const SPRINT = 2; // L3: moving this many times as fast, until the left stick's let go
const LOOK_RATE = 1.5; // radians per second at full tilt
const PITCH_LIMIT = 0.05; // radians: the view looks no nearer straight up or down than this
const MENU_TILT = 0.6; // a stick tilted this far steps...
const MENU_REPEAT = [0.4, 0.12]; // ...again after this long held, then this often
const RT_START = 0.08; // RT pulled past this starts a strike; it sounds as the pull stops growing, as hard as it got
const RT_REST = 0.04; // ...and below this it's let go
const RETICLE_SIZE = 0.007; // the reticle's radius, a share of its distance (about 0.4°)
const RETICLE_DISTANCE = 2; // m: where it's drawn with nothing under it
const RETICLE_IDLE = '#ffffff';
const RETICLE_ON = '#5aa0ff'; // over a note or a chord: the sliders' blue
// the standard mapping's buttons
const BUTTON = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, view: 8, start: 9, L3: 10, R3: 11, up: 12, down: 13, left: 14, right: 15 };
const STRUM_HOLD = 1; // seconds a strum's synth notes sound at least; longer while Y (or S) is held
const STRUM_SETTLE = 0.1; // seconds for its cubes to be still again
const EDGES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'L3', 'R3', 'start', 'left', 'right']; // the buttons read by their press

/** Controls → Gyro Turning, as App.jsx last drew it: { on (and a gyro found, windowed), sensitivity }. */
export const gyroUse = { on: false, sensitivity: 1 };
/** Controls → Orbit: Object (`on`: the right stick orbits the point looked at), else User (it looks round where you stand). */
export const orbitUse = { on: false };

/**
 * Whether the options panel has the controls' focus, and where: { active, id (the control lit), parent
 * (the dropdown or section it's in, to fall back to when it's gone), frac (how far along its row, 0–1,
 * kept as the rows' lengths change), clicked (a click gave it: kept with no gamepad), dim (the window
 * dimmed meanwhile: not in the 3D views, whose panel is in the scene) }.
 */
const padMenu = { active: false, id: null, parent: null, frac: 0, clicked: false, dim: true };

/** The control `id` lit (null: none), the rest of the window dimmed while the panel has the focus. */
function light(id) {
  const on = padMenu.active && id != null;
  document.body.classList.toggle('menu-focus', padMenu.active && padMenu.dim);
  for (const el of document.querySelectorAll('[data-pad-focus]')) if (!on || el.dataset.menuId !== id) delete el.dataset.padFocus;
  if (!on) return;
  // (the page's panel, or the 3D views' copy, painted into the scene from its hidden element: DomPanel.jsx)
  for (const el of document.querySelectorAll(`[data-menu-id="${CSS.escape(id)}"]`)) {
    if (el.dataset.padFocus) continue;
    el.dataset.padFocus = '1';
    scrollToShow(el);
  }
}

/** Panel body scrolled so `el` shows (scrollIntoView would scroll the page to a hidden panel's copy, too). */
function scrollToShow(el) {
  const body = el.closest('.hud-body');
  if (!body) return;
  const r = el.getBoundingClientRect();
  const b = body.getBoundingClientRect();
  if (r.top < b.top) body.scrollTop -= b.top - r.top + 4;
  else if (r.bottom > b.bottom) body.scrollTop += r.bottom - b.bottom + 4;
}

/** The focus given up (the window undimmed, nothing lit). */
function unfocus() {
  padMenu.active = false;
  padMenu.clicked = false;
  light(null);
}

const shaped = (v) => (Math.abs(v) < DEAD_ZONE ? 0 : (v - Math.sign(v) * DEAD_ZONE) / (1 - DEAD_ZONE));

let activeIndex = null; // the pad last used (its index in getGamepads())

/** Whether a pad's being used: a button pressed, or a stick pushed past half way. */
const inUse = (p) => p.buttons.some((b) => b.pressed) || p.axes.some((v) => Math.abs(v) > 0.5);

/**
 * The pad last used, read: with more than one connected, whichever was last touched works the
 * controls; until one is, the first (standard mapping preferred). As physics-sandbox-threejs's.
 * `switched`: it's just taken over (its buttons held then aren't fresh presses).
 */
function readPad() {
  const pads = chosenPads();
  const used = pads.find((p) => p.index !== activeIndex && inUse(p));
  let switched = false;
  if (used) {
    switched = activeIndex != null;
    activeIndex = used.index;
  }
  let pad = pads.find((p) => p.index === activeIndex);
  if (!pad) {
    pad = pads.find((p) => p.mapping === 'standard') ?? pads[0];
    activeIndex = pad?.index ?? null;
  }
  if (!pad) return null;
  const pressed = (i) => Boolean(pad.buttons[i]?.pressed);
  const out = {
    switched,
    ls: { x: shaped(pad.axes[0] ?? 0), y: shaped(pad.axes[1] ?? 0) },
    rs: { x: shaped(pad.axes[2] ?? 0), y: shaped(pad.axes[3] ?? 0) },
    rt: pad.buttons[BUTTON.RT]?.value ?? 0,
  };
  for (const [name, i] of Object.entries(BUTTON)) out[name] = pressed(i);
  return out;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _offset = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _move = new THREE.Vector3();
const _centre = new THREE.Vector2(0, 0);
const _dir = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const _ray = new THREE.Ray();
const _inverse = new THREE.Matrix4();

/** The way the camera faces, level, and its right: into `_forward`, `_right`. */
function levelAxes(camera) {
  camera.getWorldDirection(_forward);
  _forward.y = 0;
  if (_forward.lengthSq() < 1e-8) _forward.set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0);
  _forward.normalize();
  _right.crossVectors(_forward, _up).normalize();
}

/**
 * The view turned where it stands: `yaw` radians to the left, `pitch` up (kept short of straight up
 * and down), the point looked at (`controls.target`) turned about the camera.
 */
export function look(camera, controls, yaw, pitch) {
  _offset.subVectors(controls.target, camera.position);
  if (yaw) _offset.applyQuaternion(_q.setFromAxisAngle(_up, yaw));
  if (pitch) {
    const angle = _offset.angleTo(_up); // (from straight up)
    const turned = THREE.MathUtils.clamp(angle - pitch, PITCH_LIMIT, Math.PI - PITCH_LIMIT);
    levelAxes(camera);
    _offset.applyQuaternion(_q.setFromAxisAngle(_right, angle - turned));
  }
  controls.target.copy(camera.position).add(_offset);
}

/**
 * Controls → Orbit: Object: the camera circled round the point looked at (`controls.target`), `yaw` radians
 * (+: the view turns left, as `look`'s), `pitch` (+: it looks up, the camera going under), kept short of
 * straight over or under it.
 */
export function orbitTarget(camera, controls, yaw, pitch) {
  _offset.subVectors(camera.position, controls.target);
  if (yaw) _offset.applyQuaternion(_q.setFromAxisAngle(_up, yaw));
  if (pitch) {
    const angle = _offset.angleTo(_up); // (the camera's, from straight above the point)
    const turned = THREE.MathUtils.clamp(angle + pitch, PITCH_LIMIT, Math.PI - PITCH_LIMIT);
    levelAxes(camera);
    _offset.applyQuaternion(_q.setFromAxisAngle(_right, turned - angle));
  }
  camera.position.copy(controls.target).add(_offset);
}

/** Whether a menu has the focus (the Camera Tracking panel too): the view isn't turned by the gyro or the head. */
export const menuFocused = () => padMenu.active || cameraPanel.open;

/** Where control `id` is in `rows` (focusRows'): { r, c }, or null. */
function find(rows, id) {
  if (id == null) return null;
  for (let r = 0; r < rows.length; r++) {
    const c = rows[r].findIndex((f) => f.id === id);
    if (c >= 0) return { r, c };
  }
  return null;
}

/**
 * The gamepad, windowed (`enabled`). `menu`: the options panel's model (App.jsx's: items, open,
 * onSelect, onSlide); `dim`: the window dimmed while it has the focus (the page's panel, not the 3D
 * views'). `board`, `chordFrame`: the Fretboard's and the ChordFrame's groups, aimed at; `press(source,
 * index | null, velocity)` sounds a note, `touch(source, indices)` several (Scene's useTouches), on the board's `cells`; `onChord(chord)` chooses one; `chart`
 * and `selectedChord`, the key's chords and the one raised, for LB / RB. `actions`: { togglePlay, stop,
 * nextInstrument(step) }.
 */
export function GamepadControls({ enabled, dim, menu, board, chordFrame, chart, selectedChord, cells, press, touch, onChord, actions }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const pointer = useThree((s) => s.pointer);
  const reticle = useRef(null);
  const reticleMaterial = useRef(null);
  const was = useRef({}); // the buttons last frame
  const steps = useRef({});
  const sliding = useRef(null);
  const wasOpen = useRef(false);
  const held = useRef(null); // a note being played: { index (the note sounding, or null between notes), velocity }
  const touched = useRef(null); // the note the reticle's touching and sounding, unpressed (a touch-to-play note: Music's Chord / Scale / Off-scale Notes)
  const sprint = useRef(null); // L3 pressed: twice as fast until the left stick rests ({ moved: since L3 })
  const trigger = useRef({ last: 0, struck: false }); // RT's pull last frame, and whether it's struck since it was let go
  const aimer = useRef('pad'); // what aims Y's strum: 'pad' (the reticle) or 'mouse' (its cursor)
  const strum = useRef(null); // the strum sounding: { indices, timers, until (performance.now(): it sounds till then at least) }
  const settling = useRef(null); // the last strum's cubes, just let go: { indices, until }
  const strumKey = useRef(false); // S held
  const latest = useRef(null);
  latest.current = { menu, chart, selectedChord, press, onChord, actions };
  padMenu.dim = dim;

  // Options open as the page starts: it has the focus (the rest dimmed), its gear lit, top left, until it's closed or a click
  // is elsewhere (as a click's, kept with no gamepad; run again on leaving XR, as physics-sandbox-threejs's Gamepad.jsx)
  useEffect(() => {
    if (!enabled || !latest.current.menu.open || padMenu.active) return;
    Object.assign(padMenu, { active: true, id: MENU_TOGGLE, parent: null, frac: 0, clicked: true });
    light(MENU_TOGGLE);
    requestAnimationFrame(() => padMenu.active && padMenu.id === MENU_TOGGLE && light(MENU_TOGGLE)); // (the panel drawn by then, if not yet)
  }, [enabled]);

  // a click (or tap) in the panel gives it the controls' focus, the item clicked lit for the gamepad; one outside takes it away
  useEffect(() => {
    if (!enabled) return;
    const onDown = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-panel="performance"]')) return; // (it never takes the focus, nor from Options)
      const stack = e.target instanceof Element && e.target.closest('.hud-stack');
      if (!stack) {
        if (padMenu.active) unfocus();
        return;
      }
      const id = e.target.closest('[data-menu-id]')?.dataset.menuId ?? null;
      const rows = focusRows(latest.current.menu);
      const at = find(rows, id);
      Object.assign(padMenu, { active: true, id, parent: null, clicked: true, frac: at ? rows[at.r][at.c].x : 0 });
      light(null); // (lit at the pad's next step)
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      if (padMenu.active) unfocus();
    };
  }, [enabled]);

  /** The note being played, or touched, let go. */
  const release = () => {
    if (held.current || touched.current != null) latest.current.press('pad', null);
    held.current = null;
    touched.current = null;
  };
  useEffect(() => () => release(), []); // eslint-disable-line react-hooks/exhaustive-deps

  /** The strum's notes let go, those still to come dropped. */
  const endStrum = () => {
    if (!strum.current) return;
    strum.current.timers.forEach(clearTimeout);
    settling.current = { indices: strum.current.indices, until: performance.now() + STRUM_SETTLE * 1000 };
    strum.current = null;
    touch('strum', []);
  };
  useEffect(() => endStrum, [cells, touch]); // eslint-disable-line react-hooks/exhaustive-deps -- (another board: its notes aren't these)

  /** Strums each row's first touch-to-play note at `column` or above, the lowest row first. */
  const startStrum = (column) => {
    endStrum();
    const indices = [];
    for (let row = 0; row < cells.length; row += FRETS) {
      for (let i = row + column; i < row + FRETS; i++) {
        if (!playableAt(i)) continue;
        indices.push(i);
        break;
      }
    }
    if (!indices.length) return;
    strum.current = {
      indices,
      timers: indices.map((_, k) => setTimeout(() => touch('strum', indices.slice(0, k + 1)), k * STRUM * 1000)),
      until: performance.now() + STRUM_HOLD * 1000,
    };
  };

  /** Strums from the column aimed at (by the reticle, or the mouse's cursor), if any. */
  const strumAimed = () => {
    const column = columnAt(aimer.current === 'mouse' ? pointer : _centre);
    if (column != null) startStrum(column);
  };
  latest.current.strumAimed = strumAimed;

  // S strums, as Y does
  useEffect(() => {
    if (!enabled) return;
    const onDown = (e) => {
      if (e.code !== 'KeyS' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.target.closest?.('input, select, textarea')) return;
      e.preventDefault();
      strumKey.current = true;
      latest.current.strumAimed();
    };
    const onUp = (e) => e.code === 'KeyS' && (strumKey.current = false);
    const onBlur = () => (strumKey.current = false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      strumKey.current = false;
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [enabled]);

  /** What's under the reticle, or at `point` of the view: { note (its index), chord, distance } or null. */
  const aimed = (point = _centre) => {
    const notes = board.current?.getObjectByName('Notes');
    const nodes = chordFrame.current?.getObjectByName('ChordNodes');
    const targets = [...(notes?.children ?? []), ...(nodes?.children ?? [])];
    if (!targets.length) return null;
    raycaster.setFromCamera(point, camera);
    const hit = raycaster.intersectObjects(targets, false)[0];
    if (!hit) return null;
    if (hit.object.parent === notes) return { note: notes.children.indexOf(hit.object), distance: hit.distance };
    return { chord: hit.object.userData.chord, distance: hit.distance };
  };

  /** The board's column at `point` of the view: of the note there, or between notes, of the board behind; null off it. */
  const columnAt = (point) => {
    const hit = aimed(point);
    if (hit) return hit.note != null ? hit.note % FRETS : null;
    if (!board.current) return null;
    raycaster.setFromCamera(point, camera);
    _ray.copy(raycaster.ray).applyMatrix4(_inverse.copy(board.current.matrixWorld).invert());
    const t = -_ray.origin.z / _ray.direction.z;
    if (!(t > 0) || !Number.isFinite(t)) return null;
    const x = (_ray.origin.x + t * _ray.direction.x) / SPACING + FRETS / 2;
    const y = (_ray.origin.y + t * _ray.direction.y) / SPACING + cells.length / FRETS / 2;
    return x >= 0 && x < FRETS && y >= 0 && y < cells.length / FRETS ? Math.floor(x) : null;
  };

  /** Whether a touch sounds the board's note `index` (Fretboard's userData.playable). */
  const playableAt = (index) => Boolean(board.current?.getObjectByName('Notes')?.children[index]?.userData.playable);

  useFrame((state, dt) => {
    const { menu, chart, selectedChord, press, onChord, actions } = latest.current;
    // the panel closed (its gear clicked, Enter, …): the focus goes with it
    if (padMenu.active && wasOpen.current && !menu.open) unfocus();
    wasOpen.current = menu.open;
    const pad = enabled ? readPad() : null;
    // Controls → Gyro Turning: the degrees the pad's turned since last frame (taken every frame, so none pile up while it's off)
    const gyro = takeGyro();
    if (gyroUse.on && enabled && controls && !menuFocused() && (gyro.yaw || gyro.pitch)) {
      const k = gyroUse.sensitivity * THREE.MathUtils.DEG2RAD;
      unleaned(camera, () => {
        look(camera, controls, gyro.yaw * k, gyro.pitch * k); // (yaw +: turned left; pitch +: up)
        controls.update();
      });
    }
    // the reticle: shown while the gamepad's in use in the scene, at what it's over (or a little way off), always the same size on the screen
    // (the mouse last in use, and the pad since only for Y: the ring's at the cursor, whose arrow is hidden)
    if (getLastInput() !== 'pad') aimer.current = 'mouse';
    else if (gyroUse.on || (pad && (pad.ls.x || pad.ls.y || pad.rs.x || pad.rs.y || Object.keys(BUTTON).some((b) => b !== 'Y' && pad[b])))) aimer.current = 'pad';
    const padInUse = enabled && !menuFocused() && getLastInput() === 'pad';
    const showReticle = padInUse && aimer.current === 'pad';
    const showCursor = padInUse && !showReticle;
    const aim = showReticle || held.current ? aimed() : null;
    if (strum.current && !strumKey.current && !(pad?.Y && !menuFocused()) && performance.now() >= strum.current.until) endStrum();
    const r = reticle.current;
    if (r) {
      r.visible = padInUse;
      if (padInUse) {
        const over = showCursor ? aimed(state.pointer) : aim;
        const distance = over?.distance ?? RETICLE_DISTANCE;
        if (showCursor) {
          raycaster.setFromCamera(state.pointer, camera);
          _dir.copy(raycaster.ray.direction);
        } else camera.getWorldDirection(_dir);
        r.position.copy(camera.position).addScaledVector(_dir, distance);
        r.quaternion.copy(camera.quaternion);
        r.scale.setScalar(distance * RETICLE_SIZE);
        reticleMaterial.current?.color.set(over ? RETICLE_ON : RETICLE_IDLE);
      }
    }
    if (!pad) {
      release();
      if (padMenu.active && (!enabled || !padMenu.clicked)) unfocus(); // (a click's focus kept without a gamepad)
      was.current = {};
      return;
    }
    // another pad taken over: what it holds down already isn't pressed now
    if (pad.switched) for (const b of EDGES) was.current[b] = pad[b];
    if (cameraPanel.open) {
      // (the Camera Tracking panel reads the pad itself; what's held as it closes isn't pressed then)
      release();
      for (const b of EDGES) was.current[b] = pad[b];
      return;
    }
    dt = Math.min(dt, 0.1);
    const now = state.clock.elapsedTime;
    const pressedNow = (b) => pad[b] && !was.current[b];
    /** Held over along `key` (dir -1, 0 or 1): -1 or 1 when it steps (at once, then again while held), else 0. */
    const step = (key, dir) => {
      const s = (steps.current[key] ??= { dir: 0, next: 0 });
      if (dir !== s.dir) {
        s.dir = dir;
        s.next = now + MENU_REPEAT[0];
        return dir;
      }
      if (dir && now >= s.next) {
        s.next = now + MENU_REPEAT[1];
        return dir;
      }
      return 0;
    };

    if (pressedNow('start')) {
      // Start: Options opened (or, open, entered) and stepped into, its gear lit; in it, Options closed
      release();
      if (padMenu.active && menu.open) {
        menu.onSelect(MENU_TOGGLE);
        unfocus();
      } else {
        if (!menu.open) menu.onSelect(MENU_TOGGLE);
        else playTick();
        Object.assign(padMenu, { active: true, id: MENU_TOGGLE, parent: null, frac: 0, clicked: false });
        light(MENU_TOGGLE);
      }
    } else if (padMenu.active) {
      // stepping through Options, as laid out
      release();
      const rows = [...focusRows(menu), [{ id: PERFORMANCE_TOGGLE, parent: null, x: 0 }]]; // (the Performance panel's button, beneath: the pad's way to it)
      let at = find(rows, padMenu.id) ?? find(rows, padMenu.parent) ?? { r: 0, c: 0 }; // (gone, a choice picked: its dropdown)
      const dy = step('y', (pad.down ? 1 : pad.up ? -1 : 0) || (pad.ls.y > MENU_TILT ? 1 : pad.ls.y < -MENU_TILT ? -1 : 0));
      if (dy) {
        const r = (at.r + dy + rows.length) % rows.length; // (round from the bottom to the top, and back)
        const off = (c) => Math.abs(rows[r][c].x - padMenu.frac);
        at = { r, c: rows[r].reduce((best, _, c) => (off(c) < off(best) - 1e-6 ? c : best), 0) }; // (the nearest across: the column's kept)
        playTick();
      }
      let item = rows[at.r][at.c];
      const dx = step('x', (pad.right ? 1 : pad.left ? -1 : 0) || (pad.ls.x > MENU_TILT ? 1 : pad.ls.x < -MENU_TILT ? -1 : 0));
      if (dx && item.slider) {
        const { value } = item.slider;
        const v = snapToStep(value + dx * item.slider.step, item.slider);
        if (v !== value) {
          menu.onSlide(item.id, v);
          sliding.current = { id: item.id, value: v };
        }
      } else if (dx) {
        const c = THREE.MathUtils.clamp(at.c + dx, 0, rows[at.r].length - 1);
        if (c !== at.c) {
          at = { r: at.r, c };
          item = rows[at.r][c];
          padMenu.frac = item.x;
          playTick();
        }
      }
      // a slider let go (no longer pushed along): as a drag's release (XR Resolution restarts the session, Text Size takes)
      if (!dx && !steps.current.x?.dir && sliding.current) {
        menu.onSlide(sliding.current.id, sliding.current.value, true);
        sliding.current = null;
      }
      if (pressedNow('A') && !item.slider) menu.onSelect(item.id, { hand: 'pad' }); // (a choice made by no hand: Save names it itself, as in XR)
      if (pressedNow('B')) {
        if (item.parent) {
          menu.onSelect(item.parent); // (up a level: the dropdown or section it's in closes, and is lit)
          item = { id: item.parent, parent: null };
        } else {
          padMenu.active = false;
          padMenu.clicked = false;
          playTick();
        }
      }
      padMenu.id = item.id;
      padMenu.parent = item.parent ?? null;
      light(padMenu.active ? padMenu.id : null);
    } else {
      // the scene: playing what's aimed at
      const tr = trigger.current;
      let strike = pressedNow('A') ? 1 : 0;
      if (pad.rt < RT_REST) tr.struck = false;
      else if (!tr.struck && pad.rt > RT_START && pad.rt <= tr.last) {
        strike ||= tr.last; // (the pull's stopped growing: struck as hard as it got)
        tr.struck = true;
      }
      tr.last = pad.rt;
      const holding = pad.A || pad.rt >= RT_REST;
      if (strike && aim?.chord) onChord(aim.chord);
      else if (strike && aim?.note != null) {
        press('pad', null); // (struck again, as a click does)
        press('pad', aim.note, strike);
        held.current = { index: aim.note, velocity: strike };
        touched.current = null;
      } else if (held.current && holding) {
        // held: every note the aim passes over (a strum); between notes, none
        const index = aim?.note ?? null;
        if (index !== held.current.index) {
          press('pad', index, held.current.velocity);
          held.current.index = index;
        }
      }
      if (held.current && !holding) {
        // let go on a touch-to-play note: it sounds on, as touched (else the next frame would strike it again)
        if (held.current.index != null && held.current.index === aim?.note && playableAt(aim.note)) {
          touched.current = held.current.index;
          held.current = null;
        } else release();
      }

      // Y: the board strummed from the column aimed at
      if (pressedNow('Y')) strumAimed();

      // LB / RB: the key's chord before / after the one raised
      if (pressedNow('LB') || pressedNow('RB')) {
        const rows = chart.filter((row) => row.triad);
        const by = pad.RB ? 1 : -1;
        const i = rows.findIndex((row) => sameChord(row.triad, selectedChord) || sameChord(row.seventh, selectedChord));
        const next = rows.length && rows[(((i < 0 ? (by > 0 ? -1 : 0) : i) + by) % rows.length + rows.length) % rows.length];
        if (next) onChord(next.triad);
      }
      // the D-pad's left / right: the instrument before / after; X play / pause; B stop
      if (pressedNow('left') || pressedNow('right')) actions.nextInstrument(pad.right ? 1 : -1);
      if (pressedNow('X')) actions.togglePlay();
      if (pressedNow('B')) actions.stop();
      if (pressedNow('R3')) recentreHead();

      // moving and looking round (L3: faster, until the left stick, pushed since, comes back to rest;
      // L3 may be pressed before the stick's pushed, or while it is)
      const stickAt = pad.ls.x || pad.ls.y;
      if (pressedNow('L3')) sprint.current = { moved: false };
      else if (sprint.current) {
        if (stickAt) sprint.current.moved = true;
        else if (sprint.current.moved && !pad.L3) sprint.current = null;
      }
      const rise = (pad.up ? 1 : 0) - (pad.down ? 1 : 0);
      if (controls && (pad.ls.x || pad.ls.y || pad.rs.x || pad.rs.y || rise)) {
        levelAxes(camera);
        _move
          .set(0, 0, 0)
          .addScaledVector(_right, pad.ls.x)
          .addScaledVector(_forward, -pad.ls.y)
          .addScaledVector(_up, rise)
          .multiplyScalar(MOVE_SPEED * (sprint.current ? SPRINT : 1) * dt);
        unleaned(camera, () => {
          camera.position.add(_move);
          controls.target.add(_move);
          if (orbitUse.on) orbitTarget(camera, controls, -pad.rs.x * LOOK_RATE * dt, -pad.rs.y * LOOK_RATE * dt);
          else look(camera, controls, -pad.rs.x * LOOK_RATE * dt, -pad.rs.y * LOOK_RATE * dt);
          controls.update();
        });
      }
    }
    // the reticle touching a touch-to-play note sounds it, as the mouse's hover and the gaze do (unless A / RT's playing)
    if (!held.current) {
      let note = showReticle && aim?.note != null && playableAt(aim.note) ? aim.note : null;
      // (a strummed cube shivers, its edge in and out of a reticle beside it: not struck again and again)
      const shivering = strum.current ?? (performance.now() < settling.current?.until ? settling.current : null);
      if (note !== touched.current && shivering?.indices.includes(note)) note = null;
      if (note !== touched.current) {
        press('pad', note);
        touched.current = note;
      }
    }
    for (const b of EDGES) was.current[b] = pad[b];
  });

  return (
    <mesh ref={reticle} visible={false} renderOrder={10000} frustumCulled={false} raycast={() => null}>
      <ringGeometry args={[0.55, 1, 32]} />
      <meshBasicMaterial ref={reticleMaterial} color={RETICLE_IDLE} transparent opacity={0.9} depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
