// 24x24 chunky 2D painting, stamps (including red Bite eraser), and Star Connect canvas

import { GRID_SIZE, PALETTE, STAMPS, STAR_TEMPLATES, fillPolygonOnGrid } from './lessons.js';
import { sound } from './sound.js';

const MAX_UNDO = 35;

export class Paint2D {
  constructor(canvas, { onGridChange, onStarComplete } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onGridChange = onGridChange || (() => {});
    this.onStarComplete = onStarComplete || (() => {});

    this.grid = new Uint8Array(GRID_SIZE * GRID_SIZE);
    this.undoStack = [];

    // Active lesson & tool state
    this.lessonId = 'paint'; // 'paint' | 'stamps' | 'stars'
    this.colorIndex = 1; // 1..PALETTE.length
    this.tool = 'brush'; // 'brush' | 'eraser'
    this.brushSize = 1; // 1 or 2
    this.activeStampId = 'square';

    // Star Connect state
    this.starTemplateIndex = 0;
    this.starProgress = 0; // How many stars tapped in order (0..N); N means waiting to close loop on star 0
    this.starJustCompleted = false;

    // Pointer state
    this.isDrawing = false;
    this.lastCell = null;
    this.hoverCell = null;
    this.activePointerId = null;

    // Visual animations
    this.cellPopAnim = new Float32Array(GRID_SIZE * GRID_SIZE); // timestamp ms of pop start
    this.particles = [];
    this._rafId = null;
    this._boardRect = { x: 0, y: 0, size: 480, cell: 20 };

    this._bindEvents();
    this.resize();
    this._startLoop();
  }

  // --- Grid State & Undo ---

  hasPaint() {
    for (let i = 0; i < this.grid.length; i++) {
      if (this.grid[i] !== 0) return true;
    }
    return false;
  }

  getGrid() {
    return this.grid;
  }

  setGrid(newGrid, recordUndo = true) {
    if (recordUndo) this._pushUndo();
    this.grid.set(newGrid);
    this._notifyChange();
  }

  _pushUndo() {
    this.undoStack.push(this.grid.slice());
    if (this.undoStack.length > MAX_UNDO) {
      this.undoStack.shift();
    }
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    this.grid = this.undoStack.pop();
    sound.playUndo();
    this._notifyChange();
    return true;
  }

  clear() {
    if (!this.hasPaint()) {
      this.resetStars();
      sound.playClick();
      return;
    }
    this._pushUndo();
    this.grid.fill(0);
    this.resetStars();
    sound.playClear();
    this._notifyChange();
  }

  _notifyChange() {
    this.onGridChange(this.grid);
  }

  // --- Mode & Tool Setters ---

  setLesson(lessonId) {
    this.lessonId = lessonId;
    this.hoverCell = null;
    this.isDrawing = false;
    if (lessonId === 'stars') {
      this.starProgress = 0;
      this.starJustCompleted = false;
    }
  }

  setColorIndex(idx) {
    this.colorIndex = Math.max(1, Math.min(PALETTE.length, idx));
    if (this.lessonId === 'paint' && this.tool === 'eraser') {
      this.tool = 'brush';
    }
  }

  setTool(tool) {
    this.tool = tool;
  }

  setBrushSize(size) {
    this.brushSize = size === 2 ? 2 : 1;
  }

  setStamp(stampId) {
    this.activeStampId = stampId;
  }

  nextStarTemplate() {
    this.starTemplateIndex = (this.starTemplateIndex + 1) % STAR_TEMPLATES.length;
    this.resetStars();
    sound.playClick();
    return STAR_TEMPLATES[this.starTemplateIndex];
  }

  resetStars() {
    this.starProgress = 0;
    this.starJustCompleted = false;
  }

  getActiveStarTemplate() {
    return STAR_TEMPLATES[this.starTemplateIndex];
  }

  // --- Layout & Sizing ---

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pad = 12;
    const side = Math.floor(Math.min(rect.width - pad * 2, rect.height - pad * 2));
    const clampedSide = Math.max(240, side);

