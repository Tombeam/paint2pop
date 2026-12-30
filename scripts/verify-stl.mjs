// Automated Node verification for Paint-to-Pop STL manifoldness, watertightness, and physical mm scale

import { GRID_SIZE, STAR_TEMPLATES, fillPolygonOnGrid } from '../src/lessons.js';
import { extractGridContours, findSafeHolePlacement } from '../src/extrude3d.js';
import { generateToySTL } from '../src/exporter.js';

function verifyBinarySTL(bytes, label) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triCount = view.getUint32(80, true);
  const expectedLen = 84 + triCount * 50;
  if (bytes.byteLength !== expectedLen) {
    throw new Error(`[${label}] Invalid STL byte length ${bytes.byteLength} !== ${expectedLen}`);
  }
  if (triCount < 12) {
    throw new Error(`[${label}] Too few triangles: ${triCount}`);
  }

  // Quantize vertices to 1e-4 mm so matching shared edges compare reliably
  const qKey = (x, y, z) =>
    `${Math.round(x * 10000)},${Math.round(y * 10000)},${Math.round(z * 10000)}`;

  const directedEdges = new Map();
  const undirectedEdges = new Map();
  let degenerate = 0;
  let signedVolume = 0;

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let t = 0; t < triCount; t++) {
    const off = 84 + t * 50 + 12; // skip 12-byte normal
    const v = [];
    for (let i = 0; i < 3; i++) {
      const x = view.getFloat32(off + i * 12, true);
      const y = view.getFloat32(off + i * 12 + 4, true);
      const z = view.getFloat32(off + i * 12 + 8, true);
      v.push([x, y, z]);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    const [a, b, c] = v;
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    const cx = aby * acz - abz * acy;
    const cy = abz * acx - abx * acz;
    const cz = abx * acy - aby * acx;
    const area2 = Math.hypot(cx, cy, cz);
    if (area2 < 1e-6) degenerate++;

    // Signed tetrahedron volume
    signedVolume +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;

    const ks = [qKey(...a), qKey(...b), qKey(...c)];
    for (let i = 0; i < 3; i++) {
      const u = ks[i];
      const w = ks[(i + 1) % 3];
      const dk = `${u}->${w}`;
      directedEdges.set(dk, (directedEdges.get(dk) || 0) + 1);
      const uk = u < w ? `${u}|${w}` : `${w}|${u}`;
      undirectedEdges.set(uk, (undirectedEdges.get(uk) || 0) + 1);
    }
  }

  let nonManifoldEdges = 0;
  let boundaryEdges = 0;
  for (const count of undirectedEdges.values()) {
    if (count === 1) boundaryEdges++;
    else if (count !== 2) nonManifoldEdges++;
  }

  let orientationMismatches = 0;
  for (const [dk, count] of directedEdges.entries()) {
    if (count !== 1) orientationMismatches++;
    const [u, w] = dk.split('->');
    if (directedEdges.get(`${w}->${u}`) !== 1) orientationMismatches++;
  }

  const width = maxX - minX;
  const depth = maxY - minY;
  const height = maxZ - minZ;

  console.log(
    `[PASS-CHECK] ${label}: tris=${triCount}, dims=${width.toFixed(2)}x${depth.toFixed(2)}x${height.toFixed(2)}mm, ` +
      `minZ=${minZ.toFixed(3)}, vol=${signedVolume.toFixed(1)}mm^3, ` +
      `boundary=${boundaryEdges}, nonManifold=${nonManifoldEdges}, orientErr=${orientationMismatches}, degen=${degenerate}`
  );

  if (boundaryEdges > 0 || nonManifoldEdges > 0 || orientationMismatches > 0) {
    throw new Error(
      `[${label}] Mesh is NOT watertight 2-manifold! boundary=${boundaryEdges}, nonManifold=${nonManifoldEdges}, orientErr=${orientationMismatches}`
    );
  }
  if (signedVolume <= 0) {
    throw new Error(`[${label}] Mesh has non-positive signed volume: ${signedVolume}`);
  }
  if (Math.abs(minZ) > 0.01) {
    throw new Error(`[${label}] Mesh does not sit flat on Z=0: minZ=${minZ}`);
  }
  if (height < 4.99 || height > 8.01) {
    throw new Error(`[${label}] Height ${height}mm outside 5-8mm printable range`);
  }
  const maxXY = Math.max(width, depth);
  if (maxXY < 10 || maxXY > 60.5) {
    throw new Error(`[${label}] Max XY width ${maxXY}mm unexpected`);
  }
}

// Test 1: Checkerboard diagonal scribble (the classic non-manifold killer!)
{
  const g = new Uint8Array(GRID_SIZE * GRID_SIZE);
  for (let i = 4; i < 18; i++) {
    g[i * GRID_SIZE + i] = 1;
    if (i + 2 < 20) g[i * GRID_SIZE + (i + 2)] = 2;
  }
  // Add a 4x4 full checkerboard patch
  for (let y = 6; y < 12; y++) {
    for (let x = 14; x < 20; x++) {
      if ((x + y) % 2 === 0) g[y * GRID_SIZE + x] = 3;
    }
  }
  const { bytes } = generateToySTL(g, [], 1.0);
  verifyBinarySTL(bytes, 'Checkerboard Diagonals');
}

// Test 2: Bullseye (island inside a hole inside an outer shape)
{
  const g = new Uint8Array(GRID_SIZE * GRID_SIZE);
  for (let y = 2; y < 22; y++) {
    for (let x = 2; x < 22; x++) {
      g[y * GRID_SIZE + x] = 4;
    }
  }
  for (let y = 6; y < 18; y++) {
    for (let x = 6; x < 18; x++) {
      g[y * GRID_SIZE + x] = 0;
    }
  }
  for (let y = 10; y < 14; y++) {
    for (let x = 10; x < 14; x++) {
      g[y * GRID_SIZE + x] = 5;
    }
  }
  const { bytes } = generateToySTL(g, [], 0.5);
  verifyBinarySTL(bytes, 'Concentric Bullseye Island');
}

// Test 3: Star-filled Heart with 2 punched keychain through-holes (including near-edge snap)
{
  const g = new Uint8Array(GRID_SIZE * GRID_SIZE);
  fillPolygonOnGrid(g, STAR_TEMPLATES[1].points, 1);
  const outers = extractGridContours(g);
  const holes = [];
  const h1 = findSafeHolePlacement(outers, holes, 12, 13);
  if (!h1) throw new Error('Expected safe hole placement #1');
  holes.push({ x: h1.x, y: h1.y, r: h1.r });
  // Tap near an outer edge to verify safe inward snap
  const h2 = findSafeHolePlacement(outers, holes, 17, 17);
  if (!h2) throw new Error('Expected safe hole placement #2');
  holes.push({ x: h2.x, y: h2.y, r: h2.r });

  const { bytes } = generateToySTL(g, holes, 0.0); // Even at lever=0, export thickness clamps to 5mm!
  verifyBinarySTL(bytes, 'Heart + 2 Keychain Through-Holes');
}

// Test 4: All 5 Star Templates
for (const tpl of STAR_TEMPLATES) {
  const g = new Uint8Array(GRID_SIZE * GRID_SIZE);
  fillPolygonOnGrid(g, tpl.points, tpl.defaultColor);
  const { bytes } = generateToySTL(g, [], 0.8);
  verifyBinarySTL(bytes, `Star Template (${tpl.name})`);
}

console.log('\nALL STL MANIFOLD & DIMENSION CHECKS PASSED 100%!');
