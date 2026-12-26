import { useRef } from 'react';
import { DomPanel } from './DomPanel.jsx';
import { Hud, PerformancePanel, ViewPanel } from './Menu.jsx';

// The panels in XR (and the windowed 3D views' menu): the page's own
// options panel and View panel (see Menu.jsx), with `xr` set, shown as
// panels in the scene (see DomPanel.jsx).

/**
 * The options panel. `menu` is the page's (see App.jsx); a choice made from
 * it carries the controller (or hand) that made it, as `{ hand }`, for
 * choices that belong to one (an instrument). `performance`: the Performance
 * panel's model, to show it beneath (the 3D views: in XR it's a panel of its
 * own, XRPerformancePanel). `overlay`, `stickBusy`: see
 * DomPanel.
 */
export function XRMenuPanel({ menu, performance, overlay, stickBusy, groupRef, ...groupProps }) {
  const hand = useRef(undefined);
  const panelMenu = { ...menu, onSelect: (id) => menu.onSelect(id, { hand: hand.current }) };
  return (
    <DomPanel overlay={overlay} stickBusy={stickBusy} onSource={(h) => (hand.current = h)} groupRef={groupRef} {...groupProps}>
      {performance ? (
        <div className="panel-column">
          <Hud menu={panelMenu} notes={menu.notes} xr />
          <PerformancePanel panel={performance} onSelect={menu.onSelect} xr />
        </div>
      ) : (
        <Hud menu={panelMenu} notes={menu.notes} xr />
      )}
    </DomPanel>
  );
}

/** The Performance panel (`panel`: its model); `onSelect(id)`: its button's. */
export function XRPerformancePanel({ panel, onSelect, stickBusy, groupRef, ...groupProps }) {
  return (
    <DomPanel stickBusy={stickBusy} groupRef={groupRef} {...groupProps}>
      <PerformancePanel panel={panel} onSelect={onSelect} xr />
    </DomPanel>
  );
}

/** The View panel: its button leaves XR for the Normal view (`onSelect`). */
export function XRViewPanel({ onSelect, groupRef, ...groupProps }) {
  return (
    <DomPanel groupRef={groupRef} {...groupProps}>
      <ViewPanel icon="monitor" label="Normal view" onClick={onSelect} xr />
    </DomPanel>
  );
}
