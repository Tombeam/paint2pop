// Lesson metadata, bright kid-friendly palette, chunky stamps, and Star Connect templates

export const GRID_SIZE = 24;

export const PALETTE = [
  { id: 'red', hex: '#FF4757', light: '#FF7B87', dark: '#C0293B' },
  { id: 'orange', hex: '#FF9F1A', light: '#FFC168', dark: '#C97200' },
  { id: 'yellow', hex: '#FFD32A', light: '#FFE784', dark: '#C99B00' },
  { id: 'green', hex: '#2ED573', light: '#70E8A0', dark: '#1B9C50' },
  { id: 'blue', hex: '#1E90FF', light: '#6BB6FF', dark: '#0B63C5' },
  { id: 'purple', hex: '#A55EEA', light: '#C89BF3', dark: '#7531BC' },
];

export const LESSONS = [
  {
    id: 'paint',
    number: 1,
    title: 'Paint',
    mode: '2d',
    color: '#FF4757',
    shadow: '#C0293B',
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="8" width="48" height="48" rx="12" fill="#FFF8E7" stroke="#FF4757" stroke-width="4"/>
      <rect x="15" y="16" width="11" height="11" rx="2.5" fill="#FF4757"/>
      <rect x="27" y="16" width="11" height="11" rx="2.5" fill="#FFD32A"/>
      <rect x="15" y="28" width="11" height="11" rx="2.5" fill="#2ED573"/>
      <rect x="27" y="28" width="11" height="11" rx="2.5" fill="#1E90FF"/>
      <path d="M47 13 L53 19 L34 38 L27 40 L29 33 Z" fill="#FF9F1A" stroke="#7A3E00" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M26 41 C22 42 20 46 21 49 C25 50 30 47 31 43 Z" fill="#A55EEA" stroke="#531F8A" stroke-width="2"/>
    </svg>`,
  },
  {
    id: 'stamps',
    number: 2,
    title: 'Stamps',
    mode: '2d',
    color: '#FF9F1A',
    shadow: '#C97200',
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="12" width="22" height="22" rx="5" fill="#1E90FF" stroke="#0B63C5" stroke-width="3"/>
      <circle cx="44" cy="24" r="12" fill="#2ED573" stroke="#1B9C50" stroke-width="3"/>
      <polygon points="22,36 36,56 8,56" fill="#FFD32A" stroke="#C99B00" stroke-width="3" stroke-linejoin="round"/>
      <path d="M45 37 A11 11 0 1 0 56 48 L45 48 Z" fill="#FF4757" stroke="#A31C2B" stroke-width="3" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    id: 'stars',
    number: 3,
    title: 'Stars',
    mode: '2d',
    color: '#F7B731',
    shadow: '#C2850A',
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <polygon points="32,12 52,28 45,51 19,51 12,28" fill="#FFF3B0" stroke="#FF9F1A" stroke-width="4" stroke-dasharray="5 4" stroke-linejoin="round"/>
      <circle cx="32" cy="12" r="6" fill="#FFD32A" stroke="#C2850A" stroke-width="2.5"/>
      <circle cx="52" cy="28" r="6" fill="#FFD32A" stroke="#C2850A" stroke-width="2.5"/>
      <circle cx="45" cy="51" r="6" fill="#FFD32A" stroke="#C2850A" stroke-width="2.5"/>
      <circle cx="19" cy="51" r="6" fill="#FFD32A" stroke="#C2850A" stroke-width="2.5"/>
      <circle cx="12" cy="28" r="6" fill="#2ED573" stroke="#1B9C50" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'pop',
    number: 4,
    title: 'Pop It!',
    mode: '3d',
    color: '#2ED573',
    shadow: '#1B9C50',
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <polygon points="32,10 54,22 32,34 10,22" fill="#70E8A0" stroke="#137A3E" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="10,22 32,34 32,54 10,42" fill="#2ED573" stroke="#137A3E" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="54,22 32,34 32,54 54,42" fill="#1B9C50" stroke="#137A3E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M32 4 L38 12 H34 V20 H30 V12 H26 Z" fill="#FFD32A" stroke="#A67600" stroke-width="2" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    id: 'hole',
    number: 5,
    title: 'Hole Punch',
    mode: '3d',
    color: '#1E90FF',
    shadow: '#0B63C5',
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="14" width="44" height="36" rx="12" fill="#6BB6FF" stroke="#0B63C5" stroke-width="4"/>
      <circle cx="32" cy="32" r="10" fill="#FFF8E7" stroke="#0B63C5" stroke-width="4"/>
      <circle cx="32" cy="32" r="14" fill="none" stroke="#FFD32A" stroke-width="3" stroke-dasharray="4 4"/>
    </svg>`,
  },
];

// Generate chunky stamp offset lists centered around (0, 0)
function buildSquareOffsets(size) {
  const half = Math.floor(size / 2);
  const pts = [];
  for (let dy = -half; dy < size - half; dy++) {
    for (let dx = -half; dx < size - half; dx++) {
      pts.push([dx, dy]);
    }
  }
  return pts;
}

