import Well from './Well.jsx';
import { Fragment, createContext, memo, useContext, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { MENU_TOGGLE, menuBlocks, rowSpans, splitLabel } from './menu.js';
import { isToggle, switchState, toggleProps } from './toggle.js';
import { elementAtPoint } from './DomPanel.jsx';

// The menu's panels, one set of templates for the page and for XR: the
// windowed options panel (Hud) and the View panel draw the shared menu model
// (see menu.js) as page elements; in XR, and in the windowed 3D views, the
// same elements are painted onto a panel in the scene (see DomPanel.jsx),
// with `xr` set for what differs there: sliders drawn as a track (a range
// input can't be dragged from a panel), the dragged chord's ghost kept on
// the panel, the panel resized within its own limits and its size kept on
// this device.
//
// Each control carries its id as `data-menu-id`; the one a gamepad has reached is marked
// `data-pad-focus` (see Gamepad.jsx), lit by the CSS.

/** Set inside an XR (or 3D view) panel: see above. */
const XrContext = createContext(false);

/** Holds on to pointer `e`, where it's a real one (a panel's pointers are routed by DomPanel instead). */
function capture(e) {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    // (a panel's pointer: DomPanel sends its events here while it's pressed)
  }
}

/** Where a dragged ghost goes: the pointer's place, on a panel relative to the panel (`el` is inside it). */
function ghostPlace(xr, el, x, y) {
  if (!xr) return { left: x, top: y };
  const r = el?.closest('.hud')?.getBoundingClientRect();
  return r ? { left: x - r.left, top: y - r.top } : { left: x, top: y };
}

/** "Name: Value": the name on the left, the value against the right edge; `toggle`: an On or Off as a switch (toggle.js). */
function Label({ text, toggle }) {
  const { name, value } = splitLabel(text);
  return (
    <span className="label">
      <span className="name">{value ? `${name}:` : name}</span>
      {value && (
        <span className="value" data-switch={toggle ? switchState(value) : undefined}>
          {value}
        </span>
      )}
    </span>
  );
}

/** What a button's right edge shows: a section's or a dropdown's chevron. */
function trailingIcon(item) {
  if (item.more) return 'more'; // (it opens a panel of its own)
  if (item.section) return item.section.open ? 'dropdownOpen' : 'dropdown';
  if (item.dropdown) return item.dropdown.open ? 'dropdownOpen' : 'dropdown';
  return null;
}

const DRAG_START = 6; // px the pointer moves before a press on a queued chord becomes a drag

/** The playing chord's background: its dark colour split into the measure's beats, the current one bright. */
function beatStyle({ color, dim, beats, beat }) {
  const from = (beat / beats) * 100;
  const to = ((beat + 1) / beats) * 100;
  return {
    background: `linear-gradient(to right, ${dim} ${from}%, ${color} ${from}%, ${color} ${to}%, ${dim} ${to}%)`,
    borderColor: color,
  };
}

/**
 * Dragging the progression's queued chords in the windowed panel: dropped on
 * another chord it moves there, dropped outside the panel it's removed.
 * Returns { drag, handlers(item) }: `drag` is { from, label, x, y, to,
 * outside } once the pointer has moved, for drawing.
 */
function useQueueDrag(onQueueEdit) {
  const [drag, setDrag] = useState(null);
  const current = useRef(null);
  const dragged = useRef(false); // a drag just ended: the click that follows isn't one
  const update = (next) => {
    current.current = next;
    setDrag(next);
  };
  const handlers = (item) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      capture(e);
      update({ from: item.queueIndex, label: item.label, startX: e.clientX, startY: e.clientY, moved: false });
    },
    onPointerMove: (e) => {
      const d = current.current;
      if (!d) return;
      const moved = d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_START;
      if (!moved) return;
      // what's under the pointer: another queued chord, the queue's frame (its end), or outside the panel
      const under = elementAtPoint(e.clientX, e.clientY);
      const chip = under?.closest('[data-queue-index]');
      const queue = under?.closest('[data-group="queue"]');
      const last = queue ? queue.querySelectorAll('[data-queue-index]').length - 1 : -1;
      update({
        ...d,
        moved,
        x: e.clientX,
        y: e.clientY,
        to: chip ? Number(chip.dataset.queueIndex) : queue ? last : null,
        outside: !under?.closest('.hud'),
      });
    },
    onPointerUp: () => {
      const d = current.current;
      update(null);
      dragged.current = Boolean(d?.moved);
      if (!d?.moved) return;
      if (d.outside) onQueueEdit({ type: 'remove', index: d.from });
      else if (d.to != null && d.to !== d.from) onQueueEdit({ type: 'move', from: d.from, to: d.to });
    },
    onPointerCancel: () => update(null),
    onDoubleClick: () => onQueueEdit({ type: 'remove', index: item.queueIndex }),
  });
  /** Whether a click on a queued chord is really the end of a drag (and forgets it). */
  const wasDrag = () => {
    const was = dragged.current;
    dragged.current = false;
    return was;
  };
  return { drag: drag?.moved ? drag : null, handlers, wasDrag };
}

