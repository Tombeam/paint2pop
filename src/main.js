// Main application controller for Paint-to-Pop

import { LESSONS, PALETTE, createStarterGrid } from './lessons.js';
import { Paint2D } from './paint2d.js';
import { Extrude3DView } from './extrude3d.js';
import { exportAndShareToy } from './exporter.js';
import { sound } from './sound.js';

// Inline crisp SVG icons (zero external assets)
const ICONS = {
  soundOn: `<svg viewBox="0 0 64 64"><path d="M12 24 H24 L38 12 V52 L24 40 H12 Z" fill="#1E90FF" stroke="#0B63C5" stroke-width="4" stroke-linejoin="round"/><path d="M45 22 C50 27 50 37 45 42" fill="none" stroke="#FF9F1A" stroke-width="5" stroke-linecap="round"/><path d="M52 15 C60 24 60 40 52 49" fill="none" stroke="#FFD32A" stroke-width="5" stroke-linecap="round"/></svg>`,
  soundOff: `<svg viewBox="0 0 64 64"><path d="M12 24 H24 L38 12 V52 L24 40 H12 Z" fill="#B2A48E" stroke="#7A6D5A" stroke-width="4" stroke-linejoin="round"/><line x1="45" y1="22" x2="57" y2="42" stroke="#FF4757" stroke-width="6" stroke-linecap="round"/><line x1="57" y1="22" x2="45" y2="42" stroke="#FF4757" stroke-width="6" stroke-linecap="round"/></svg>`,
  brush: `<svg viewBox="0 0 64 64"><path d="M44 8 L56 20 L28 48 L16 50 L18 38 Z" fill="#FF9F1A" stroke="#8C4A00" stroke-width="4" stroke-linejoin="round"/><path d="M16 50 C9 52 8 58 14 59 C22 60 27 55 27 49 Z" fill="#FF4757" stroke="#A31C2B" stroke-width="3"/></svg>`,
  brushBig: `<svg viewBox="0 0 64 64"><rect x="10" y="10" width="20" height="20" rx="5" fill="#1E90FF" stroke="#0B63C5" stroke-width="3.5"/><rect x="34" y="10" width="20" height="20" rx="5" fill="#1E90FF" stroke="#0B63C5" stroke-width="3.5"/><rect x="10" y="34" width="20" height="20" rx="5" fill="#1E90FF" stroke="#0B63C5" stroke-width="3.5"/><rect x="34" y="34" width="20" height="20" rx="5" fill="#1E90FF" stroke="#0B63C5" stroke-width="3.5"/></svg>`,
  brushSmall: `<svg viewBox="0 0 64 64"><rect x="20" y="20" width="24" height="24" rx="6" fill="#1E90FF" stroke="#0B63C5" stroke-width="4"/></svg>`,
  eraser: `<svg viewBox="0 0 64 64"><path d="M12 40 L34 14 C36 12 40 12 42 14 L54 26 C56 28 56 32 54 34 L36 52 H18 L12 46 C10 44 10 42 12 40 Z" fill="#FF8DA1" stroke="#C0294C" stroke-width="4" stroke-linejoin="round"/><path d="M24 26 L42 44" stroke="#FFFFFF" stroke-width="4"/><line x1="12" y1="54" x2="54" y2="54" stroke="#C0294C" stroke-width="4" stroke-linecap="round"/></svg>`,
  undo: `<svg viewBox="0 0 64 64"><path d="M24 14 L8 28 L24 42 V33 H38 C46 33 50 38 50 45 C50 49 48 52 46 54 C54 51 58 44 58 36 C58 24 49 18 37 18 H24 Z" fill="#1E90FF" stroke="#0B63C5" stroke-width="4" stroke-linejoin="round"/></svg>`,
  clear: `<svg viewBox="0 0 64 64"><rect x="16" y="20" width="32" height="36" rx="6" fill="#FF7B87" stroke="#C0293B" stroke-width="4"/><rect x="10" y="14" width="44" height="8" rx="4" fill="#FF4757" stroke="#C0293B" stroke-width="4"/><path d="M24 14 V9 H40 V14" fill="none" stroke="#C0293B" stroke-width="4" stroke-linejoin="round"/><line x1="26" y1="28" x2="26" y2="48" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/><line x1="38" y1="28" x2="38" y2="48" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/></svg>`,
  stampSquare: `<svg viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="44" rx="8" fill="#1E90FF" stroke="#0B63C5" stroke-width="4"/></svg>`,
  stampCircle: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="23" fill="#2ED573" stroke="#1B9C50" stroke-width="4"/></svg>`,
  stampTriangle: `<svg viewBox="0 0 64 64"><polygon points="32,8 56,54 8,54" fill="#FFD32A" stroke="#C99B00" stroke-width="4" stroke-linejoin="round"/></svg>`,
  stampBite: `<svg viewBox="0 0 64 64"><path d="M34 9 A23 23 0 1 0 55 41 L35 32 L54 22 A23 23 0 0 0 34 9 Z" fill="#FF4757" stroke="#A31C2B" stroke-width="4" stroke-linejoin="round"/><circle cx="29" cy="21" r="4" fill="#FFFFFF"/><circle cx="30" cy="21" r="2" fill="#33261B"/><polygon points="39,26 45,28 41,31" fill="#FFFFFF"/><polygon points="39,38 45,36 41,33" fill="#FFFFFF"/></svg>`,
  nextStar: `<svg viewBox="0 0 64 64"><polygon points="32,8 39,22 55,24 43,35 46,51 32,43 18,51 21,35 9,24 25,22" fill="#FFD32A" stroke="#C97200" stroke-width="4" stroke-linejoin="round"/><path d="M44 44 L58 50 L48 60" fill="none" stroke="#2ED573" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  restart: `<svg viewBox="0 0 64 64"><path d="M48 22 A18 18 0 1 0 50 38" fill="none" stroke="#FF9F1A" stroke-width="7" stroke-linecap="round"/><polygon points="54,10 56,28 38,24" fill="#FF9F1A"/></svg>`,
  resetView: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="none" stroke="#1E90FF" stroke-width="6" stroke-dasharray="18 8"/><polygon points="50,12 56,28 40,26" fill="#1E90FF"/><circle cx="32" cy="32" r="7" fill="#FFD32A" stroke="#C99B00" stroke-width="3"/></svg>`,
  leverArrows: `<svg viewBox="0 0 64 64"><polygon points="32,8 48,26 16,26" fill="#FFFFFF"/><polygon points="32,56 48,38 16,38" fill="#FFFFFF"/></svg>`,
  rocket: `<svg viewBox="0 0 64 64"><path d="M32 6 C44 16 48 30 44 44 H20 C16 30 20 16 32 6 Z" fill="#FFFFFF" stroke="#B31D2D" stroke-width="3.5" stroke-linejoin="round"/><circle cx="32" cy="26" r="7" fill="#1E90FF" stroke="#0B63C5" stroke-width="3"/><path d="M20 36 L10 46 L20 46 Z" fill="#FFD32A" stroke="#C97200" stroke-width="3" stroke-linejoin="round"/><path d="M44 36 L54 46 L44 46 Z" fill="#FFD32A" stroke="#C97200" stroke-width="3" stroke-linejoin="round"/><path d="M25 46 L32 59 L39 46 Z" fill="#FFD32A"/></svg>`,
  orbitHint: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="34" rx="24" ry="11" fill="none" stroke="#1E90FF" stroke-width="5"/><polygon points="54,34 45,27 45,41" fill="#1E90FF"/><rect x="23" y="14" width="18" height="22" rx="5" fill="#2ED573" stroke="#1B9C50" stroke-width="3.5"/></svg>`,
  holeHint: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="none" stroke="#FF4757" stroke-width="5" stroke-dasharray="7 5"/><circle cx="32" cy="32" r="10" fill="#1E90FF" stroke="#0B63C5" stroke-width="4"/></svg>`,
  popToggle: `<svg viewBox="0 0 64 64"><polygon points="32,12 52,23 32,34 12,23" fill="#70E8A0" stroke="#137A3E" stroke-width="3.5"/><polygon points="12,23 32,34 32,52 12,41" fill="#2ED573" stroke="#137A3E" stroke-width="3.5"/><polygon points="52,23 32,34 32,52 52,41" fill="#1B9C50" stroke="#137A3E" stroke-width="3.5"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
};