function buildCircleOffsets(radius) {
  const r = Math.ceil(radius);
  const pts = [];
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= radius * radius) {
        pts.push([dx, dy]);
      }
    }
  }
  return pts;
}

function buildTriangleOffsets() {
  // Chunky 7-wide x 6-tall upward triangle
  const pts = [];
  const height = 6;
  for (let row = 0; row < height; row++) {
    const halfW = Math.floor((row * 3.4) / (height - 1));
    const dy = row - 3;
    for (let dx = -halfW; dx <= halfW; dx++) {
      pts.push([dx, dy]);
    }
  }
  return pts;
}

export const STAMPS = [
  {
    id: 'square',
    label: 'Square',
    isEraser: false,
    cells: buildSquareOffsets(6),
  },
  {
    id: 'circle',
    label: 'Circle',
    isEraser: false,
    cells: buildCircleOffsets(3.25),
  },
  {
    id: 'triangle',
    label: 'Triangle',
    isEraser: false,
    cells: buildTriangleOffsets(),
  },
  {
    id: 'bite',
    label: 'Bite',
    isEraser: true,
    cells: buildCircleOffsets(2.45),
  },
];

// 5 Star-Connect closed-loop templates (grid coordinates in [0..23])
export const STAR_TEMPLATES = [
  {
    id: 'house',
    name: 'House',
    defaultColor: 1, // Red
    points: [
      { x: 12, y: 4 },
      { x: 19, y: 11 },
      { x: 18, y: 19 },
      { x: 6, y: 19 },
      { x: 5, y: 11 },
    ],
  },
  {
    id: 'heart',
    name: 'Heart',
    defaultColor: 1, // Red
    points: [
      { x: 12, y: 8 },
      { x: 16, y: 5 },
      { x: 20, y: 9 },
      { x: 18, y: 14 },
      { x: 12, y: 20 },
      { x: 6, y: 14 },
      { x: 4, y: 9 },
      { x: 8, y: 5 },
    ],
  },
  {
    id: 'rocket',
    name: 'Rocket',
    defaultColor: 5, // Blue
    points: [
      { x: 12, y: 3 },
      { x: 17, y: 9 },
      { x: 16, y: 16 },
      { x: 19, y: 20 },
      { x: 12, y: 18 },
      { x: 5, y: 20 },
      { x: 8, y: 16 },
      { x: 7, y: 9 },
    ],
  },
  {
    id: 'crown',
    name: 'Crown',
    defaultColor: 3, // Yellow
    points: [
      { x: 4, y: 7 },
      { x: 8, y: 12 },
      { x: 12, y: 5 },
      { x: 16, y: 12 },
      { x: 20, y: 7 },
      { x: 19, y: 18 },
      { x: 5, y: 18 },
    ],
  },
  {
    id: 'diamond',
    name: 'Star',
    defaultColor: 4, // Green
    points: [
      { x: 12, y: 3 },
      { x: 15, y: 9 },
      { x: 21, y: 12 },
      { x: 15, y: 15 },
      { x: 12, y: 21 },
      { x: 9, y: 15 },
      { x: 3, y: 12 },
      { x: 9, y: 9 },
    ],
  },
];

// Point-in-polygon (ray casting)
function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function drawGridLine(grid, x0, y0, x1, y1, colorIdx) {
  let cx = Math.round(x0);
  let cy = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  while (true) {
    if (cx >= 0 && cx < GRID_SIZE && cy >= 0 && cy < GRID_SIZE) {
      grid[cy * GRID_SIZE + cx] = colorIdx;
    }
    if (cx === tx && cy === ty) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
}

/**
 * Fills a closed polygon onto the 24x24 grid in the given palette index (1..6).
 * Returns list of newly filled [x, y] cells for pop animation.
 */
export function fillPolygonOnGrid(grid, points, colorIdx) {
  const filled = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (pointInPoly(x + 0.01, y + 0.01, points)) {
        grid[y * GRID_SIZE + x] = colorIdx;
        filled.push([x, y]);
      }
    }
  }
  // Also stamp outline edges so narrow peaks stay chunky and connected
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    drawGridLine(grid, a.x, a.y, b.x, b.y, colorIdx);
  }
  return filled;
}

/**
 * Creates a cheerful starter Heart on a 24x24 grid if the user jumps straight
 * into 3D Lessons 4 or 5 with an empty canvas.
 */
export function createStarterGrid() {
  const grid = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const heart = STAR_TEMPLATES[1];
  fillPolygonOnGrid(grid, heart.points, 1); // Bright Red heart
  // Add a cheerful yellow sparkle badge in the center
  for (let y = 10; y <= 13; y++) {
    for (let x = 10; x <= 13; x++) {
      if (grid[y * GRID_SIZE + x]) grid[y * GRID_SIZE + x] = 3;
    }
  }
  return grid;
}