/**
 * Dragging a choice out of a `removable` dropdown (Load's saved
 * progressions) in the windowed panel: dropped outside the panel, it's
 * removed (`onRemove(option id)`). Returns { drag, handlers(option),
 * wasDrag }: `drag` is { label, x, y, outside } once the pointer has moved,
 * for drawing.
 */
function useOptionDrag(onRemove) {
  const [drag, setDrag] = useState(null);
  const current = useRef(null);
  const dragged = useRef(false); // a drag just ended: the click that follows isn't one
  const update = (next) => {
    current.current = next;
    setDrag(next);
  };
  const handlers = (option) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      capture(e);
      update({ id: option.id, label: option.label, startX: e.clientX, startY: e.clientY, moved: false });
    },
    onPointerMove: (e) => {
      const d = current.current;
      if (!d) return;
      const moved = d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_START;
      if (!moved) return;
      const under = elementAtPoint(e.clientX, e.clientY);
      update({ ...d, moved, x: e.clientX, y: e.clientY, outside: !under?.closest('.hud') });
    },
    onPointerUp: () => {
      const d = current.current;
      update(null);
      dragged.current = Boolean(d?.moved);
      if (d?.moved && d.outside) onRemove?.(d.id);
    },
    onPointerCancel: () => update(null),
  });
  /** Whether a click on a choice is really the end of a drag (and forgets it). */
  const wasDrag = () => {
    const was = dragged.current;
    dragged.current = false;
    return was;
  };
  return { drag: drag?.moved ? drag : null, handlers, wasDrag };
}

/**
 * A slider's track on a panel: pressed or dragged along, it takes the value
 * there (on a step), and `onDone()` when it's let go; drawn as the page's range input is.
 */
function SliderTrack({ slider, label, disabled, onChange, onDone }) {
  const valueAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    return slider.min + t * (slider.max - slider.min);
  };
  const dragging = useRef(false);
  const at = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
  return (
    <span
      className="menu-track"
      role="slider"
      aria-label={label}
      aria-valuemin={slider.min}
      aria-valuemax={slider.max}
      aria-valuenow={slider.value}
      aria-disabled={disabled || undefined}
      onPointerDown={(e) => {
        if (disabled) return;
        dragging.current = true;
        capture(e);
        onChange(valueAt(e));
      }}
      onPointerMove={(e) => dragging.current && onChange(valueAt(e))}
      onPointerUp={() => {
        if (dragging.current) onDone();
        dragging.current = false;
      }}
      onPointerCancel={() => {
        if (dragging.current) onDone();
        dragging.current = false;
      }}
    >
      <span className="menu-track-fill" style={{ width: `${at}%` }} />
      <span className="menu-track-knob" style={{ left: `${at}%` }} />
    </span>
  );
}

