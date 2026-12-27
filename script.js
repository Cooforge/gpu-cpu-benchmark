(() => {
  'use strict';

  const DURATION_SEC = 30;
  const AUTO_DURATION_SEC = DURATION_SEC * 4;
  const CPU_MIN = 0;
  const CPU_MAX = 2000;
  const CPU_MAX_VISUAL = 2000;
  const CPU_CIRCLE_RADIUS = 10;
  const CPU_TARGET_COMPUTE_MS = 8.5;
  const CPU_MATH_ITERS_PER_CIRCLE = 640;
  const CIRCLE_COLORS = Array.from({ length: 12 }, (_, i) => `hsla(${32 + i * 14}, 82%, 58%, 0.84)`);
  const INITIAL_LOGICAL = 200;
  const HISTORY_KEY = 'gpu_cpu_benchmark_history_v1';
  const KEEP_AWAKE_KEY = 'gpu_cpu_benchmark_keep_awake_v1';

  const IMAGE_W = 1920;
  const IMAGE_H = 1080;
  const IMAGE_FILTERS = [
    { id: 'brightness', label: 'Độ sáng', shortLabel: 'Độ sáng', kernel: 'RGB × 1.18 + 26' },
    { id: 'color', label: 'Màu sắc', shortLabel: 'Màu sắc', kernel: 'Bão hòa × 1.45' },
    { id: 'blur', label: 'Làm mờ', shortLabel: 'Làm mờ', kernel: '1/16 [1 2 1 / 2 4 2 / 1 2 1]' },
    { id: 'sharpen', label: 'Tăng nét', shortLabel: 'Tăng nét', kernel: '[0 -1 0 / -1 5 -1 / 0 -1 0]' },
    { id: 'edge', label: 'Phát hiện đường viền', shortLabel: 'Đường viền', kernel: '[-1 -1 -1 / -1 8 -1 / -1 -1 -1]' },
  ];

  const DOM_MIN = 1000;
  const DOM_MAX = 10000;
  const DOM_DEFAULT = 5000;
  const DOM_PREVIEW = 1800;
  const DOM_TASKS = ['create', 'update', 'render', 'remove'];

  const state = {
    mode: 'idle', // 'idle' | 'cpu' | 'gpu' | 'image' | 'dom' | 'auto-cpu' | 'auto-gpu' | 'auto-image' | 'auto-dom' | 'done'
    cpuScore: 0,
    gpuScore: 0,
    imageScore: 0,
    domScore: 0,
    cpuMaxCircles: 0,
    cpuAvgCircles: 0,
    cpuOpsPerSec: 0,
    gpuAvgFps: 0,
    gpuAvgFrameTimeMs: 0,
    gpuResolution: '1920×1080',
    imageMpPerSec: 0,
    domElementsPerSec: 0,
    history: loadHistory(),
  };

  // DOM refs
  const el = {
    stripCpu: document.getElementById('strip-cpu'),
    stripGpu: document.getElementById('strip-gpu'),
    stripImage: document.getElementById('strip-image'),
    stripDom: document.getElementById('strip-dom'),
    stripTotal: document.getElementById('strip-total'),
    stripStatus: document.getElementById('strip-status'),
    btnAuto: document.getElementById('btn-auto'),
    btnAutoSecondary: document.getElementById('btn-auto-secondary'),
    btnWakeLock: document.getElementById('btn-wake-lock'),

    cpuCanvas: document.getElementById('cpu-canvas'),
    cpuTimer: document.getElementById('cpu-timer'),
    cpuCircleOverlay: document.getElementById('cpu-circle-overlay'),
    cpuStateLabel: document.getElementById('cpu-state-label'),
    cpuProgress: document.getElementById('cpu-progress'),
    cpuScore: document.getElementById('cpu-score'),
    cpuOps: document.getElementById('cpu-ops'),
    cpuCircles: document.getElementById('cpu-circles'),
    cpuFps: document.getElementById('cpu-fps'),
    cpuFrameTime: document.getElementById('cpu-frametime'),
    btnCpuStart: document.getElementById('btn-cpu-start'),
    btnCpuReset: document.getElementById('btn-cpu-reset'),

    gpuCanvas: document.getElementById('gpu-canvas'),
    gpuResOverlay: document.getElementById('gpu-res-overlay'),
    gpuStateLabel: document.getElementById('gpu-state-label'),
    gpuFallback: document.getElementById('gpu-fallback'),
    gpuTimer: document.getElementById('gpu-timer'),
    gpuProgress: document.getElementById('gpu-progress'),
    gpuScore: document.getElementById('gpu-score'),
    gpuFps: document.getElementById('gpu-fps'),
    gpuFrameTime: document.getElementById('gpu-frametime'),
    gpuGflops: document.getElementById('gpu-gflops'),
    gpuMpix: document.getElementById('gpu-mpix'),
    gpuRenderer: document.getElementById('gpu-renderer'),
    btnGpuStart: document.getElementById('btn-gpu-start'),
    btnGpuReset: document.getElementById('btn-gpu-reset'),

    imageCanvasOriginal: document.getElementById('image-canvas-original'),
    imageCanvas: document.getElementById('image-canvas'),
    imageFilterOverlay: document.getElementById('image-filter-overlay'),
    imageFilterStrip: document.getElementById('image-filter-strip'),
    imageKernelLabel: document.getElementById('image-kernel-label'),
    imageStateLabel: document.getElementById('image-state-label'),
    imageTimer: document.getElementById('image-timer'),
    imageProgress: document.getElementById('image-progress'),
    imageScore: document.getElementById('image-score'),
    imageFps: document.getElementById('image-fps'),
    imageMs: document.getElementById('image-ms'),
    imageMp: document.getElementById('image-mp'),
    imageStability: document.getElementById('image-stability'),
    imageFilterTimes: document.getElementById('image-filter-times'),
    btnImageStart: document.getElementById('btn-image-start'),
    btnImageReset: document.getElementById('btn-image-reset'),

    domInput: document.getElementById('dom-element-input'),
    domPresets: document.getElementById('dom-presets'),
    domTaskStrip: document.getElementById('dom-task-strip'),
    domStateLabel: document.getElementById('dom-state-label'),
    domGrid: document.getElementById('dom-mosaic-grid'),
    domOverlayLabel: document.getElementById('dom-overlay-label'),
    domTimer: document.getElementById('dom-timer'),
    domProgress: document.getElementById('dom-progress'),
    domScore: document.getElementById('dom-score'),
    domEps: document.getElementById('dom-eps'),
    domFps: document.getElementById('dom-fps'),
    domMs: document.getElementById('dom-ms'),
    domTaskTimes: document.getElementById('dom-task-times'),
    btnDomStart: document.getElementById('btn-dom-start'),
    btnDomReset: document.getElementById('btn-dom-reset'),

    totalScore: document.getElementById('total-score'),
    totalTier: document.getElementById('total-tier'),
    totalCpuVal: document.getElementById('total-cpu-val'),
    totalGpuVal: document.getElementById('total-gpu-val'),
    totalImageVal: document.getElementById('total-image-val'),
    totalDomVal: document.getElementById('total-dom-val'),
    totalCpuBar: document.getElementById('total-cpu-bar'),
    totalGpuBar: document.getElementById('total-gpu-bar'),
    totalImageBar: document.getElementById('total-image-bar'),
    totalDomBar: document.getElementById('total-dom-bar'),
    stepCpu: document.getElementById('step-cpu'),
    stepGpu: document.getElementById('step-gpu'),
    stepImage: document.getElementById('step-image'),
    stepDom: document.getElementById('step-dom'),
    stepDone: document.getElementById('step-done'),

    historyBody: document.getElementById('history-body'),
    btnClearHistory: document.getElementById('btn-clear-history'),

    appShell: document.getElementById('app-shell'),
    lockOverlay: document.getElementById('lock-overlay'),
    lockTitle: document.getElementById('lock-title'),
    lockSubtitle: document.getElementById('lock-subtitle'),
    lockRemaining: document.getElementById('lock-remaining'),
    lockPercent: document.getElementById('lock-percent'),
    lockProgressbar: document.getElementById('lock-progressbar'),
    lockBar: document.getElementById('lock-bar'),
    lockMetricLeft: document.getElementById('lock-metric-left'),
    lockMetricRight: document.getElementById('lock-metric-right'),
    lockNote: document.getElementById('lock-note'),
    lockActionsDefault: document.getElementById('lock-actions-default'),
    lockActionsConfirm: document.getElementById('lock-actions-confirm'),
    btnLockStay: document.getElementById('btn-lock-stay'),
    btnLockCancel: document.getElementById('btn-lock-cancel'),
    btnLockStayConfirm: document.getElementById('btn-lock-stay-confirm'),
    btnLockConfirmCancel: document.getElementById('btn-lock-confirm-cancel'),
  };

  let cpuElapsedCurrent = 0;
  let gpuElapsedCurrent = 0;
  let imageElapsedCurrent = 0;
  let domElapsedCurrent = 0;
  let confirmCancelActive = false;
  let stayMessageTimer = 0;
  let stayMessageActive = false;

  function setLockVisible(locked) {
    el.lockOverlay.classList.toggle('hidden', !locked);
    el.appShell.classList.toggle('locked-shell', locked);
    if (locked) {
      el.appShell.setAttribute('inert', '');
      document.body.style.overflow = 'hidden';
    } else {
      el.appShell.removeAttribute('inert');
      document.body.style.overflow = '';
      confirmCancelActive = false;
      stayMessageActive = false;
      if (stayMessageTimer) {
        clearTimeout(stayMessageTimer);
        stayMessageTimer = 0;
      }
      el.lockNote.textContent = '';
      el.lockActionsDefault.classList.remove('hidden');
      el.lockActionsConfirm.classList.add('hidden');
    }
  }

  function updateLockOverlay() {
    const isLocked = isAnyRunActive();
    setLockVisible(isLocked);
    if (!isLocked) return;

    let title = '1. CPU TEST (30s)';
    let subtitle = 'Đang khóa thao tác · theo dõi bài chạy trực tiếp phía trên';
    let elapsed = cpuElapsedCurrent;
    let total = DURATION_SEC;
    let accent = '#f59e0b';

    if (state.mode === 'gpu') {
      title = '2. GPU TEST (30s)';
      elapsed = gpuElapsedCurrent;
      accent = '#06b6d4';
    } else if (state.mode === 'image') {
      title = '3. Image Processing Test (30s)';
      elapsed = imageElapsedCurrent;
      accent = '#a78bfa';
    } else if (state.mode === 'dom') {
      title = '4. DOM Rendering Test (30s)';
      elapsed = domElapsedCurrent;
      accent = '#fb923c';
    } else if (state.mode === 'auto-cpu') {
      title = 'Chạy Auto (120s) — Bước 1/4: CPU TEST';
      elapsed = cpuElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#f59e0b';
    } else if (state.mode === 'auto-gpu') {
      title = 'Chạy Auto (120s) — Bước 2/4: GPU TEST';
      elapsed = DURATION_SEC + gpuElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#06b6d4';
    } else if (state.mode === 'auto-image') {
      title = 'Chạy Auto (120s) — Bước 3/4: Image Processing Test';
      elapsed = DURATION_SEC * 2 + imageElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#a78bfa';
    } else if (state.mode === 'auto-dom') {
      title = 'Chạy Auto (120s) — Bước 4/4: DOM Rendering Test';
      elapsed = DURATION_SEC * 3 + domElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#fb923c';
    }

    const remaining = Math.max(0, total - elapsed);
    const pct = clamp((elapsed / total) * 100, 0, 100);
    el.lockTitle.textContent = title;
    el.lockSubtitle.textContent = stayMessageActive
      ? 'Đã giữ nguyên — tiếp tục đo hiệu năng.'
      : subtitle;
    el.lockRemaining.textContent = `${remaining.toFixed(1)}s`;
    el.lockPercent.textContent = `${pct.toFixed(0)}%`;
    el.lockProgressbar.setAttribute('aria-valuenow', String(Math.round(pct)));
    el.lockBar.style.backgroundColor = accent;
    el.lockBar.style.transform = `scaleX(${clamp(elapsed / total, 0, 1)})`;

    if (state.mode === 'cpu' || state.mode === 'auto-cpu') {
      el.lockMetricLeft.textContent = `Hình tròn: ${fmt(logicalCircles)} / 2,000`;
      el.lockMetricRight.textContent = `CPU Score: ${fmt(state.cpuScore)}`;
    } else if (state.mode === 'gpu' || state.mode === 'auto-gpu') {
      el.lockMetricLeft.textContent = `FPS: ${el.gpuFps.textContent} · Frame Time: ${el.gpuFrameTime.textContent} ms`;
      el.lockMetricRight.textContent = `GPU Score: ${fmt(state.gpuScore)}`;
    } else if (state.mode === 'image' || state.mode === 'auto-image') {
      el.lockMetricLeft.textContent = `FPS: ${el.imageFps.textContent} · ${el.imageMs.textContent} ms · ${el.imageMp.textContent} MP/s · Ổn định: ${el.imageStability.textContent}`;
      el.lockMetricRight.textContent = `Điểm: ${fmt(state.imageScore)}`;
    } else {
      el.lockMetricLeft.textContent = `Elements/s: ${el.domEps.textContent} · ${el.domMs.textContent} ms · FPS: ${el.domFps.textContent}`;
      el.lockMetricRight.textContent = `Score: ${fmt(state.domScore)}`;
    }
  }

  function scrollPanelIntoView(id) {
    const target = document.getElementById(id);
    if (!target) return;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 72);
    window.scrollTo({ top, behavior: 'auto' });
  }

  const fmt = (n) => Math.max(0, Math.round(Number.isFinite(n) ? n : 0)).toLocaleString('en-US');
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

  function loadHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history.slice(0, 12)));
    } catch {
      // Ignore storage errors
    }
  }

  function calcTotal() {
    return state.cpuScore + state.gpuScore + state.imageScore + state.domScore;
  }

  function pushHistory(mode) {
    const total = calcTotal();
    const record = {
      time: new Date().toLocaleString('vi-VN', { hour12: false }),
      mode,
      cpuScore: state.cpuScore,
      gpuScore: state.gpuScore,
      imageScore: state.imageScore,
      domScore: state.domScore,
      totalScore: total,
      maxCircles: state.cpuMaxCircles,
      gpuFps: state.gpuAvgFps,
      imageMpPerSec: state.imageMpPerSec,
      domElementsPerSec: state.domElementsPerSec,
    };
    state.history.unshift(record);
    state.history = state.history.slice(0, 12);
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      el.historyBody.innerHTML = '<tr><td colspan="9" class="empty-row">Chưa có dữ liệu lịch sử.</td></tr>';
      return;
    }
    el.historyBody.innerHTML = state.history
      .map((r) => {
        const modeMap = { auto: 'Auto (4 bài)', cpu: 'CPU', gpu: 'GPU', image: 'Image', dom: 'DOM' };
        const modeLabel = modeMap[r.mode] || r.mode;
        return `
          <tr>
            <td>${r.time}</td>
            <td>${modeLabel}</td>
            <td class="num">${fmt(r.cpuScore)}</td>
            <td class="num">${fmt(r.gpuScore)}</td>
            <td class="num">${fmt(r.imageScore || 0)}</td>
            <td class="num">${fmt(r.domScore || 0)}</td>
            <td class="num"><strong>${fmt(r.totalScore)}</strong></td>
            <td class="num">${fmt(r.maxCircles)}</td>
            <td class="num">${(r.gpuFps || 0).toFixed(1)}</td>
          </tr>`;
      })
      .join('');
  }

  function classifyTotal(total) {
    if (total <= 0) return 'Chưa có điểm — nhấn Start hoặc Auto để bắt đầu.';
    if (total >= 24000) return 'Xuất sắc — Hiệu năng CPU, đồ họa 1080p, lọc ảnh 1080p và DOM vượt trội.';
    if (total >= 15000) return 'Rất mạnh — Xử lý mượt mà cả tính toán, đồ họa, lọc ảnh và DOM.';
    if (total >= 8000) return 'Khá tốt — Cân bằng tốt cho tác vụ đồ họa, đa phương tiện và giao diện web.';
    return 'Cơ bản — Hoàn thành bài kiểm tra ở mức tải tự cân bằng.';
  }

  function updateSummaryUI() {
    const total = calcTotal();
    el.stripCpu.textContent = state.cpuScore > 0 ? fmt(state.cpuScore) : '—';
    el.stripGpu.textContent = state.gpuScore > 0 ? fmt(state.gpuScore) : '—';
    el.stripImage.textContent = state.imageScore > 0 ? fmt(state.imageScore) : '—';
    el.stripDom.textContent = state.domScore > 0 ? fmt(state.domScore) : '—';
    el.stripTotal.textContent = total > 0 ? fmt(total) : '—';

    el.totalScore.textContent = fmt(total);
    el.totalTier.textContent = classifyTotal(total);
    el.totalCpuVal.textContent = fmt(state.cpuScore);
    el.totalGpuVal.textContent = fmt(state.gpuScore);
    el.totalImageVal.textContent = fmt(state.imageScore);
    el.totalDomVal.textContent = fmt(state.domScore);

    const refMax = Math.max(state.cpuScore, state.gpuScore, state.imageScore, state.domScore, 8000);
    el.totalCpuBar.style.transform = `scaleX(${clamp(state.cpuScore / refMax, 0, 1)})`;
    el.totalGpuBar.style.transform = `scaleX(${clamp(state.gpuScore / refMax, 0, 1)})`;
    el.totalImageBar.style.transform = `scaleX(${clamp(state.imageScore / refMax, 0, 1)})`;
    el.totalDomBar.style.transform = `scaleX(${clamp(state.domScore / refMax, 0, 1)})`;

    el.stepCpu.classList.toggle('active', state.mode === 'auto-cpu' || state.mode === 'cpu');
    el.stepGpu.classList.toggle('active', state.mode === 'auto-gpu' || state.mode === 'gpu');
    el.stepImage.classList.toggle('active', state.mode === 'auto-image' || state.mode === 'image');
    el.stepDom.classList.toggle('active', state.mode === 'auto-dom' || state.mode === 'dom');
    el.stepDone.classList.toggle('active', state.mode === 'done' && total > 0);

    const statusMap = {
      idle: 'Sẵn sàng',
      cpu: 'Đang chạy CPU',
      gpu: 'Đang chạy GPU',
      image: 'Đang chạy Image',
      dom: 'Đang chạy DOM',
      'auto-cpu': 'Auto 1/4 · CPU',
      'auto-gpu': 'Auto 2/4 · GPU',
      'auto-image': 'Auto 3/4 · Image',
      'auto-dom': 'Auto 4/4 · DOM',
      done: 'Hoàn tất',
    };
    el.stripStatus.textContent = statusMap[state.mode] || 'Sẵn sàng';

    const cpuRunning = state.mode === 'cpu' || state.mode === 'auto-cpu';
    const gpuRunning = state.mode === 'gpu' || state.mode === 'auto-gpu';
    const imageRunning = state.mode === 'image' || state.mode === 'auto-image';
    const domRunning = state.mode === 'dom' || state.mode === 'auto-dom';
    const autoRunning =
      state.mode === 'auto-cpu' ||
      state.mode === 'auto-gpu' ||
      state.mode === 'auto-image' ||
      state.mode === 'auto-dom';

    el.btnCpuStart.textContent = cpuRunning ? 'Stop' : 'Start';
    el.btnCpuStart.classList.toggle('btn-stop', cpuRunning);
    el.btnCpuStart.classList.toggle('btn-amber', !cpuRunning);
    el.cpuStateLabel.textContent = cpuRunning
      ? state.mode === 'auto-cpu' ? 'Auto 1/4' : 'Đang chạy'
      : cpuElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : cpuElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    el.btnGpuStart.textContent = gpuRunning ? 'Stop' : 'Start';
    el.btnGpuStart.classList.toggle('btn-stop', gpuRunning);
    el.btnGpuStart.classList.toggle('btn-cyan', !gpuRunning);
    el.gpuStateLabel.textContent = gpuRunning
      ? state.mode === 'auto-gpu' ? 'Auto 2/4' : 'Đang chạy'
      : gpuElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : gpuElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    el.btnImageStart.textContent = imageRunning ? 'Stop' : 'Start';
    el.btnImageStart.classList.toggle('btn-stop', imageRunning);
    el.btnImageStart.classList.toggle('btn-violet', !imageRunning);
    el.imageStateLabel.textContent = imageRunning
      ? state.mode === 'auto-image' ? 'Auto 3/4' : 'Đang chạy'
      : imageElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : imageElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    el.btnDomStart.textContent = domRunning ? 'Stop' : 'Start';
    el.btnDomStart.classList.toggle('btn-stop', domRunning);
    el.btnDomStart.classList.toggle('btn-orange', !domRunning);
    el.domInput.disabled = domRunning;
    if (el.domPresets) {
      el.domPresets.querySelectorAll('button').forEach((b) => { b.disabled = domRunning; });
    }
    el.domStateLabel.textContent = domRunning
      ? state.mode === 'auto-dom' ? 'Auto 4/4' : 'Đang chạy'
      : domElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : domElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    el.btnAuto.textContent = autoRunning ? 'Stop Auto' : 'Auto';
    el.btnAutoSecondary.textContent = autoRunning ? 'Dừng Auto' : 'Chạy Auto (120s)';
    updateLockOverlay();
    syncWakeLock();
  }

  // ==================== CPU TEST (0 - 2,000 exact 1:1 circles) ====================
  const cpuCtx = el.cpuCanvas.getContext('2d');
  let cpuCircles = [];
  let logicalCircles = INITIAL_LOGICAL;
  let cpuRaf = 0;
  let cpuStartTime = 0;
  let cpuLastTime = 0;
  let cpuWeightedCircles = 0;
  let cpuSamples = 0;
  let cpuMaxSeen = 0;
  let cpuTotalOps = 0;
  let cpuLastUiUpdate = 0;
  let cpuEmaComputeMs = 0;
  let cpuEmaFrameMs = 0;
  let cpuCssW = 640;
  let cpuCssH = 360;

  function updateEma(prev, sample, alpha) {
    const safeSample = Number.isFinite(sample) ? sample : prev;
    if (!Number.isFinite(prev) || prev <= 0) return safeSample;
    const a = clamp(alpha, 0.01, 1);
    return prev * (1 - a) + safeSample * a;
  }

  function resizeCpuCanvas() {
    const rect = el.cpuCanvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || 640));
    const cssH = Math.max(180, Math.round(rect.height || 360));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingW = Math.round(cssW * dpr);
    const backingH = Math.round(cssH * dpr);
    if (el.cpuCanvas.width !== backingW || el.cpuCanvas.height !== backingH) {
      el.cpuCanvas.width = backingW;
      el.cpuCanvas.height = backingH;
    }
    cpuCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cpuCssW = cssW;
    cpuCssH = cssH;
  }

  function createCircle(i, w, h) {
    const golden = 2.399963229728653;
    const angle = i * golden;
    const spread = Math.sqrt(((i % 260) + 1) / 261);
    const maxR = Math.min(w, h) * 0.43;
    const speed = 42 + (i % 17) * 5;
    const radius = CPU_CIRCLE_RADIUS;
    const colorIndex = i % CIRCLE_COLORS.length;
    return {
      x: clamp(w * 0.5 + Math.cos(angle) * maxR * spread, radius + 2, Math.max(radius + 4, w - radius - 2)),
      y: clamp(h * 0.5 + Math.sin(angle) * maxR * spread, radius + 2, Math.max(radius + 4, h - radius - 2)),
      vx: Math.cos(angle + Math.PI * 0.45) * speed,
      vy: Math.sin(angle + Math.PI * 0.45) * speed,
      radius,
      phase: angle,
      colorIndex,
    };
  }

  function setCircleCount(logicalTarget) {
    const w = cpuCssW;
    const h = cpuCssH;
    logicalCircles = clamp(Math.round(logicalTarget), CPU_MIN, CPU_MAX);
    const visualTarget = clamp(logicalCircles, CPU_MIN, CPU_MAX_VISUAL);
    while (cpuCircles.length < visualTarget) {
      cpuCircles.push(createCircle(cpuCircles.length, w, h));
    }
    if (cpuCircles.length > visualTarget) {
      cpuCircles.length = visualTarget;
    }
  }

  function effectiveCpuLoadMs(activeWorkMs) {
    return Math.max(0.05, Number.isFinite(activeWorkMs) ? activeWorkMs : 0.05);
  }

  function balanceCircles(current, computeMs) {
    const safeFrame = Math.max(0.15, Number.isFinite(computeMs) ? computeMs : CPU_TARGET_COMPUTE_MS);
    const ratio = CPU_TARGET_COMPUTE_MS / safeFrame;
    if (ratio >= 0.94 && ratio <= 1.06) return current;
    if (safeFrame < CPU_TARGET_COMPUTE_MS) {
      const headroom = Math.min(2.0, (CPU_TARGET_COMPUTE_MS - safeFrame) / CPU_TARGET_COMPUTE_MS);
      const base = Math.max(30, current * 0.14);
      return clamp(current + Math.max(12, Math.round(base * headroom)), CPU_MIN, CPU_MAX);
    }
    const overload = Math.min(2.0, (safeFrame - CPU_TARGET_COMPUTE_MS) / CPU_TARGET_COMPUTE_MS);
    const base = Math.max(30, current * 0.16);
    return clamp(current - Math.max(12, Math.round(base * overload)), CPU_MIN, CPU_MAX);
  }

  function stepCircles(dtSec, elapsedSec) {
    const w = cpuCssW;
    const h = cpuCssH;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const dt = clamp(dtSec, 0.001, 0.05);
    let ops = 0;

    for (let i = 0; i < cpuCircles.length; i++) {
      const c = cpuCircles[i];
      const dx = cx - c.x;
      const dy = cy - c.y;
      const d2 = dx * dx + dy * dy + 16;
      const d = Math.sqrt(d2);
      const wave = Math.sin(elapsedSec * 2.1 + c.phase) * 0.35 + Math.cos(elapsedSec * 1.3 - c.phase * 0.5) * 0.25;
      const pull = (4600 / d2) * (1 + wave);

      c.vx += (dx / d) * pull * dt - (dy / d) * 28 * dt;
      c.vy += (dy / d) * pull * dt + (dx / d) * 28 * dt;
      c.vx *= 0.996;
      c.vy *= 0.996;
      c.phase += dt * 0.65;

      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < c.radius) { c.x = c.radius; c.vx = Math.abs(c.vx) * 0.92; }
      else if (c.x > w - c.radius) { c.x = w - c.radius; c.vx = -Math.abs(c.vx) * 0.92; }
      if (c.y < c.radius) { c.y = c.radius; c.vy = Math.abs(c.vy) * 0.92; }
      else if (c.y > h - c.radius) { c.y = h - c.radius; c.vy = -Math.abs(c.vy) * 0.92; }
      ops += 28;
    }

    // Calibrated FP compute kernel per circle (0..2,000)
    const mathIters = logicalCircles * CPU_MATH_ITERS_PER_CIRCLE;
    let acc = 0.314159 + elapsedSec * 0.001;
    const seed = Math.sin(elapsedSec * 0.7) * 0.5;
    let i = 0;
    const unrolledEnd = mathIters - (mathIters & 3);
    for (; i < unrolledEnd; i += 4) {
      const t0 = (i & 1023) * 0.0009765625 + seed;
      const t1 = ((i + 1) & 1023) * 0.0009765625 + seed;
      const t2 = ((i + 2) & 1023) * 0.0009765625 + seed;
      const t3 = ((i + 3) & 1023) * 0.0009765625 + seed;
      acc = (acc * 1.000003 + t0 * t0 - 0.14159) * 0.999997;
      acc = (acc * 1.000003 + t1 * t1 - 0.14159) * 0.999997;
      acc = (acc * 1.000003 + t2 * t2 - 0.14159) * 0.999997;
      acc = (acc * 1.000003 + t3 * t3 - 0.14159) * 0.999997;
    }
    for (; i < mathIters; i++) {
      const t = (i & 1023) * 0.0009765625 + seed;
      acc = (acc * 1.000003 + t * t - 0.14159) * 0.999997;
    }
    if (cpuCircles.length > 0 && Number.isFinite(acc)) {
      cpuCircles[0].phase += (acc - Math.floor(acc)) * 0.00001;
    }
    ops += mathIters * 6;
    return ops;
  }

  function drawCircles() {
    const w = cpuCssW;
    const h = cpuCssH;
    cpuCtx.fillStyle = '#05070b';
    cpuCtx.fillRect(0, 0, w, h);

    // Subtle scientific crosshair grid
    cpuCtx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    cpuCtx.lineWidth = 1;
    cpuCtx.beginPath();
    cpuCtx.moveTo(w * 0.5, 0);
    cpuCtx.lineTo(w * 0.5, h);
    cpuCtx.moveTo(0, h * 0.5);
    cpuCtx.lineTo(w, h * 0.5);
    cpuCtx.stroke();

    cpuCtx.beginPath();
    const minDim = Math.min(w, h);
    cpuCtx.arc(w * 0.5, h * 0.5, minDim * 0.24, 0, Math.PI * 2);
    cpuCtx.stroke();
    cpuCtx.beginPath();
    cpuCtx.arc(w * 0.5, h * 0.5, minDim * 0.42, 0, Math.PI * 2);
    cpuCtx.stroke();

    // Color-batched fill (12 fill calls max, zero string allocations per frame)
    for (let bucket = 0; bucket < CIRCLE_COLORS.length; bucket++) {
      let hasAny = false;
      for (let i = 0; i < cpuCircles.length; i++) {
        const c = cpuCircles[i];
        if (c.colorIndex !== bucket) continue;
        if (!hasAny) {
          cpuCtx.beginPath();
          hasAny = true;
        }
        cpuCtx.moveTo(c.x + c.radius, c.y);
        cpuCtx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      }
      if (hasAny) {
        cpuCtx.fillStyle = CIRCLE_COLORS[bucket];
        cpuCtx.fill();
      }
    }
  }

  function calcCpuScore(avg, max, opsPerSec) {
    return Math.max(0, Math.round(avg * 2.8 + max * 0.7 + opsPerSec / 120000));
  }

  function cpuLoop() {
    const running = state.mode === 'cpu' || state.mode === 'auto-cpu';
    if (!running) return;

    const now = performance.now();
    const frameMs = Math.max(0.1, now - cpuLastTime);
    const dtSec = frameMs / 1000;
    cpuLastTime = now;

    // Measure active JS simulation + 2D canvas draw work (excludes VSync wait)
    const workStart = performance.now();
    const ops = stepCircles(dtSec, (now - cpuStartTime) / 1000);
    drawCircles();
    const postNow = performance.now();
    const workMs = Math.max(0.05, postNow - workStart);
    const elapsedSec = (postNow - cpuStartTime) / 1000;
    cpuElapsedCurrent = Math.min(DURATION_SEC, elapsedSec);

    cpuTotalOps += ops;
    cpuSamples += 1;
    cpuWeightedCircles += logicalCircles * dtSec;
    cpuEmaComputeMs = updateEma(cpuEmaComputeMs, workMs, 0.35);
    cpuEmaFrameMs = updateEma(cpuEmaFrameMs, frameMs, 0.25);
    cpuMaxSeen = Math.max(cpuMaxSeen, logicalCircles);

    if (cpuSamples % 3 === 0) {
      const loadMs = effectiveCpuLoadMs(cpuEmaComputeMs, cpuEmaFrameMs);
      setCircleCount(balanceCircles(logicalCircles, loadMs));
    }

    if (postNow - cpuLastUiUpdate >= 120 || elapsedSec >= DURATION_SEC) {
      cpuLastUiUpdate = postNow;
      const clampedElapsed = Math.min(DURATION_SEC, elapsedSec);
      const remaining = Math.max(0, DURATION_SEC - clampedElapsed);
      const avgCircles = cpuWeightedCircles / Math.max(0.001, clampedElapsed);
      const opsPerSec = cpuTotalOps / Math.max(0.05, clampedElapsed);
      const score = calcCpuScore(avgCircles, cpuMaxSeen, opsPerSec);
      const smoothFrameMs = cpuEmaFrameMs > 0 ? cpuEmaFrameMs : frameMs;
      const fps = 1000 / Math.max(0.1, smoothFrameMs);

      state.cpuScore = score;
      state.cpuMaxCircles = cpuMaxSeen;
      state.cpuAvgCircles = Math.round(avgCircles);
      state.cpuOpsPerSec = opsPerSec;

      el.cpuTimer.textContent = `${remaining.toFixed(1)}s`;
      el.cpuProgress.style.transform = `scaleX(${clampedElapsed / DURATION_SEC})`;
      el.cpuScore.textContent = fmt(score);
      el.cpuOps.textContent = (opsPerSec / 1e6).toFixed(2);
      el.cpuCircles.textContent = fmt(logicalCircles);
      el.cpuCircleOverlay.textContent = fmt(logicalCircles);
      el.cpuFps.textContent = fps.toFixed(1);
      el.cpuFrameTime.textContent = smoothFrameMs.toFixed(1);
      updateSummaryUI();
    }

    if (elapsedSec >= DURATION_SEC) {
      const wasAuto = state.mode === 'auto-cpu';
      cpuElapsedCurrent = DURATION_SEC;
      if (wasAuto) {
        startGpuTest(true);
      } else {
        state.mode = 'done';
        pushHistory('cpu');
        updateSummaryUI();
      }
      return;
    }

    cpuRaf = requestAnimationFrame(cpuLoop);
  }

  function startCpuTest(isAuto) {
    stopAll();
    scrollPanelIntoView('cpu-test');
    resizeCpuCanvas();
    cpuCircles = [];
    setCircleCount(INITIAL_LOGICAL);
    cpuStartTime = performance.now();
    cpuLastTime = cpuStartTime;
    cpuElapsedCurrent = 0;
    cpuWeightedCircles = 0;
    cpuSamples = 0;
    cpuMaxSeen = logicalCircles;
    cpuTotalOps = 0;
    cpuLastUiUpdate = 0;
    cpuEmaComputeMs = 0;
    cpuEmaFrameMs = 0;
    state.mode = isAuto ? 'auto-cpu' : 'cpu';
    updateSummaryUI();
    cpuRaf = requestAnimationFrame(cpuLoop);
  }

  // ==================== GPU VOLUME SHADER 1080p (Mandelbulb) ====================
  const VERT_SRC = `
    attribute vec2 aPosition;
    varying vec2 vUv;
    void main() {
      vUv = aPosition * 0.5 + 0.5;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  function buildFragSrc(maxSteps, fractalIters, aoSteps) {
    return `
      precision highp float;
      varying vec2 vUv;
      uniform vec2 uResolution;
      uniform float uTime;
      uniform float uPower;
      uniform float uZoom;

      mat2 rot2(float a) {
        float s = sin(a), c = cos(a);
        return mat2(c, -s, s, c);
      }

      vec3 spectrumPalette(float t) {
        vec3 a = vec3(0.45, 0.38, 0.44);
        vec3 b = vec3(0.48, 0.45, 0.48);
        vec3 c = vec3(1.00, 1.00, 1.00);
        vec3 d = vec3(0.03, 0.35, 0.68);
        return clamp(a + b * cos(6.2831853 * (c * t + d)), 0.0, 1.0);
      }

      float mapMandelbulb(vec3 p, out vec4 trap) {
        vec3 z = p;
        float dr = 1.0;
        float r = 0.0;
        float minRad = 1e6;
        float trapPlane = 1e6;
        float trapAxis = 1e6;
        float iters = 0.0;

        for (int i = 0; i < ${fractalIters}; i++) {
          r = length(z);
          if (r > 2.0) break;
          float invR = 1.0 / max(r, 1e-6);
          float theta = acos(clamp(z.z * invR, -1.0, 1.0));
          float phi = atan(z.y, z.x);
          float zrPow = pow(max(r, 1e-6), uPower - 1.0);
          dr = zrPow * uPower * dr + 1.0;
          float zr = zrPow * r;
          theta *= uPower;
          phi *= uPower;
          float sinT = sin(theta);
          z = zr * vec3(sinT * cos(phi), sinT * sin(phi), cos(theta)) + p;
          minRad = min(minRad, length(z));
          trapPlane = min(trapPlane, abs(z.y));
          trapAxis = min(trapAxis, min(abs(z.x), abs(z.z)));
          iters += 1.0;
        }
        trap = vec4(minRad, trapPlane, trapAxis, iters);
        return 0.5 * log(max(r, 1e-6)) * r / max(dr, 1e-6);
      }

      vec3 estimateNormal(vec3 p, float eps) {
        vec4 t;
        vec2 e = vec2(eps, 0.0);
        float d = mapMandelbulb(p, t);
        return normalize(vec3(
          mapMandelbulb(p + e.xyy, t) - d,
          mapMandelbulb(p + e.yxy, t) - d,
          mapMandelbulb(p + e.yyx, t) - d
        ));
      }

      float calcAO(vec3 p, vec3 n) {
        float occ = 0.0;
        float w = 1.0;
        vec4 t;
        for (int i = 1; i <= ${aoSteps}; i++) {
          float h = 0.032 * float(i);
          occ += (h - mapMandelbulb(p + n * h, t)) * w;
          w *= 0.62;
        }
        return clamp(1.0 - 3.6 * occ, 0.08, 1.0);
      }

      void main() {
        vec2 fragCoord = vUv * uResolution;
        vec2 uv = (fragCoord - 0.5 * uResolution) / min(uResolution.x, uResolution.y);

        float yaw = 0.14 + sin(uTime * 0.24) * 0.34;
        float pitch = 0.22 + cos(uTime * 0.18) * 0.16;

        vec3 ro = vec3(0.0, 0.0, uZoom);
        ro.yz *= rot2(pitch);
        ro.xz *= rot2(yaw);

        vec3 forward = normalize(-ro);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
        vec3 up = cross(forward, right);
        vec3 rd = normalize(forward * 1.48 + right * uv.x + up * uv.y);

        float b = dot(ro, rd);
        float c = dot(ro, ro) - 1.42 * 1.42;
        float disc = b * b - c;
        vec3 col = vec3(0.0);

        if (disc > 0.0) {
          float sd = sqrt(disc);
          float t = max(0.0, -b - sd);
          float tEnd = -b + sd;
          float hit = 0.0;
          float stepsUsed = 0.0;
          vec4 trap = vec4(0.0);

          for (int i = 0; i < ${maxSteps}; i++) {
            vec3 p = ro + rd * t;
            float d = mapMandelbulb(p, trap);
            if (d < 0.0014 * (1.0 + t * 0.48)) {
              hit = 1.0;
              stepsUsed = float(i);
              break;
            }
            t += max(d * 0.78, 0.0012);
            if (t > tEnd) break;
          }

          if (hit > 0.5) {
            vec3 p = ro + rd * t;
            float eps = clamp(0.0013 * t, 0.0009, 0.004);
            vec3 n = estimateNormal(p, eps);
            float ao = calcAO(p, n);
            mapMandelbulb(p, trap);

            float rad = length(p);
            float shell = clamp((rad - 0.62) / 0.56, 0.0, 1.0);
            float ridge = sin(trap.y * 5.2) * 0.08 + cos(trap.z * 4.1) * 0.06;
            float band = fract(0.76 - shell * 0.92 + clamp(trap.x, 0.0, 1.2) * 0.16 + ridge);
            vec3 baseColor = spectrumPalette(band);

            float outerMask = smoothstep(0.84, 1.14, rad);
            vec3 outerJewel = mix(vec3(0.05, 0.22, 0.78), vec3(0.03, 0.62, 0.34), smoothstep(0.95, 1.18, rad));
            baseColor = mix(baseColor, outerJewel, outerMask * 0.52);

            float innerMask = 1.0 - smoothstep(0.62, 0.90, rad);
            vec3 innerJewel = mix(vec3(0.32, 0.74, 0.04), vec3(0.88, 0.28, 0.04), smoothstep(0.08, 0.42, trap.z));
            baseColor = mix(baseColor, innerJewel, innerMask * 0.58);

            float finMask = exp(-abs(p.x) * 4.5) * smoothstep(0.55, 0.95, rad);
            baseColor = mix(baseColor, vec3(0.42, 0.08, 0.78), finMask * 0.45);

            vec3 l1 = normalize(vec3(0.55, 0.72, 0.72));
            vec3 l2 = normalize(vec3(-0.78, -0.30, 0.42));
            vec3 v = -rd;
            float diff1 = max(dot(n, l1), 0.0);
            float diff2 = max(dot(n, l2), 0.0);
            float rim = pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 2.8);
            float iterShade = clamp(1.0 - (stepsUsed / float(${maxSteps})) * 0.72, 0.18, 1.0);

            col = baseColor * ((0.16 + 0.72 * diff1 + 0.26 * diff2) * ao * iterShade) * 1.48;
            col += baseColor * rim * 0.34 * ao;
            float luma = dot(col, vec3(0.299, 0.587, 0.114));
            col = mix(vec3(luma), col, 1.38);
            col = clamp(pow(max(col, vec3(0.0)), vec3(1.06)), 0.0, 1.0);
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `;
  }

  let gl = null;
  let glProg = null;
  let glUniforms = null;
  let isSoftwareGl = false;
  let gpuWidth = 1920;
  let gpuHeight = 1080;
  let gpuRaf = 0;
  let gpuTimeout = 0;
  let gpuStartTime = 0;
  let gpuLastTime = 0;
  let gpuFrames = 0;
  let gpuLastUiUpdate = 0;

  function initWebGL() {
    gl = el.gpuCanvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) {
      el.gpuFallback.classList.remove('hidden');
      el.gpuRenderer.textContent = 'Không hỗ trợ WebGL';
      return false;
    }

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'WebGL';
    isSoftwareGl = /swiftshader|llvmpipe|software|subzero|mesa offscreen|microsoft basic render/i.test(String(rendererStr));

    if (isSoftwareGl) {
      gpuWidth = 448;
      gpuHeight = 252;
      el.gpuRenderer.textContent = 'Software WebGL';
      el.gpuResOverlay.textContent = '448 × 252 (Tối ưu SW)';
    } else {
      gpuWidth = 1920;
      gpuHeight = 1080;
      el.gpuRenderer.textContent = String(rendererStr).slice(0, 32);
      el.gpuResOverlay.textContent = '1920 × 1080 (1080p)';
    }

    state.gpuResolution = `${gpuWidth}×${gpuHeight}`;
    el.gpuCanvas.width = gpuWidth;
    el.gpuCanvas.height = gpuHeight;
    gl.viewport(0, 0, gpuWidth, gpuHeight);

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, isSoftwareGl ? buildFragSrc(44, 7, 2) : buildFragSrc(76, 8, 3));
    glProg = gl.createProgram();
    gl.attachShader(glProg, vs);
    gl.attachShader(glProg, fs);
    gl.linkProgram(glProg);
    gl.useProgram(glProg);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(glProg, 'aPosition');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    glUniforms = {
      uResolution: gl.getUniformLocation(glProg, 'uResolution'),
      uTime: gl.getUniformLocation(glProg, 'uTime'),
      uPower: gl.getUniformLocation(glProg, 'uPower'),
      uZoom: gl.getUniformLocation(glProg, 'uZoom'),
    };
    return true;
  }

  function renderGpuFrame(timeSec) {
    if (!gl || !glProg) return;
    gl.uniform2f(glUniforms.uResolution, gpuWidth, gpuHeight);
    gl.uniform1f(glUniforms.uTime, timeSec);
    gl.uniform1f(glUniforms.uPower, 8.0);
    gl.uniform1f(glUniforms.uZoom, 3.72);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function calcGpuScore(avgFps, avgFrameMs) {
    const resFactor = (gpuWidth * gpuHeight) / (1920 * 1080);
    const consistency = avgFrameMs > 0 ? Math.min(1.25, 16.67 / avgFrameMs) : 0;
    return Math.max(0, Math.round(avgFps * 92 * Math.pow(resFactor, 0.72) + avgFps * 14 * consistency * Math.min(1, resFactor + 0.35)));
  }

  let gpuTotalRenderMs = 0;
  let gpuEmaFrameMs = 0;

  function gpuLoop() {
    const running = state.mode === 'gpu' || state.mode === 'auto-gpu';
    if (!running) return;

    const frameStart = performance.now();
    const elapsedStart = (frameStart - gpuStartTime) / 1000;

    renderGpuFrame(elapsedStart);
    if (isSoftwareGl && gl) {
      gl.finish();
    }

    const now = performance.now();
    const rawFrameMs = isSoftwareGl
      ? Math.max(0.1, now - frameStart)
      : Math.max(0.1, now - gpuLastTime);
    gpuLastTime = now;

    gpuFrames += 1;
    gpuTotalRenderMs += rawFrameMs;
    gpuEmaFrameMs = updateEma(gpuEmaFrameMs, rawFrameMs, 0.25);

    const elapsedSec = (now - gpuStartTime) / 1000;
    gpuElapsedCurrent = Math.min(DURATION_SEC, elapsedSec);

    if (now - gpuLastUiUpdate >= 120 || elapsedSec >= DURATION_SEC) {
      gpuLastUiUpdate = now;
      const clampedElapsed = Math.min(DURATION_SEC, elapsedSec);
      const remaining = Math.max(0, DURATION_SEC - clampedElapsed);
      // Exact harmonic average FPS & Frame Time (avgFps * avgFrameMs === 1000)
      const measuredSec = isSoftwareGl
        ? Math.max(0.001, gpuTotalRenderMs / 1000)
        : Math.max(0.001, clampedElapsed);
      const avgFps = gpuFrames / measuredSec;
      const avgFrameMs = 1000 / Math.max(0.001, avgFps);
      const smoothFrameMs = gpuEmaFrameMs > 0 ? gpuEmaFrameMs : rawFrameMs;
      const smoothFps = 1000 / Math.max(0.1, smoothFrameMs);
      const mpix = (gpuWidth * gpuHeight * avgFps) / 1e6;
      const steps = isSoftwareGl ? 44 : 64;
      const gflops = (gpuWidth * gpuHeight * steps * 42 * avgFps) / 1e9;
      const score = calcGpuScore(avgFps, avgFrameMs);

      state.gpuScore = score;
      state.gpuAvgFps = avgFps;
      state.gpuAvgFrameTimeMs = avgFrameMs;

      el.gpuTimer.textContent = `${remaining.toFixed(1)}s`;
      el.gpuProgress.style.transform = `scaleX(${clampedElapsed / DURATION_SEC})`;
      el.gpuScore.textContent = fmt(score);
      el.gpuFps.textContent = smoothFps.toFixed(1);
      el.gpuFrameTime.textContent = smoothFrameMs.toFixed(1);
      el.gpuGflops.textContent = gflops.toFixed(1);
      el.gpuMpix.textContent = mpix.toFixed(1);
      updateSummaryUI();
    }

    if (elapsedSec >= DURATION_SEC) {
      const wasAuto = state.mode === 'auto-gpu';
      gpuElapsedCurrent = DURATION_SEC;
      if (wasAuto) {
        startImageTest(true);
      } else {
        state.mode = 'done';
        pushHistory('gpu');
        updateSummaryUI();
      }
      return;
    }

    if (isSoftwareGl) {
      gpuTimeout = window.setTimeout(() => {
        gpuRaf = requestAnimationFrame(gpuLoop);
      }, 16);
    } else {
      gpuRaf = requestAnimationFrame(gpuLoop);
    }
  }

  function startGpuTest(isAuto) {
    stopAll();
    if (!gl && !initWebGL()) return;
    scrollPanelIntoView('gpu-test');
    // Warm up one frame so shader compile/pipeline setup does not skew frame 1
    renderGpuFrame(0.0);
    if (isSoftwareGl && gl) {
      gl.finish();
    }
    gpuStartTime = performance.now();
    gpuLastTime = gpuStartTime;
    gpuElapsedCurrent = 0;
    gpuFrames = 0;
    gpuTotalRenderMs = 0;
    gpuEmaFrameMs = 0;
    gpuLastUiUpdate = 0;
    state.mode = isAuto ? 'auto-gpu' : 'gpu';
    updateSummaryUI();
    gpuRaf = requestAnimationFrame(gpuLoop);
  }

  // ==================== 3. IMAGE PROCESSING TEST (30s · 1920×1080 · 5 filters) ====================
  const imageOrigCtx = el.imageCanvasOriginal.getContext('2d', { willReadFrequently: true });
  const imageCtx = el.imageCanvas.getContext('2d');
  const PREVIEW_W = 480;
  const PREVIEW_H = 270;
  let imagePreviewSrc = null;
  let imagePreviewDst = null;
  let imagePreviewData = null;
  let imageSrc1080 = null;
  let imageDst1080 = null;
  let imageTimerId = 0;
  let imageStartTime = 0;
  let imagePasses = 0;
  let imageTotalMp = 0;
  let imageTotalMs = 0;
  let imageRecentMs = [];
  let imageFilterTimes = { brightness: 0, color: 0, blur: 0, sharpen: 0, edge: 0 };

  function drawScenicReference(ctx, width, height) {
    const s = (v) => v * (width / 1920);
    const sy = (v) => v * (height / 1080);
    const horizonY = sy(610);

    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#0b1d4a');
    sky.addColorStop(0.38, '#234a8a');
    sky.addColorStop(0.68, '#b85c52');
    sky.addColorStop(0.88, '#eb9246');
    sky.addColorStop(1, '#ffd98a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizonY);

    const sunX = s(1210);
    const sunY = sy(430);
    const sunGlow = ctx.createRadialGradient(sunX, sunY, s(20), sunX, sunY, s(320));
    sunGlow.addColorStop(0, 'rgba(255, 250, 220, 1)');
    sunGlow.addColorStop(0.2, 'rgba(255, 210, 118, 0.85)');
    sunGlow.addColorStop(0.55, 'rgba(255, 130, 62, 0.25)');
    sunGlow.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, s(320), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 232, 198, 0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(s(180 + i * 310), sy(150 + (i % 3) * 78), s(190 - (i % 2) * 35), sy(18), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawRidge = (pts, fill, stroke) => {
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      for (const [px, py] of pts) ctx.lineTo(s(px), sy(py));
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max(1, s(2));
        ctx.stroke();
      }
    };
    drawRidge([[0, 470], [210, 320], [430, 420], [670, 290], [890, 430], [1110, 355], [1370, 460], [1630, 295], [1810, 390], [1920, 350]], '#273b66', 'rgba(255, 200, 145, 0.45)');
    drawRidge([[0, 520], [160, 445], [380, 505], [590, 415], [820, 515], [1030, 470], [1290, 530], [1510, 425], [1750, 510], [1920, 465]], '#162540', 'rgba(255, 168, 102, 0.25)');

    const lake = ctx.createLinearGradient(0, horizonY, 0, height);
    lake.addColorStop(0, '#404868');
    lake.addColorStop(0.28, '#26395c');
    lake.addColorStop(0.65, '#12213b');
    lake.addColorStop(1, '#081020');
    ctx.fillStyle = lake;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    for (let i = 0; i < 42; i++) {
      const t = i / 41;
      const ry = horizonY + t * (height - horizonY);
      const rw = s(70 + t * 340 + Math.sin(i * 2.1) * 45);
      const rx = sunX - rw / 2 + Math.sin(i * 3.7) * s(18);
      ctx.fillStyle = `rgba(255, ${Math.round(215 - t * 90)}, ${Math.round(130 - t * 60)}, ${0.55 - t * 0.35})`;
      ctx.fillRect(rx, ry, rw, Math.max(1.5, sy(3 + t * 5)));
    }

    ctx.strokeStyle = 'rgba(180, 210, 255, 0.16)';
    ctx.lineWidth = Math.max(1, s(1.5));
    for (let y = horizonY + sy(16); y < height; y += sy(22)) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    const drawSailboat = (bx, by, scale, palette) => {
      const px = s(bx);
      const py = sy(by);
      const sc = scale * (width / 1920);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1, 2 * sc);
      ctx.beginPath();
      ctx.moveTo(px - 105 * sc, py);
      ctx.lineTo(px + 108 * sc, py);
      ctx.lineTo(px + 78 * sc, py + 32 * sc);
      ctx.lineTo(px - 80 * sc, py + 32 * sc);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      const stripes = palette.length;
      for (let i = 0; i < stripes; i++) {
        const t0 = i / stripes;
        const t1 = (i + 1) / stripes;
        ctx.fillStyle = palette[i];
        ctx.beginPath();
        ctx.moveTo(px - 8 * sc, py - 245 * sc + t0 * 235 * sc);
        ctx.lineTo(px + t0 * 102 * sc, py - 245 * sc + t0 * 235 * sc);
        ctx.lineTo(px + t1 * 102 * sc, py - 245 * sc + t1 * 235 * sc);
        ctx.lineTo(px - 8 * sc, py - 245 * sc + t1 * 235 * sc);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1, 1.5 * sc);
      ctx.beginPath();
      ctx.moveTo(px - 8 * sc, py - 245 * sc);
      ctx.lineTo(px + 94 * sc, py - 10 * sc);
      ctx.lineTo(px - 8 * sc, py - 10 * sc);
      ctx.closePath(); ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(px - 14 * sc, py - 205 * sc);
      ctx.lineTo(px - 96 * sc, py - 14 * sc);
      ctx.lineTo(px - 14 * sc, py - 14 * sc);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.globalAlpha = 0.28;
      for (let i = 0; i < stripes; i++) {
        const t0 = i / stripes;
        ctx.fillStyle = palette[i];
        ctx.fillRect(px - 6 * sc, py + 38 * sc + t0 * 120 * sc, (88 - t0 * 48) * sc, (120 / stripes) * sc);
      }
      ctx.globalAlpha = 1;
    };

    drawSailboat(640, 685, 0.92, ['#2563eb', '#06b6d4', '#10b981', '#facc15', '#f97316', '#ef4444']);
    drawSailboat(960, 725, 1.15, ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6']);
    drawSailboat(1410, 665, 0.78, ['#a855f7', '#ec4899', '#f59e0b', '#fef08a']);

    ctx.fillStyle = '#0c131d';
    ctx.beginPath();
    ctx.moveTo(0, height); ctx.lineTo(0, sy(780)); ctx.lineTo(s(360), sy(720)); ctx.lineTo(s(500), height);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = Math.max(1, s(3)); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = Math.max(1, s(2));
    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      const py = sy(740) + t * sy(340);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(s(340 + t * 145), py); ctx.stroke();
    }

    const drawPine = (tx, baseY, h, w) => {
      const x = s(tx), by = sy(baseY), hh = sy(h), ww = s(w);
      ctx.fillStyle = '#07120e';
      ctx.strokeStyle = '#1e3a2f';
      ctx.lineWidth = Math.max(1, s(1.8));
      for (let layer = 0; layer < 4; layer++) {
        const ly = by - hh * (0.18 + layer * 0.21);
        const lw = ww * (1 - layer * 0.19);
        const lh = hh * 0.36;
        ctx.beginPath();
        ctx.moveTo(x, ly - lh); ctx.lineTo(x + lw, ly); ctx.lineTo(x - lw, ly);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    };
    drawPine(95, 795, 420, 82); drawPine(195, 770, 320, 62); drawPine(285, 745, 225, 44);
    drawPine(1835, 785, 430, 85); drawPine(1730, 745, 315, 62); drawPine(1640, 715, 220, 42);
  }

  function applyFilterPass(src, dst, width, height, filterId) {
    const len = width * height * 4;
    if (filterId === 'brightness') {
      for (let i = 0; i < len; i += 4) {
        const r = src[i] * 1.18 + 26;
        const g = src[i + 1] * 1.18 + 26;
        const b = src[i + 2] * 1.18 + 26;
        dst[i] = r > 255 ? 255 : r;
        dst[i + 1] = g > 255 ? 255 : g;
        dst[i + 2] = b > 255 ? 255 : b;
        dst[i + 3] = 255;
      }
    } else if (filterId === 'color') {
      for (let i = 0; i < len; i += 4) {
        const r0 = src[i], g0 = src[i + 1], b0 = src[i + 2];
        const luma = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
        const r = luma + (r0 - luma) * 1.55 + 10;
        const g = luma + (g0 - luma) * 1.45;
        const b = luma + (b0 - luma) * 1.62 + 8;
        dst[i] = r < 0 ? 0 : r > 255 ? 255 : r;
        dst[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        dst[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        dst[i + 3] = 255;
      }
    } else if (filterId === 'blur') {
      const stride = width * 4;
      for (let y = 1; y < height - 1; y++) {
        const row = y * stride, up = row - stride, dn = row + stride;
        dst[row] = src[row]; dst[row + 1] = src[row + 1]; dst[row + 2] = src[row + 2]; dst[row + 3] = 255;
        for (let x = 1; x < width - 1; x++) {
          const i = row + x * 4, u = up + x * 4, d = dn + x * 4;
          dst[i] = (src[u - 4] + 2 * src[u] + src[u + 4] + 2 * src[i - 4] + 4 * src[i] + 2 * src[i + 4] + src[d - 4] + 2 * src[d] + src[d + 4]) >> 4;
          dst[i + 1] = (src[u - 3] + 2 * src[u + 1] + src[u + 5] + 2 * src[i - 3] + 4 * src[i + 1] + 2 * src[i + 5] + src[d - 3] + 2 * src[d + 1] + src[d + 5]) >> 4;
          dst[i + 2] = (src[u - 2] + 2 * src[u + 2] + src[u + 6] + 2 * src[i - 2] + 4 * src[i + 2] + 2 * src[i + 6] + src[d - 2] + 2 * src[d + 2] + src[d + 6]) >> 4;
          dst[i + 3] = 255;
        }
        const last = row + (width - 1) * 4;
        dst[last] = src[last]; dst[last + 1] = src[last + 1]; dst[last + 2] = src[last + 2]; dst[last + 3] = 255;
      }
    } else if (filterId === 'sharpen') {
      const stride = width * 4;
      for (let y = 1; y < height - 1; y++) {
        const row = y * stride;
        for (let x = 1; x < width - 1; x++) {
          const i = row + x * 4;
          const r = src[i] * 5 - src[i - 4] - src[i + 4] - src[i - stride] - src[i + stride];
          const g = src[i + 1] * 5 - src[i - 3] - src[i + 5] - src[i - stride + 1] - src[i + stride + 1];
          const b = src[i + 2] * 5 - src[i - 2] - src[i + 6] - src[i - stride + 2] - src[i + stride + 2];
          dst[i] = r < 0 ? 0 : r > 255 ? 255 : r;
          dst[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
          dst[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
          dst[i + 3] = 255;
        }
      }
    } else {
      const stride = width * 4;
      for (let y = 1; y < height - 1; y++) {
        const row = y * stride, up = row - stride, dn = row + stride;
        for (let x = 1; x < width - 1; x++) {
          const i = row + x * 4, u = up + x * 4, d = dn + x * 4;
          const c = src[i] + src[i + 1] + src[i + 2];
          const neighbors =
            src[u - 4] + src[u - 3] + src[u - 2] + src[u] + src[u + 1] + src[u + 2] + src[u + 4] + src[u + 5] + src[u + 6] +
            src[i - 4] + src[i - 3] + src[i - 2] + src[i + 4] + src[i + 5] + src[i + 6] +
            src[d - 4] + src[d - 3] + src[d - 2] + src[d] + src[d + 1] + src[d + 2] + src[d + 4] + src[d + 5] + src[d + 6];
          let edge = (c * 8 - neighbors) * 0.65;
          if (edge < 0) edge = -edge;
          edge = edge < 18 ? 0 : edge > 255 ? 255 : edge;
          dst[i] = edge; dst[i + 1] = edge; dst[i + 2] = edge; dst[i + 3] = 255;
        }
      }
    }
    return (width * height) / 1e6;
  }

  function calcStabilityPercent(samples) {
    if (!samples.length) return 0;
    if (samples.length === 1) return 100;
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const variance = samples.reduce((a, b) => a + (b - mean) * (b - mean), 0) / samples.length;
    const cv = Math.sqrt(variance) / Math.max(0.01, mean);
    return Math.max(0, Math.min(100, Number(((1 - Math.min(1, cv * 0.85)) * 100).toFixed(1))));
  }

  function calcImageScore(mpPerSec, avgPassMs, stabilityPct) {
    const safeMp = Math.max(0, Number.isFinite(mpPerSec) ? mpPerSec : 0);
    const safeMs = avgPassMs > 0 && Number.isFinite(avgPassMs) ? avgPassMs : 0;
    const safeStab = Math.max(0, Math.min(100, Number.isFinite(stabilityPct) ? stabilityPct : 0));
    const mult = 0.88 + (safeStab / 100) * 0.12;
    return Math.max(0, Math.round((safeMp * 22 + (safeMs > 0 ? Math.min(2000, 14000 / Math.max(2, safeMs)) : 0)) * mult));
  }

  function setActiveFilterUI(filter) {
    el.imageFilterOverlay.textContent = filter.shortLabel;
    el.imageKernelLabel.textContent = filter.kernel;
    if (el.imageFilterStrip) {
      el.imageFilterStrip.querySelectorAll('span').forEach((sp) => {
        sp.classList.toggle('active', sp.dataset.filter === filter.id);
      });
    }
  }

  function ensureImagePreview() {
    if (!imagePreviewSrc) {
      el.imageCanvasOriginal.width = PREVIEW_W;
      el.imageCanvasOriginal.height = PREVIEW_H;
      el.imageCanvas.width = PREVIEW_W;
      el.imageCanvas.height = PREVIEW_H;
      drawScenicReference(imageOrigCtx, PREVIEW_W, PREVIEW_H);
      imagePreviewSrc = new Uint8ClampedArray(imageOrigCtx.getImageData(0, 0, PREVIEW_W, PREVIEW_H).data);
      imagePreviewDst = new Uint8ClampedArray(PREVIEW_W * PREVIEW_H * 4);
      imagePreviewData = imageCtx.createImageData(PREVIEW_W, PREVIEW_H);
    }
  }

  function renderImagePreview(filterId) {
    ensureImagePreview();
    applyFilterPass(imagePreviewSrc, imagePreviewDst, PREVIEW_W, PREVIEW_H, filterId);
    imagePreviewData.data.set(imagePreviewDst);
    imageCtx.putImageData(imagePreviewData, 0, 0);
  }

  function ensureImage1080Buffers() {
    if (imageSrc1080 && imageDst1080) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = IMAGE_W;
    offscreen.height = IMAGE_H;
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
    drawScenicReference(offCtx, IMAGE_W, IMAGE_H);
    imageSrc1080 = new Uint8ClampedArray(offCtx.getImageData(0, 0, IMAGE_W, IMAGE_H).data);
    imageDst1080 = new Uint8ClampedArray(IMAGE_W * IMAGE_H * 4);
  }

  function updateImageFilterTimesUI() {
    const f = (v) => (v > 0 ? `${v.toFixed(1)}ms` : '—');
    el.imageFilterTimes.textContent = `Sáng: ${f(imageFilterTimes.brightness)} · Màu: ${f(imageFilterTimes.color)} · Mờ: ${f(imageFilterTimes.blur)} · Nét: ${f(imageFilterTimes.sharpen)} · Viền: ${f(imageFilterTimes.edge)}`;
  }

  const IMAGE_FILTER_PHASE_SEC = 3;
  let imageFilterSamples = { brightness: [], color: [], blur: [], sharpen: [], edge: [] };
  let imageLastRenderedFilter = null;

  function calcCompositeStability(buckets) {
    let sum = 0;
    let count = 0;
    let singleSum = 0;
    let singleCount = 0;
    for (let i = 0; i < IMAGE_FILTERS.length; i++) {
      const arr = buckets[IMAGE_FILTERS[i].id];
      if (!arr || !arr.length) continue;
      const pct = calcStabilityPercent(arr);
      if (arr.length >= 2) {
        sum += pct;
        count += 1;
      } else {
        singleSum += pct;
        singleCount += 1;
      }
    }
    if (count > 0) return Number((sum / count).toFixed(1));
    if (singleCount > 0) return Number((singleSum / singleCount).toFixed(1));
    return 0;
  }

  function imageTick() {
    if (state.mode !== 'image' && state.mode !== 'auto-image') return;
    ensureImage1080Buffers();

    const preElapsedSec = Math.max(0, (performance.now() - imageStartTime) / 1000);
    const filterIdx = Math.floor(preElapsedSec / IMAGE_FILTER_PHASE_SEC) % IMAGE_FILTERS.length;
    const filter = IMAGE_FILTERS[filterIdx];

    const t0 = performance.now();
    const mp = applyFilterPass(imageSrc1080, imageDst1080, IMAGE_W, IMAGE_H, filter.id);
    const passMs = Math.max(0.1, performance.now() - t0);

    if (imageLastRenderedFilter !== filter.id) {
      renderImagePreview(filter.id);
      setActiveFilterUI(filter);
      imageLastRenderedFilter = filter.id;
    }

    imagePasses += 1;
    imageTotalMp += mp;
    imageTotalMs += passMs;
    imageFilterTimes[filter.id] = imageFilterTimes[filter.id] > 0
      ? imageFilterTimes[filter.id] * 0.72 + passMs * 0.28
      : passMs;
    const bucket = imageFilterSamples[filter.id];
    bucket.push(passMs);
    if (bucket.length > 20) bucket.shift();

    const elapsedSec = (performance.now() - imageStartTime) / 1000;
    const clampedElapsed = Math.min(DURATION_SEC, elapsedSec);
    imageElapsedCurrent = clampedElapsed;
    const remaining = Math.max(0, DURATION_SEC - clampedElapsed);
    const avgMs = imageTotalMs / Math.max(1, imagePasses);
    const fps = 1000 / Math.max(0.1, avgMs);
    const mpPerSec = imageTotalMp / Math.max(0.001, imageTotalMs / 1000);
    const stability = calcCompositeStability(imageFilterSamples);
    const score = calcImageScore(mpPerSec, avgMs, stability);

    state.imageScore = score;
    state.imageMpPerSec = mpPerSec;

    el.imageTimer.textContent = `${remaining.toFixed(1)}s`;
    el.imageProgress.style.transform = `scaleX(${clampedElapsed / DURATION_SEC})`;
    el.imageScore.textContent = fmt(score);
    el.imageFps.textContent = fps.toFixed(1);
    el.imageMs.textContent = avgMs.toFixed(1);
    el.imageMp.textContent = mpPerSec.toFixed(1);
    el.imageStability.textContent = `${stability.toFixed(0)}%`;
    updateImageFilterTimesUI();
    updateSummaryUI();

    if (elapsedSec >= DURATION_SEC) {
      const wasAuto = state.mode === 'auto-image';
      imageElapsedCurrent = DURATION_SEC;
      if (wasAuto) {
        startDomTest(true);
        return;
      }
      state.mode = 'done';
      pushHistory('image');
      updateSummaryUI();
      return;
    }

    imageTimerId = window.setTimeout(imageTick, 16);
  }

  function startImageTest(isAuto) {
    stopAll();
    scrollPanelIntoView('image-test');
    ensureImagePreview();
    ensureImage1080Buffers();
    imageStartTime = performance.now();
    imageElapsedCurrent = 0;
    imagePasses = 0;
    imageTotalMp = 0;
    imageTotalMs = 0;
    imageRecentMs = [];
    imageFilterSamples = { brightness: [], color: [], blur: [], sharpen: [], edge: [] };
    imageLastRenderedFilter = null;
    imageFilterTimes = { brightness: 0, color: 0, blur: 0, sharpen: 0, edge: 0 };
    state.mode = isAuto ? 'auto-image' : 'image';
    updateSummaryUI();
    imageTimerId = window.setTimeout(imageTick, 16);
  }

  // ==================== 4. DOM RENDERING TEST (1,000 - 10,000 HTML divs) ====================
  let domElementCount = DOM_DEFAULT;
  let domTimerId = 0;
  let domStartTime = 0;
  let domCycles = 0;
  let domTotalElements = 0;
  let domTotalMs = 0;
  let domEmaCreate = 0;
  let domEmaUpdate = 0;
  let domEmaRender = 0;
  let domEmaRemove = 0;

  function clampDomCount(val) {
    if (!Number.isFinite(val)) return DOM_DEFAULT;
    return Math.max(DOM_MIN, Math.min(DOM_MAX, Math.round(val)));
  }

  function domTileColor(index, seed) {
    let x = (Math.imul(index + 1, 374761393) + Math.imul(seed + 1, 668265263)) | 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    x = x ^ (x >>> 16);
    const norm = ((x >>> 0) % 1000) / 1000;
    const alpha = 0.08 + norm * 0.92;
    const band = (index + seed) % 3;
    if (band === 0) return `rgba(251, 146, 60, ${alpha.toFixed(2)})`;
    if (band === 1) return `rgba(245, 158, 11, ${(alpha * 0.95).toFixed(2)})`;
    return `rgba(249, 115, 22, ${alpha.toFixed(2)})`;
  }

  function appendMosaicDivs(count, seed) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const cell = document.createElement('div');
      cell.className = 'dom-tile';
      cell.style.backgroundColor = domTileColor(i, seed);
      frag.appendChild(cell);
    }
    el.domGrid.appendChild(frag);
  }

  function updateMosaicDivs(seed) {
    const children = el.domGrid.children;
    for (let i = 0; i < children.length; i++) {
      children[i].style.backgroundColor = domTileColor(i, seed);
    }
  }

  function setActiveDomTaskUI(taskId) {
    if (!el.domTaskStrip) return;
    el.domTaskStrip.querySelectorAll('span').forEach((s) => {
      s.classList.toggle('active', s.getAttribute('data-task') === taskId);
    });
  }

  function calcDomScore(eps, fps, avgMs, count) {
    if (eps <= 0 && fps <= 0) return 0;
    const throughput = eps / 42;
    const fpsPart = fps * 28;
    const latency = avgMs > 0 ? Math.min(1800, 18000 / Math.max(4, avgMs)) : 0;
    const scale = 0.85 + (clampDomCount(count) / DOM_MAX) * 0.3;
    return Math.max(0, Math.round((throughput + fpsPart + latency) * scale));
  }

  function renderDomPreview() {
    const previewCount = Math.min(domElementCount, DOM_PREVIEW);
    el.domGrid.replaceChildren();
    appendMosaicDivs(previewCount, 7);
    el.domOverlayLabel.textContent = `Hiển thị mẫu ${fmt(previewCount)} / ${fmt(domElementCount)} divs`;
    setActiveDomTaskUI('');
  }

  function setDomCount(nextCount) {
    domElementCount = clampDomCount(nextCount);
    if (el.domInput) el.domInput.value = String(domElementCount);
    if (el.domPresets) {
      el.domPresets.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', Number(b.getAttribute('data-count')) === domElementCount);
      });
    }
    if (state.mode !== 'dom' && state.mode !== 'auto-dom') {
      renderDomPreview();
    }
  }

  function domTick() {
    if (state.mode !== 'dom' && state.mode !== 'auto-dom') return;
    const seed = domCycles * 13 + 3;
    const activeTask = DOM_TASKS[domCycles % DOM_TASKS.length];

    const tRem0 = performance.now();
    el.domGrid.replaceChildren();
    const removeMs = Math.max(0.05, performance.now() - tRem0);

    const tCre0 = performance.now();
    appendMosaicDivs(domElementCount, seed);
    const createMs = Math.max(0.05, performance.now() - tCre0);

    const tUpd0 = performance.now();
    updateMosaicDivs(seed + 5);
    const updateMs = Math.max(0.05, performance.now() - tUpd0);

    const tRen0 = performance.now();
    void el.domGrid.offsetHeight;
    const last = el.domGrid.lastElementChild;
    if (last) void last.getBoundingClientRect().bottom;
    const renderMs = Math.max(0.05, performance.now() - tRen0);

    const cycleMs = createMs + updateMs + renderMs + removeMs;
    domCycles += 1;
    domTotalElements += domElementCount * 3;
    domTotalMs += cycleMs;

    const smooth = (prev, next) => (prev > 0 ? prev * 0.72 + next * 0.28 : next);
    domEmaCreate = smooth(domEmaCreate, createMs);
    domEmaUpdate = smooth(domEmaUpdate, updateMs);
    domEmaRender = smooth(domEmaRender, renderMs);
    domEmaRemove = smooth(domEmaRemove, removeMs);

    const elapsedSec = (performance.now() - domStartTime) / 1000;
    const clampedElapsed = Math.min(DURATION_SEC, elapsedSec);
    domElapsedCurrent = clampedElapsed;
    const remaining = Math.max(0, DURATION_SEC - clampedElapsed);
    const avgMs = domTotalMs / Math.max(1, domCycles);
    const eps = domTotalElements / Math.max(0.001, domTotalMs / 1000);
    const fps = 1000 / Math.max(0.1, avgMs);
    const score = calcDomScore(eps, fps, avgMs, domElementCount);

    state.domScore = score;
    state.domElementsPerSec = eps;

    const taskLabel = activeTask.charAt(0).toUpperCase() + activeTask.slice(1);
    setActiveDomTaskUI(activeTask);
    el.domOverlayLabel.textContent = `${fmt(domElementCount)} divs · ${taskLabel}`;
    el.domTimer.textContent = `${remaining.toFixed(1)}s`;
    el.domProgress.style.transform = `scaleX(${clampedElapsed / DURATION_SEC})`;
    el.domScore.textContent = fmt(score);
    el.domEps.textContent = fmt(eps);
    el.domFps.textContent = fps.toFixed(1);
    el.domMs.textContent = avgMs.toFixed(1);
    el.domTaskTimes.textContent = `Create: ${domEmaCreate.toFixed(1)} ms · Update: ${domEmaUpdate.toFixed(1)} ms · Render: ${domEmaRender.toFixed(1)} ms · Remove: ${domEmaRemove.toFixed(1)} ms · Vòng hoàn tất: ${fmt(domCycles)}`;
    updateSummaryUI();

    if (elapsedSec >= DURATION_SEC) {
      const wasAuto = state.mode === 'auto-dom';
      domElapsedCurrent = DURATION_SEC;
      state.mode = 'done';
      pushHistory(wasAuto ? 'auto' : 'dom');
      updateSummaryUI();
      return;
    }

    domTimerId = window.setTimeout(domTick, 16);
  }

  function startDomTest(isAuto) {
    stopAll();
    scrollPanelIntoView('dom-test');
    domStartTime = performance.now();
    domElapsedCurrent = 0;
    domCycles = 0;
    domTotalElements = 0;
    domTotalMs = 0;
    domEmaCreate = 0;
    domEmaUpdate = 0;
    domEmaRender = 0;
    domEmaRemove = 0;
    state.mode = isAuto ? 'auto-dom' : 'dom';
    updateSummaryUI();
    domTimerId = window.setTimeout(domTick, 16);
  }

  function stopAll() {
    if (cpuRaf) cancelAnimationFrame(cpuRaf);
    if (gpuRaf) cancelAnimationFrame(gpuRaf);
    if (gpuTimeout) clearTimeout(gpuTimeout);
    if (imageTimerId) clearTimeout(imageTimerId);
    if (domTimerId) clearTimeout(domTimerId);
    cpuRaf = 0;
    gpuRaf = 0;
    gpuTimeout = 0;
    imageTimerId = 0;
    domTimerId = 0;
  }

  function resetCpu() {
    if (state.mode === 'cpu' || state.mode === 'auto-cpu') {
      stopAll();
      state.mode = 'idle';
    }
    state.cpuScore = 0;
    state.cpuMaxCircles = 0;
    state.cpuAvgCircles = 0;
    state.cpuOpsPerSec = 0;
    cpuElapsedCurrent = 0;
    resizeCpuCanvas();
    cpuCircles = [];
    setCircleCount(INITIAL_LOGICAL);
    drawCircles();
    el.cpuTimer.textContent = '30.0s';
    el.cpuProgress.style.transform = 'scaleX(0)';
    el.cpuScore.textContent = '0';
    el.cpuOps.textContent = '0';
    el.cpuCircles.textContent = fmt(INITIAL_LOGICAL);
    el.cpuCircleOverlay.textContent = fmt(INITIAL_LOGICAL);
    el.cpuFps.textContent = '0.0';
    el.cpuFrameTime.textContent = '0.0';
    updateSummaryUI();
  }

  function resetGpu() {
    if (state.mode === 'gpu' || state.mode === 'auto-gpu') {
      stopAll();
      state.mode = 'idle';
    }
    state.gpuScore = 0;
    state.gpuAvgFps = 0;
    state.gpuAvgFrameTimeMs = 0;
    gpuElapsedCurrent = 0;
    el.gpuTimer.textContent = '30.0s';
    el.gpuProgress.style.transform = 'scaleX(0)';
    el.gpuScore.textContent = '0';
    el.gpuFps.textContent = '0.0';
    el.gpuFrameTime.textContent = '0.0';
    el.gpuGflops.textContent = '0.0';
    el.gpuMpix.textContent = '0.0';
    if (gl) renderGpuFrame(0.6);
    updateSummaryUI();
  }

  function resetImage() {
    if (state.mode === 'image' || state.mode === 'auto-image') {
      stopAll();
      state.mode = 'idle';
    }
    state.imageScore = 0;
    state.imageMpPerSec = 0;
    imageElapsedCurrent = 0;
    imageRecentMs = [];
    imageFilterTimes = { brightness: 0, color: 0, blur: 0, sharpen: 0, edge: 0 };
    el.imageTimer.textContent = '30.0s';
    el.imageProgress.style.transform = 'scaleX(0)';
    el.imageScore.textContent = '0';
    el.imageFps.textContent = '0.0';
    el.imageMs.textContent = '0.0';
    el.imageMp.textContent = '0.0';
    el.imageStability.textContent = '—';
    updateImageFilterTimesUI();
    setActiveFilterUI(IMAGE_FILTERS[4]);
    renderImagePreview('edge');
    updateSummaryUI();
  }

  function resetDom() {
    if (state.mode === 'dom' || state.mode === 'auto-dom') {
      stopAll();
      state.mode = 'idle';
    }
    state.domScore = 0;
    state.domElementsPerSec = 0;
    domElapsedCurrent = 0;
    domCycles = 0;
    domEmaCreate = 0;
    domEmaUpdate = 0;
    domEmaRender = 0;
    domEmaRemove = 0;
    el.domTimer.textContent = '30.0s';
    el.domProgress.style.transform = 'scaleX(0)';
    el.domScore.textContent = '0';
    el.domEps.textContent = '0';
    el.domFps.textContent = '0.0';
    el.domMs.textContent = '0.0';
    el.domTaskTimes.textContent = 'Create: 0.0 ms · Update: 0.0 ms · Render: 0.0 ms · Remove: 0.0 ms · Vòng hoàn tất: 0';
    renderDomPreview();
    updateSummaryUI();
  }

  // Event bindings
  el.btnCpuStart.addEventListener('click', () => startCpuTest(false));
  el.btnGpuStart.addEventListener('click', () => startGpuTest(false));
  el.btnImageStart.addEventListener('click', () => startImageTest(false));
  el.btnDomStart.addEventListener('click', () => startDomTest(false));
  if (el.domInput) {
    el.domInput.addEventListener('change', () => setDomCount(Number(el.domInput.value)));
  }
  if (el.domPresets) {
    el.domPresets.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => setDomCount(Number(btn.getAttribute('data-count'))));
    });
  }

  const handleAuto = () => {
    state.cpuScore = 0;
    state.gpuScore = 0;
    state.imageScore = 0;
    state.domScore = 0;
    cpuElapsedCurrent = 0;
    gpuElapsedCurrent = 0;
    imageElapsedCurrent = 0;
    domElapsedCurrent = 0;
    startCpuTest(true);
  };
  el.btnAuto.addEventListener('click', handleAuto);
  el.btnAutoSecondary.addEventListener('click', handleAuto);

  const handleStay = () => {
    confirmCancelActive = false;
    stayMessageActive = true;
    if (stayMessageTimer) clearTimeout(stayMessageTimer);
    el.lockActionsConfirm.classList.add('hidden');
    el.lockActionsDefault.classList.remove('hidden');
    el.lockSubtitle.textContent = 'Đã giữ nguyên — tiếp tục đo hiệu năng.';
    stayMessageTimer = window.setTimeout(() => {
      stayMessageActive = false;
      stayMessageTimer = 0;
      if (!confirmCancelActive) {
        el.lockSubtitle.textContent = 'Đang khóa thao tác · theo dõi bài chạy trực tiếp phía trên';
      }
    }, 1800);
  };

  el.btnLockStay.addEventListener('click', handleStay);
  el.btnLockStayConfirm.addEventListener('click', handleStay);
  el.btnLockCancel.addEventListener('click', () => {
    confirmCancelActive = true;
    el.lockActionsDefault.classList.add('hidden');
    el.lockActionsConfirm.classList.remove('hidden');
  });
  el.btnLockConfirmCancel.addEventListener('click', () => {
    stopAll();
    state.mode = 'idle';
    cpuElapsedCurrent = 0;
    gpuElapsedCurrent = 0;
    imageElapsedCurrent = 0;
    domElapsedCurrent = 0;
    updateSummaryUI();
  });

  el.btnCpuReset.addEventListener('click', resetCpu);
  el.btnGpuReset.addEventListener('click', resetGpu);
  el.btnImageReset.addEventListener('click', resetImage);
  el.btnDomReset.addEventListener('click', resetDom);
  el.btnClearHistory.addEventListener('click', () => {
    state.history = [];
    saveHistory();
    renderHistory();
  });

  window.addEventListener('resize', () => {
    resizeCpuCanvas();
    if (state.mode !== 'cpu' && state.mode !== 'auto-cpu') {
      cpuCircles = [];
      setCircleCount(INITIAL_LOGICAL);
      drawCircles();
    }
  });

  // ==================== SCREEN WAKE LOCK (Always keep screen on) ====================
  let keepAwakeEnabled = true;
  try {
    const savedAwake = localStorage.getItem(KEEP_AWAKE_KEY);
    if (savedAwake === '0' || savedAwake === 'false') keepAwakeEnabled = false;
  } catch {
    keepAwakeEnabled = true;
  }
  let wakeLockSentinel = null;
  let wakeLockRequesting = false;
  const wakeLockSupported = Boolean(navigator.wakeLock && typeof navigator.wakeLock.request === 'function');

  function isAnyRunActive() {
    return (
      state.mode === 'cpu' ||
      state.mode === 'gpu' ||
      state.mode === 'image' ||
      state.mode === 'dom' ||
      state.mode === 'auto-cpu' ||
      state.mode === 'auto-gpu' ||
      state.mode === 'auto-image' ||
      state.mode === 'auto-dom'
    );
  }

  function updateWakeLockButton(activeState) {
    if (!el.btnWakeLock) return;
    const isRunning = isAnyRunActive();
    const isOn = keepAwakeEnabled || isRunning;
    el.btnWakeLock.classList.toggle('active', isOn);
    el.btnWakeLock.setAttribute('aria-pressed', String(isOn));
    if (!wakeLockSupported) {
      el.btnWakeLock.title = 'Trình duyệt này không hỗ trợ giữ sáng màn hình tự động.';
    } else if (isRunning && !keepAwakeEnabled) {
      el.btnWakeLock.title = 'Tự động giữ sáng màn hình trong khi đang chạy bài kiểm tra.';
    } else if (keepAwakeEnabled) {
      el.btnWakeLock.title = activeState
        ? 'Đang giữ bật màn hình (không bị tắt nguồn). Nhấn để tắt.'
        : 'Luôn giữ bật màn hình khi sử dụng trang. Nhấn để tắt.';
    } else {
      el.btnWakeLock.title = 'Đã tắt giữ sáng màn hình. Nhấn để bật lại.';
    }
  }

  async function releaseWakeLock() {
    const current = wakeLockSentinel;
    wakeLockSentinel = null;
    if (current && !current.released) {
      try {
        await current.release();
      } catch {
        // Ignore already released sentinel
      }
    }
  }

  async function syncWakeLock() {
    updateWakeLockButton(Boolean(wakeLockSentinel && !wakeLockSentinel.released));
    if (!wakeLockSupported || wakeLockRequesting) return;
    const shouldHold = document.visibilityState === 'visible' && (keepAwakeEnabled || isAnyRunActive());
    if (!shouldHold) {
      await releaseWakeLock();
      updateWakeLockButton(false);
      return;
    }
    if (wakeLockSentinel && !wakeLockSentinel.released) return;

    wakeLockRequesting = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (document.visibilityState !== 'visible' || !(keepAwakeEnabled || isAnyRunActive())) {
        await sentinel.release().catch(() => {});
        return;
      }
      wakeLockSentinel = sentinel;
      updateWakeLockButton(true);
      if (typeof sentinel.addEventListener === 'function') {
        sentinel.addEventListener('release', () => {
          if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
          updateWakeLockButton(false);
        });
      }
    } catch {
      updateWakeLockButton(false);
    } finally {
      wakeLockRequesting = false;
    }
  }

  if (el.btnWakeLock) {
    el.btnWakeLock.addEventListener('click', () => {
      keepAwakeEnabled = !keepAwakeEnabled;
      try {
        localStorage.setItem(KEEP_AWAKE_KEY, keepAwakeEnabled ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      syncWakeLock();
    });
  }

  document.addEventListener('visibilitychange', () => {
    syncWakeLock();
  });
  window.addEventListener('pointerdown', () => {
    if (!wakeLockSentinel || wakeLockSentinel.released) syncWakeLock();
  }, { passive: true });
  window.addEventListener('keydown', () => {
    if (!wakeLockSentinel || wakeLockSentinel.released) syncWakeLock();
  }, { passive: true });

  // Boot preview
  resizeCpuCanvas();
  setCircleCount(INITIAL_LOGICAL);
  drawCircles();
  if (initWebGL()) {
    renderGpuFrame(0.6);
  }
  setActiveFilterUI(IMAGE_FILTERS[4]);
  renderImagePreview('edge');
  renderDomPreview();
  renderHistory();
  updateSummaryUI();
  syncWakeLock();
})();