const STORAGE_KEYS = {
  parentEmail: 'ptp_parent_email',
  sendLabel: 'ptp_send_label',
  gateOnSend: 'ptp_gate_on_send',
};

const DEFAULT_SEND_LABEL = 'Send to Print!';

// Strict tablet touch lock (prevents pull-to-refresh, context menu, pinch-zoom, double-tap zoom)
function installTouchLock() {
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false }
  );
  // Unlock Web Audio on first user interaction anywhere
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
}

class PaintToPopApp {
  constructor() {
    this.activeLessonId = 'paint';
    this.isExporting = false;
    this._toastTimer = null;
    this._gateAnswer = 0;
    this._gateLastKey = '';
    this._gateOnSuccess = null;

    this.els = {
      lessonCards: document.getElementById('lesson-cards'),
      btnSound: document.getElementById('btn-sound'),
      btnParentSettings: document.getElementById('btn-parent-settings'),
      leftDock: document.getElementById('left-dock'),
      rightDock: document.getElementById('right-dock'),
      stage2d: document.getElementById('stage-2d'),
      stage3d: document.getElementById('stage-3d'),
      canvas2d: document.getElementById('canvas-2d'),
      hint3d: document.getElementById('hint-3d'),
      toast: document.getElementById('toast'),
      modalGate: document.getElementById('modal-gate'),
      gateCard: document.getElementById('gate-card'),
      gateQuestion: document.getElementById('gate-question'),
      gateAnswerInput: document.getElementById('gate-answer'),
      gateError: document.getElementById('gate-error'),
      btnGateUnlock: document.getElementById('btn-gate-unlock'),
      btnGateCancel: document.getElementById('btn-gate-cancel'),
      modalSettings: document.getElementById('modal-settings'),
      inputParentEmail: document.getElementById('input-parent-email'),
      inputSendLabel: document.getElementById('input-send-label'),
      inputGateSend: document.getElementById('input-gate-send'),
      labelPresets: document.getElementById('label-presets'),
      btnSettingsSave: document.getElementById('btn-settings-save'),
      btnSettingsClose: document.getElementById('btn-settings-close'),
    };

    this.paint2d = new Paint2D(this.els.canvas2d, {
      onGridChange: () => {
        this._syncUndoState();
      },
      onStarComplete: (tpl) => {
        this.showToast(`★ ${tpl.name} Filled!`);
      },
    });

    this.view3d = new Extrude3DView(this.els.stage3d, {
      onHolesChange: () => {
        if (this.activeLessonId === 'hole') {
          this._renderHolePips();
          this._syncUndoState();
        }
      },
    });

    this._initTopBar();
    this._initParentModals();
    this._bindGlobalResize();
    this.selectLesson('paint', false);

    // Expose safe debug/test hook for verification scripts
    window.__PAINT_TO_POP__ = this;
  }

