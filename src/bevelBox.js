import * as THREE from 'three';

/**
 * A box `w` × `h` × `d` with its edges and corners cut off by `bevel` (a 45° chamfer,
 * shaded smooth: it rounds from one face to the next, the faces themselves flat). Its material groups are BoxGeometry's (+x, -x, +y, -y, +z the front, -z), so the
 * same material arrays work; the bevels take group 0's (the sides'). Each face's UVs span its flat
 * part, so a label on the front shows whole, inside the bevels.
 */
export function bevelBoxGeometry(w, h, d, bevel) {
  const half = [w / 2, h / 2, d / 2];
  const inner = half.map((v) => Math.max(v - bevel, 0));
  const groups = [[], [], [], [], [], []]; // triangles per group: [[x, y, z, u, v] × 3]
  const point = (a, sa, b, sb, c, sc, onA) => {
    // a vertex with axis a on its face (sa: its side), b and c inset (sb, sc: their sides); onA: the outer face is a's
    const p = [0, 0, 0];
    p[a] = sa * (onA ? half[a] : inner[a]);
    p[b] = sb * inner[b];
    p[c] = sc * inner[c];
    return p;
  };
  const tri = (group, ...ps) => groups[group].push(ps);
  const quad = (group, p0, p1, p2, p3) => {
    tri(group, p0, p1, p2);
    tri(group, p0, p2, p3);
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3;
    const c = (a + 2) % 3;
    for (const sa of [1, -1]) {
      // the face's flat part
      const face = 2 * a + (sa > 0 ? 0 : 1);
      quad(face, point(a, sa, b, -1, c, -1, true), point(a, sa, b, 1, c, -1, true), point(a, sa, b, 1, c, 1, true), point(a, sa, b, -1, c, 1, true));
      // the bevel along its edge with each face of axis b (each edge once: a's faces with b's)
      for (const sb of [1, -1]) {
        const onA = (sc) => point(a, sa, b, sb, c, sc, true);
        const onB = (sc) => point(b, sb, c, sc, a, sa, true);
        quad(0, onA(-1), onA(1), onB(1), onB(-1));
      }
    }
  }
  // the corners: a triangle where three bevels meet
  for (const sx of [1, -1])
    for (const sy of [1, -1])
      for (const sz of [1, -1]) {
        const s = [sx, sy, sz];
        const corner = (a) => {
          const p = s.map((v, i) => v * inner[i]);
          p[a] = s[a] * half[a];
          return p;
        };
        tri(0, corner(0), corner(1), corner(2));
      }

  const positions = [];
  const normals = [];
  const uvs = [];
  const geometry = new THREE.BufferGeometry();
  let start = 0;
  const _n = new THREE.Vector3();
  const _e1 = new THREE.Vector3();
  const _e2 = new THREE.Vector3();
  groups.forEach((triangles, group) => {
    const axis = group >> 1;
    const sign = group % 2 ? -1 : 1;
    for (let [p0, p1, p2] of triangles) {
      // facing out (the box is convex, about the origin)
      _e1.fromArray(p1).sub(_n.fromArray(p0));
      _e2.fromArray(p2).sub(_n);
      _n.crossVectors(_e1, _e2);
      const centroid = [0, 1, 2].map((i) => p0[i] + p1[i] + p2[i]);
      if (_n.x * centroid[0] + _n.y * centroid[1] + _n.z * centroid[2] < 0) [p1, p2] = [p2, p1];
      for (const p of [p0, p1, p2]) {
        positions.push(...p);
        // every vertex is a corner of one face's flat part: that face's normal, so the bevels blend between them
        normals.push(...p.map((v, i) => (Math.abs(v) === half[i] ? Math.sign(v) : 0)));
        // BoxGeometry's orientation per face, over its flat part (0..1); the bevels' are unused
        const [u, v] = faceUv(axis, sign, p, inner);
        uvs.push(u, v);
      }
    }
    const count = triangles.length * 3;
    geometry.addGroup(start, count, group);
    start += count;
  });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A point's UV on face `axis` (`sign` its side) as BoxGeometry lays them, 0..1 over the face's flat part. */
function faceUv(axis, sign, p, inner) {
  const t = (i) => (inner[i] ? (p[i] / inner[i] + 1) / 2 : 0.5);
  if (axis === 0) return [sign > 0 ? 1 - t(2) : t(2), t(1)]; // ±x: u along ∓z, v up
  if (axis === 1) return [t(0), sign > 0 ? 1 - t(2) : t(2)]; // ±y: u along x, v along ∓z
  return [sign > 0 ? t(0) : 1 - t(0), t(1)]; // ±z: u along ±x, v up (the front's label upright)
}