function MenuButton({ item, onSelect, onSlide, onName, queue }) {
  const xr = useContext(XrContext);
  const trailing = !item.compact && trailingIcon(item);
  const queued = item.queueIndex != null;
  const drag = queue?.drag;
  const className = [
    'menu-btn',
    item.info && 'info',
    item.compact && 'compact',
    item.small && 'small',
    item.current && 'current',
    item.current && item.color && 'coloured',
    queued && 'queued',
    queued && drag?.from === item.queueIndex && 'dragging',
    queued && drag && !drag.outside && drag.to === item.queueIndex && drag.from !== item.queueIndex && 'drop-target',
  ]
    .filter(Boolean)
    .join(' ');
  // a field to type into, in a button's shape: Enter confirms (the button after it), Escape cancels (the one after that)
  if (item.input)
    return (
      <input
        className="menu-btn menu-input"
        value={item.input.value}
        placeholder={item.input.placeholder}
        aria-label={item.input.placeholder}
        maxLength={40}
        autoFocus
        onFocus={(e) => e.target.select()}
        onChange={(e) => onName?.(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSelect('confirmSave');
          else if (e.key === 'Escape') onSelect('cancelSave');
        }}
      />
    );
  // a slider: its name and value, the track on the right
  if (item.slider)
    return (
      <label className={`menu-btn menu-slider${item.disabled ? ' disabled' : ''}`} title={item.title} data-menu-id={item.id}>
        {item.icon && <Icon name={item.icon} />}
        <Label text={item.label} />
        {xr ? (
          <SliderTrack
            slider={item.slider}
            disabled={item.disabled}
            label={splitLabel(item.label).name}
            onChange={(value) => onSlide?.(item.id, value)}
            onDone={() => onSlide?.(item.id, item.slider.value, true)}
          />
        ) : (
          <input
            type="range"
            min={item.slider.min}
            max={item.slider.max}
            step={item.slider.step}
            value={item.slider.value}
            disabled={item.disabled}
            aria-label={splitLabel(item.label).name}
            onChange={(e) => onSlide?.(item.id, Number(e.target.value))}
            onPointerUp={(e) => onSlide?.(item.id, Number(e.target.value), true)}
            onKeyUp={(e) => onSlide?.(item.id, Number(e.target.value), true)}
          />
        )}
      </label>
    );
  // just text to read: a button's shape, not one
  if (item.info)
    return (
      <div className={className} title={item.title}>
        {!item.compact && item.icon && <Icon name={item.icon} />}
        {item.compact ? <span className="option-label">{item.label}</span> : <Label text={item.label} />}
      </div>
    );
  return (
    <button
      className={className}
      disabled={item.disabled}
      title={queued ? 'Click to go to this chord; drag to reorder; drag out of the panel or double-click to remove' : item.title}
      aria-expanded={item.dropdown ? item.dropdown.open : undefined}
      {...toggleProps(item)}
      aria-current={item.current || undefined}
      data-queue-index={queued ? item.queueIndex : undefined}
      data-menu-id={item.id}
      style={item.current && item.color ? beatStyle(item) : undefined}
      onClick={() => (!queued || !queue?.wasDrag()) && onSelect(item.id)}
      {...(queued && queue ? queue.handlers(item) : {})}
    >
      {!item.compact && item.icon && <Icon name={item.icon} />}
      {item.compact ? <span className="option-label">{item.label}</span> : <Label text={item.label} toggle={isToggle(item)} />}
      {trailing && <Icon name={trailing} />}
    </button>
  );
}

/**
 * An open dropdown's choices, `dropdown.columns` to a row beneath its button
 * (or its row). A `removable` dropdown's choices are dragged out of the panel
 * to remove them (see useOptionDrag).
 */
function MenuOptions({ dropdown, onSelect, optionDrag }) {
  const removable = dropdown.removable && optionDrag;
  return (
    <div className="menu-options" role="listbox" style={{ gridTemplateColumns: `repeat(${dropdown.columns ?? 2}, minmax(0, 1fr))` }}>
      {dropdown.options.map((option) => (
        <button
          key={option.id}
          className={[
            'menu-option',
            option.selected && 'selected',
            removable && 'removable',
            removable && optionDrag.drag?.id === option.id && 'dragging',
          ]
            .filter(Boolean)
            .join(' ')}
          role="option"
          data-menu-id={option.id}
          aria-selected={option.selected}
          aria-disabled={option.disabled || undefined}
          disabled={option.disabled}
          title={option.title ?? (removable ? 'Click to load; drag out of the panel to delete' : undefined)}
          onClick={() => (!removable || !optionDrag.wasDrag()) && onSelect(option.id)}
          {...(removable ? optionDrag.handlers(option) : {})}
        >
          {option.icon && <Icon name={option.icon} />}
          <span className="option-label">{option.label}</span>
          {option.selected && dropdown.checks !== false && <Icon name="check" />}
        </button>
      ))}
    </div>
  );
}

/** One row of buttons: a single button, or several in equal columns (see menuBlocks). */
function MenuRow({ row, onSelect, onSlide, onName, queue, optionDrag }) {
  // Options → Controls: a drawing of what the input last touched does (controlsGuide.js)
  if (row[0].well) return <Well rows={row[0].well} links={row[0].links} />;
  if (row[0].guide) return <div className="controls-guide" dangerouslySetInnerHTML={{ __html: row[0].guide.svg }} />;
  const open = row.find((item) => item.dropdown?.open);
  const buttons = row.map((item) => <MenuButton key={item.id} item={item} onSelect={onSelect} onSlide={onSlide} onName={onName} queue={queue} />);
  return (
    <>
      {row[0].row == null ? (
        buttons
      ) : (
        <div className="menu-row" style={{ gridTemplateColumns: rowSpans(row).map((span) => `minmax(0, ${span}fr)`).join(' ') }}>
          {buttons}
        </div>
      )}
      {open && <MenuOptions dropdown={open.dropdown} onSelect={onSelect} optionDrag={optionDrag} />}
    </>
  );
}

