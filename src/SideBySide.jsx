import { useEffect, useMemo } from 'react';
import { events, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// 3D: SBS, side-by-side stereo: the left eye on the left half of the screen,
// the right on the right.
//   Half (3D TVs and projectors): each eye keeps the full screen's aspect, so
//     it is squeezed to half width; the display stretches each half back.
//   Full (phone viewers like Google Cardboard): each eye is drawn at its
//     half's own aspect, unsqueezed, seen through a lens per half.
// Display → 3D Depth scales the eyes' separation, and 3D Convergence sets the
// distance that sits at the screen's depth (the eyes' frusta are skewed to
// meet there, as in three's StereoCamera).

export const EYE_SEPARATION = 0.064; // metres

const _size = new THREE.Vector2();

// the eyes while the view is split, for pointer picking
let active = null;

/**
 * The Canvas's pointer events: as usual, except that while the view is
 * split, a pointer over either half picks what that half shows, seen from
 * that half's eye, so hovering a note works in both, and lands on what's
 * under it however near the camera it is (the menu: see Scene.jsx).
 */
export function sideBySideEvents(store) {
  return {
    ...events(store),
    compute(event, state) {
      const { width, height } = state.size;
      const x = active ? (event.offsetX % (width / 2)) * 2 : event.offsetX;
      state.pointer.set((x / width) * 2 - 1, -(event.offsetY / height) * 2 + 1);
      const eye = active && (event.offsetX < width / 2 ? active.cameraL : active.cameraR);
      if (eye) {
        // (the stereo camera leaves these to its renders)
        eye.updateMatrixWorld();
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      }
      state.raycaster.setFromCamera(state.pointer, eye || state.camera);
    },
  };
}

/**
 * Takes over rendering while mounted; the camera and orbit controls carry on as usual.
 * `full`: full side-by-side, else half. `depth`: a share of EYE_SEPARATION.
 * `convergence`: the screen's distance, in metres.
 */
export function SideBySide({ full = false, depth = 1, convergence = 10 }) {
  const stereo = useMemo(() => new THREE.StereoCamera(), []);
  useEffect(() => {
    active = stereo;
    return () => {
      active = null;
    };
  }, [stereo]);

  useFrame(({ gl, scene, camera }) => {
    stereo.eyeSep = EYE_SEPARATION * depth;
    stereo.aspect = full ? 0.5 : 1; // (each eye's aspect: the camera's times this)
    const focus = camera.focus;
    camera.focus = convergence; // (StereoCamera converges the eyes at the camera's focus)
    camera.updateMatrixWorld();
    stereo.update(camera);
    camera.focus = focus;
    gl.getSize(_size);
    const half = _size.x / 2;
    gl.setScissorTest(true);
    [stereo.cameraL, stereo.cameraR].forEach((eye, i) => {
      gl.setViewport(i * half, 0, half, _size.y);
      gl.setScissor(i * half, 0, half, _size.y);
      gl.render(scene, eye);
    });
    gl.setScissorTest(false);
    gl.setViewport(0, 0, _size.x, _size.y);
  }, 1); // priority > 0: R3F skips its own render while this runs

  return null;
}
