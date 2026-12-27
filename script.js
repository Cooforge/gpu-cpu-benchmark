(() => {
  'use strict';

  const DURATION_SEC = 60;
  const AUTO_DURATION_SEC = DURATION_SEC * 2;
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

  const state = {
    mode: 'idle', // 'idle' | 'cpu' | 'gpu' | 'auto-cpu' | 'auto-gpu' | 'done'
    cpuScore: 0,
    gpuScore: 0,
    cpuMaxCircles: 0,
    cpuAvgCircles: 0,
    cpuOpsPerSec: 0,
    gpuAvgFps: 0,
    gpuAvgFrameTimeMs: 0,
    gpuResolution: '1920×1080',
    history: loadHistory(),
  };

  // DOM refs
  const el = {
    stripCpu: document.getElementById('strip-cpu'),
    stripGpu: document.getElementById('strip-gpu'),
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

    totalScore: document.getElementById('total-score'),
    totalTier: document.getElementById('total-tier'),
    totalCpuVal: document.getElementById('total-cpu-val'),
    totalGpuVal: document.getElementById('total-gpu-val'),
    totalCpuBar: document.getElementById('total-cpu-bar'),
    totalGpuBar: document.getElementById('total-gpu-bar'),
    stepCpu: document.getElementById('step-cpu'),
    stepGpu: document.getElementById('step-gpu'),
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
    const isLocked =
      state.mode === 'cpu' ||
      state.mode === 'gpu' ||
      state.mode === 'auto-cpu' ||
      state.mode === 'auto-gpu';
    setLockVisible(isLocked);
    if (!isLocked) return;

    let title = '1. CPU TEST (60s)';
    let subtitle = 'Đang khóa thao tác · theo dõi bài chạy trực tiếp phía trên';
    let elapsed = cpuElapsedCurrent;
    let total = DURATION_SEC;
    let accent = '#f59e0b';

    if (state.mode === 'gpu') {
      title = '2. GPU TEST (60s)';
      elapsed = gpuElapsedCurrent;
      accent = '#06b6d4';
    } else if (state.mode === 'auto-cpu') {
      title = 'Chạy Auto (120s) — Bước 1/2: CPU TEST';
      elapsed = cpuElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#f59e0b';
    } else if (state.mode === 'auto-gpu') {
      title = 'Chạy Auto (120s) — Bước 2/2: GPU TEST';
      elapsed = DURATION_SEC + gpuElapsedCurrent;
      total = AUTO_DURATION_SEC;
      accent = '#06b6d4';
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
    } else {
      el.lockMetricLeft.textContent = `FPS: ${el.gpuFps.textContent} · Frame Time: ${el.gpuFrameTime.textContent} ms`;
      el.lockMetricRight.textContent = `GPU Score: ${fmt(state.gpuScore)}`;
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

  function pushHistory(mode) {
    const total = state.cpuScore + state.gpuScore;
    const record = {
      time: new Date().toLocaleString('vi-VN', { hour12: false }),
      mode,
      cpuScore: state.cpuScore,
      gpuScore: state.gpuScore,
      totalScore: total,
      maxCircles: state.cpuMaxCircles,
      gpuFps: state.gpuAvgFps,
      frameTime: state.gpuAvgFrameTimeMs,
    };
    state.history.unshift(record);
    state.history = state.history.slice(0, 12);
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      el.historyBody.innerHTML = '<tr><td colspan="8" class="empty-row">Chưa có dữ liệu lịch sử.</td></tr>';
      return;
    }
    el.historyBody.innerHTML = state.history
      .map((r) => {
        const modeLabel = r.mode === 'auto' ? 'Auto' : r.mode === 'cpu' ? 'CPU' : 'GPU';
        return `
          <tr>
            <td>${r.time}</td>
            <td>${modeLabel}</td>
            <td class="num">${fmt(r.cpuScore)}</td>
            <td class="num">${fmt(r.gpuScore)}</td>
            <td class="num"><strong>${fmt(r.totalScore)}</strong></td>
            <td class="num">${fmt(r.maxCircles)}</td>
            <td class="num">${(r.gpuFps || 0).toFixed(1)}</td>
            <td class="num">${(r.frameTime || 0).toFixed(1)} ms</td>
          </tr>`;
      })
      .join('');
  }

  function classifyTotal(total) {
    if (total <= 0) return 'Chưa có điểm — nhấn Start hoặc Auto để bắt đầu.';
    if (total >= 14000) return 'Xuất sắc — Hiệu năng CPU và GPU Volume Shader vượt trội.';
    if (total >= 9000) return 'Rất mạnh — Xử lý mượt mà cả tính toán và đồ họa 1080p.';
    if (total >= 5000) return 'Khá tốt — Cân bằng tốt cho tác vụ đồ họa và tính toán.';
    return 'Cơ bản — Hoàn thành bài kiểm tra ở mức tải tự cân bằng.';
  }

  function updateSummaryUI() {
    const total = state.cpuScore + state.gpuScore;
    el.stripCpu.textContent = state.cpuScore > 0 ? fmt(state.cpuScore) : '—';
    el.stripGpu.textContent = state.gpuScore > 0 ? fmt(state.gpuScore) : '—';
    el.stripTotal.textContent = total > 0 ? fmt(total) : '—';

    el.totalScore.textContent = fmt(total);
    el.totalTier.textContent = classifyTotal(total);
    el.totalCpuVal.textContent = fmt(state.cpuScore);
    el.totalGpuVal.textContent = fmt(state.gpuScore);

    const refMax = Math.max(total, 10000);
    el.totalCpuBar.style.transform = `scaleX(${clamp(state.cpuScore / refMax, 0, 1)})`;
    el.totalGpuBar.style.transform = `scaleX(${clamp(state.gpuScore / refMax, 0, 1)})`;

    el.stepCpu.classList.toggle('active', state.mode === 'auto-cpu' || state.mode === 'cpu');
    el.stepGpu.classList.toggle('active', state.mode === 'auto-gpu' || state.mode === 'gpu');
    el.stepDone.classList.toggle('active', state.mode === 'done' && total > 0);

    const statusMap = {
      idle: 'Sẵn sàng',
      cpu: 'Đang chạy CPU',
      gpu: 'Đang chạy GPU',
      'auto-cpu': 'Auto 1/2 · CPU',
      'auto-gpu': 'Auto 2/2 · GPU',
      done: 'Hoàn tất',
    };
    el.stripStatus.textContent = statusMap[state.mode] || 'Sẵn sàng';

    const cpuRunning = state.mode === 'cpu' || state.mode === 'auto-cpu';
    const gpuRunning = state.mode === 'gpu' || state.mode === 'auto-gpu';
    const autoRunning = state.mode === 'auto-cpu' || state.mode === 'auto-gpu';

    el.btnCpuStart.textContent = cpuRunning ? 'Stop' : 'Start';
    el.btnCpuStart.classList.toggle('btn-stop', cpuRunning);
    el.btnCpuStart.classList.toggle('btn-amber', !cpuRunning);
    el.cpuStateLabel.textContent = cpuRunning
      ? state.mode === 'auto-cpu'
        ? 'Auto 1/2'
        : 'Đang chạy'
      : cpuElapsedCurrent >= DURATION_SEC
        ? 'Hoàn tất'
        : cpuElapsedCurrent > 0
          ? 'Đã hủy'
          : 'Xem trước';

    el.btnGpuStart.textContent = gpuRunning ? 'Stop' : 'Start';
    el.btnGpuStart.classList.toggle('btn-stop', gpuRunning);
    el.btnGpuStart.classList.toggle('btn-cyan', !gpuRunning);
    el.gpuStateLabel.textContent = gpuRunning
      ? state.mode === 'auto-gpu'
        ? 'Auto 2/2'
        : 'Đang chạy'
      : gpuElapsedCurrent >= DURATION_SEC
        ? 'Hoàn tất'
        : gpuElapsedCurrent > 0
          ? 'Đã hủy'
          : 'Xem trước';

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
      state.mode = 'done';
      pushHistory(wasAuto ? 'auto' : 'gpu');
      updateSummaryUI();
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

  function stopAll() {
    if (cpuRaf) cancelAnimationFrame(cpuRaf);
    if (gpuRaf) cancelAnimationFrame(gpuRaf);
    if (gpuTimeout) clearTimeout(gpuTimeout);
    cpuRaf = 0;
    gpuRaf = 0;
    gpuTimeout = 0;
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
    el.cpuTimer.textContent = '60.0s';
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
    el.gpuTimer.textContent = '60.0s';
    el.gpuProgress.style.transform = 'scaleX(0)';
    el.gpuScore.textContent = '0';
    el.gpuFps.textContent = '0.0';
    el.gpuFrameTime.textContent = '0.0';
    el.gpuGflops.textContent = '0.0';
    el.gpuMpix.textContent = '0.0';
    if (gl) renderGpuFrame(0.6);
    updateSummaryUI();
  }

  // Event bindings
  el.btnCpuStart.addEventListener('click', () => startCpuTest(false));
  el.btnGpuStart.addEventListener('click', () => startGpuTest(false));

  const handleAuto = () => {
    state.cpuScore = 0;
    state.gpuScore = 0;
    cpuElapsedCurrent = 0;
    gpuElapsedCurrent = 0;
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
    updateSummaryUI();
  });

  el.btnCpuReset.addEventListener('click', resetCpu);
  el.btnGpuReset.addEventListener('click', resetGpu);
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
      state.mode === 'auto-cpu' ||
      state.mode === 'auto-gpu'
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
  renderHistory();
  updateSummaryUI();
  syncWakeLock();
})();
