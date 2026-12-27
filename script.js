(() => {
  'use strict';

  const DURATION_SEC = 30;
  const AUTO_DURATION_SEC = DURATION_SEC * 5;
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

  const FLUID_PALETTE = [
    { r: 0.92, g: 0.16, b: 0.84 },
    { r: 0.12, g: 0.88, b: 0.95 },
    { r: 0.18, g: 0.45, b: 0.98 },
    { r: 0.56, g: 0.92, b: 0.18 },
    { r: 0.98, g: 0.78, b: 0.14 },
    { r: 0.96, g: 0.22, b: 0.30 },
    { r: 0.14, g: 0.82, b: 0.56 },
    { r: 0.62, g: 0.24, b: 0.98 },
  ];

  const state = {
    mode: 'idle', // 'idle' | 'cpu' | 'gpu' | 'image' | 'dom' | 'fluid' | 'auto-cpu' | 'auto-gpu' | 'auto-image' | 'auto-dom' | 'auto-fluid' | 'done'
    cpuScore: 0,
    gpuScore: 0,
    imageScore: 0,
    domScore: 0,
    fluidScore: 0,
    cpuMaxCircles: 0,
    cpuAvgCircles: 0,
    cpuOpsPerSec: 0,
    gpuAvgFps: 0,
    gpuAvgFrameTimeMs: 0,
    gpuResolution: '1920×1080',
    imageMpPerSec: 0,
    domElementsPerSec: 0,
    fluidStepsPerSec: 0,
    history: loadHistory(),
  };

  // DOM refs
  const el = {
    stripCpu: document.getElementById('strip-cpu'),
    stripGpu: document.getElementById('strip-gpu'),
    stripImage: document.getElementById('strip-image'),
    stripDom: document.getElementById('strip-dom'),
    stripFluid: document.getElementById('strip-fluid'),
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

    fluidCanvas: document.getElementById('fluid-canvas'),
    fluidResBadge: document.getElementById('fluid-res-badge'),
    fluidStateLabel: document.getElementById('fluid-state-label'),
    fluidHint: document.getElementById('fluid-hint'),
    fluidDrawerBody: document.getElementById('fluid-drawer-body'),
    btnFluidOpen: document.getElementById('btn-fluid-open'),
    btnFluidToggle: document.getElementById('btn-fluid-toggle'),
    btnFluidSplats: document.getElementById('btn-fluid-splats'),
    fluidResSelect: document.getElementById('fluid-res-select'),
    fluidDensity: document.getElementById('fluid-density'),
    fluidDensityVal: document.getElementById('fluid-density-val'),
    fluidVelocity: document.getElementById('fluid-velocity'),
    fluidVelocityVal: document.getElementById('fluid-velocity-val'),
    fluidPressure: document.getElementById('fluid-pressure'),
    fluidPressureVal: document.getElementById('fluid-pressure-val'),
    fluidVorticity: document.getElementById('fluid-vorticity'),
    fluidVorticityVal: document.getElementById('fluid-vorticity-val'),
    fluidRadius: document.getElementById('fluid-radius'),
    fluidRadiusVal: document.getElementById('fluid-radius-val'),
    fluidShading: document.getElementById('fluid-shading'),
    fluidColorful: document.getElementById('fluid-colorful'),
    fluidTimer: document.getElementById('fluid-timer'),
    fluidProgress: document.getElementById('fluid-progress'),
    fluidScore: document.getElementById('fluid-score'),
    fluidStepsSec: document.getElementById('fluid-steps-sec'),
    fluidFps: document.getElementById('fluid-fps'),
    fluidMs: document.getElementById('fluid-ms'),
    fluidTotalSteps: document.getElementById('fluid-total-steps'),
    fluidTechLabel: document.getElementById('fluid-tech-label'),
    fluidGridSpec: document.getElementById('fluid-grid-spec'),
    btnFluidStart: document.getElementById('btn-fluid-start'),
    btnFluidReset: document.getElementById('btn-fluid-reset'),

    totalScore: document.getElementById('total-score'),
    totalTier: document.getElementById('total-tier'),
    totalCpuVal: document.getElementById('total-cpu-val'),
    totalGpuVal: document.getElementById('total-gpu-val'),
    totalImageVal: document.getElementById('total-image-val'),
    totalDomVal: document.getElementById('total-dom-val'),
    totalFluidVal: document.getElementById('total-fluid-val'),
    totalCpuBar: document.getElementById('total-cpu-bar'),
    totalGpuBar: document.getElementById('total-gpu-bar'),
    totalImageBar: document.getElementById('total-image-bar'),
    totalDomBar: document.getElementById('total-dom-bar'),
    totalFluidBar: document.getElementById('total-fluid-bar'),
    stepCpu: document.getElementById('step-cpu'),
    stepGpu: document.getElementById('step-gpu'),
    stepImage: document.getElementById('step-image'),
    stepDom: document.getElementById('step-dom'),
    stepFluid: document.getElementById('step-fluid'),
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
    btnLockFs: document.getElementById('btn-lock-fs'),
    btnLockStay: document.getElementById('btn-lock-stay'),
    btnLockCancel: document.getElementById('btn-lock-cancel'),
    btnLockStayConfirm: document.getElementById('btn-lock-stay-confirm'),
    btnLockConfirmCancel: document.getElementById('btn-lock-confirm-cancel'),
    cpuStage: document.getElementById('cpu-stage'),
    gpuStage: document.getElementById('gpu-stage'),
    imageStage: document.getElementById('image-stage'),
    domStage: document.getElementById('dom-stage'),
    fluidStage: document.getElementById('fluid-stage'),
  };

  let cpuElapsedCurrent = 0;
  let gpuElapsedCurrent = 0;
  let imageElapsedCurrent = 0;
  let domElapsedCurrent = 0;
  let fluidElapsedCurrent = 0;
  let confirmCancelActive = false;
  let stayMessageTimer = 0;
  let stayMessageActive = false;
  let autoFullscreen = false;
  let lastAutoFsKey = '';

  function tryEnterBrowserFullscreen() {
    try {
      const root = document.documentElement;
      if (root.requestFullscreen && !document.fullscreenElement) {
        const res = root.requestFullscreen();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {
      // Ignore fullscreen permission errors inside iframes
    }
  }

  function tryExitBrowserFullscreen() {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        const res = document.exitFullscreen();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {
      // Ignore fullscreen exit errors
    }
  }

  function syncAutoFullscreenStages() {
    const mode = state.mode;
    const isAuto =
      mode === 'auto-cpu' ||
      mode === 'auto-gpu' ||
      mode === 'auto-image' ||
      mode === 'auto-dom' ||
      mode === 'auto-fluid';

    const showFs = isAuto && autoFullscreen;
    const map = [
      ['auto-cpu', el.cpuStage],
      ['auto-gpu', el.gpuStage],
      ['auto-image', el.imageStage],
      ['auto-dom', el.domStage],
      ['auto-fluid', el.fluidStage],
    ];
    map.forEach(([key, node]) => {
      if (node) node.classList.toggle('auto-fs-stage', showFs && mode === key);
    });

    if (el.btnLockFs) {
      el.btnLockFs.classList.toggle('hidden', !isAuto);
      el.btnLockFs.textContent = autoFullscreen ? 'Thu nhỏ' : 'Toàn màn hình';
    }

    const fsKey = showFs ? mode : '';
    if (fsKey !== lastAutoFsKey) {
      const prevKey = lastAutoFsKey;
      lastAutoFsKey = fsKey;
      requestAnimationFrame(() => {
        if (fsKey === 'auto-cpu' || prevKey === 'auto-cpu') {
          resizeCpuCanvas();
          if (state.mode !== 'cpu' && state.mode !== 'auto-cpu') {
            drawCircles();
          }
        }
        if ((fsKey === 'auto-fluid' || prevKey === 'auto-fluid') && fluidSolver && el.fluidCanvas) {
          const r = el.fluidCanvas.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
          fluidSolver.resize(Math.max(640, r.width * dpr), Math.max(320, r.height * dpr));
        }
      });
    }
  }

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
    } else if (state.mode === 'fluid') {
      title = '5. Fluid Simulation Test (30s)';
      elapsed = fluidElapsedCurrent;
      accent = '#ec4899';
    } else if (state.mode === 'auto-cpu') {
      title = 'Chạy Auto (150s) — Bước 1/5: CPU TEST';
      elapsed = cpuElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#f59e0b';
    } else if (state.mode === 'auto-gpu') {
      title = 'Chạy Auto (150s) — Bước 2/5: GPU TEST';
      elapsed = DURATION_SEC + gpuElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#06b6d4';
    } else if (state.mode === 'auto-image') {
      title = 'Chạy Auto (150s) — Bước 3/5: Image Processing Test';
      elapsed = DURATION_SEC * 2 + imageElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#a78bfa';
    } else if (state.mode === 'auto-dom') {
      title = 'Chạy Auto (150s) — Bước 4/5: DOM Rendering Test';
      elapsed = DURATION_SEC * 3 + domElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#fb923c';
    } else if (state.mode === 'auto-fluid') {
      title = 'Chạy Auto (150s) — Bước 5/5: Fluid Simulation Test';
      elapsed = DURATION_SEC * 4 + fluidElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#ec4899';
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
    } else if (state.mode === 'dom' || state.mode === 'auto-dom') {
      el.lockMetricLeft.textContent = `Elements/s: ${el.domEps.textContent} · ${el.domMs.textContent} ms · FPS: ${el.domFps.textContent}`;
      el.lockMetricRight.textContent = `Score: ${fmt(state.domScore)}`;
    } else {
      el.lockMetricLeft.textContent = `Steps/s: ${el.fluidStepsSec.textContent} · FPS: ${el.fluidFps.textContent} · Lưới: ${fluidConfig.simResolution}×${fluidConfig.simResolution}`;
      el.lockMetricRight.textContent = `Score: ${fmt(state.fluidScore)}`;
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
    return state.cpuScore + state.gpuScore + state.imageScore + state.domScore + state.fluidScore;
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
      fluidScore: state.fluidScore,
      totalScore: total,
      maxCircles: state.cpuMaxCircles,
      gpuFps: state.gpuAvgFps,
      imageMpPerSec: state.imageMpPerSec,
      domElementsPerSec: state.domElementsPerSec,
      fluidStepsPerSec: state.fluidStepsPerSec,
    };
    state.history.unshift(record);
    state.history = state.history.slice(0, 12);
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      el.historyBody.innerHTML = '<tr><td colspan="10" class="empty-row">Chưa có dữ liệu lịch sử.</td></tr>';
      return;
    }
    el.historyBody.innerHTML = state.history
      .map((r) => {
        const modeMap = { auto: 'Auto (5 bài)', cpu: 'CPU', gpu: 'GPU', image: 'Image', dom: 'DOM', fluid: 'Fluid' };
        const modeLabel = modeMap[r.mode] || r.mode;
        return `
          <tr>
            <td>${r.time}</td>
            <td>${modeLabel}</td>
            <td class="num">${fmt(r.cpuScore)}</td>
            <td class="num">${fmt(r.gpuScore)}</td>
            <td class="num">${fmt(r.imageScore || 0)}</td>
            <td class="num">${fmt(r.domScore || 0)}</td>
            <td class="num">${fmt(r.fluidScore || 0)}</td>
            <td class="num"><strong>${fmt(r.totalScore)}</strong></td>
            <td class="num">${fmt(r.maxCircles)}</td>
            <td class="num">${(r.gpuFps || 0).toFixed(1)}</td>
          </tr>`;
      })
      .join('');
  }

  function classifyTotal(total) {
    if (total <= 0) return 'Chưa có điểm — nhấn Start hoặc Auto để bắt đầu.';
    if (total >= 30000) return 'Xuất sắc — Hiệu năng CPU, đồ họa 1080p, lọc ảnh, DOM và chất lỏng vượt trội.';
    if (total >= 19000) return 'Rất mạnh — Xử lý mượt mà cả tính toán, đồ họa, lọc ảnh, DOM và chất lỏng.';
    if (total >= 10000) return 'Khá tốt — Cân bằng tốt cho tác vụ đồ họa, đa phương tiện và giao diện web.';
    return 'Cơ bản — Hoàn thành bài kiểm tra ở mức tải tự cân bằng.';
  }

  function updateSummaryUI() {
    const total = calcTotal();
    el.stripCpu.textContent = state.cpuScore > 0 ? fmt(state.cpuScore) : '—';
    el.stripGpu.textContent = state.gpuScore > 0 ? fmt(state.gpuScore) : '—';
    el.stripImage.textContent = state.imageScore > 0 ? fmt(state.imageScore) : '—';
    el.stripDom.textContent = state.domScore > 0 ? fmt(state.domScore) : '—';
    el.stripFluid.textContent = state.fluidScore > 0 ? fmt(state.fluidScore) : '—';
    el.stripTotal.textContent = total > 0 ? fmt(total) : '—';

    el.totalScore.textContent = fmt(total);
    el.totalTier.textContent = classifyTotal(total);
    el.totalCpuVal.textContent = fmt(state.cpuScore);
    el.totalGpuVal.textContent = fmt(state.gpuScore);
    el.totalImageVal.textContent = fmt(state.imageScore);
    el.totalDomVal.textContent = fmt(state.domScore);
    el.totalFluidVal.textContent = fmt(state.fluidScore);

    const refMax = Math.max(state.cpuScore, state.gpuScore, state.imageScore, state.domScore, state.fluidScore, 8000);
    el.totalCpuBar.style.transform = `scaleX(${clamp(state.cpuScore / refMax, 0, 1)})`;
    el.totalGpuBar.style.transform = `scaleX(${clamp(state.gpuScore / refMax, 0, 1)})`;
    el.totalImageBar.style.transform = `scaleX(${clamp(state.imageScore / refMax, 0, 1)})`;
    el.totalDomBar.style.transform = `scaleX(${clamp(state.domScore / refMax, 0, 1)})`;
    el.totalFluidBar.style.transform = `scaleX(${clamp(state.fluidScore / refMax, 0, 1)})`;

    el.stepCpu.classList.toggle('active', state.mode === 'auto-cpu' || state.mode === 'cpu');
    el.stepGpu.classList.toggle('active', state.mode === 'auto-gpu' || state.mode === 'gpu');
    el.stepImage.classList.toggle('active', state.mode === 'auto-image' || state.mode === 'image');
    el.stepDom.classList.toggle('active', state.mode === 'auto-dom' || state.mode === 'dom');
    el.stepFluid.classList.toggle('active', state.mode === 'auto-fluid' || state.mode === 'fluid');
    el.stepDone.classList.toggle('active', state.mode === 'done' && total > 0);

    const statusMap = {
      idle: 'Sẵn sàng',
      cpu: 'Đang chạy CPU',
      gpu: 'Đang chạy GPU',
      image: 'Đang chạy Image',
      dom: 'Đang chạy DOM',
      fluid: 'Đang chạy Fluid',
      'auto-cpu': 'Auto 1/5 · CPU',
      'auto-gpu': 'Auto 2/5 · GPU',
      'auto-image': 'Auto 3/5 · Image',
      'auto-dom': 'Auto 4/5 · DOM',
      'auto-fluid': 'Auto 5/5 · Fluid',
      done: 'Hoàn tất',
    };
    el.stripStatus.textContent = statusMap[state.mode] || 'Sẵn sàng';

    const cpuRunning = state.mode === 'cpu' || state.mode === 'auto-cpu';
    const gpuRunning = state.mode === 'gpu' || state.mode === 'auto-gpu';
    const imageRunning = state.mode === 'image' || state.mode === 'auto-image';
    const domRunning = state.mode === 'dom' || state.mode === 'auto-dom';
    const fluidRunning = state.mode === 'fluid' || state.mode === 'auto-fluid';
    const autoRunning =
      state.mode === 'auto-cpu' ||
      state.mode === 'auto-gpu' ||
      state.mode === 'auto-image' ||
      state.mode === 'auto-dom' ||
      state.mode === 'auto-fluid';

    el.btnCpuStart.textContent = cpuRunning ? 'Stop' : 'Start';
    el.btnCpuStart.classList.toggle('btn-stop', cpuRunning);
    el.btnCpuStart.classList.toggle('btn-amber', !cpuRunning);
    el.cpuStateLabel.textContent = cpuRunning
      ? state.mode === 'auto-cpu' ? 'Auto 1/5' : 'Đang chạy'
      : cpuElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : cpuElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    el.btnGpuStart.textContent = gpuRunning ? 'Stop' : 'Start';
    el.btnGpuStart.classList.toggle('btn-stop', gpuRunning);
    el.btnGpuStart.classList.toggle('btn-cyan', !gpuRunning);
    el.gpuStateLabel.textContent = gpuRunning
      ? state.mode === 'auto-gpu' ? 'Auto 2/5' : 'Đang chạy'
      : gpuElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : gpuElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    el.btnImageStart.textContent = imageRunning ? 'Stop' : 'Start';
    el.btnImageStart.classList.toggle('btn-stop', imageRunning);
    el.btnImageStart.classList.toggle('btn-violet', !imageRunning);
    el.imageStateLabel.textContent = imageRunning
      ? state.mode === 'auto-image' ? 'Auto 3/5' : 'Đang chạy'
      : imageElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : imageElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    el.btnDomStart.textContent = domRunning ? 'Stop' : 'Start';
    el.btnDomStart.classList.toggle('btn-stop', domRunning);
    el.btnDomStart.classList.toggle('btn-orange', !domRunning);
    el.domInput.disabled = domRunning;
    if (el.domPresets) {
      el.domPresets.querySelectorAll('button').forEach((b) => { b.disabled = domRunning; });
    }
    el.domStateLabel.textContent = domRunning
      ? state.mode === 'auto-dom' ? 'Auto 4/5' : 'Đang chạy'
      : domElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : domElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';

    if (el.btnFluidStart) {
      el.btnFluidStart.textContent = fluidRunning ? 'Stop' : 'Start';
      el.btnFluidStart.classList.toggle('btn-stop', fluidRunning);
      el.btnFluidStart.classList.toggle('btn-pink', !fluidRunning);
      el.fluidStateLabel.textContent = fluidRunning
        ? state.mode === 'auto-fluid' ? 'Auto 5/5' : 'Đang chạy'
        : fluidElapsedCurrent >= DURATION_SEC ? 'Hoàn tất' : fluidElapsedCurrent > 0 ? 'Đã hủy' : 'Xem trước';
      if (el.fluidHint) el.fluidHint.classList.toggle('hidden', fluidRunning);
      [
        el.fluidResSelect,
        el.fluidDensity,
        el.fluidVelocity,
        el.fluidPressure,
        el.fluidVorticity,
        el.fluidRadius,
        el.fluidShading,
        el.fluidColorful,
        el.btnFluidSplats,
      ].forEach((ctrl) => { if (ctrl) ctrl.disabled = fluidRunning; });
    }

    el.btnAuto.textContent = autoRunning ? 'Stop Auto' : 'Auto';
    el.btnAutoSecondary.textContent = autoRunning ? 'Dừng Auto' : 'Chạy Auto (150s)';
    syncAutoFullscreenStages();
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
    const prevW = cpuCssW;
    const prevH = cpuCssH;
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
    if (prevW > 0 && prevH > 0 && (prevW !== cssW || prevH !== cssH) && cpuCircles.length > 0) {
      const sx = cssW / prevW;
      const sy = cssH / prevH;
      for (let i = 0; i < cpuCircles.length; i++) {
        const c = cpuCircles[i];
        c.x = clamp(c.x * sx, c.radius, cssW - c.radius);
        c.y = clamp(c.y * sy, c.radius, cssH - c.radius);
      }
    }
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
      if (wasAuto) {
        startFluidTest(true);
      } else {
        state.mode = 'done';
        pushHistory('dom');
        updateSummaryUI();
      }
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

  // ==================== 5. FLUID SIMULATION TEST (Navier-Stokes WebGL + 2D fallback) ====================
  const fluidConfig = {
    simResolution: 128,
    densityDiffusion: 1.0,
    velocityDiffusion: 0.2,
    pressure: 0.8,
    vorticity: 30,
    splatRadius: 0.25,
    shading: true,
    colorful: true,
    pressureIterations: 16,
  };
  let fluidSolver = null;
  let fluidRaf = 0;
  let fluidStartTime = 0;
  let fluidLastFrameTime = 0;
  let fluidTotalSteps = 0;
  let fluidTotalFrames = 0;
  let fluidEmaFrameMs = 16.67;
  let fluidEmaStepsPerSec = 0;
  let fluidLastReportTime = 0;
  let fluidSplatSeed = 10;
  const fluidPointer = { active: false, x: 0.5, y: 0.5, colorIdx: 0 };

  function pickFluidColor(idx) {
    if (!fluidConfig.colorful) return { r: 0.28, g: 0.72, b: 0.96 };
    return FLUID_PALETTE[Math.abs(Math.floor(idx)) % FLUID_PALETTE.length];
  }

  function generateFluidSplats(seed, count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const k = seed * 1.6180339 + i * 2.3999632;
      const x = 0.14 + 0.72 * (0.5 + 0.44 * Math.sin(k * 1.13 + i * 0.9));
      const y = 0.16 + 0.68 * (0.5 + 0.44 * Math.cos(k * 0.89 - i * 1.2));
      const angle = k * 1.7 + Math.sin(seed * 0.23 + i) * 1.4;
      const power = 620 + (Math.abs(seed * 7 + i * 13) % 5) * 140;
      out.push({ x, y, dx: Math.cos(angle) * power, dy: Math.sin(angle) * power, color: pickFluidColor(seed + i) });
    }
    return out;
  }

  function calcFluidScore(stepsPerSec, fps, res) {
    if (stepsPerSec <= 0 && fps <= 0) return 0;
    const w = Math.pow(clamp(res, 64, 256) / 128, 0.85);
    return Math.max(0, Math.round(stepsPerSec * 56 * w + fps * 22 * Math.min(1.4, w)));
  }

  function createFluid2DFallback(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    let ribbons = [];
    let t = 0;
    const addRibbon = (x, y, dx, dy, color, radius) => {
      ribbons.push({
        x: x * canvas.width,
        y: (1 - y) * canvas.height,
        vx: dx * 0.22,
        vy: -dy * 0.22,
        life: 0,
        maxLife: 1.6,
        radius: Math.max(18, radius * Math.min(canvas.width, canvas.height) * 0.35),
        color,
      });
      if (ribbons.length > 260) ribbons = ribbons.slice(-260);
    };
    const randomSplats = (count, seed) => {
      generateFluidSplats(seed || 1, count).forEach((s) => addRibbon(s.x, s.y, s.dx, s.dy, s.color, fluidConfig.splatRadius));
    };
    const step = (dt, burstSeed) => {
      const safeDt = Math.min(0.033, Math.max(0.008, dt));
      t += safeDt;
      if (burstSeed !== null) randomSplats(2, burstSeed);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(4,6,10,${Math.min(0.18, 0.04 * fluidConfig.densityDiffusion)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'lighter';
      const w = canvas.width;
      const h = canvas.height;
      const curlAmt = fluidConfig.vorticity * 0.12;
      const alive = [];
      for (const p of ribbons) {
        p.life += safeDt;
        if (p.life > p.maxLife) continue;
        p.vx = (p.vx + Math.sin((p.y / h) * 7.9 + t * 0.8) * curlAmt * 14 * safeDt) * Math.max(0.9, 1 - fluidConfig.velocityDiffusion * safeDt * 0.35);
        p.vy = (p.vy + Math.cos((p.x / w) * 7.1 - t * 0.7) * curlAmt * 14 * safeDt) * Math.max(0.9, 1 - fluidConfig.velocityDiffusion * safeDt * 0.35);
        p.x = (p.x + p.vx * safeDt + w) % w;
        p.y = (p.y + p.vy * safeDt + h) % h;
        const a = Math.sin((p.life / p.maxLife) * Math.PI) * 0.24;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
        const r = Math.round(p.color.r * 255), gr = Math.round(p.color.g * 255), b = Math.round(p.color.b * 255);
        g.addColorStop(0, `rgba(${r},${gr},${b},${a.toFixed(3)})`);
        g.addColorStop(1, `rgba(${r},${gr},${b},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        alive.push(p);
      }
      ribbons = alive;
      ctx.globalCompositeOperation = 'source-over';
    };
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    randomSplats(14, 3);
    for (let i = 0; i < 18; i++) step(0.016, null);
    return {
      rendererMode: 'Canvas 2D',
      isSw: true,
      step,
      splat: addRibbon,
      randomSplats,
      reset: () => {
        ribbons = [];
        ctx.fillStyle = '#04060a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        randomSplats(14, 3);
        for (let i = 0; i < 18; i++) step(0.016, null);
      },
      resize: (w, h) => {
        canvas.width = Math.max(320, Math.round(w));
        canvas.height = Math.max(180, Math.round(h));
      },
    };
  }

  function initFluidSolver() {
    const canvas = el.fluidCanvas;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(640, Math.round((rect.width || 1200) * dpr));
    canvas.height = Math.max(320, Math.round((rect.height || 400) * dpr));

    const attrs = { alpha: false, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: true };
    let fgl = null;
    let isGl2 = false;
    try {
      const gl2 = canvas.getContext('webgl2', attrs);
      if (gl2) { fgl = gl2; isGl2 = true; }
      else { fgl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs); }
    } catch { fgl = null; }

    if (!fgl) return createFluid2DFallback(canvas);

    let rName = '';
    try {
      const dbg = fgl.getExtension('WEBGL_debug_renderer_info');
      rName = dbg ? String(fgl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(fgl.getParameter(fgl.RENDERER) || '');
    } catch { rName = ''; }
    const isSw = /swiftshader|llvmpipe|software|subzero|mesa offscreen|microsoft basic render/i.test(rName);

    const testRT = (intF, fmt, type) => {
      const t = fgl.createTexture(), fb = fgl.createFramebuffer();
      fgl.bindTexture(fgl.TEXTURE_2D, t);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_MIN_FILTER, fgl.NEAREST);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_MAG_FILTER, fgl.NEAREST);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_WRAP_S, fgl.CLAMP_TO_EDGE);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_WRAP_T, fgl.CLAMP_TO_EDGE);
      fgl.texImage2D(fgl.TEXTURE_2D, 0, intF, 4, 4, 0, fmt, type, null);
      fgl.bindFramebuffer(fgl.FRAMEBUFFER, fb);
      fgl.framebufferTexture2D(fgl.FRAMEBUFFER, fgl.COLOR_ATTACHMENT0, fgl.TEXTURE_2D, t, 0);
      const ok = fgl.checkFramebufferStatus(fgl.FRAMEBUFFER) === fgl.FRAMEBUFFER_COMPLETE;
      fgl.bindFramebuffer(fgl.FRAMEBUFFER, null);
      fgl.deleteFramebuffer(fb);
      fgl.deleteTexture(t);
      return ok;
    };

    let texInt = 0, texFmt = fgl.RGBA, texType = 0, supLin = false;
    if (isGl2) {
      fgl.getExtension('EXT_color_buffer_float');
      supLin = Boolean(fgl.getExtension('OES_texture_float_linear') || fgl.getExtension('OES_texture_half_float_linear'));
      if (testRT(fgl.RGBA16F, fgl.RGBA, fgl.HALF_FLOAT)) { texInt = fgl.RGBA16F; texType = fgl.HALF_FLOAT; supLin = true; }
      else if (testRT(fgl.RGBA32F, fgl.RGBA, fgl.FLOAT)) { texInt = fgl.RGBA32F; texType = fgl.FLOAT; }
    } else {
      const he = fgl.getExtension('OES_texture_half_float');
      const hl = fgl.getExtension('OES_texture_half_float_linear');
      if (he && testRT(fgl.RGBA, fgl.RGBA, he.HALF_FLOAT_OES)) { texInt = fgl.RGBA; texType = he.HALF_FLOAT_OES; supLin = Boolean(hl); }
      else {
        const fe = fgl.getExtension('OES_texture_float');
        const fl = fgl.getExtension('OES_texture_float_linear');
        if (fe && testRT(fgl.RGBA, fgl.RGBA, fgl.FLOAT)) { texInt = fgl.RGBA; texType = fgl.FLOAT; supLin = Boolean(fl); }
      }
    }
    if (!texType) return createFluid2DFallback(canvas);

    const compileSh = (type, src) => {
      const sh = fgl.createShader(type);
      fgl.shaderSource(sh, src);
      fgl.compileShader(sh);
      return fgl.getShaderParameter(sh, fgl.COMPILE_STATUS) ? sh : (fgl.deleteShader(sh), null);
    };
    const bVert = compileSh(fgl.VERTEX_SHADER, `precision highp float;attribute vec2 aPosition;varying vec2 vUv,vL,vR,vT,vB;uniform vec2 texelSize;void main(){vUv=aPosition*.5+.5;vL=vUv-vec2(texelSize.x,0.);vR=vUv+vec2(texelSize.x,0.);vT=vUv+vec2(0.,texelSize.y);vB=vUv-vec2(0.,texelSize.y);gl_Position=vec4(aPosition,0.,1.);}`);
    if (!bVert) return createFluid2DFallback(canvas);

    const mkProg = (fsSrc) => {
      const fs = compileSh(fgl.FRAGMENT_SHADER, fsSrc);
      if (!fs) return null;
      const p = fgl.createProgram();
      fgl.attachShader(p, bVert); fgl.attachShader(p, fs); fgl.linkProgram(p); fgl.deleteShader(fs);
      if (!fgl.getProgramParameter(p, fgl.LINK_STATUS)) { fgl.deleteProgram(p); return null; }
      const u = {};
      const n = fgl.getProgramParameter(p, fgl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const info = fgl.getActiveUniform(p, i); if (info) u[info.name] = fgl.getUniformLocation(p, info.name); }
      return { p, u, bind: () => fgl.useProgram(p) };
    };

    const pClear = mkProg(`precision mediump float;varying highp vec2 vUv;uniform sampler2D uTexture;uniform float value;void main(){gl_FragColor=value*texture2D(uTexture,vUv);}`);
    const pSplat = mkProg(`precision highp float;varying vec2 vUv;uniform sampler2D uTarget;uniform float aspectRatio;uniform vec3 color;uniform vec2 point;uniform float radius;void main(){vec2 p=vUv-point;p.x*=aspectRatio;gl_FragColor=vec4(texture2D(uTarget,vUv).xyz+exp(-dot(p,p)/max(radius,1e-4))*color,1.);}`);
    const pAdv = mkProg(`precision highp float;varying vec2 vUv;uniform sampler2D uVelocity,uSource;uniform vec2 texelSize,dyeTexelSize;uniform float dt,dissipation,manualBilinear;vec4 bl(sampler2D s,vec2 uv,vec2 ts){vec2 st=uv/ts-.5,i=floor(st),f=fract(st);return mix(mix(texture2D(s,(i+vec2(.5,.5))*ts),texture2D(s,(i+vec2(1.5,.5))*ts),f.x),mix(texture2D(s,(i+vec2(.5,1.5))*ts),texture2D(s,(i+vec2(1.5,1.5))*ts),f.x),f.y);}void main(){vec2 c=vUv-dt*texture2D(uVelocity,vUv).xy*texelSize;vec4 r=manualBilinear>.5?bl(uSource,c,dyeTexelSize):texture2D(uSource,c);gl_FragColor=r/(1.+dissipation*dt);}`);
    const pDiv = mkProg(`precision mediump float;varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uVelocity;void main(){float L=texture2D(uVelocity,vL).x,R=texture2D(uVelocity,vR).x,T=texture2D(uVelocity,vT).y,B=texture2D(uVelocity,vB).y;vec2 C=texture2D(uVelocity,vUv).xy;if(vL.x<0.)L=-C.x;if(vR.x>1.)R=-C.x;if(vT.y>1.)T=-C.y;if(vB.y<0.)B=-C.y;gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}`);
    const pCurl = mkProg(`precision mediump float;varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uVelocity;void main(){gl_FragColor=vec4(.5*(texture2D(uVelocity,vR).y-texture2D(uVelocity,vL).y-texture2D(uVelocity,vT).x+texture2D(uVelocity,vB).x),0.,0.,1.);}`);
    const pVort = mkProg(`precision highp float;varying vec2 vUv,vL,vR,vT,vB;uniform sampler2D uVelocity,uCurl;uniform float curl,dt;void main(){float L=texture2D(uCurl,vL).x,R=texture2D(uCurl,vR).x,T=texture2D(uCurl,vT).x,B=texture2D(uCurl,vB).x,C=texture2D(uCurl,vUv).x;vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+1e-4;f*=curl*C;f.y*=-1.;gl_FragColor=vec4(min(max(texture2D(uVelocity,vUv).xy+f*dt,-1000.),1000.),0.,1.);}`);
    const pPres = mkProg(`precision mediump float;varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uPressure,uDivergence;void main(){gl_FragColor=vec4((texture2D(uPressure,vL).x+texture2D(uPressure,vR).x+texture2D(uPressure,vB).x+texture2D(uPressure,vT).x-texture2D(uDivergence,vUv).x)*.25,0.,0.,1.);}`);
    const pGrad = mkProg(`precision mediump float;varying highp vec2 vUv,vL,vR,vT,vB;uniform sampler2D uPressure,uVelocity;void main(){vec2 v=texture2D(uVelocity,vUv).xy-vec2(texture2D(uPressure,vR).x-texture2D(uPressure,vL).x,texture2D(uPressure,vT).x-texture2D(uPressure,vB).x);gl_FragColor=vec4(v,0.,1.);}`);
    const pDisp = mkProg(`precision highp float;varying vec2 vUv,vL,vR,vT,vB;uniform sampler2D uTexture;uniform vec2 texelSize;uniform float shading;void main(){vec3 c=texture2D(uTexture,vUv).rgb;if(shading>.5){float dx=length(texture2D(uTexture,vR).rgb)-length(texture2D(uTexture,vL).rgb),dy=length(texture2D(uTexture,vT).rgb)-length(texture2D(uTexture,vB).rgb);c*=clamp(dot(normalize(vec3(dx,dy,length(texelSize)*1.4)),normalize(vec3(.18,.25,1.)))+.72,.65,1.28);}vec3 glow=(texture2D(uTexture,vL+vec2(-texelSize.x*2.,0.)).rgb+texture2D(uTexture,vR+vec2(texelSize.x*2.,0.)).rgb+texture2D(uTexture,vT+vec2(0.,texelSize.y*2.)).rgb+texture2D(uTexture,vB+vec2(0.,-texelSize.y*2.)).rgb)*.25;c=c+glow*.22;c=c/(c*.42+vec3(1.));gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.92)),1.);}`);
    fgl.deleteShader(bVert);
    if (!pClear || !pSplat || !pAdv || !pDiv || !pCurl || !pVort || !pPres || !pGrad || !pDisp) return createFluid2DFallback(canvas);

    const qb = fgl.createBuffer(), ib = fgl.createBuffer();
    fgl.bindBuffer(fgl.ARRAY_BUFFER, qb);
    fgl.bufferData(fgl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), fgl.STATIC_DRAW);
    fgl.bindBuffer(fgl.ELEMENT_ARRAY_BUFFER, ib);
    fgl.bufferData(fgl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), fgl.STATIC_DRAW);
    fgl.vertexAttribPointer(0, 2, fgl.FLOAT, false, 0, 0);
    fgl.enableVertexAttribArray(0);

    const blit = (t) => {
      if (!t) { fgl.viewport(0, 0, fgl.drawingBufferWidth, fgl.drawingBufferHeight); fgl.bindFramebuffer(fgl.FRAMEBUFFER, null); }
      else { fgl.viewport(0, 0, t.w, t.h); fgl.bindFramebuffer(fgl.FRAMEBUFFER, t.f); }
      fgl.drawElements(fgl.TRIANGLES, 6, fgl.UNSIGNED_SHORT, 0);
    };
    const mkFbo = (w, h, filt) => {
      fgl.activeTexture(fgl.TEXTURE0);
      const tex = fgl.createTexture();
      fgl.bindTexture(fgl.TEXTURE_2D, tex);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_MIN_FILTER, filt);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_MAG_FILTER, filt);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_WRAP_S, fgl.CLAMP_TO_EDGE);
      fgl.texParameteri(fgl.TEXTURE_2D, fgl.TEXTURE_WRAP_T, fgl.CLAMP_TO_EDGE);
      fgl.texImage2D(fgl.TEXTURE_2D, 0, texInt, w, h, 0, texFmt, texType, null);
      const fb = fgl.createFramebuffer();
      fgl.bindFramebuffer(fgl.FRAMEBUFFER, fb);
      fgl.framebufferTexture2D(fgl.FRAMEBUFFER, fgl.COLOR_ATTACHMENT0, fgl.TEXTURE_2D, tex, 0);
      fgl.viewport(0, 0, w, h); fgl.clear(fgl.COLOR_BUFFER_BIT);
      return { t: tex, f: fb, w, h, tx: 1 / w, ty: 1 / h, attach: (u) => (fgl.activeTexture(fgl.TEXTURE0 + u), fgl.bindTexture(fgl.TEXTURE_2D, tex), u) };
    };
    const mkDbl = (w, h, filt) => {
      let a = mkFbo(w, h, filt), b = mkFbo(w, h, filt);
      return { w, h, tx: a.tx, ty: a.ty, get read() { return a; }, get write() { return b; }, swap() { const tmp = a; a = b; b = tmp; } };
    };
    const freeF = (x) => { if (x) { fgl.deleteFramebuffer(x.f); fgl.deleteTexture(x.t); } };
    const dims = (res) => { const a = Math.max(1, canvas.width) / Math.max(1, canvas.height); return a >= 1 ? { w: Math.round(res * a), h: res } : { w: res, h: Math.round(res / a) }; };

    let vel, dye, div, curl, pres, curRes = fluidConfig.simResolution;
    const alloc = (res) => {
      const s = dims(res);
      const d = dims(Math.min(isSw ? 384 : 768, Math.round(res * (isSw ? 2.0 : 3.2))));
      const flt = supLin ? fgl.LINEAR : fgl.NEAREST;
      vel = mkDbl(s.w, s.h, flt); dye = mkDbl(d.w, d.h, flt);
      div = mkFbo(s.w, s.h, fgl.NEAREST); curl = mkFbo(s.w, s.h, fgl.NEAREST); pres = mkDbl(s.w, s.h, fgl.NEAREST);
      curRes = res;
    };
    const freeAll = () => { if (vel) { freeF(vel.read); freeF(vel.write); } if (dye) { freeF(dye.read); freeF(dye.write); } freeF(div); freeF(curl); if (pres) { freeF(pres.read); freeF(pres.write); } };
    alloc(fluidConfig.simResolution);

    const splat = (x, y, dx, dy, c, r) => {
      const asp = Math.max(1, canvas.width) / Math.max(1, canvas.height);
      const cr = (r / 100) * (asp > 1 ? asp : 1);
      pSplat.bind();
      fgl.uniform1i(pSplat.u.uTarget, vel.read.attach(0));
      fgl.uniform1f(pSplat.u.aspectRatio, asp);
      fgl.uniform2f(pSplat.u.point, x, y);
      fgl.uniform3f(pSplat.u.color, dx, dy, 0);
      fgl.uniform1f(pSplat.u.radius, cr);
      blit(vel.write); vel.swap();
      fgl.uniform1i(pSplat.u.uTarget, dye.read.attach(0));
      fgl.uniform3f(pSplat.u.color, c.r, c.g, c.b);
      blit(dye.write); dye.swap();
    };
    const randomSplats = (count, seed) => {
      generateFluidSplats(seed || 1, count).forEach((s) => splat(s.x, s.y, s.dx, s.dy, s.color, fluidConfig.splatRadius * 1.45));
    };
    const render = () => {
      pDisp.bind();
      fgl.uniform2f(pDisp.u.texelSize, dye.tx, dye.ty);
      fgl.uniform1i(pDisp.u.uTexture, dye.read.attach(0));
      fgl.uniform1f(pDisp.u.shading, fluidConfig.shading ? 1 : 0);
      blit(null);
    };
    const step = (dt, burstSeed) => {
      if (fluidConfig.simResolution !== curRes) { freeAll(); alloc(fluidConfig.simResolution); }
      const sdt = Math.min(0.033, Math.max(0.004, dt));
      if (burstSeed !== null) randomSplats(2, burstSeed);
      fgl.disable(fgl.BLEND);
      pCurl.bind(); fgl.uniform2f(pCurl.u.texelSize, vel.tx, vel.ty); fgl.uniform1i(pCurl.u.uVelocity, vel.read.attach(0)); blit(curl);
      pVort.bind(); fgl.uniform2f(pVort.u.texelSize, vel.tx, vel.ty); fgl.uniform1i(pVort.u.uVelocity, vel.read.attach(0)); fgl.uniform1i(pVort.u.uCurl, curl.attach(1)); fgl.uniform1f(pVort.u.curl, fluidConfig.vorticity); fgl.uniform1f(pVort.u.dt, sdt); blit(vel.write); vel.swap();
      pDiv.bind(); fgl.uniform2f(pDiv.u.texelSize, vel.tx, vel.ty); fgl.uniform1i(pDiv.u.uVelocity, vel.read.attach(0)); blit(div);
      pClear.bind(); fgl.uniform1i(pClear.u.uTexture, pres.read.attach(0)); fgl.uniform1f(pClear.u.value, fluidConfig.pressure); blit(pres.write); pres.swap();
      pPres.bind(); fgl.uniform2f(pPres.u.texelSize, vel.tx, vel.ty); fgl.uniform1i(pPres.u.uDivergence, div.attach(0));
      const iters = isSw ? 8 : fluidConfig.pressureIterations;
      for (let i = 0; i < iters; i++) { fgl.uniform1i(pPres.u.uPressure, pres.read.attach(1)); blit(pres.write); pres.swap(); }
      pGrad.bind(); fgl.uniform2f(pGrad.u.texelSize, vel.tx, vel.ty); fgl.uniform1i(pGrad.u.uPressure, pres.read.attach(0)); fgl.uniform1i(pGrad.u.uVelocity, vel.read.attach(1)); blit(vel.write); vel.swap();
      pAdv.bind(); fgl.uniform2f(pAdv.u.texelSize, vel.tx, vel.ty); fgl.uniform2f(pAdv.u.dyeTexelSize, vel.tx, vel.ty); fgl.uniform1f(pAdv.u.manualBilinear, supLin ? 0 : 1);
      const vid = vel.read.attach(0); fgl.uniform1i(pAdv.u.uVelocity, vid); fgl.uniform1i(pAdv.u.uSource, vid); fgl.uniform1f(pAdv.u.dt, sdt); fgl.uniform1f(pAdv.u.dissipation, fluidConfig.velocityDiffusion); blit(vel.write); vel.swap();
      fgl.uniform2f(pAdv.u.dyeTexelSize, dye.tx, dye.ty); fgl.uniform1i(pAdv.u.uVelocity, vel.read.attach(0)); fgl.uniform1i(pAdv.u.uSource, dye.read.attach(1)); fgl.uniform1f(pAdv.u.dissipation, fluidConfig.densityDiffusion * 0.42); blit(dye.write); dye.swap();
      render();
    };
    const seed = () => {
      const hero = [
        [0.22, 0.34, 420, 640, 0], [0.34, 0.56, 540, -320, 2], [0.24, 0.78, 620, -260, 5], [0.48, 0.28, -380, 660, 1],
        [0.56, 0.62, 460, 420, 3], [0.68, 0.46, -520, 440, 4], [0.74, 0.76, -440, -460, 0], [0.40, 0.46, 360, 520, 6],
        [0.16, 0.52, 520, 280, 7], [0.60, 0.24, -300, 560, 1], [0.42, 0.74, 520, -440, 3], [0.80, 0.26, -580, 260, 5],
      ];
      hero.forEach((h) => splat(h[0], h[1], h[2], h[3], pickFluidColor(h[4]), fluidConfig.splatRadius * 1.9));
      for (let i = 0; i < (isSw ? 10 : 22); i++) step(0.016, null);
    };
    seed();
    return {
      rendererMode: isGl2 ? 'WebGL2' : 'WebGL',
      isSw,
      step,
      splat,
      randomSplats,
      reset: () => { freeAll(); alloc(fluidConfig.simResolution); seed(); },
      resize: (w, h) => {
        canvas.width = Math.max(640, Math.round(w));
        canvas.height = Math.max(320, Math.round(h));
        if (fluidConfig.simResolution !== curRes) { freeAll(); alloc(fluidConfig.simResolution); }
        render();
      },
    };
  }

  function syncFluidBadges() {
    if (!fluidSolver) return;
    const modeText = `${fluidSolver.rendererMode}${fluidSolver.isSw ? ' (SW)' : ''}`;
    if (el.fluidResBadge) el.fluidResBadge.textContent = `${fluidConfig.simResolution} × ${fluidConfig.simResolution} · ${modeText}`;
    if (el.fluidTechLabel) el.fluidTechLabel.textContent = `${fluidSolver.rendererMode} Shader (Jacobi)`;
    if (el.fluidGridSpec) el.fluidGridSpec.textContent = `${fluidConfig.simResolution} × ${fluidConfig.simResolution}`;
  }

  function fluidLoop(now) {
    if (state.mode !== 'fluid' && state.mode !== 'auto-fluid') return;
    if (!fluidSolver) return;
    const rawDtMs = Math.max(1, now - fluidLastFrameTime);
    fluidLastFrameTime = now;
    const dtSec = Math.min(0.05, rawDtMs / 1000);
    const burst = fluidTotalSteps % 14 === 0 ? Math.floor(fluidTotalSteps / 14) + 1 : null;
    const sub = fluidSolver.isSw ? 1 : 2;
    for (let i = 0; i < sub; i++) {
      fluidSolver.step(dtSec / sub, i === 0 ? burst : null);
      fluidTotalSteps += 1;
    }
    fluidTotalFrames += 1;
    const stepMs = Math.max(0.5, performance.now() - now);
    fluidEmaFrameMs = fluidEmaFrameMs * 0.8 + rawDtMs * 0.2;
    const elapsedRaw = (now - fluidStartTime) / 1000;
    const clampedElapsed = Math.min(DURATION_SEC, elapsedRaw);
    fluidElapsedCurrent = clampedElapsed;
    const instSps = fluidTotalSteps / Math.max(0.001, elapsedRaw);
    fluidEmaStepsPerSec = fluidEmaStepsPerSec > 0 ? fluidEmaStepsPerSec * 0.78 + instSps * 0.22 : instSps;

    if (now - fluidLastReportTime >= 90 || elapsedRaw >= DURATION_SEC) {
      fluidLastReportTime = now;
      const avgFps = fluidTotalFrames / Math.max(0.001, clampedElapsed || 0.016);
      const instFps = 1000 / Math.max(1, fluidEmaFrameMs);
      const avgSps = fluidTotalSteps / Math.max(0.001, clampedElapsed || 0.016);
      const score = calcFluidScore(avgSps, avgFps, fluidConfig.simResolution);
      state.fluidScore = score;
      state.fluidStepsPerSec = avgSps;
      el.fluidTimer.textContent = `${Math.max(0, DURATION_SEC - clampedElapsed).toFixed(1)}s`;
      el.fluidProgress.style.transform = `scaleX(${clampedElapsed / DURATION_SEC})`;
      el.fluidScore.textContent = fmt(score);
      el.fluidStepsSec.textContent = fluidEmaStepsPerSec.toFixed(1);
      el.fluidFps.textContent = instFps.toFixed(1);
      el.fluidMs.textContent = (stepMs > fluidEmaFrameMs ? stepMs : fluidEmaFrameMs).toFixed(1);
      el.fluidTotalSteps.textContent = fmt(fluidTotalSteps);
      updateSummaryUI();
      if (elapsedRaw >= DURATION_SEC) {
        const wasAuto = state.mode === 'auto-fluid';
        fluidElapsedCurrent = DURATION_SEC;
        state.mode = 'done';
        if (wasAuto) {
          autoFullscreen = false;
          tryExitBrowserFullscreen();
          requestAnimationFrame(() => scrollPanelIntoView('total-section'));
        }
        pushHistory(wasAuto ? 'auto' : 'fluid');
        updateSummaryUI();
        return;
      }
    }
    fluidRaf = requestAnimationFrame(fluidLoop);
  }

  function startFluidTest(isAuto) {
    stopAll();
    if (!fluidSolver) {
      fluidSolver = initFluidSolver();
      syncFluidBadges();
    }
    if (!fluidSolver) return;
    scrollPanelIntoView('fluid-test');
    fluidSolver.reset();
    fluidStartTime = performance.now();
    fluidLastFrameTime = fluidStartTime;
    fluidLastReportTime = fluidStartTime;
    fluidElapsedCurrent = 0;
    fluidTotalSteps = 0;
    fluidTotalFrames = 0;
    fluidEmaFrameMs = 16.67;
    fluidEmaStepsPerSec = 0;
    state.mode = isAuto ? 'auto-fluid' : 'fluid';
    updateSummaryUI();
    fluidRaf = requestAnimationFrame(fluidLoop);
  }

  function stopAll() {
    if (cpuRaf) cancelAnimationFrame(cpuRaf);
    if (gpuRaf) cancelAnimationFrame(gpuRaf);
    if (gpuTimeout) clearTimeout(gpuTimeout);
    if (imageTimerId) clearTimeout(imageTimerId);
    if (domTimerId) clearTimeout(domTimerId);
    if (fluidRaf) cancelAnimationFrame(fluidRaf);
    cpuRaf = 0;
    gpuRaf = 0;
    gpuTimeout = 0;
    imageTimerId = 0;
    domTimerId = 0;
    fluidRaf = 0;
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

  function resetFluid() {
    if (state.mode === 'fluid' || state.mode === 'auto-fluid') {
      stopAll();
      state.mode = 'idle';
    }
    state.fluidScore = 0;
    state.fluidStepsPerSec = 0;
    fluidElapsedCurrent = 0;
    fluidTotalSteps = 0;
    if (fluidSolver) fluidSolver.reset();
    el.fluidTimer.textContent = '30.0s';
    el.fluidProgress.style.transform = 'scaleX(0)';
    el.fluidScore.textContent = '0';
    el.fluidStepsSec.textContent = '0.0';
    el.fluidFps.textContent = '0.0';
    el.fluidMs.textContent = '0.0';
    el.fluidTotalSteps.textContent = '0';
    updateSummaryUI();
  }

  // Event bindings
  el.btnCpuStart.addEventListener('click', () => startCpuTest(false));
  el.btnGpuStart.addEventListener('click', () => startGpuTest(false));
  el.btnImageStart.addEventListener('click', () => startImageTest(false));
  el.btnDomStart.addEventListener('click', () => startDomTest(false));
  if (el.btnFluidStart) el.btnFluidStart.addEventListener('click', () => startFluidTest(false));
  if (el.domInput) {
    el.domInput.addEventListener('change', () => setDomCount(Number(el.domInput.value)));
  }
  if (el.domPresets) {
    el.domPresets.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => setDomCount(Number(btn.getAttribute('data-count'))));
    });
  }

  // Fluid Simulation controls & pointer drag splats
  if (el.btnFluidToggle && el.btnFluidOpen && el.fluidDrawerBody) {
    el.btnFluidToggle.addEventListener('click', () => {
      el.fluidDrawerBody.classList.add('hidden');
      el.btnFluidOpen.classList.remove('hidden');
    });
    el.btnFluidOpen.addEventListener('click', () => {
      el.fluidDrawerBody.classList.remove('hidden');
      el.btnFluidOpen.classList.add('hidden');
    });
  }
  if (el.btnFluidSplats) {
    el.btnFluidSplats.addEventListener('click', () => {
      if (!fluidSolver) return;
      fluidSplatSeed += 3;
      fluidSolver.randomSplats(6, fluidSplatSeed);
      for (let i = 0; i < (fluidSolver.isSw ? 2 : 5); i++) fluidSolver.step(0.016, null);
    });
  }
  const applyFluidCtrl = () => {
    syncFluidBadges();
    if (fluidSolver && state.mode !== 'fluid' && state.mode !== 'auto-fluid') fluidSolver.step(0.016, null);
  };
  if (el.fluidResSelect) el.fluidResSelect.addEventListener('change', () => { fluidConfig.simResolution = Number(el.fluidResSelect.value); applyFluidCtrl(); });
  if (el.fluidDensity) el.fluidDensity.addEventListener('input', () => { fluidConfig.densityDiffusion = Number(el.fluidDensity.value); el.fluidDensityVal.textContent = fluidConfig.densityDiffusion.toFixed(1); applyFluidCtrl(); });
  if (el.fluidVelocity) el.fluidVelocity.addEventListener('input', () => { fluidConfig.velocityDiffusion = Number(el.fluidVelocity.value); el.fluidVelocityVal.textContent = fluidConfig.velocityDiffusion.toFixed(2); applyFluidCtrl(); });
  if (el.fluidPressure) el.fluidPressure.addEventListener('input', () => { fluidConfig.pressure = Number(el.fluidPressure.value); el.fluidPressureVal.textContent = fluidConfig.pressure.toFixed(2); applyFluidCtrl(); });
  if (el.fluidVorticity) el.fluidVorticity.addEventListener('input', () => { fluidConfig.vorticity = Number(el.fluidVorticity.value); el.fluidVorticityVal.textContent = String(fluidConfig.vorticity); applyFluidCtrl(); });
  if (el.fluidRadius) el.fluidRadius.addEventListener('input', () => { fluidConfig.splatRadius = Number(el.fluidRadius.value); el.fluidRadiusVal.textContent = fluidConfig.splatRadius.toFixed(2); applyFluidCtrl(); });
  if (el.fluidShading) el.fluidShading.addEventListener('change', () => { fluidConfig.shading = el.fluidShading.checked; applyFluidCtrl(); });
  if (el.fluidColorful) el.fluidColorful.addEventListener('change', () => { fluidConfig.colorful = el.fluidColorful.checked; applyFluidCtrl(); });
  if (el.fluidCanvas) {
    el.fluidCanvas.addEventListener('pointerdown', (e) => {
      if (state.mode === 'fluid' || state.mode === 'auto-fluid' || !fluidSolver) return;
      const r = el.fluidCanvas.getBoundingClientRect();
      fluidPointer.active = true;
      fluidPointer.x = (e.clientX - r.left) / Math.max(1, r.width);
      fluidPointer.y = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      fluidPointer.colorIdx += 1;
      fluidSolver.splat(fluidPointer.x, fluidPointer.y, 220, 260, pickFluidColor(fluidPointer.colorIdx), fluidConfig.splatRadius * 1.4);
      fluidSolver.step(0.016, null);
    });
    el.fluidCanvas.addEventListener('pointermove', (e) => {
      if (!fluidPointer.active || state.mode === 'fluid' || state.mode === 'auto-fluid' || !fluidSolver) return;
      const r = el.fluidCanvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / Math.max(1, r.width);
      const y = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      fluidSolver.splat(x, y, (x - fluidPointer.x) * 4200, (y - fluidPointer.y) * 4200, pickFluidColor(fluidPointer.colorIdx), fluidConfig.splatRadius * 1.25);
      fluidPointer.x = x;
      fluidPointer.y = y;
      fluidSolver.step(0.016, null);
    });
    el.fluidCanvas.addEventListener('pointerup', () => { fluidPointer.active = false; });
    el.fluidCanvas.addEventListener('pointerleave', () => { fluidPointer.active = false; });
  }

  const handleAuto = () => {
    state.cpuScore = 0;
    state.gpuScore = 0;
    state.imageScore = 0;
    state.domScore = 0;
    state.fluidScore = 0;
    cpuElapsedCurrent = 0;
    gpuElapsedCurrent = 0;
    imageElapsedCurrent = 0;
    domElapsedCurrent = 0;
    fluidElapsedCurrent = 0;
    autoFullscreen = true;
    tryEnterBrowserFullscreen();
    startCpuTest(true);
  };
  el.btnAuto.addEventListener('click', handleAuto);
  el.btnAutoSecondary.addEventListener('click', handleAuto);
  if (el.btnLockFs) {
    el.btnLockFs.addEventListener('click', () => {
      autoFullscreen = !autoFullscreen;
      if (autoFullscreen) {
        tryEnterBrowserFullscreen();
      } else {
        tryExitBrowserFullscreen();
      }
      syncAutoFullscreenStages();
    });
  }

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
    autoFullscreen = false;
    tryExitBrowserFullscreen();
    state.mode = 'idle';
    cpuElapsedCurrent = 0;
    gpuElapsedCurrent = 0;
    imageElapsedCurrent = 0;
    domElapsedCurrent = 0;
    fluidElapsedCurrent = 0;
    updateSummaryUI();
  });

  el.btnCpuReset.addEventListener('click', resetCpu);
  el.btnGpuReset.addEventListener('click', resetGpu);
  el.btnImageReset.addEventListener('click', resetImage);
  el.btnDomReset.addEventListener('click', resetDom);
  if (el.btnFluidReset) el.btnFluidReset.addEventListener('click', resetFluid);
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
    if (fluidSolver && el.fluidCanvas) {
      const r = el.fluidCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      fluidSolver.resize(Math.max(640, r.width * dpr), Math.max(320, r.height * dpr));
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
      state.mode === 'fluid' ||
      state.mode === 'auto-cpu' ||
      state.mode === 'auto-gpu' ||
      state.mode === 'auto-image' ||
      state.mode === 'auto-dom' ||
      state.mode === 'auto-fluid'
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
  fluidSolver = initFluidSolver();
  syncFluidBadges();
  renderHistory();
  updateSummaryUI();
  syncWakeLock();
})();
