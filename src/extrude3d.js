// Guaranteed watertight 2-manifold 24x24 -> 3D extrusion, live lever tilt, single-finger orbit, and Hole Punch

import * as THREE from 'three';
import { GRID_SIZE, PALETTE } from './lessons.js';
import { sound } from './sound.js';

const SADDLE_BEVEL = 0.22; // < 0.5 guarantees non-overlapping diagonal bridges (~0.8mm printable bridge at 60mm)
const DEFAULT_HOLE_RADIUS = 0.72; // ~3.6mm diameter at 60mm width
const MIN_WALL_MARGIN = 0.26; // Minimum solid wall around punched holes
const HOLE_SEGMENTS = 24;
const MAX_HOLES = 5;

// ============================================================================
// Pure Geometry Helpers (also exported for Node STL manifold verification)
// ============================================================================

function signedArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a * 0.5;
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const hit = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  let t = lenSq > 1e-12 ? (wx * vx + wy * vy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  return Math.hypot(px - cx, py - cy);
}

function distToPolygonBoundary(px, py, poly) {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const d = distToSegment(px, py, a.x, a.y, b.x, b.y);
    if (d < minD) minD = d;
  }
  return minD;
}

function simplifyCollinear(pts) {
  if (pts.length < 3) return pts;
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    // Skip duplicate consecutive points
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) < 1e-6) continue;
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const cross = Math.abs(dx1 * dy2 - dy1 * dx2);
    if (cross > 1e-6) {
      out.push(curr);
    }
  }
  return out;
}

/**
 * Extracts strictly simple, non-intersecting 2D outer contours (CCW) and nested
 * inner hole contours (CW) from a 24x24 occupancy grid.
 * Resolves all checkerboard diagonal saddle vertices with a 45° solid bridge so
 * exported meshes are 100% watertight and strictly 2-manifold.
 */