  _initTopBar() {
    this.els.lessonCards.innerHTML = '';
    for (const lesson of LESSONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lesson-card';
      btn.dataset.lessonId = lesson.id;
      btn.style.setProperty('--card-color', lesson.color);
      btn.style.setProperty('--card-shadow', lesson.shadow);
      btn.innerHTML = `
        <span class="lesson-badge">${lesson.number}</span>
        <span class="lesson-art">${lesson.svg}</span>
        <span class="lesson-title">${lesson.title}</span>
      `;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        this.selectLesson(lesson.id, true);
      });
      this.els.lessonCards.appendChild(btn);
    }

    const updateSoundBtn = () => {
      const muted = sound.isMuted();
      this.els.btnSound.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
      this.els.btnSound.classList.toggle('muted', muted);
    };
    updateSoundBtn();

    this.els.btnSound.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.setMuted(!sound.isMuted());
      updateSoundBtn();
      if (!sound.isMuted()) sound.playClick();
    });

    if (this.els.btnParentSettings) {
      this.els.btnParentSettings.innerHTML = ICONS.gear;
      this.els.btnParentSettings.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        sound.playClick();
        this.openParentalGate(() => this.openParentSettings());
      });
    }
  }

  // --- Parent Settings & Parental Gate ---

  getParentEmail() {
    try {
      return (localStorage.getItem(STORAGE_KEYS.parentEmail) || '').trim();
    } catch (_) {
      return '';
    }
  }

  getSendLabel() {
    try {
      const saved = (localStorage.getItem(STORAGE_KEYS.sendLabel) || '').trim();
      return saved || DEFAULT_SEND_LABEL;
    } catch (_) {
      return DEFAULT_SEND_LABEL;
    }
  }

  isGateOnSendEnabled() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.gateOnSend);
      return raw === null ? true : raw === 'true';
    } catch (_) {
      return true;
    }
  }

  _initParentModals() {
    const checkGate = () => {
      const entered = parseInt(this.els.gateAnswerInput.value.trim(), 10);
      if (entered === this._gateAnswer) {
        sound.playClick();
        const cb = this._gateOnSuccess;
        this.closeParentalGate();
        if (cb) cb();
      } else {
        sound.playBump();
        this.els.gateError.classList.remove('hidden');
        this.els.gateCard.classList.remove('shake');
        // Reflow to restart shake animation
        void this.els.gateCard.offsetWidth;
        this.els.gateCard.classList.add('shake');
        this._generateGateQuestion();
        this.els.gateAnswerInput.value = '';
        this.els.gateAnswerInput.focus();
      }
    };

    this.els.btnGateUnlock.addEventListener('click', () => checkGate());
    this.els.btnGateCancel.addEventListener('click', () => {
      sound.playClick();
      this.closeParentalGate();
    });
    this.els.gateAnswerInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        checkGate();
      }
    });
    this.els.modalGate.addEventListener('click', (e) => {
      if (e.target === this.els.modalGate) this.closeParentalGate();
    });

    // Parent Settings preset chips
    const syncPresetHighlight = () => {
      const cur = this.els.inputSendLabel.value.trim();
      for (const chip of this.els.labelPresets.querySelectorAll('.preset-chip')) {
        chip.classList.toggle('active', chip.dataset.label === cur);
      }
    };

    for (const chip of this.els.labelPresets.querySelectorAll('.preset-chip')) {
      chip.addEventListener('click', () => {
        sound.playClick();
        this.els.inputSendLabel.value = chip.dataset.label;
        syncPresetHighlight();
      });
    }
    this.els.inputSendLabel.addEventListener('input', syncPresetHighlight);

    this.els.btnSettingsSave.addEventListener('click', () => {
      const email = this.els.inputParentEmail.value.trim();
      const label = this.els.inputSendLabel.value.trim() || DEFAULT_SEND_LABEL;
      const gateEnabled = Boolean(this.els.inputGateSend.checked);

      try {
        localStorage.setItem(STORAGE_KEYS.parentEmail, email);
        localStorage.setItem(STORAGE_KEYS.sendLabel, label);
        localStorage.setItem(STORAGE_KEYS.gateOnSend, String(gateEnabled));
      } catch (_) {}

      sound.playCelebrate();
      this.closeParentSettings();
      this._refreshSendButtonLabel();
      this.showToast('Settings Saved!');
    });

    this.els.btnSettingsClose.addEventListener('click', () => {
      sound.playClick();
      this.closeParentSettings();
    });
    this.els.modalSettings.addEventListener('click', (e) => {
      if (e.target === this.els.modalSettings) this.closeParentSettings();
    });

    this._syncPresetHighlight = syncPresetHighlight;
  }

  _generateGateQuestion() {
    const leftPool = [6, 7, 8, 9, 12];
    const rightPool = [4, 6, 7, 8, 9];
    let a = 7;
    let b = 8;
    for (let tries = 0; tries < 8; tries++) {
      a = leftPool[Math.floor(Math.random() * leftPool.length)];
      b = rightPool[Math.floor(Math.random() * rightPool.length)];
      const key = `${a}x${b}`;
      if (key !== this._gateLastKey) {
        this._gateLastKey = key;
        break;
      }
    }
    this._gateAnswer = a * b;
    this.els.gateQuestion.textContent = `${a} \u00D7 ${b} = ?`;
  }

  openParentalGate(onSuccess) {
    this._gateOnSuccess = onSuccess;
    this._generateGateQuestion();
    this.els.gateAnswerInput.value = '';
    this.els.gateError.classList.add('hidden');
    this.els.gateCard.classList.remove('shake');
    this.els.modalGate.classList.remove('hidden');
    setTimeout(() => this.els.gateAnswerInput.focus(), 60);
  }

  closeParentalGate() {
    this.els.modalGate.classList.add('hidden');
    this._gateOnSuccess = null;
  }

  openParentSettings() {
    this.els.inputParentEmail.value = this.getParentEmail();
    this.els.inputSendLabel.value = this.getSendLabel();
    this.els.inputGateSend.checked = this.isGateOnSendEnabled();
    if (this._syncPresetHighlight) this._syncPresetHighlight();
    this.els.modalSettings.classList.remove('hidden');
  }

  closeParentSettings() {
    this.els.modalSettings.classList.add('hidden');
  }

  _refreshSendButtonLabel() {
    const btn = document.getElementById('btn-send-dad');
    if (!btn) return;
    const label = this.getSendLabel();
    btn.setAttribute('aria-label', label);
    const span = btn.querySelector('span');
    if (span) span.textContent = label;
  }

  _bindGlobalResize() {
    const onResize = () => {
      this.paint2d.resize();
      this.view3d.resize();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
  }

  selectLesson(lessonId, playAudio = true) {
    const lesson = LESSONS.find((l) => l.id === lessonId) || LESSONS[0];
    this.activeLessonId = lesson.id;
    if (playAudio) sound.playClick();

    // Update top card active states
    for (const card of this.els.lessonCards.querySelectorAll('.lesson-card')) {
      card.classList.toggle('active', card.dataset.lessonId === lesson.id);
    }

    const is3D = lesson.mode === '3d';
    this.els.stage2d.classList.toggle('hidden', is3D);
    this.els.stage3d.classList.toggle('hidden', !is3D);
    this.els.rightDock.classList.toggle('lever-mode', is3D);

    if (!is3D) {
      this.view3d.setVisible(false);
      this.paint2d.setLesson(lesson.id);
      requestAnimationFrame(() => this.paint2d.resize());
    } else {
      // Ensure kids always have something fun to extrude even if they jump straight to Lesson 4/5
      if (!this.paint2d.hasPaint()) {
        this.paint2d.setGrid(createStarterGrid(), false);
      }
      this.view3d.setGrid(this.paint2d.getGrid());
      this.view3d.setLesson(lesson.id);
      if (lesson.id === 'pop' && this.view3d.leverValue === 0) {
        // Start flat at 2D ready to drag lever up, or gentle 15% peek
        this.view3d.setLeverValue(0.08, true);
      }
      this.view3d.setVisible(true);
      this._update3DHint(lesson.id);
    }

    this._renderLeftDock(lesson.id);
    this._renderRightDock(lesson.id);
    this._syncUndoState();
  }

  _update3DHint(lessonId) {
    if (lessonId === 'pop') {
      this.els.hint3d.innerHTML = `${ICONS.orbitHint}<span>Drag to Spin!</span>`;
    } else {
      this.els.hint3d.innerHTML = `${ICONS.holeHint}<span>Tap Toy for Hole!</span>`;
    }
  }

  _makeIconBtn({ id, icon, ariaLabel, extraClass = '', active = false, onTap }) {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (id) btn.id = id;
    btn.className = `icon-btn ${extraClass} ${active ? 'active' : ''}`.trim();
    btn.setAttribute('aria-label', ariaLabel);
    btn.innerHTML = icon;
    btn.addEventListener('pointerdown', (e) => {
      if (btn.disabled) return;
      e.preventDefault();
      sound.unlock();
      onTap(btn);
    });
    return btn;
  }

  _renderLeftDock(lessonId) {
    const dock = this.els.leftDock;
    dock.innerHTML = '';

    if (lessonId === 'paint') {
      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-brush',
          icon: ICONS.brush,
          ariaLabel: 'Paint Brush',
          active: this.paint2d.tool === 'brush',
          onTap: () => {
            this.paint2d.setTool('brush');
            sound.playClick();
            this._renderLeftDock('paint');
          },
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-brush-size',
          icon: this.paint2d.brushSize === 2 ? ICONS.brushBig : ICONS.brushSmall,
          ariaLabel: 'Brush Size',
          extraClass: 'btn-blue',
          onTap: () => {
            this.paint2d.setBrushSize(this.paint2d.brushSize === 1 ? 2 : 1);
            this.paint2d.setTool('brush');
            sound.playPop(this.paint2d.brushSize * 3);
            this._renderLeftDock('paint');
          },
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-eraser',
          icon: ICONS.eraser,
          ariaLabel: 'Eraser',
          extraClass: 'btn-danger',
          active: this.paint2d.tool === 'eraser',
          onTap: () => {
            this.paint2d.setTool('eraser');
            sound.playClick();
            this._renderLeftDock('paint');
          },
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-undo',
          icon: ICONS.undo,
          ariaLabel: 'Undo',
          extraClass: 'btn-blue',
          onTap: () => this.paint2d.undo(),
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-clear',
          icon: ICONS.clear,
          ariaLabel: 'Clear Canvas',
          extraClass: 'btn-danger',
          onTap: () => this.paint2d.clear(),
        })
      );
    } else if (lessonId === 'stamps') {
      const stampButtons = [
        { id: 'square', icon: ICONS.stampSquare, label: 'Square Stamp', extra: '' },
        { id: 'circle', icon: ICONS.stampCircle, label: 'Circle Stamp', extra: '' },
        { id: 'triangle', icon: ICONS.stampTriangle, label: 'Triangle Stamp', extra: '' },
        { id: 'bite', icon: ICONS.stampBite, label: 'Red Bite Eraser Stamp', extra: 'btn-danger' },
      ];

      for (const s of stampButtons) {
        dock.appendChild(
          this._makeIconBtn({
            id: `btn-stamp-${s.id}`,
            icon: s.icon,
            ariaLabel: s.label,
            extraClass: s.extra,
            active: this.paint2d.activeStampId === s.id,
            onTap: () => {
              this.paint2d.setStamp(s.id);
              if (s.id === 'bite') sound.playBite();
              else sound.playClick();
              this._renderLeftDock('stamps');
            },
          })
        );
      }

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-undo',
          icon: ICONS.undo,
          ariaLabel: 'Undo',
          extraClass: 'btn-blue',
          onTap: () => this.paint2d.undo(),
        })
      );
    } else if (lessonId === 'stars') {
      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-next-star',
          icon: ICONS.nextStar,
          ariaLabel: 'Next Star Shape',
          extraClass: 'btn-green',
          onTap: () => {
            const tpl = this.paint2d.nextStarTemplate();
            this.showToast(`★ ${tpl.name}`);
          },
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-restart-stars',
          icon: ICONS.restart,
          ariaLabel: 'Restart Stars',
          onTap: () => {
            this.paint2d.resetStars();
            sound.playClick();
          },
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-undo',
          icon: ICONS.undo,
          ariaLabel: 'Undo',
          extraClass: 'btn-blue',
          onTap: () => this.paint2d.undo(),
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-clear',
          icon: ICONS.clear,
          ariaLabel: 'Clear Canvas',
          extraClass: 'btn-danger',
          onTap: () => this.paint2d.clear(),
        })
      );
    } else if (lessonId === 'pop') {
      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-quick-pop',
          icon: ICONS.popToggle,
          ariaLabel: 'Pop Up / Flat',
          extraClass: 'btn-green',
          onTap: () => {
            const nextVal = this.view3d.leverValue > 0.5 ? 0.05 : 1.0;
            this.setLeverUI(nextVal, true);
            sound.playStamp();
          },
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-reset-view',
          icon: ICONS.resetView,
          ariaLabel: 'Reset 3D View',
          extraClass: 'btn-blue',
          onTap: () => this.view3d.resetView(),
        })
      );
    } else if (lessonId === 'hole') {
      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-undo-hole',
          icon: ICONS.undo,
          ariaLabel: 'Undo Hole',
          extraClass: 'btn-blue',
          onTap: () => this.view3d.undoHole(),
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-clear-holes',
          icon: ICONS.clear,
          ariaLabel: 'Clear All Holes',
          extraClass: 'btn-danger',
          onTap: () => this.view3d.clearHoles(),
        })
      );

      dock.appendChild(
        this._makeIconBtn({
          id: 'btn-reset-view',
          icon: ICONS.resetView,
          ariaLabel: 'Reset 3D View',
          extraClass: 'btn-blue',
          onTap: () => this.view3d.resetView(),
        })
      );
    }
  }

  _renderRightDock(lessonId) {
    const dock = this.els.rightDock;
    dock.innerHTML = '';

    if (lessonId === 'paint' || lessonId === 'stamps' || lessonId === 'stars') {
      const grid = document.createElement('div');
      grid.className = 'swatch-grid';

      PALETTE.forEach((col, i) => {
        const idx = i + 1;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `swatch-btn ${this.paint2d.colorIndex === idx ? 'active' : ''}`;
        btn.style.setProperty('--swatch-hex', col.hex);
        btn.style.setProperty('--swatch-dark', col.dark);
        btn.setAttribute('aria-label', col.id);
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          sound.unlock();
          this.paint2d.setColorIndex(idx);
          if (this.activeLessonId === 'stamps' && this.paint2d.activeStampId === 'bite') {
            this.paint2d.setStamp('square');
            this._renderLeftDock('stamps');
          }
          if (this.activeLessonId === 'paint') {
            this._renderLeftDock('paint');
          }
          sound.playPop(idx * 2);
          this._renderRightDock(lessonId);
        });
        grid.appendChild(btn);
      });

      dock.appendChild(grid);
      return;
    }

    if (lessonId === 'pop') {
      // Giant Vertical Extrusion Lever
      const leverBox = document.createElement('div');
      leverBox.className = 'lever-box';
      leverBox.innerHTML = `
        <div id="pop-lever-track" class="lever-track" role="slider" aria-label="Pop 3D Lever" aria-valuemin="0" aria-valuemax="100">
          <div id="pop-lever-fill" class="lever-fill"></div>
          <div id="pop-lever-knob" class="lever-knob">${ICONS.leverArrows}</div>
        </div>
      `;
      dock.appendChild(leverBox);

      const track = leverBox.querySelector('#pop-lever-track');
      this._bindLeverDrag(track);
      this.setLeverUI(this.view3d.leverValue, false);

      // Big "Send to Dad" Rocket / 3D Printer Button
      dock.appendChild(this._makeSendToDadBtn(false));
      return;
    }

    if (lessonId === 'hole') {
      // Hole counter pips (0..5)
      const pips = document.createElement('div');
      pips.id = 'hole-pips';
      pips.className = 'hole-pips';
      dock.appendChild(pips);
      this._renderHolePips();

      // Big hero "Send to Dad" Rocket / 3D Printer Button
      dock.appendChild(this._makeSendToDadBtn(true));
    }
  }

  _renderHolePips() {
    const el = document.getElementById('hole-pips');
    if (!el) return;
    const count = this.view3d.getHoles().length;
    el.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const pip = document.createElement('span');
      pip.className = `hole-pip ${i < count ? 'filled' : ''}`;
      el.appendChild(pip);
    }
  }

  _bindLeverDrag(track) {
    let dragging = false;
    let pointerId = null;
    let lastTickBucket = -1;

    const updateFromClientY = (clientY) => {
      const rect = track.getBoundingClientRect();
      const pad = 28;
      const usable = Math.max(20, rect.height - pad * 2);
      const norm = 1 - (clientY - (rect.top + pad)) / usable;
      const clamped = Math.max(0, Math.min(1, norm));
      this.setLeverUI(clamped, true);

      const bucket = Math.floor(clamped * 12);
      if (bucket !== lastTickBucket) {
        lastTickBucket = bucket;
        sound.playLeverTick(clamped);
      }
    };

    track.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      dragging = true;
      pointerId = e.pointerId;
      try {
        track.setPointerCapture(e.pointerId);
      } catch (_) {}
      updateFromClientY(e.clientY);
    });

    track.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      e.preventDefault();
      updateFromClientY(e.clientY);
    });

    const endDrag = (e) => {
      if (pointerId !== null && e.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
    };
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
  }

  setLeverUI(value, update3D = true) {
    const clamped = Math.max(0, Math.min(1, value));
    if (update3D) {
      this.view3d.setLeverValue(clamped, true);
    }
    const track = document.getElementById('pop-lever-track');
    const fill = document.getElementById('pop-lever-fill');
    const knob = document.getElementById('pop-lever-knob');
    if (track) track.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
    const pct = 10 + clamped * 80;
    if (fill) fill.style.height = `${pct}%`;
    if (knob) knob.style.bottom = `${pct}%`;
  }

  _makeSendToDadBtn(isHero) {
    const label = this.getSendLabel();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-send-dad';
    btn.className = `btn-send-dad ${isHero ? 'hero' : ''}`;
    btn.setAttribute('aria-label', label);
    btn.innerHTML = ICONS.rocket;
    const textSpan = document.createElement('span');
    textSpan.textContent = label;
    btn.appendChild(textSpan);

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      if (this.isGateOnSendEnabled()) {
        sound.playClick();
        this.openParentalGate(() => this.handleSendToDad());
      } else {
        this.handleSendToDad();
      }
    });
    return btn;
  }

  async handleSendToDad() {
    if (this.isExporting) return;
    this.isExporting = true;
    sound.playRocket();

    try {
      const result = await exportAndShareToy(
        this.paint2d.getGrid(),
        this.view3d.getHoles(),
        this.view3d.leverValue,
        {
          parentEmail: this.getParentEmail(),
          dialogTitle: this.getSendLabel(),
        }
      );
      const { width, depth, height } = result.dimensionsMm;
      this.showToast(`\u{1F680} Ready to Print! (${width}\u00D7${depth}\u00D7${height}mm)`);
    } catch (err) {
      const msg = String(err?.message || err || '');
      if (/cancel|abort/i.test(msg)) {
        return;
      }
      console.error('STL export error:', err);
      if (!this.paint2d.hasPaint()) {
        this.showToast('Oops! Paint a shape first!');
      } else {
        this.showToast('Could not share file');
      }
    } finally {
      this.isExporting = false;
    }
  }

  _syncUndoState() {
    const undoBtn = document.getElementById('btn-undo');
    if (undoBtn) {
      undoBtn.disabled = !this.paint2d.canUndo();
    }
    const undoHoleBtn = document.getElementById('btn-undo-hole');
    if (undoHoleBtn) {
      undoHoleBtn.disabled = this.view3d.getHoles().length === 0;
    }
    const clearHolesBtn = document.getElementById('btn-clear-holes');
    if (clearHolesBtn) {
      clearHolesBtn.disabled = this.view3d.getHoles().length === 0;
    }
  }

  showToast(message) {
    const el = this.els.toast;
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 2800);
  }
}

installTouchLock();
new PaintToPopApp();