/** An icon's stand-in in the sizer: a blank box its size (every icon's 1.25em square), no SVG to parse. */
const SizerIcon = () => <span className="icon" style={{ width: '1.25em', height: '1.25em' }} />;

/** A label's stand-in in the sizer: as wide as its button would be. */
function SizerButton({ text, compact, icon = true, small, trailing = true, slider }) {
  return compact ? (
    <div className="menu-btn compact">
      <span className="option-label">{text}</span>
    </div>
  ) : (
    <div className={`menu-btn${small ? ' small' : ''}${slider ? ' menu-slider' : ''}`}>
      {icon && <SizerIcon />}
      <Label text={text} toggle />
      {trailing && <SizerIcon />}
      {slider && <input type="range" tabIndex={-1} readOnly />}
    </div>
  );
}

function MenuButtons({ items, labels, onSelect, onSlide, onQueueEdit, onName, onRemoveOption }) {
  const xr = useContext(XrContext);
  const list = useRef(null);
  const queue = useQueueDrag(onQueueEdit);
  const { drag } = queue;
  const optionDrag = useOptionDrag(onRemoveOption);
  return (
    <div className="menu-items" ref={list}>
      {menuBlocks(items).map((block, b) => {
        const rows = block.rows.map((row) => (
          <MenuRow key={row[0].id} row={row} onSelect={onSelect} onSlide={onSlide} onName={onName} queue={queue} optionDrag={optionDrag} />
        ));
        const content = block.group ? (
          <div key={`group-${block.group}`} className="menu-group" data-group={block.group}>
            {rows}
          </div>
        ) : (
          <Fragment key={`block-${b}`}>{rows}</Fragment>
        );
        // an open section's buttons, set in beneath its header like a dropdown's choices, a step for each section
        return block.indent ? (
          <div key={`indent-${b}`} className="menu-indent" style={{ marginLeft: `calc(var(--ui-indent) * ${block.indent})` }}>
            {content}
          </div>
        ) : (
          content
        );
      })}
      {/* the dragged chord, following the pointer; red where letting go removes it */}
      {drag && (
        <div className={`queue-ghost${drag.outside ? ' outside' : ''}`} style={ghostPlace(xr, list.current, drag.x, drag.y)} aria-hidden="true">
          {drag.outside ? `Remove ${drag.label}` : drag.label}
        </div>
      )}
      {/* ...and a dragged saved progression, red where letting go deletes it */}
      {optionDrag.drag && (
        <div className={`queue-ghost${optionDrag.drag.outside ? ' outside' : ''}`} style={ghostPlace(xr, list.current, optionDrag.drag.x, optionDrag.drag.y)} aria-hidden="true">
          {optionDrag.drag.outside ? `Delete ${optionDrag.drag.label}` : optionDrag.drag.label}
        </div>
      )}
      {/* invisible, zero-height copies of every possible label (and row of them): they set the panel's width */}
      <MenuSizer labels={labels} />
    </div>
  );
}

const widestCache = new WeakMap(); // possibleLabels' list -> widestLabels'
const SIZER_KEEP = 3; // the sizer keeps this many of the widest texts per place (a margin for the canvas's guess at the fonts)

/**
 * The few of `labels` (possibleLabels') that could be the widest: among labels laid out alike (the
 * same row's shape: its spans, icons, chevrons, sliders, size and indent), only the longest texts
 * in each column can set the width, so the rest are dropped. possibleLabels lists thousands (every
 * key × chord × modifier…), and building and laying out all of them each time Options opened froze
 * the page for half a second or more. Texts are ranked by a canvas's measure, in one font; each
 * button's padding and icons are the same for every label of its shape, so only the text decides.
 */