export function extractGridContours(grid) {
  // Bottom-up occupancy helper: cy = 0 is bottom row (gy = GRID_SIZE - 1)
  const isFilled = (cx, cy) => {
    if (cx < 0 || cx >= GRID_SIZE || cy < 0 || cy >= GRID_SIZE) return false;
    const gy = GRID_SIZE - 1 - cy;
    return grid[gy * GRID_SIZE + cx] > 0;
  };

  // Build directed boundary edge map: key "x,y" -> array of outgoing edges
  const adj = new Map();
  const addEdge = (x0, y0, x1, y1) => {
    const key = `${x0},${y0}`;
    let list = adj.get(key);
    if (!list) {
      list = [];
      adj.set(key, list);
    }
    list.push({
      x0,
      y0,
      x1,
      y1,
      dx: x1 - x0,
      dy: y1 - y0,
      used: false,
    });
  };

  for (let cy = 0; cy < GRID_SIZE; cy++) {
    for (let cx = 0; cx < GRID_SIZE; cx++) {
      if (!isFilled(cx, cy)) continue;
      if (!isFilled(cx, cy - 1)) addEdge(cx, cy, cx + 1, cy); // Bottom: RIGHT
      if (!isFilled(cx + 1, cy)) addEdge(cx + 1, cy, cx + 1, cy + 1); // Right: UP
      if (!isFilled(cx, cy + 1)) addEdge(cx + 1, cy + 1, cx, cy + 1); // Top: LEFT
      if (!isFilled(cx - 1, cy)) addEdge(cx, cy + 1, cx, cy); // Left: DOWN
    }
  }

  // Trace all closed edge loops; at saddle vertices (degree 2), turn RIGHT to bridge diagonals
  const rawLoops = [];
  for (const edges of adj.values()) {
    for (const startEdge of edges) {
      if (startEdge.used) continue;

      const edgeChain = [];
      let curr = startEdge;
      while (!curr.used) {
        curr.used = true;
        edgeChain.push(curr);

        const nextKey = `${curr.x1},${curr.y1}`;
        const candidates = adj.get(nextKey) || [];
        let nextEdge = null;

        if (candidates.length === 1) {
          nextEdge = candidates[0];
        } else if (candidates.length > 1) {
          // Saddle vertex! Prefer RIGHT turn (dy, -dx) to bridge diagonal cells cleanly
          const rx = curr.dy;
          const ry = -curr.dx;
          nextEdge =
            candidates.find((e) => !e.used && e.dx === rx && e.dy === ry) ||
            candidates.find((e) => !e.used);
        }

        if (!nextEdge) break;
        curr = nextEdge;
      }

      // Convert edge chain into polygon vertices, applying 45° bevel at saddle vertices
      const pts = [];
      const n = edgeChain.length;
      for (let i = 0; i < n; i++) {
        const prevEdge = edgeChain[(i - 1 + n) % n];
        const edge = edgeChain[i];
        const vKey = `${edge.x0},${edge.y0}`;
        const isSaddle = (adj.get(vKey)?.length || 0) > 1;

        if (isSaddle) {
          // Incoming chamfer point + outgoing chamfer point across the diagonal bridge
          pts.push({
            x: edge.x0 - prevEdge.dx * SADDLE_BEVEL,
            y: edge.y0 - prevEdge.dy * SADDLE_BEVEL,
          });
          pts.push({
            x: edge.x0 + edge.dx * SADDLE_BEVEL,
            y: edge.y0 + edge.dy * SADDLE_BEVEL,
          });
        } else {
          pts.push({ x: edge.x0, y: edge.y0 });
        }
      }

      const clean = simplifyCollinear(pts);
      if (clean.length >= 3) {
        rawLoops.push(clean);
      }
    }
  }

  // Classify loops into CCW outers (area > 0) and CW holes (area < 0)
  const outers = [];
  const holes = [];
  for (const poly of rawLoops) {
    const area = signedArea(poly);
    if (area > 1e-5) {
      outers.push({ poly, area, holes: [] });
    } else if (area < -1e-5) {
      holes.push({ poly, area });
    }
  }

  // Nest each hole inside its smallest enclosing outer loop
  for (const h of holes) {
    const testPt = h.poly[0];
    let bestParent = null;
    for (const o of outers) {
      if (pointInPolygon(testPt.x, testPt.y, o.poly)) {
        if (!bestParent || o.area < bestParent.area) {
          bestParent = o;
        }
      }
    }
    if (bestParent) {
      bestParent.holes.push(h.poly);
    }
  }

  return outers;
}

/**
 * Evaluates signed clearance distance from point (px, py) inside the extruded 2D silhouette.
 * Returns { inside, parentIndex, clearance } where clearance > 0 means strictly inside solid.
 */
export function evaluateSolidClearance(outers, px, py) {
  // Find smallest outer containing (px, py) that isn't inside one of its holes
  let bestIdx = -1;
  let bestArea = Infinity;

  for (let i = 0; i < outers.length; i++) {
    const o = outers[i];
    if (!pointInPolygon(px, py, o.poly)) continue;
    let inHole = false;
    for (const h of o.holes) {
      if (pointInPolygon(px, py, h)) {
        inHole = true;
        break;
      }
    }
    if (!inHole && o.area < bestArea) {
      bestArea = o.area;
      bestIdx = i;
    }
  }

  if (bestIdx === -1) {
    return { inside: false, parentIndex: -1, clearance: -1 };
  }

  const parent = outers[bestIdx];
  let minD = distToPolygonBoundary(px, py, parent.poly);
  for (const h of parent.holes) {
    const dh = distToPolygonBoundary(px, py, h);
    if (dh < minD) minD = dh;
  }

  return { inside: true, parentIndex: bestIdx, clearance: minD };
}

/**
 * Validates and optionally snaps a candidate punched hole (x, y) to the nearest
 * guaranteed manifold-safe interior point with clean wall clearance.
 */