    this.canvas.style.width = `${clampedSide}px`;
    this.canvas.style.height = `${clampedSide}px`;
    this.canvas.width = Math.floor(clampedSide * dpr);
    this.canvas.height = Math.floor(clampedSide * dpr);

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const inset = 10;
    const inner = clampedSide - inset * 2;
    this._boardRect = {
      x: inset,
      y: inset,
      size: inner,
      cell: inner / GRID_SIZE,
      total: clampedSide,
    };
  }

  // --- Pointer Handling ---

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this._onPointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this._onPointerUp(e));
    this.canvas.addEventListener('pointercancel', (e) => this._onPointerUp(e));
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.isDrawing) this.hoverCell = null;
    });
  }

  _eventToGrid(e) {
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { x, y, cell } = this._boardRect;
    const gx = Math.floor((px - x) / cell);
    const gy = Math.floor((py - y) / cell);
    const fx = (px - x) / cell;
    const fy = (py - y) / cell;
    return {
      gx: Math.max(0, Math.min(GRID_SIZE - 1, gx)),
      gy: Math.max(0, Math.min(GRID_SIZE - 1, gy)),
      fx,
      fy,
      inBounds: gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE,
    };
  }

  _onPointerDown(e) {
    if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
    e.preventDefault();
    sound.unlock();

    this.activePointerId = e.pointerId;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch (_) {}

    const pos = this._eventToGrid(e);
    this.hoverCell = { x: pos.gx, y: pos.gy };

    if (this.lessonId === 'paint') {
      this._pushUndo();
      this.isDrawing = true;
      this.lastCell = { x: pos.gx, y: pos.gy };
      this._paintAt(pos.gx, pos.gy);
    } else if (this.lessonId === 'stamps') {
      this.isDrawing = true;
      this._applyStamp(pos.gx, pos.gy);
    } else if (this.lessonId === 'stars') {
      this._handleStarTap(pos.fx, pos.fy);
    }
  }

  _onPointerMove(e) {
    const pos = this._eventToGrid(e);
    this.hoverCell = pos.inBounds ? { x: pos.gx, y: pos.gy } : null;

    if (!this.isDrawing || e.pointerId !== this.activePointerId) return;
    e.preventDefault();

    if (this.lessonId === 'paint' && this.lastCell) {
      this._paintLine(this.lastCell.x, this.lastCell.y, pos.gx, pos.gy);
      this.lastCell = { x: pos.gx, y: pos.gy };
    }
  }

  _onPointerUp(e) {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.isDrawing = false;
    this.lastCell = null;
    this.activePointerId = null;
  }

  // --- Lesson 1: Paint ---

  _paintLine(x0, y0, x1, y1) {
    let cx = x0;
    let cy = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this._paintAt(cx, cy);
      if (cx === x1 && cy === y1) break;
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

  _paintAt(gx, gy) {
    const isErase = this.tool === 'eraser';
    const val = isErase ? 0 : this.colorIndex;
    const size = isErase ? 2 : this.brushSize;
    const now = performance.now();
    let changed = false;

    const offsets =
      size === 2
        ? [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ]
        : [[0, 0]];

    for (const [ox, oy] of offsets) {
      const tx = gx + ox;
      const ty = gy + oy;
      if (tx < 0 || tx >= GRID_SIZE || ty < 0 || ty >= GRID_SIZE) continue;
      const idx = ty * GRID_SIZE + tx;
      if (this.grid[idx] !== val) {
        this.grid[idx] = val;
        if (val > 0) this.cellPopAnim[idx] = now;
        changed = true;
      }
    }

    if (changed) {
      if (isErase) {
        sound.playErase();
      } else {
        sound.playPop(gx + gy);
      }
      this._notifyChange();
    }
  }

  // --- Lesson 2: Stamps ---

  _applyStamp(cx, cy) {
    const stamp = STAMPS.find((s) => s.id === this.activeStampId) || STAMPS[0];
    this._pushUndo();
    const now = performance.now();
    const val = stamp.isEraser ? 0 : this.colorIndex;
    let changed = false;

    for (const [dx, dy] of stamp.cells) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (tx < 0 || tx >= GRID_SIZE || ty < 0 || ty >= GRID_SIZE) continue;
      const idx = ty * GRID_SIZE + tx;
      if (this.grid[idx] !== val) {
        this.grid[idx] = val;
        if (val > 0) this.cellPopAnim[idx] = now;
        changed = true;
      }
    }

    const px = this._boardRect.x + (cx + 0.5) * this._boardRect.cell;
    const py = this._boardRect.y + (cy + 0.5) * this._boardRect.cell;

    if (stamp.isEraser) {
      sound.playBite();
      this._spawnBurst(px, py, '#FF4757', 12);
    } else {
      sound.playStamp();
      const hex = PALETTE[this.colorIndex - 1].hex;
      this._spawnBurst(px, py, hex, 14);
    }

    if (changed) {
      this._notifyChange();
    }
  }

  // --- Lesson 3: Star Connect ---

  _handleStarTap(fx, fy) {
    const tpl = this.getActiveStarTemplate();
    const pts = tpl.points;
    if (this.starJustCompleted) {
      this.starJustCompleted = false;
      this.starProgress = 0;
    }

    const isClosingStep = this.starProgress === pts.length;
    const targetIdx = isClosingStep ? 0 : this.starProgress;
    const target = pts[targetIdx];

    const dist = Math.hypot(fx - (target.x + 0.5), fy - (target.y + 0.5));
    // Super forgiving 2.8-cell tap radius for 6-year-old fingers
    if (dist > 2.8) {
      sound.playBump();
      return;
    }

    const px = this._boardRect.x + (target.x + 0.5) * this._boardRect.cell;
    const py = this._boardRect.y + (target.y + 0.5) * this._boardRect.cell;

    if (!isClosingStep) {
      sound.playStar(this.starProgress);
      this._spawnBurst(px, py, '#FFD32A', 10);
      this.starProgress += 1;
    } else {
      // Loop closed! Fill the polygon on the 24x24 grid!
      this._pushUndo();
      const filled = fillPolygonOnGrid(this.grid, pts, this.colorIndex);
      const now = performance.now();
      for (let i = 0; i < filled.length; i++) {
        const [x, y] = filled[i];
        this.cellPopAnim[y * GRID_SIZE + x] = now + (i % 8) * 14;
      }
      this.starJustCompleted = true;
      this.starProgress = 0;
      sound.playCelebrate();

      // Big celebration confetti burst across the canvas center
      const cx = this._boardRect.x + this._boardRect.size * 0.5;
      const cy = this._boardRect.y + this._boardRect.size * 0.5;
      for (const col of PALETTE) {
        this._spawnBurst(cx, cy, col.hex, 7);
      }
      this._notifyChange();
      this.onStarComplete(tpl);
    }
  }

  _spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 1.8 + Math.random() * 4.2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 4 + Math.random() * 5,
        color,
        life: 1,
        decay: 0.025 + Math.random() * 0.02,
      });
    }
  }

  // --- Rendering Loop ---

  _startLoop() {
    const tick = (now) => {
      this._render(now);
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _render(now) {
    const ctx = this.ctx;
    const { x, y, size, cell, total } = this._boardRect;
    if (!total) return;

    ctx.clearRect(0, 0, total, total);

    // Board background
    this._roundRect(ctx, 2, 2, total - 4, total - 4, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E8DCC4';
    ctx.stroke();

    // Subtle chunky 24x24 grid slots
    const gap = Math.max(1, cell * 0.07);
    const radius = Math.max(2, cell * 0.18);

    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const idx = gy * GRID_SIZE + gx;
        const val = this.grid[idx];
        const rx = x + gx * cell + gap;
        const ry = y + gy * cell + gap;
        const rw = cell - gap * 2;

        if (val === 0) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? '#FAF5E8' : '#F4ECDA';
          this._roundRect(ctx, rx, ry, rw, rw, radius);
          ctx.fill();
        } else {
          const pal = PALETTE[val - 1] || PALETTE[0];
          // Pop scale animation
          let scale = 1;
          const t0 = this.cellPopAnim[idx];
          if (t0 > 0) {
            const elapsed = (now - t0) / 150;
            if (elapsed >= 0 && elapsed < 1) {
              scale = 0.55 + 0.58 * Math.sin(elapsed * Math.PI * 0.75);
            } else if (elapsed >= 1) {
              this.cellPopAnim[idx] = 0;
            }
          }

          const cx = rx + rw / 2;
          const cy = ry + rw / 2;
          const sw = rw * scale;
          const sx = cx - sw / 2;
          const sy = cy - sw / 2;

          // Base candy tile
          ctx.fillStyle = pal.hex;
          this._roundRect(ctx, sx, sy, sw, sw, radius);
          ctx.fill();

          // Glossy top-left highlight
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          this._roundRect(ctx, sx + sw * 0.12, sy + sw * 0.1, sw * 0.76, sw * 0.28, radius * 0.5);
          ctx.fill();
        }
      }
    }

    // Lesson 2: Stamp hover ghost preview
    if (this.lessonId === 'stamps' && this.hoverCell) {
      const stamp = STAMPS.find((s) => s.id === this.activeStampId) || STAMPS[0];
      const pal = PALETTE[this.colorIndex - 1] || PALETTE[0];
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = stamp.isEraser ? '#FF4757' : pal.hex;
      for (const [dx, dy] of stamp.cells) {
        const tx = this.hoverCell.x + dx;
        const ty = this.hoverCell.y + dy;
        if (tx < 0 || tx >= GRID_SIZE || ty < 0 || ty >= GRID_SIZE) continue;
        this._roundRect(
          ctx,
          x + tx * cell + gap,
          y + ty * cell + gap,
          cell - gap * 2,
          cell - gap * 2,
          radius
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // Lesson 3: Star Connect overlay
    if (this.lessonId === 'stars') {
      this._renderStarsOverlay(ctx, now);
    }

    // Celebratory particles
    if (this.particles.length > 0) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.life -= p.decay;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  _renderStarsOverlay(ctx, now) {
    const tpl = this.getActiveStarTemplate();
    const pts = tpl.points;
    const { x, y, cell } = this._boardRect;

    const toPx = (pt) => ({
      px: x + (pt.x + 0.5) * cell,
      py: y + (pt.y + 0.5) * cell,
    });

    // Faint ghost outline of full polygon so kid sees the shape
    ctx.save();
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const { px, py } = toPx(pt);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 159, 26, 0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Connected bright segments
    if (this.starProgress > 1) {
      ctx.beginPath();
      for (let i = 0; i < this.starProgress; i++) {
        const { px, py } = toPx(pts[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#FF9F1A';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Animated dashed guide line to the next target star
    const isClosing = this.starProgress === pts.length;
    const nextIdx = isClosing ? 0 : this.starProgress;
    if (this.starProgress > 0) {
      const prev = toPx(pts[this.starProgress - 1]);
      const next = toPx(pts[nextIdx]);
      ctx.beginPath();
      ctx.moveTo(prev.px, prev.py);
      ctx.lineTo(next.px, next.py);
      ctx.strokeStyle = isClosing ? '#2ED573' : '#FFD32A';
      ctx.lineWidth = 5;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -(now * 0.04);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw each star dot
    const pulse = 1 + 0.16 * Math.sin(now * 0.008);
    pts.forEach((pt, idx) => {
      const { px, py } = toPx(pt);
      const isDone = idx < this.starProgress && !(isClosing && idx === 0);
      const isNext = idx === nextIdx;

      if (isNext) {
        // Outer glowing halo
        ctx.beginPath();
        ctx.arc(px, py, cell * 1.15 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = isClosing
          ? 'rgba(46, 213, 115, 0.32)'
          : 'rgba(255, 211, 42, 0.42)';
        ctx.fill();
      }

      const outerR = isNext ? cell * 0.85 * pulse : cell * 0.62;
      const innerR = outerR * 0.48;
      this._drawStarShape(ctx, px, py, 5, outerR, innerR);

      if (isNext) {
        ctx.fillStyle = isClosing ? '#2ED573' : '#FFD32A';
        ctx.strokeStyle = isClosing ? '#127A3E' : '#C97200';
      } else if (isDone) {
        ctx.fillStyle = '#FF9F1A';
        ctx.strokeStyle = '#9E5500';
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#C7B89E';
      }
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();

      // Big readable step number inside star (1..N)
      ctx.fillStyle = isNext || isDone ? '#4A2800' : '#8A7B64';
      ctx.font = `900 ${Math.round(cell * 0.58)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), px, py + 1);
    });

    ctx.restore();
  }

  _drawStarShape(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  destroy() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
  }
}