function widestLabels(labels) {
  const g = document.createElement('canvas').getContext('2d');
  g.font = `14px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
  const widths = new Map();
  const width = (text) => {
    let w = widths.get(text);
    if (w == null) widths.set(text, (w = g.measureText(text).width));
    return w;
  };
  const shapes = new Map(); // a shape -> its labels
  for (const entry of labels) {
    const shape =
      typeof entry === 'string'
        ? ''
        : JSON.stringify([entry.small, entry.compact, entry.group, entry.indent, entry.row.map(({ span, icon, trailing, slider }) => [span, icon, trailing, slider])]);
    if (!shapes.has(shape)) shapes.set(shape, []);
    shapes.get(shape).push(entry);
  }
  const kept = new Set();
  for (const entries of shapes.values()) {
    const columns = typeof entries[0] === 'string' ? 1 : entries[0].row.length;
    for (let c = 0; c < columns; c++) {
      const text = (entry) => (typeof entry === 'string' ? entry : entry.row[c].text);
      [...entries].sort((a, b) => width(text(b)) - width(text(a))).slice(0, SIZER_KEEP).forEach((entry) => kept.add(entry));
    }
  }
  return labels.filter((entry) => kept.has(entry));
}

/**
 * Invisible, zero-height copies of the possible labels (and rows of them) that could be the widest
 * (widestLabels), which set the panel's width. They never change, so a menu update doesn't
 * re-render them.
 */
const MenuSizer = memo(function MenuSizer({ labels: all }) {
  // (worked out once per list: the panel unmounts its sizer when closed)
  let labels = widestCache.get(all);
  if (!labels) widestCache.set(all, (labels = widestLabels(all)));
  return (
    <div className="menu-sizer" aria-hidden="true">
      {labels.map((entry) => {
        if (typeof entry === 'string') return <SizerButton key={entry} text={entry} />;
        // each column its shares: under max-content sizing, the grid makes every share as wide as the neediest column's
        const row = (
          <div className="menu-row sizer-row" style={{ gridTemplateColumns: entry.row.map(({ span }) => `${span}fr`).join(' ') }}>
            {entry.row.map(({ text, icon, trailing, slider }, i) => (
              <SizerButton key={i} text={text} compact={entry.compact} icon={icon} small={entry.small} trailing={trailing} slider={slider} />
            ))}
          </div>
        );
        const key = JSON.stringify(entry);
        const framed = entry.group ? <div className="menu-group">{row}</div> : row;
        return entry.indent ? (
          <div key={key} className="menu-indent" style={{ marginLeft: `calc(var(--ui-indent) * ${entry.indent})` }}>
            {framed}
          </div>
        ) : (
          <Fragment key={key}>{framed}</Fragment>
        );
      })}
    </div>
  );
});

/**
 * The View panel, beneath the options, as grid-game-threejs's: one button that switches between
 * the Normal view (the monitor) and XR: Headset (the headset), showing the one it switches to.
 */
export function ViewPanel({ icon, label, onClick, xr = false }) {
  return (
    <aside className={`hud collapsed${xr ? ' xr' : ''}`}>
      <header>
        <button className="collapse" onClick={onClick} aria-label={label} title={label}>
          <Icon name={icon} />
        </button>
      </header>
    </aside>
  );
}

const HUD_MIN = { width: 220, height: 120 }; // px: the smallest the panel can be dragged to
const HUD_MARGIN = 12; // px kept clear between the panel and the window's right and bottom edges
const XR_MAX = { width: 1400, height: 1500 }; // px: the largest a panel can be dragged to (about a metre)
const XR_SIZE_KEY = 'xr-music-panel-size'; // the XR options panel's size, kept on this device
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));

function loadSize(key) {
  try {
    const s = key && JSON.parse(localStorage.getItem(key));
    return Number.isFinite(s?.width) && Number.isFinite(s?.height) ? s : null;
  } catch {
    return null;
  }
}
function saveSize(key, size) {
  if (!key) return;
  try {
    if (size) localStorage.setItem(key, JSON.stringify(size));
    else localStorage.removeItem(key);
  } catch {
    // (storage blocked: it's forgotten)
  }
}

/**
 * Panel `panel`'s (a ref) size, dragged to by its corner grip, on the page or (`xr`) in the scene; kept on this
 * device under `key`, if any: { size, setSize, startResize }.
 */
function usePanelResize(panel, xr, key) {
  const [size, setSizeState] = useState(() => loadSize(key)); // { width, height } in px, or null to fit the buttons
  const setSize = (next) => {
    setSizeState(next);
    saveSize(key, next);
  };
  const startResize = (e) => {
    e.preventDefault();
    const grip = e.currentTarget;
    capture(e);
    const box = panel.current.getBoundingClientRect();
    const from = { x: e.clientX, y: e.clientY };
    // on the page, kept inside the window; on a panel, within XR_MAX
    const maxW = xr ? XR_MAX.width : window.innerWidth - box.left - HUD_MARGIN;
    const maxH = xr ? XR_MAX.height : window.innerHeight - box.top - HUD_MARGIN;
    const onMove = (m) =>
      setSize({
        width: clamp(box.width + m.clientX - from.x, HUD_MIN.width, maxW),
        height: clamp(box.height + m.clientY - from.y, HUD_MIN.height, maxH),
      });
    const onUp = () => {
      grip.removeEventListener('pointermove', onMove);
      grip.removeEventListener('pointerup', onUp);
      grip.removeEventListener('pointercancel', onUp);
    };
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerup', onUp);
    grip.addEventListener('pointercancel', onUp);
  };
  return { size, setSize, startResize };
}

/**
 * The Performance panel (perf.js, usePerformance.js): `panel`, the menu template's, with `notes` ([{ text, error }]: what's gone wrong) at its foot; `onSelect(id)`: its button's.
 * It never takes the keys' focus. Beneath the View panel on the page, a panel of its own in XR (`xr`).
 */
export function PerformancePanel({ panel, onSelect, xr = false }) {
  const element = useRef(null);
  const { size, setSize, startResize } = usePanelResize(element, xr, xr ? 'xr-music.performance-size-xr' : 'xr-music.performance-size');
  const { toggle, open, notes = [] } = panel;
  const style = open && size ? { width: size.width, maxHeight: size.height } : undefined; // (never taller than its rows)
  return (
    <aside className={`hud${open ? '' : ' collapsed'}${xr ? ' xr' : ''}`} data-panel="performance" ref={element} style={style} onMouseDown={(e) => e.preventDefault()}>
      <header>
        <button className="collapse" onClick={() => onSelect(toggle.id)} aria-label={toggle.label} aria-expanded={open} title={toggle.label} data-menu-id={toggle.id}>
          <Icon name="performance" />
        </button>
        {open && <h1>{panel.title}</h1>}
      </header>
      {open && (
        <div className="hud-body">
          {panel.items.map((item) => (
            <Well key={item.id} rows={item.well} />
          ))}
          {notes.map(({ text, error }) => (
            <p key={text} className={error ? 'note error' : 'note'} role={error ? 'alert' : undefined}>
              {text}
            </p>
          ))}
        </div>
      )}
      {open && <div className="hud-resize" onPointerDown={startResize} onDoubleClick={() => setSize(null)} title="Drag to resize (double-click: reset)" />}
    </aside>
  );
}

/**
 * The options panel: draws the shared menu model, on the page or (`xr`) on a
 * panel in the scene. Its corner grip resizes it (double-click fits it to
 * its buttons again); the size holds while it's closed and opened again, and
 * a panel's is kept on this device.
 */
export function Hud({ menu, xr = false }) {
  const panel = useRef(null);
  const { size, setSize, startResize } = usePanelResize(panel, xr, xr ? XR_SIZE_KEY : null);
  // the gear, top left, opens and closes the panel; closed, the panel holds just the gear
  const gear = (
    <button
      className="collapse"
      onClick={() => menu.onSelect(MENU_TOGGLE)}
      aria-label={menu.open ? 'Hide options' : 'Show options'}
      aria-expanded={menu.open}
      title="Options"
      data-menu-id={MENU_TOGGLE}
    >
      <Icon name="gear" />
    </button>
  );
  if (!menu.open) {
    return (
      <aside className={`hud collapsed${xr ? ' xr' : ''}`}>
        <header>{gear}</header>
      </aside>
    );
  }
  return (
    <XrContext.Provider value={xr}>
      <aside className={`hud${xr ? ' xr' : ''}`} ref={panel} style={size ? { width: size.width, height: size.height, maxHeight: 'none' } : undefined}>
        <header>
          {gear}
          <h1>{menu.title}</h1>
        </header>

        <div className="hud-body">
          {menu.status && <p className="stats">{menu.status}</p>}
          <MenuButtons
            items={menu.items}
            labels={menu.labels}
            onSelect={menu.onSelect}
            onSlide={menu.onSlide}
            onQueueEdit={menu.onQueueEdit}
            onName={menu.onName}
            onRemoveOption={menu.onRemoveOption}
          />
        </div>
        <div className="hud-resize" onPointerDown={startResize} onDoubleClick={() => setSize(null)} title="Drag to resize (double-click: reset)" />
      </aside>
    </XrContext.Provider>
  );
}