export function findSafeHolePlacement(outers, existingHoles, targetX, targetY) {
  if (!outers || outers.length === 0) return null;

  const checkPoint = (px, py, radius) => {
    const evalRes = evaluateSolidClearance(outers, px, py);
    if (!evalRes.inside) return null;
    if (evalRes.clearance < radius + MIN_WALL_MARGIN) return null;

    for (const h of existingHoles) {
      const dist = Math.hypot(px - h.x, py - h.y);
      if (dist < radius + h.r + 0.32) return null;
    }
    return { x: px, y: py, r: radius, parentIndex: evalRes.parentIndex };
  };

  // 1. Direct tap check at standard keychain hole radius
  const direct = checkPoint(targetX, targetY, DEFAULT_HOLE_RADIUS);
  if (direct) return direct;

  // 2. Gentle local spiral search around tapped point (keeps hole right near kid's finger!)
  const tryRadii = [DEFAULT_HOLE_RADIUS, 0.56, 0.42, 0.3];
  for (const radius of tryRadii) {
    let best = null;
    let bestDist = Infinity;

    for (let ring = 0.25; ring <= 3.5; ring += 0.25) {
      const steps = Math.max(8, Math.round(ring * 12));
      for (let s = 0; s < steps; s++) {
        const ang = (Math.PI * 2 * s) / steps;
        const cx = targetX + Math.cos(ang) * ring;
        const cy = targetY + Math.sin(ang) * ring;
        const hit = checkPoint(cx, cy, radius);
        if (hit) {
          const d = Math.hypot(cx - targetX, cy - targetY);
          if (d < bestDist) {
            bestDist = d;
            best = hit;
          }
        }
      }
      if (best) return best;
    }
  }

  return null;
}

/**
 * Builds a guaranteed watertight, strictly 2-manifold extruded THREE.BufferGeometry
 * in Z-up space: XY in grid coordinates [0..24], Z in [0..depth].
 * Uses THREE.ShapeUtils.triangulateShape directly for deterministic caps + walls.
 */
export function buildManifoldExtrudeGeometry(grid, holes = [], depth = 2.0, { useGridUV = true } = {}) {
  const outers = extractGridContours(grid);
  if (outers.length === 0) return null;

  // Filter holes to only those still strictly valid & non-overlapping on the current grid
  const validatedHoles = [];
  for (const hole of holes) {
    const evalRes = evaluateSolidClearance(outers, hole.x, hole.y);
    if (!evalRes.inside) continue;
    if (evalRes.clearance < hole.r + 0.14) continue;

    let overlaps = false;
    for (const prev of validatedHoles) {
      if (Math.hypot(hole.x - prev.x, hole.y - prev.y) < hole.r + prev.r + 0.14) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) {
      validatedHoles.push({ ...hole, parentIndex: evalRes.parentIndex });
    }
  }

  const zTop = Math.max(0.15, depth);
  const positions = [];
  const uvs = [];

  const pushVert = (x, y, z, u, v) => {
    positions.push(x, y, z);
    if (useGridUV) uvs.push(u, v);
  };

  const pushWallLoop = (loopPts) => {
    const n = loopPts.length;
    for (let i = 0; i < n; i++) {
      const p0 = loopPts[i];
      const p1 = loopPts[(i + 1) % n];
      const mu = ((p0.x + p1.x) * 0.5) / GRID_SIZE;
      const mv = ((p0.y + p1.y) * 0.5) / GRID_SIZE;

      // Tri 1: (p0, 0) -> (p1, 0) -> (p1, zTop)
      pushVert(p0.x, p0.y, 0, mu, mv);
      pushVert(p1.x, p1.y, 0, mu, mv);
      pushVert(p1.x, p1.y, zTop, mu, mv);

      // Tri 2: (p0, 0) -> (p1, zTop) -> (p0, zTop)
      pushVert(p0.x, p0.y, 0, mu, mv);
      pushVert(p1.x, p1.y, zTop, mu, mv);
      pushVert(p0.x, p0.y, zTop, mu, mv);
    }
  };

  outers.forEach((o, idx) => {
    const contourV2 = o.poly.map((p) => new THREE.Vector2(p.x, p.y));
    const holeV2List = [];

    // Existing painted grid holes (already CW)
    for (const hPoly of o.holes) {
      holeV2List.push(hPoly.map((p) => new THREE.Vector2(p.x, p.y)));
    }

    // Punched circular keychain through-holes (strictly CW)
    const contourYs = contourV2.map((p) => p.y);
    for (const ph of validatedHoles) {
      if (ph.parentIndex !== idx) continue;
      // Pick a starting angle phase so the circle's leftmost vertex never shares exact Y
      // with a horizontal outer contour edge (prevents collinear Earcut bridge collapse)
      let bestPhase = 0.37;
      for (const candidatePhase of [0.37, 0.87, 0.13, 0.63]) {
        let leftY = 0;
        let minX = Infinity;
        for (let s = 0; s < HOLE_SEGMENTS; s++) {
          const ang = -((Math.PI * 2 * (s + candidatePhase)) / HOLE_SEGMENTS);
          const vx = ph.x + Math.cos(ang) * ph.r;
          const vy = ph.y + Math.sin(ang) * ph.r;
          if (vx < minX) {
            minX = vx;
            leftY = vy;
          }
        }
        const tooClose = contourYs.some((cy) => Math.abs(cy - leftY) < 0.02);
        if (!tooClose) {
          bestPhase = candidatePhase;
          break;
        }
      }

      const circlePts = [];
      for (let s = 0; s < HOLE_SEGMENTS; s++) {
        const ang = -((Math.PI * 2 * (s + bestPhase)) / HOLE_SEGMENTS);
        circlePts.push(
          new THREE.Vector2(ph.x + Math.cos(ang) * ph.r, ph.y + Math.sin(ang) * ph.r)
        );
      }
      holeV2List.push(circlePts);
    }

    // Triangulate top/bottom caps with exact shared boundary vertices
    const faces = THREE.ShapeUtils.triangulateShape(contourV2, holeV2List);
    const allPts = contourV2.concat(...holeV2List);

    for (let f = 0; f < faces.length; f++) {
      const [ia, ib, ic] = faces[f];
      const pa = allPts[ia];
      const pb = allPts[ib];
      const pc = allPts[ic];

      // ShapeUtils.triangulateShape returns strictly consistent CCW triangles for CCW outer + CW holes
      // Top cap (+Z)
      pushVert(pa.x, pa.y, zTop, pa.x / GRID_SIZE, pa.y / GRID_SIZE);
      pushVert(pb.x, pb.y, zTop, pb.x / GRID_SIZE, pb.y / GRID_SIZE);
      pushVert(pc.x, pc.y, zTop, pc.x / GRID_SIZE, pc.y / GRID_SIZE);

      // Bottom cap (-Z, reversed winding)
      pushVert(pa.x, pa.y, 0, pa.x / GRID_SIZE, pa.y / GRID_SIZE);
      pushVert(pc.x, pc.y, 0, pc.x / GRID_SIZE, pc.y / GRID_SIZE);
      pushVert(pb.x, pb.y, 0, pb.x / GRID_SIZE, pb.y / GRID_SIZE);
    }

    // Outer perimeter side walls (CCW -> outward normal)
    pushWallLoop(contourV2);

    // Hole perimeter side walls (CW -> normal pointing into hole)
    for (const hLoop of holeV2List) {
      pushWallLoop(hLoop);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (useGridUV) {
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();

  return { geometry: geo, outers, validatedHoles };
}

// ============================================================================
// Interactive Three.js 3D Toy Viewer (Lessons 4 & 5)
// ============================================================================

export class Extrude3DView {
  constructor(container, { onHolesChange } = {}) {
    this.container = container;
    this.onHolesChange = onHolesChange || (() => {});

    this.grid = new Uint8Array(GRID_SIZE * GRID_SIZE);
    this.holes = []; // Array of { x, y, r } in bottom-up grid coords [0..24]
    this.outers = [];
    this.lessonId = 'pop'; // 'pop' | 'hole'

    // Lever value in [0, 1] -> controls tilt angle & extrusion height in real time
    this.leverValue = 0.0;
    this._targetHeight = 0.25;
    this._currentHeight = 0.25;

    // Camera spherical orbit state (centered at origin)
    this.orbitYaw = 0; // radians around Y
    this.orbitPitch = 0.04; // radians from top-down (+Y axis); 0.04 = almost flat 2D, ~0.88 = nice 3D tilt
    this.targetOrbitYaw = 0;
    this.targetOrbitPitch = 0.04;
    this.orbitDistance = 31;

    // Pointer interaction state
    this.activePointerId = null;
    this.pointerDownPos = null;
    this.lastPointerPos = null;
    this.pointerMovedDist = 0;
    this.isOrbiting = false;

    // Three.js objects
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.toyGroup = null;
    this.toyMesh = null;
    this.toyMaterial = null;
    this.colorTexture = null;
    this.holeRingGroup = null;
    this.sparkleRings = [];
    this.raycaster = new THREE.Raycaster();
    this._centerOffset = new THREE.Vector2(GRID_SIZE / 2, GRID_SIZE / 2);

    this._rafId = null;
    this._visible = false;

    this._initScene();
    this._bindEvents();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#E6F5FF');

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 200);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'canvas-3d';
    this.container.appendChild(this.renderer.domElement);

    // Cheerful toybox lighting
    const hemi = new THREE.HemisphereLight('#FFFFFF', '#FFE8C8', 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFBF0', 1.35);
    keyLight.position.set(14, 28, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 70;
    const d = 18;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#A6D8FF', 0.65);
    rimLight.position.set(-16, 12, -14);
    this.scene.add(rimLight);

    // Friendly tactile build plate pedestal
    const plateGeo = new THREE.CylinderGeometry(15.2, 16.0, 1.0, 48);
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#FFFDF7',
      roughness: 0.72,
      metalness: 0.02,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = -0.52;
    plate.receiveShadow = true;
    this.scene.add(plate);

    const plateRimGeo = new THREE.TorusGeometry(15.3, 0.32, 12, 64);
    const plateRimMat = new THREE.MeshStandardMaterial({
      color: '#FFD32A',
      roughness: 0.4,
      metalness: 0.05,
    });
    const plateRim = new THREE.Mesh(plateRimGeo, plateRimMat);
    plateRim.rotation.x = Math.PI / 2;
    plateRim.position.y = -0.15;
    this.scene.add(plateRim);

    // Subtle 24x24 printed build-plate grid overlay
    const gridTex = this._createBuildPlateTexture();
    const gridPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE),
      new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: 0.55 })
    );
    gridPlane.rotation.x = -Math.PI / 2;
    gridPlane.position.y = -0.01;
    this.scene.add(gridPlane);

    // Toy container rotated so Shape XY lies flat on XZ build plate and +Z extrudes UPWARD (+Y)
    this.toyGroup = new THREE.Group();
    this.toyGroup.rotation.x = -Math.PI / 2;
    this.scene.add(this.toyGroup);

    // Decorative highlight rings around punched holes (visible in Hole Punch lesson)
    this.holeRingGroup = new THREE.Group();
    this.toyGroup.add(this.holeRingGroup);

    this.toyMaterial = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.34,
      metalness: 0.04,
    });
  }

  _createBuildPlateTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const step = size / GRID_SIZE;
    ctx.strokeStyle = '#C9DCF0';
    ctx.lineWidth = 2;
    for (let i = 0; i <= GRID_SIZE; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Builds a dilated 24x24 -> 192x192 CanvasTexture so top, bottom, and extruded side walls
   * show crisp, vibrant painted colors with zero white edge bleed.
   */
  _buildDilatedColorTexture(grid) {
    // 2 rounds of neighbor dilation on a copy of the 24x24 grid
    let src = grid.slice();
    let dst = grid.slice();
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const idx = y * GRID_SIZE + x;
          if (src[idx] !== 0) {
            dst[idx] = src[idx];
            continue;
          }
          // Check 4-neighbors then 8-neighbors
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ];
          for (const [dx, dy] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
              const nv = src[ny * GRID_SIZE + nx];
              if (nv !== 0) {
                dst[idx] = nv;
                break;
              }
            }
          }
        }
      }
      src = dst.slice();
    }

    const scale = 8;
    const c = document.createElement('canvas');
    c.width = GRID_SIZE * scale;
    c.height = GRID_SIZE * scale;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FF9F1A';
    ctx.fillRect(0, 0, c.width, c.height);

    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const val = src[gy * GRID_SIZE + gx];
        if (val > 0) {
          const pal = PALETTE[val - 1] || PALETTE[0];
          ctx.fillStyle = pal.hex;
          // Three.js CanvasTexture has flipY=true by default:
          // canvas y=0 maps to v=1 (top, which is Shape y=24, i.e., gy=0!).
          ctx.fillRect(gx * scale, gy * scale, scale, scale);
        }
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // --- Public API ---

  setVisible(visible) {
    this._visible = visible;
    if (visible) {
      this.resize();
      if (!this._rafId) this._startLoop();
    } else if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  setLesson(lessonId) {
    this.lessonId = lessonId;
    this._updateHoleRingVisuals();
    if (lessonId === 'hole' && this.leverValue < 0.72) {
      this.setLeverValue(0.85, true);
    }
  }

  setGrid(grid) {
    this.grid = grid.slice();
    this._rebuildMesh();
  }

  getHoles() {
    return this.holes.map((h) => ({ ...h }));
  }

  clearHoles() {
    if (this.holes.length === 0) return;
    this.holes = [];
    this._rebuildMesh();
    sound.playUndo();
    this.onHolesChange(this.holes);
  }

  undoHole() {
    if (this.holes.length === 0) return;
    this.holes.pop();
    this._rebuildMesh();
    sound.playUndo();
    this.onHolesChange(this.holes);
  }

  /**
   * Lever value in [0..1]:
   * 0.0 -> Flat top-down 2D look, thin extrusion (0.25 grid units)
   * 1.0 -> Bold 3D isometric tilt + chunky 3.2-unit extrusion (~8mm at 60mm width)
   */
  setLeverValue(value, updateCameraTilt = true) {
    const v = Math.max(0, Math.min(1, value));
    this.leverValue = v;
    // Extrusion height in Three.js scene units (1 unit ~ 2.5mm when grid = 24 -> 60mm)
    this._targetHeight = 0.25 + v * 3.0;

    if (updateCameraTilt) {
      // Smoothly tilt from nearly flat top-down (0.04 rad) to proud 3D showcase angle (~0.85 rad)
      this.targetOrbitPitch = 0.04 + v * 0.84;
      if (v > 0.08 && Math.abs(this.targetOrbitYaw) < 0.02) {
        this.targetOrbitYaw = 0.42 * v;
      } else if (v <= 0.05) {
        this.targetOrbitYaw = 0;
      }
    }
  }

  resetView() {
    this.targetOrbitYaw = this.leverValue > 0.1 ? 0.42 : 0;
    this.targetOrbitPitch = 0.04 + this.leverValue * 0.84;
    sound.playClick();
  }

  _rebuildMesh() {
    if (this.toyMesh) {
      this.toyMesh.geometry.dispose();
      this.toyGroup.remove(this.toyMesh);
      this.toyMesh = null;
    }
    if (this.colorTexture) {
      this.colorTexture.dispose();
      this.colorTexture = null;
    }

    // Build geometry at unit height = 1.0, then scale toyMesh.scale.z dynamically in real time!
    // (Scaling Z dynamically gives silky 60fps real-time lever extrusion without re-triangulating every frame!)
    const built = buildManifoldExtrudeGeometry(this.grid, this.holes, 1.0, { useGridUV: true });
    if (!built) {
      this.outers = [];
      this._updateHoleRingVisuals();
      return;
    }

    this.outers = built.outers;
    // Sync holes with validated holes (drops any hole that became invalid if kid erased that part in 2D)
    if (built.validatedHoles.length !== this.holes.length) {
      this.holes = built.validatedHoles.map(({ x, y, r }) => ({ x, y, r }));
      this.onHolesChange(this.holes);
    }

    const geo = built.geometry;
    const bb = geo.boundingBox;
    const cx = (bb.min.x + bb.max.x) * 0.5;
    const cy = (bb.min.y + bb.max.y) * 0.5;
    this._centerOffset.set(cx, cy);

    // Center mesh on the turntable while keeping UV intact
    geo.translate(-cx, -cy, 0);

    this.colorTexture = this._buildDilatedColorTexture(this.grid);
    this.toyMaterial.map = this.colorTexture;
    this.toyMaterial.needsUpdate = true;

    this.toyMesh = new THREE.Mesh(geo, this.toyMaterial);
    this.toyMesh.castShadow = true;
    this.toyMesh.receiveShadow = true;
    this.toyMesh.scale.z = this._currentHeight;
    this.toyGroup.add(this.toyMesh);

    this._updateHoleRingVisuals();
  }

  _updateHoleRingVisuals() {
    while (this.holeRingGroup.children.length > 0) {
      const child = this.holeRingGroup.children[0];
      child.geometry.dispose();
      child.material.dispose();
      this.holeRingGroup.remove(child);
    }

    if (this.lessonId !== 'hole') return;

    for (const h of this.holes) {
      const ringGeo = new THREE.RingGeometry(h.r * 0.96, h.r + 0.22, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#FFD32A',
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(h.x - this._centerOffset.x, h.y - this._centerOffset.y, this._currentHeight + 0.04);
      this.holeRingGroup.add(ring);
    }
  }

  _spawnHoleSparkle(gridX, gridY) {
    const ringGeo = new THREE.RingGeometry(0.4, 0.72, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FFD32A',
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(
      gridX - this._centerOffset.x,
      gridY - this._centerOffset.y,
      this._currentHeight + 0.12
    );
    this.toyGroup.add(mesh);
    this.sparkleRings.push({ mesh, life: 1 });
  }

  // --- Pointer Events: Single-Finger Orbit + Lesson 5 Hole Punch Tap ---

  _bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    el.addEventListener('pointermove', (e) => this._onPointerMove(e));
    el.addEventListener('pointerup', (e) => this._onPointerUp(e));
    el.addEventListener('pointercancel', (e) => this._onPointerUp(e));
  }

  _onPointerDown(e) {
    if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
    e.preventDefault();
    sound.unlock();
    this.activePointerId = e.pointerId;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch (_) {}

    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
    this.pointerMovedDist = 0;
    this.isOrbiting = true;
  }

  _onPointerMove(e) {
    if (!this.isOrbiting || e.pointerId !== this.activePointerId || !this.lastPointerPos) return;
    e.preventDefault();

    const dx = e.clientX - this.lastPointerPos.x;
    const dy = e.clientY - this.lastPointerPos.y;
    this.pointerMovedDist += Math.hypot(dx, dy);
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    // Smooth single-finger orbit
    const sensitivity = 0.0085;
    this.targetOrbitYaw -= dx * sensitivity;
    this.targetOrbitPitch = Math.max(
      0.05,
      Math.min(Math.PI * 0.47, this.targetOrbitPitch - dy * sensitivity)
    );
  }

  _onPointerUp(e) {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    const wasTap = this.pointerMovedDist < 22;
    const tapX = e.clientX;
    const tapY = e.clientY;

    this.isOrbiting = false;
    this.activePointerId = null;
    this.lastPointerPos = null;

    if (wasTap && this.lessonId === 'hole') {
      this._handleHolePunchTap(tapX, tapY);
    }
  }

  _handleHolePunchTap(clientX, clientY) {
    if (!this.toyMesh) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );

    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.toyMesh, false);
    if (hits.length === 0) {
      sound.playBump();
      return;
    }

    // Convert hit point into toyGroup local coordinates (where geometry was centered by -_centerOffset)
    const localPt = this.toyGroup.worldToLocal(hits[0].point.clone());
    const gx = localPt.x + this._centerOffset.x;
    const gy = localPt.y + this._centerOffset.y;

    // Check if kid tapped right on an existing hole -> remove it cleanly!
    for (let i = 0; i < this.holes.length; i++) {
      const h = this.holes[i];
      if (Math.hypot(gx - h.x, gy - h.y) <= h.r + 0.65) {
        this.holes.splice(i, 1);
        this._rebuildMesh();
        sound.playUndo();
        this.onHolesChange(this.holes);
        return;
      }
    }

    if (this.holes.length >= MAX_HOLES) {
      // Replace oldest hole so a kid never gets stuck
      this.holes.shift();
    }

    const placed = findSafeHolePlacement(this.outers, this.holes, gx, gy);
    if (!placed) {
      sound.playBump();
      return;
    }

    this.holes.push({ x: placed.x, y: placed.y, r: placed.r });
    this._rebuildMesh();
    this._spawnHoleSparkle(placed.x, placed.y);
    sound.playHolePunch();
    this.onHolesChange(this.holes);
  }

  // --- Resize & Animation Loop ---

  resize() {
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(rect.width, rect.height, false);
  }

  _startLoop() {
    const tick = () => {
      if (!this._visible) return;
      this._rafId = requestAnimationFrame(tick);

      // Smoothly damp extrusion height and camera orbit
      const prevH = this._currentHeight;
      this._currentHeight += (this._targetHeight - this._currentHeight) * 0.22;
      if (this.toyMesh && Math.abs(this._currentHeight - prevH) > 0.0005) {
        this.toyMesh.scale.z = this._currentHeight;
        for (const ring of this.holeRingGroup.children) {
          ring.position.z = this._currentHeight + 0.04;
        }
      }

      this.orbitYaw += (this.targetOrbitYaw - this.orbitYaw) * 0.16;
      this.orbitPitch += (this.targetOrbitPitch - this.orbitPitch) * 0.16;

      // Update camera from spherical coords (orbitPitch = 0 is top-down +Y)
      const r = this.orbitDistance;
      const sinP = Math.sin(this.orbitPitch);
      const cosP = Math.cos(this.orbitPitch);
      this.camera.position.set(
        r * sinP * Math.sin(this.orbitYaw),
        r * cosP + this._currentHeight * 0.35,
        r * sinP * Math.cos(this.orbitYaw)
      );
      this.camera.lookAt(0, this._currentHeight * 0.35, 0);

      // Animate hole punch sparkle rings
      for (let i = this.sparkleRings.length - 1; i >= 0; i--) {
        const s = this.sparkleRings[i];
        s.life -= 0.04;
        s.mesh.scale.setScalar(1 + (1 - s.life) * 2.4);
        s.mesh.material.opacity = Math.max(0, s.life);
        if (s.life <= 0) {
          this.toyGroup.remove(s.mesh);
          s.mesh.geometry.dispose();
          s.mesh.material.dispose();
          this.sparkleRings.splice(i, 1);
        }
      }

      this.renderer.render(this.scene, this.camera);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  destroy() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this.renderer.dispose();
  }
}
