(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudWind = document.getElementById("hud-wind");
  const hudQuartz = document.getElementById("hud-quartz");
  const hudResonance = document.getElementById("hud-resonance");
  const statusText = document.getElementById("status-text");
  const fpsCounter = document.getElementById("fps-counter");
  const btnGust = document.getElementById("btn-gust");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");

  // Logical canvas resolution (scaled crisply with devicePixelRatio).
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  // Clearly defined single-screen playable arena inside the geode walls.
  const ARENA = {
    x: 78,
    y: 54,
    width: LOGICAL_WIDTH - 156,
    height: LOGICAL_HEIGHT - 102,
    radius: 26,
  };

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  // Core game state.
  const state = {
    level: 1,
    paused: false,
    elapsed: 0,
    windSpeed: 3.2, // m/s
    baseWind: 3.2,
    quartz: 0,
    resonance: 0,
    pulseFlash: 0,
    particles: [],
    motes: [],
    chuteA: 0, // Resonance Core
    chuteB: 0, // Forge Vault
    chuteARate: 0,
    chuteBRate: 0,
    chuteAShare: 0.5,
    chuteBShare: 0.5,
    selectedTowerIndex: 0, // Default to Node 1 (T-1)
    balanceTimer: 0,
    balanceGoal: 2.0, // seconds all towers must remain balanced
    levelComplete: false,
    levelFailed: false,
    timeRemaining: 90,
    hasAdjusted: false,
    level1Cleared: false,
  };

  // Track held keys for smooth continuous angle adjustments.
  const keys = new Set();

  const center = {
    x: ARENA.x + ARENA.width / 2,
    y: ARENA.y + ARENA.height / 2 + 12,
  };

  const floorY = ARENA.y + ARENA.height - 48;

  function createLevelTowers(level) {
    if (level === 2) {
      return [
        {
          id: "NODE 1",
          x: ARENA.x + ARENA.width * 0.18,
          hubY: floorY - 152,
          armLength: 42,
          cupCount: 3,
          rotorAngle: 0.2,
          pitchAngle: -0.8,
          targetPitchAngle: -0.8,
          angularVelocity: 0.75,
          windFactor: 1.0,
          windSpeed: 3.2,
          targetWind: 3.2,
          outflowSpeed: 2.6,
          transferRatio: 0.8,
          hue: "cyan",
          linksTo: [1, 2],
        },
        {
          id: "NODE 2",
          x: ARENA.x + ARENA.width * 0.44,
          hubY: floorY - 210,
          armLength: 40,
          cupCount: 4,
          rotorAngle: 1.0,
          pitchAngle: -0.25,
          targetPitchAngle: -0.25,
          angularVelocity: 0.85,
          windFactor: 1.08,
          windSpeed: 3.5,
          targetWind: 3.6,
          outflowSpeed: 2.8,
          transferRatio: 0.7,
          hue: "violet",
          linksTo: [3],
        },
        {
          id: "NODE 3",
          x: ARENA.x + ARENA.width * 0.56,
          hubY: floorY - 118,
          armLength: 38,
          cupCount: 3,
          rotorAngle: 2.1,
          pitchAngle: 0.25,
          targetPitchAngle: 0.25,
          angularVelocity: 0.72,
          windFactor: 0.96,
          windSpeed: 3.0,
          targetWind: 3.4,
          outflowSpeed: 2.4,
          transferRatio: 0.9,
          hue: "amber",
          linksTo: [3],
        },
        {
          id: "NODE 4",
          x: ARENA.x + ARENA.width * 0.82,
          hubY: floorY - 160,
          armLength: 44,
          cupCount: 4,
          rotorAngle: 0.8,
          pitchAngle: 0.0,
          targetPitchAngle: 0.0,
          angularVelocity: 0.9,
          windFactor: 1.12,
          windSpeed: 3.6,
          targetWind: 3.8,
          outflowSpeed: 2.9,
          transferRatio: 0.8,
          hue: "cyan",
          linksTo: [],
        },
      ];
    }

    // Level 1: two connected wind nodes starting off-balance so the player must adjust them.
    return [
      {
        id: "NODE 1",
        x: ARENA.x + ARENA.width * 0.3,
        hubY: floorY - 160,
        armLength: 48,
        cupCount: 3,
        rotorAngle: 0.4,
        pitchAngle: -0.85,
        targetPitchAngle: -0.85,
        angularVelocity: 0.8,
        windFactor: 1.0,
        windSpeed: 3.2,
        targetWind: 3.2,
        outflowSpeed: 2.6,
        transferRatio: 0.8,
        hue: "cyan",
        linksTo: [1],
      },
      {
        id: "NODE 2",
        x: ARENA.x + ARENA.width * 0.7,
        hubY: floorY - 160,
        armLength: 48,
        cupCount: 4,
        rotorAngle: 1.1,
        pitchAngle: 0.0,
        targetPitchAngle: 0.0,
        angularVelocity: 0.85,
        windFactor: 1.05,
        windSpeed: 3.4,
        targetWind: 3.8,
        outflowSpeed: 2.8,
        transferRatio: 0.8,
        hue: "violet",
        linksTo: [],
      },
    ];
  }

  let towers = createLevelTowers(1);

  // Level 2 only: moving resonant crystal shard hazards with predefined paths.
  function createLevelShards(level) {
    if (level !== 2) return [];
    return [
      {
        x: center.x,
        y: floorY - 165,
        baseX: center.x,
        baseY: floorY - 165,
        radius: 13,
        ampX: 250,
        ampY: 22,
        speed: 0.9,
        phase: 0,
        rot: 0,
        hitCooldown: 0,
      },
      {
        x: ARENA.x + ARENA.width * 0.34,
        y: floorY - 140,
        baseX: ARENA.x + ARENA.width * 0.34,
        baseY: floorY - 140,
        radius: 12,
        ampX: 38,
        ampY: 82,
        speed: 1.25,
        phase: 1.4,
        rot: 0.8,
        hitCooldown: 0,
      },
      {
        x: ARENA.x + ARENA.width * 0.68,
        y: floorY - 148,
        baseX: ARENA.x + ARENA.width * 0.68,
        baseY: floorY - 148,
        radius: 12,
        ampX: 44,
        ampY: 76,
        speed: 1.1,
        phase: 2.8,
        rot: 1.7,
        hitCooldown: 0,
      },
    ];
  }

  let shards = createLevelShards(1);

  // Two competing output chutes at the bottom of the arena.
  const chutes = [
    {
      id: "A",
      label: "RESONANCE CORE",
      x: ARENA.x + ARENA.width * 0.3,
      y: ARENA.y + ARENA.height - 4,
      width: 142,
      height: 36,
      color: "#7ce8ff",
      glow: "rgba(124, 232, 255, 0.28)",
      bg: "#0e2233",
    },
    {
      id: "B",
      label: "FORGE VAULT",
      x: ARENA.x + ARENA.width * 0.7,
      y: ARENA.y + ARENA.height - 4,
      width: 142,
      height: 36,
      color: "#f6c177",
      glow: "rgba(246, 193, 119, 0.26)",
      bg: "#2b2013",
    },
  ];

  // Deterministic pseudo-random helper so rock & crystal layouts stay stable.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(4207);

  // Pre-generate jagged rocky background ridge points.
  const upperRidge = [];
  const lowerRidge = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = t * LOGICAL_WIDTH;
    upperRidge.push({ x, y: 18 + rand() * 38 });
    lowerRidge.push({ x, y: LOGICAL_HEIGHT - (24 + rand() * 34) });
  }

  // Pre-generate crystal formation clusters framing the geode hollow.
  const crystalClusters = [
    // Bottom-left cluster
    { x: 112, y: ARENA.y + ARENA.height - 6, hue: "cyan", scale: 1.05, count: 5, dir: -1 },
    // Bottom-right cluster
    { x: ARENA.x + ARENA.width - 34, y: ARENA.y + ARENA.height - 4, hue: "violet", scale: 1.15, count: 5, dir: 1 },
    // Mid-left ledge cluster
    { x: ARENA.x + 8, y: ARENA.y + ARENA.height * 0.52, hue: "violet", scale: 0.78, count: 3, dir: -1 },
    // Mid-right ledge cluster
    { x: ARENA.x + ARENA.width - 8, y: ARENA.y + ARENA.height * 0.44, hue: "cyan", scale: 0.85, count: 4, dir: 1 },
    // Upper-left hanging cluster
    { x: ARENA.x + 56, y: ARENA.y + 8, hue: "cyan", scale: 0.72, count: 3, hang: true },
    // Upper-right hanging cluster
    { x: ARENA.x + ARENA.width - 66, y: ARENA.y + 8, hue: "violet", scale: 0.78, count: 4, hang: true },
    // Subtle inner floor spires
    { x: center.x - 195, y: ARENA.y + ARENA.height - 2, hue: "cyan", scale: 0.65, count: 3, dir: 0 },
    { x: center.x + 210, y: ARENA.y + ARENA.height - 2, hue: "amber", scale: 0.62, count: 3, dir: 0 },
  ].map((cluster) => {
    const shards = [];
    for (let i = 0; i < cluster.count; i++) {
      const spread = (i - (cluster.count - 1) / 2) * 14 * cluster.scale;
      const height = (28 + rand() * 44) * cluster.scale * (1 - Math.abs(i - (cluster.count - 1) / 2) * 0.12);
      const width = (11 + rand() * 9) * cluster.scale;
      const tilt = ((i - (cluster.count - 1) / 2) * 0.18) + (rand() - 0.5) * 0.14 + (cluster.dir || 0) * 0.12;
      shards.push({
        ox: spread,
        height,
        width,
        tilt,
        phase: rand() * Math.PI * 2,
      });
    }
    return { ...cluster, shards };
  });

  // Pre-generate rock pillars/facets along the outer geode rim.
  const rimRocks = [];
  for (let i = 0; i < 24; i++) {
    const side = i % 4;
    const t = (Math.floor(i / 4) + rand() * 0.8) / 6;
    let x = 0;
    let y = 0;
    if (side === 0) {
      x = ARENA.x + t * ARENA.width;
      y = ARENA.y - 6 + rand() * 10;
    } else if (side === 1) {
      x = ARENA.x + t * ARENA.width;
      y = ARENA.y + ARENA.height + 6 - rand() * 10;
    } else if (side === 2) {
      x = ARENA.x - 6 + rand() * 10;
      y = ARENA.y + t * ARENA.height;
    } else {
      x = ARENA.x + ARENA.width + 6 - rand() * 10;
      y = ARENA.y + t * ARENA.height;
    }
    rimRocks.push({
      x,
      y,
      rx: 14 + rand() * 20,
      ry: 10 + rand() * 14,
      rot: (rand() - 0.5) * 1.2,
    });
  }

  function createParticle(randomX = false) {
    return {
      x: randomX ? ARENA.x + Math.random() * ARENA.width : ARENA.x + 4,
      y: ARENA.y + 22 + Math.random() * (ARENA.height - 44),
      length: 14 + Math.random() * 28,
      speedFactor: 0.7 + Math.random() * 0.8,
      alpha: 0.14 + Math.random() * 0.28,
    };
  }

  function createMote() {
    return {
      x: ARENA.x + Math.random() * ARENA.width,
      y: ARENA.y + Math.random() * ARENA.height,
      r: 1.2 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 10,
      vy: -6 - Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.4 ? "124, 232, 255" : "195, 165, 255",
    };
  }

  for (let i = 0; i < 38; i++) {
    state.particles.push(createParticle(true));
  }
  for (let i = 0; i < 28; i++) {
    state.motes.push(createMote());
  }

  // Lightweight Web Audio API synthesizer for crystalline sound effects.
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration = 0.14, type = "sine", volume = 0.06, slideTo = null) {
    try {
      ensureAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
      }
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors when autoplay is blocked.
    }
  }

  function playWinChord() {
    playTone(523.25, 0.35, "triangle", 0.06);
    setTimeout(() => playTone(659.25, 0.35, "triangle", 0.06), 110);
    setTimeout(() => playTone(783.99, 0.55, "triangle", 0.07), 220);
  }

  function triggerGust() {
    if (state.paused || state.levelComplete || state.levelFailed) return;
    state.windSpeed = Math.min(state.windSpeed + 2.8, 22);
    state.pulseFlash = 1;
    playTone(210, 0.28, "sine", 0.05, 420);
    statusText.textContent = "Gust captured! Rotor resonance spiking.";
  }

  function togglePause() {
    state.paused = !state.paused;
    btnPause.textContent = state.paused ? "Resume (P)" : "Pause (P)";
    statusText.textContent = state.paused
      ? "Paused — press P or click Resume to continue."
      : "Running — click the anemometer or press Space to pulse the wind.";
  }

  function getCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
    };
  }

  function selectTower(index) {
    state.selectedTowerIndex = (index + towers.length) % towers.length;
    const t = towers[state.selectedTowerIndex];
    const deg = Math.round((t.pitchAngle * 180) / Math.PI);
    playTone(620 + state.selectedTowerIndex * 70, 0.09, "sine", 0.04);
    statusText.textContent = `Selected ${t.id} (Angle: ${deg > 0 ? "+" : ""}${deg}°) — use A/D or Arrow keys to adjust.`;
  }

  // Input listeners.
  btnGust.addEventListener("click", triggerGust);
  btnPause.addEventListener("click", togglePause);
  btnRestart.addEventListener("click", () => resetLevel());

  canvas.addEventListener("click", (event) => {
    const pos = getCanvasCoords(event);
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      const dx = pos.x - t.x;
      const dy = pos.y - t.hubY;
      if (Math.hypot(dx, dy) <= t.armLength + 24) {
        selectTower(i);
        return;
      }
    }
    triggerGust();
  });

  function loadLevel(level) {
    state.level = level;
    state.paused = false;
    btnPause.textContent = "Pause (P)";
    keys.clear();
    towers = createLevelTowers(level);
    shards = createLevelShards(level);
    state.elapsed = 0;
    state.windSpeed = state.baseWind;
    state.avgWindSpeed = state.baseWind;
    state.quartz = 0;
    state.resonance = 0;
    state.pulseFlash = 0;
    state.chuteA = 0;
    state.chuteB = 0;
    state.chuteARate = 0;
    state.chuteBRate = 0;
    state.chuteAShare = 0.5;
    state.chuteBShare = 0.5;
    state.balanceTimer = 0;
    state.levelComplete = false;
    state.levelFailed = false;
    state.hasAdjusted = false;
    state.timeRemaining = level === 2 ? 150 : 120;
    state.selectedTowerIndex = 0;
    statusText.textContent = `Level ${level} ready — select a rotor and balance the wind!`;
  }

  function resetLevel() {
    loadLevel(state.level);
  }

  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      triggerGust();
    } else if (event.key.toLowerCase() === "p") {
      togglePause();
    } else if (event.key.toLowerCase() === "r") {
      resetLevel();
    } else if (event.key.toLowerCase() === "n" && state.level === 1 && state.levelComplete) {
      loadLevel(2);
    } else if (event.key.toLowerCase() === "l" && state.level1Cleared) {
      loadLevel(state.level === 1 ? 2 : 1);
    } else if (event.key === "1" || event.key === "2" || event.key === "3" || event.key === "4") {
      const idx = Number(event.key) - 1;
      if (idx < towers.length) selectTower(idx);
    } else if (event.code === "Tab") {
      event.preventDefault();
      selectTower(state.selectedTowerIndex + 1);
    } else if (
      event.code === "ArrowLeft" ||
      event.code === "ArrowRight" ||
      event.key.toLowerCase() === "a" ||
      event.key.toLowerCase() === "d"
    ) {
      event.preventDefault();
      keys.add(event.code);
    }
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  // Update simulation.
  function update(dt) {
    if (state.paused || state.levelComplete || state.levelFailed) return;

    state.elapsed += dt;

    if (!state.levelComplete && !state.levelFailed) {
      state.timeRemaining = Math.max(0, state.timeRemaining - dt);
      if (state.timeRemaining <= 0) {
        state.levelFailed = true;
        playTone(300, 0.45, "sawtooth", 0.05, 110);
        statusText.textContent = `Time expired on Level ${state.level}! Press R to retry.`;
      }
    }

    // Gentle ambient wind oscillation + decay back toward base wind.
    const targetWind =
      state.baseWind +
      Math.sin(state.elapsed * 0.55) * 0.9 +
      Math.cos(state.elapsed * 0.23) * 0.4;
    state.windSpeed += (targetWind - state.windSpeed) * Math.min(dt * 0.9, 1);

    // Adjust selected tower's target rotor angle with A/D or Left/Right arrow keys.
    const selected = towers[state.selectedTowerIndex];
    const turnSpeed = 1.9; // rad/s
    let turnDir = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) turnDir -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) turnDir += 1;
    if (turnDir !== 0) {
      state.hasAdjusted = true;
      selected.targetPitchAngle = Math.max(
        -1.05,
        Math.min(1.05, selected.targetPitchAngle + turnDir * turnSpeed * dt)
      );
      const deg = Math.round((selected.targetPitchAngle * 180) / Math.PI);
      statusText.textContent = `Adjusting ${selected.id} angle: ${deg > 0 ? "+" : ""}${deg}° (A/D or ←/→)`;
    }

    // Wind resource simulation: ambient flow enters T-1 and cascades through T-2 -> T-3.
    let totalOmega = 0;
    let totalTowerWind = 0;
    let chuteARate = 0;
    let chuteBRate = 0;
    let upstreamOutflow = state.windSpeed;

    for (let i = 0; i < towers.length; i++) {
      const tower = towers[i];
      // Smoothly ease current pitchAngle toward targetPitchAngle.
      tower.pitchAngle += (tower.targetPitchAngle - tower.pitchAngle) * Math.min(dt * 12, 1);

      const alignment = 0.65 + 0.35 * Math.cos(tower.pitchAngle);
      // Local inflow blends ambient wind with the angle-modulated outflow of the upstream tower.
      const ambientShare = i === 0 ? state.windSpeed : state.windSpeed * 0.42 + upstreamOutflow * 0.58;
      const targetLocalWind = ambientShare * tower.windFactor;
      tower.windSpeed += (targetLocalWind - tower.windSpeed) * Math.min(dt * 2.5, 1);

      // Rotor angle controls how much wind is forwarded downstream (positive angle boosts forward transfer).
      const forwardTransfer = Math.max(0.35, Math.min(1.25, 0.8 + tower.pitchAngle * 0.42));
      const harvestedWind = tower.windSpeed * alignment;
      tower.outflowSpeed = Math.max(0.4, (tower.windSpeed - harvestedWind * 0.18) * forwardTransfer);
      tower.transferRatio = forwardTransfer;
      upstreamOutflow = tower.outflowSpeed;

      const targetOmega = harvestedWind * 0.48;
      tower.angularVelocity += (targetOmega - tower.angularVelocity) * Math.min(dt * 3, 1);
      tower.rotorAngle += tower.angularVelocity * dt;
      totalOmega += tower.angularVelocity;
      totalTowerWind += tower.windSpeed;

      // Pitch angle strongly steers resource output between the left (A) and right (B) chutes.
      const rightBias = Math.max(0.08, Math.min(0.92, 0.5 + tower.pitchAngle * 0.42));
      chuteBRate += tower.angularVelocity * 0.38 * rightBias;
      chuteARate += tower.angularVelocity * 0.38 * (1 - rightBias);
    }
    state.avgWindSpeed = totalTowerWind / towers.length;

    // Update throughput shares between the two competing chutes.
    state.chuteARate = chuteARate;
    state.chuteBRate = chuteBRate;
    const totalRate = chuteARate + chuteBRate;
    if (totalRate > 0.001) {
      state.chuteAShare = chuteARate / totalRate;
      state.chuteBShare = chuteBRate / totalRate;
    }

    // Check main objective with friendly, forgiving tolerances.
    const towerTol = state.level === 2 ? 0.9 : 1.2;
    const minShare = state.level === 2 ? 0.3 : 0.25;
    const maxShare = state.level === 2 ? 0.7 : 0.75;
    state.balanceGoal = state.level === 2 ? 2.0 : 1.5;

    const allTowersBalanced = towers.every((t) => Math.abs(t.windSpeed - t.targetWind) <= towerTol);
    const chutesBalanced = state.chuteAShare >= minShare && state.chuteAShare <= maxShare;
    const allBalanced = state.hasAdjusted && allTowersBalanced && chutesBalanced;
    if (allBalanced) {
      state.balanceTimer = Math.min(state.balanceGoal, state.balanceTimer + dt);
      if (state.balanceTimer >= state.balanceGoal && !state.levelComplete) {
        state.levelComplete = true;
        if (state.level === 1) state.level1Cleared = true;
        playWinChord();
        statusText.textContent = `Level ${state.level} Complete! All towers and chutes are balanced.`;
      }
    } else if (!state.levelComplete) {
      state.balanceTimer = Math.max(0, state.balanceTimer - dt * 1.2);
    }

    // Basic resource accumulation routed to the two competing chutes.
    state.quartz += totalOmega * 0.38 * dt;
    state.resonance += Math.max(0, state.windSpeed - 2.5) * 0.18 * dt;
    state.chuteA += chuteARate * dt;
    state.chuteB += chuteBRate * dt;

    // Decay gust flash.
    state.pulseFlash = Math.max(0, state.pulseFlash - dt * 2.5);

    // Update resonant crystal shard hazards (Level 2 only) & check collisions with towers.
    for (const shard of shards) {
      shard.x = shard.baseX + Math.sin(state.elapsed * shard.speed + shard.phase) * shard.ampX;
      shard.y = shard.baseY + Math.cos(state.elapsed * shard.speed * 1.4 + shard.phase) * shard.ampY;
      shard.rot += dt * 2.2;
      shard.hitCooldown = Math.max(0, shard.hitCooldown - dt);

      if (shard.hitCooldown <= 0) {
        for (const tower of towers) {
          const dist = Math.hypot(shard.x - tower.x, shard.y - tower.hubY);
          if (dist < shard.radius + tower.armLength * 0.55) {
            shard.hitCooldown = 1.5;
            tower.windSpeed = Math.max(0.8, tower.windSpeed - 0.6);
            tower.hitFlash = 1;
            playTone(440, 0.18, "triangle", 0.06, 180);
            statusText.textContent = `Resonant shard nudged ${tower.id}! Gently rebalance.`;
            break;
          }
        }
      }
    }

    for (const tower of towers) {
      if (tower.hitFlash > 0) tower.hitFlash = Math.max(0, tower.hitFlash - dt * 2.5);
    }

    // Update wind streak particles clipped within the arena.
    for (const p of state.particles) {
      p.x += (40 + state.windSpeed * 38) * p.speedFactor * dt;
      if (p.x - p.length > ARENA.x + ARENA.width) {
        Object.assign(p, createParticle(false));
      }
    }

    // Update floating bioluminescent motes.
    for (const m of state.motes) {
      m.x += (m.vx + state.windSpeed * 2.2) * dt;
      m.y += m.vy * dt;
      if (m.y < ARENA.y + 8) {
        m.y = ARENA.y + ARENA.height - 10;
        m.x = ARENA.x + Math.random() * ARENA.width;
      }
      if (m.x > ARENA.x + ARENA.width - 8) m.x = ARENA.x + 8;
      if (m.x < ARENA.x + 8) m.x = ARENA.x + ARENA.width - 8;
    }
  }

  function roundedRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawOuterGeodeShell() {
    // Deep rocky outer shell.
    const bgGrad = ctx.createRadialGradient(
      center.x,
      center.y - 30,
      40,
      center.x,
      center.y,
      580
    );
    bgGrad.addColorStop(0, "#1d2a42");
    bgGrad.addColorStop(0.55, "#111726");
    bgGrad.addColorStop(1, "#07090f");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Banded agate contour rings around the outer shell.
    ctx.save();
    const bands = [
      { pad: 44, color: "rgba(96, 72, 138, 0.20)", width: 14 },
      { pad: 28, color: "rgba(56, 86, 128, 0.28)", width: 10 },
      { pad: 14, color: "rgba(124, 232, 255, 0.14)", width: 4 },
    ];
    for (const band of bands) {
      roundedRectPath(
        ARENA.x - band.pad,
        ARENA.y - band.pad * 0.72,
        ARENA.width + band.pad * 2,
        ARENA.height + band.pad * 1.44,
        ARENA.radius + band.pad * 0.6
      );
      ctx.strokeStyle = band.color;
      ctx.lineWidth = band.width;
      ctx.stroke();
    }
    ctx.restore();

    // Jagged upper & lower basalt ridges outside the playable arena.
    ctx.save();
    ctx.fillStyle = "#0b0f18";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (const pt of upperRidge) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(LOGICAL_WIDTH, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#090c14";
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    for (const pt of lowerRidge) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawArenaInterior() {
    ctx.save();
    roundedRectPath(ARENA.x, ARENA.y, ARENA.width, ARENA.height, ARENA.radius);
    ctx.clip();

    // Cavern hollow interior gradient.
    const innerGrad = ctx.createRadialGradient(
      center.x,
      center.y - 40,
      30,
      center.x,
      center.y,
      460
    );
    innerGrad.addColorStop(0, "#1c304a");
    innerGrad.addColorStop(0.55, "#101a2c");
    innerGrad.addColorStop(1, "#090e19");
    ctx.fillStyle = innerGrad;
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);

    // Subtle rock strata lines across the cavern back wall.
    ctx.strokeStyle = "rgba(148, 178, 224, 0.05)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const yBase = ARENA.y + 70 + i * 62;
      ctx.beginPath();
      ctx.moveTo(ARENA.x, yBase);
      ctx.bezierCurveTo(
        ARENA.x + ARENA.width * 0.3,
        yBase - 18 + (i % 2) * 14,
        ARENA.x + ARENA.width * 0.7,
        yBase + 16 - (i % 2) * 10,
        ARENA.x + ARENA.width,
        yBase - 6
      );
      ctx.stroke();
    }

    // Atmospheric volumetric light shafts from the upper hollow.
    const shaftPulse = 0.06 + Math.sin(state.elapsed * 0.7) * 0.015;
    const shafts = [
      { x1: center.x - 180, x2: center.x - 60, w: 120, color: `rgba(124, 232, 255, ${shaftPulse})` },
      { x1: center.x + 20, x2: center.x + 150, w: 140, color: `rgba(183, 148, 246, ${shaftPulse * 0.9})` },
    ];
    for (const s of shafts) {
      const sg = ctx.createLinearGradient(s.x1, ARENA.y, s.x2, ARENA.y + ARENA.height);
      sg.addColorStop(0, s.color);
      sg.addColorStop(1, "rgba(10, 14, 24, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(s.x1, ARENA.y);
      ctx.lineTo(s.x1 + s.w, ARENA.y);
      ctx.lineTo(s.x2 + s.w * 1.15, ARENA.y + ARENA.height);
      ctx.lineTo(s.x2 - s.w * 0.2, ARENA.y + ARENA.height);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle stone floor deck at the bottom of the arena.
    const floorY = ARENA.y + ARENA.height - 48;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, ARENA.y + ARENA.height);
    floorGrad.addColorStop(0, "rgba(25, 38, 58, 0.75)");
    floorGrad.addColorStop(1, "rgba(12, 18, 28, 0.95)");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(ARENA.x, floorY, ARENA.width, 48);

    // Horizon line on the stone floor.
    ctx.strokeStyle = "rgba(124, 232, 255, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ARENA.x, floorY);
    ctx.lineTo(ARENA.x + ARENA.width, floorY);
    ctx.stroke();

    // Subtle measurement rings behind the anemometer.
    ctx.strokeStyle = "rgba(124, 232, 255, 0.08)";
    ctx.lineWidth = 1;
    for (const r of [90, 145, 200]) {
      ctx.beginPath();
      ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Wind streaks & floating motes inside the arena.
    drawWindParticles();
    drawMotes();

    ctx.restore();
  }

  function getCrystalPalette(hue) {
    if (hue === "violet") {
      return {
        glow: "rgba(183, 148, 246, 0.26)",
        body: "rgba(142, 102, 224, 0.62)",
        light: "rgba(218, 198, 255, 0.78)",
        edge: "#d7c2ff",
      };
    }
    if (hue === "amber") {
      return {
        glow: "rgba(246, 193, 119, 0.22)",
        body: "rgba(214, 152, 76, 0.56)",
        light: "rgba(255, 226, 176, 0.75)",
        edge: "#f8d49c",
      };
    }
    return {
      glow: "rgba(124, 232, 255, 0.26)",
      body: "rgba(74, 192, 230, 0.60)",
      light: "rgba(196, 247, 255, 0.80)",
      edge: "#9ff2ff",
    };
  }

  function drawCrystalShard(shard, palette, hang) {
    ctx.save();
    ctx.translate(shard.ox, 0);
    ctx.rotate(shard.tilt);
    if (hang) ctx.scale(1, -1);

    const w = shard.width;
    const h = shard.height;

    // Main crystal silhouette.
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, 0);
    ctx.lineTo(-w * 0.42, -h * 0.72);
    ctx.lineTo(0, -h);
    ctx.lineTo(w * 0.46, -h * 0.68);
    ctx.lineTo(w * 0.55, 0);
    ctx.closePath();
    ctx.fillStyle = palette.body;
    ctx.fill();

    // Lit inner facet.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-w * 0.42, -h * 0.72);
    ctx.lineTo(0, -h);
    ctx.lineTo(w * 0.08, -h * 0.52);
    ctx.closePath();
    ctx.fillStyle = palette.light;
    ctx.fill();

    // Crisp facet edge highlight.
    ctx.strokeStyle = palette.edge;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, 0);
    ctx.lineTo(-w * 0.42, -h * 0.72);
    ctx.lineTo(0, -h);
    ctx.lineTo(w * 0.46, -h * 0.68);
    ctx.lineTo(w * 0.55, 0);
    ctx.stroke();

    ctx.restore();
  }

  function drawCrystalFormations() {
    for (const cluster of crystalClusters) {
      const palette = getCrystalPalette(cluster.hue);
      const pulse = 0.85 + Math.sin(state.elapsed * 1.6 + cluster.shards[0].phase) * 0.15;

      ctx.save();
      ctx.translate(cluster.x, cluster.y);

      // Soft ambient crystal glow.
      const glowRadius = 56 * cluster.scale * pulse;
      const g = ctx.createRadialGradient(0, cluster.hang ? 16 : -16, 4, 0, cluster.hang ? 16 : -16, glowRadius);
      g.addColorStop(0, palette.glow);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, cluster.hang ? 16 : -16, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      for (const shard of cluster.shards) {
        drawCrystalShard(shard, palette, cluster.hang);
      }

      ctx.restore();
    }
  }

  function drawArenaBoundary() {
    ctx.save();

    // Faceted rock chunks framing the playable boundary.
    for (const r of rimRocks) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.fillStyle = "#192235";
      ctx.strokeStyle = "#2d3f5e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r.rx, -r.ry * 0.2);
      ctx.lineTo(-r.rx * 0.45, -r.ry);
      ctx.lineTo(r.rx * 0.55, -r.ry * 0.85);
      ctx.lineTo(r.rx, r.ry * 0.15);
      ctx.lineTo(r.rx * 0.4, r.ry);
      ctx.lineTo(-r.rx * 0.6, r.ry * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Crisp outer rim line and soft inner glow marking the playable arena.
    roundedRectPath(ARENA.x, ARENA.y, ARENA.width, ARENA.height, ARENA.radius);
    ctx.strokeStyle = "rgba(124, 232, 255, 0.42)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    roundedRectPath(ARENA.x + 4, ARENA.y + 4, ARENA.width - 8, ARENA.height - 8, ARENA.radius - 3);
    ctx.strokeStyle = "rgba(183, 148, 246, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Corner crystalline anchor pips.
    const corners = [
      [ARENA.x + 14, ARENA.y + 14],
      [ARENA.x + ARENA.width - 14, ARENA.y + 14],
      [ARENA.x + 14, ARENA.y + ARENA.height - 14],
      [ARENA.x + ARENA.width - 14, ARENA.y + ARENA.height - 14],
    ];
    for (const [cx, cy] of corners) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#7ce8ff";
      ctx.shadowColor = "rgba(124, 232, 255, 0.8)";
      ctx.shadowBlur = 10;
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawWindParticles() {
    ctx.save();
    ctx.lineCap = "round";
    for (const p of state.particles) {
      ctx.strokeStyle = `rgba(124, 232, 255, ${p.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.length, p.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMotes() {
    ctx.save();
    for (const m of state.motes) {
      const alpha = 0.25 + Math.sin(state.elapsed * 2.1 + m.phase) * 0.18;
      ctx.fillStyle = `rgba(${m.color}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWindLinks() {
    ctx.save();
    for (let i = 0; i < towers.length; i++) {
      const from = towers[i];
      const targets = from.linksTo || [];
      for (const targetIdx of targets) {
        const to = towers[targetIdx];
        if (!to) continue;
        const strength = Math.max(0.2, Math.min(1, (from.transferRatio ?? 0.8) / 1.25));

        ctx.strokeStyle = `rgba(124, 232, 255, ${0.18 + strength * 0.48})`;
        ctx.lineWidth = 1.5 + strength * 2.5;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -state.elapsed * (30 + from.outflowSpeed * 12);

        const midX = (from.x + to.x) / 2;
        const midY = (from.hubY + to.hubY) / 2 - 22;
        ctx.beginPath();
        ctx.moveTo(from.x, from.hubY);
        ctx.quadraticCurveTo(midX, midY, to.x, to.hubY);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // Animated feed conduits from each tower down to both competing output chutes.
    for (const tower of towers) {
      const rightBias = Math.max(0.08, Math.min(0.92, 0.5 + tower.pitchAngle * 0.42));
      const leftBias = 1 - rightBias;

      // Left chute feed (Resonance Core).
      const chuteA = chutes[0];
      ctx.strokeStyle = `rgba(124, 232, 255, ${0.12 + leftBias * 0.45})`;
      ctx.lineWidth = 1 + leftBias * 2.2;
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -state.elapsed * (22 + state.chuteARate * 26);
      ctx.beginPath();
      ctx.moveTo(tower.x, tower.hubY + 12);
      ctx.quadraticCurveTo((tower.x + chuteA.x) / 2, floorY - 38, chuteA.x, chuteA.y - chuteA.height - 6);
      ctx.stroke();

      // Right chute feed (Forge Vault).
      const chuteB = chutes[1];
      ctx.strokeStyle = `rgba(246, 193, 119, ${0.12 + rightBias * 0.45})`;
      ctx.lineWidth = 1 + rightBias * 2.2;
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -state.elapsed * (22 + state.chuteBRate * 26);
      ctx.beginPath();
      ctx.moveTo(tower.x, tower.hubY + 12);
      ctx.quadraticCurveTo((tower.x + chuteB.x) / 2, floorY - 38, chuteB.x, chuteB.y - chuteB.height - 6);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawResonantShards() {
    if (shards.length === 0) return;
    for (const shard of shards) {
      ctx.save();
      ctx.translate(shard.x, shard.y);

      // Pulsing danger glow.
      const pulse = 0.75 + Math.sin(state.elapsed * 5 + shard.phase) * 0.25;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, shard.radius * 2.2 * pulse);
      g.addColorStop(0, "rgba(244, 114, 182, 0.55)");
      g.addColorStop(1, "rgba(244, 114, 182, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, shard.radius * 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating faceted crystal diamond sprite.
      ctx.rotate(shard.rot);
      ctx.fillStyle = "rgba(236, 72, 153, 0.78)";
      ctx.strokeStyle = "#fbcfe8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -shard.radius * 1.25);
      ctx.lineTo(shard.radius * 0.72, 0);
      ctx.lineTo(0, shard.radius * 1.25);
      ctx.lineTo(-shard.radius * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner bright facet.
      ctx.fillStyle = "rgba(255, 241, 242, 0.8)";
      ctx.beginPath();
      ctx.moveTo(0, -shard.radius * 0.75);
      ctx.lineTo(shard.radius * 0.35, 0);
      ctx.lineTo(0, shard.radius * 0.2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  function drawTowers() {
    for (let idx = 0; idx < towers.length; idx++) {
      const tower = towers[idx];
      const isSelected = idx === state.selectedTowerIndex;
      const palette = getCrystalPalette(tower.hue);
      const mastHeight = floorY - tower.hubY;

      ctx.save();
      ctx.translate(tower.x, tower.hubY);

      // Protractor arc & angle readout shown on every tower (highlighted when selected).
      const arcRadius = tower.armLength + 16;
      const deg = Math.round((tower.pitchAngle * 180) / Math.PI);
      ctx.save();
      ctx.strokeStyle = isSelected ? "rgba(124, 232, 255, 0.5)" : "rgba(142, 163, 190, 0.2)";
      ctx.lineWidth = isSelected ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, arcRadius, Math.PI / 2 - 1.05, Math.PI / 2 + 1.05);
      ctx.stroke();

      // Current angle marker dot along the protractor arc.
      const markerAngle = Math.PI / 2 + tower.pitchAngle;
      ctx.fillStyle = isSelected ? "#f6c177" : palette.edge;
      ctx.beginPath();
      ctx.arc(
        Math.cos(markerAngle) * arcRadius,
        Math.sin(markerAngle) * arcRadius,
        isSelected ? 4 : 2.8,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Compact degree label above each rotor.
      ctx.fillStyle = isSelected ? "#e6eef8" : "rgba(190, 210, 235, 0.7)";
      ctx.font = isSelected
        ? "600 10px 'Segoe UI', system-ui, sans-serif"
        : "500 9px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${deg > 0 ? "+" : ""}${deg}°`, 0, -arcRadius - 6);
      ctx.restore();

      // Subtle selection reticle & directional angle indicator for the active tower.
      if (isSelected) {
        const ringRadius = arcRadius + Math.sin(state.elapsed * 4) * 2;
        ctx.save();
        ctx.strokeStyle = "rgba(124, 232, 255, 0.72)";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Vane / pitch angle arrow pointing downward toward the target chute bias.
        ctx.save();
        ctx.rotate(tower.pitchAngle);
        ctx.strokeStyle = "#f6c177";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, tower.armLength + 2);
        ctx.lineTo(0, tower.armLength + 20);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-5, tower.armLength + 14);
        ctx.lineTo(0, tower.armLength + 21);
        ctx.lineTo(5, tower.armLength + 14);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }

      // Subtle floor glow beneath the tower base.
      const floorGlow = ctx.createRadialGradient(0, mastHeight + 4, 6, 0, mastHeight + 4, 62);
      floorGlow.addColorStop(0, palette.glow);
      floorGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(0, mastHeight + 4, 62, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pulse aura when a gust is triggered or a shard hits this tower.
      if (tower.hitFlash > 0) {
        ctx.strokeStyle = `rgba(244, 114, 182, ${tower.hitFlash * 0.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, tower.armLength + 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (state.pulseFlash > 0) {
        const auraRadius = tower.armLength + (1 - state.pulseFlash) * 44;
        ctx.strokeStyle = `rgba(124, 232, 255, ${state.pulseFlash * 0.42})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Tower mast & cross-bracing.
      ctx.strokeStyle = "#486187";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, mastHeight);
      ctx.stroke();

      ctx.strokeStyle = "rgba(138, 165, 204, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, mastHeight - 8);
      ctx.lineTo(0, 18);
      ctx.lineTo(12, mastHeight - 8);
      ctx.stroke();

      // Faceted stone/steel pedestal base.
      ctx.fillStyle = "#1c2a40";
      ctx.strokeStyle = "#52719e";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-28, mastHeight + 8);
      ctx.lineTo(28, mastHeight + 8);
      ctx.lineTo(16, mastHeight - 10);
      ctx.lineTo(-16, mastHeight - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tower ID label, status badge, wind-speed gauge with target marker, and current/target readout.
      const towerTol = state.level === 2 ? 0.9 : 1.2;
      const diff = tower.windSpeed - tower.targetWind;
      let statusLabel = "BALANCED";
      let statusColor = "#34d399";
      if (diff < -towerTol) {
        statusLabel = "LOW";
        statusColor = "#60a5fa";
      } else if (diff > towerTol) {
        statusLabel = "HIGH";
        statusColor = "#f87171";
      }

      ctx.fillStyle = "rgba(230, 238, 248, 0.92)";
      ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${tower.id}  •  `, -18, mastHeight + 20);
      ctx.fillStyle = statusColor;
      ctx.fillText(statusLabel, 24, mastHeight + 20);

      const gaugeW = 112;
      const gaugeH = 8;
      const gaugeX = -gaugeW / 2;
      const gaugeY = mastHeight + 25;
      const maxGauge = 10;
      const fillRatio = Math.max(0.03, Math.min(1, tower.windSpeed / maxGauge));
      const targetRatio = Math.max(0.05, Math.min(0.95, tower.targetWind / maxGauge));

      // Gauge track.
      ctx.fillStyle = "rgba(10, 15, 24, 0.88)";
      ctx.strokeStyle = "rgba(142, 163, 190, 0.4)";
      ctx.lineWidth = 1;
      ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);
      ctx.strokeRect(gaugeX, gaugeY, gaugeW, gaugeH);

      // Gauge fill colored by supply status.
      ctx.fillStyle = statusColor;
      ctx.fillRect(gaugeX + 1, gaugeY + 1, (gaugeW - 2) * fillRatio, gaugeH - 2);

      // Target wind-speed tick mark.
      const tickX = gaugeX + gaugeW * targetRatio;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tickX, gaugeY - 2);
      ctx.lineTo(tickX, gaugeY + gaugeH + 2);
      ctx.stroke();

      // Current / target numerical readout.
      ctx.fillStyle = "rgba(230, 238, 248, 0.9)";
      ctx.font = "600 9.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        `${tower.windSpeed.toFixed(1)} / ${tower.targetWind.toFixed(1)} m/s`,
        0,
        gaugeY + 19
      );

      // Rotating quartz-facet cup rotor.
      ctx.save();
      ctx.rotate(tower.rotorAngle);
      for (let i = 0; i < tower.cupCount; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / tower.cupCount);

        // Rotor arm strut.
        ctx.strokeStyle = "#b8cce6";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tower.armLength, 0);
        ctx.stroke();

        // Faceted quartz anemometer cup.
        ctx.translate(tower.armLength, 0);
        ctx.fillStyle = palette.body;
        ctx.strokeStyle = palette.edge;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(-7, -11);
        ctx.lineTo(10, -4);
        ctx.lineTo(6, 11);
        ctx.lineTo(-9, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Lit inner facet with rotation-based specular shimmer.
        const shimmer = 0.25 + 0.55 * Math.max(0, Math.sin(tower.rotorAngle + (i * Math.PI * 2) / tower.cupCount));
        ctx.save();
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = palette.light;
        ctx.beginPath();
        ctx.moveTo(-2, -6);
        ctx.lineTo(7, -2);
        ctx.lineTo(1, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.restore();
      }
      ctx.restore();

      // Center crystal hub.
      const hubGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 14);
      hubGrad.addColorStop(0, "#f2fdff");
      hubGrad.addColorStop(0.55, palette.edge);
      hubGrad.addColorStop(1, "#3f3278");
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.edge;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawChutes() {
    for (const chute of chutes) {
      const left = chute.x - chute.width / 2;
      const top = chute.y - chute.height;
      const isA = chute.id === "A";
      const count = Math.floor(isA ? state.chuteA : state.chuteB);
      const share = isA ? state.chuteAShare : state.chuteBShare;
      const pct = Math.round(share * 100);

      const minShare = state.level === 2 ? 0.3 : 0.25;
      const maxShare = state.level === 2 ? 0.7 : 0.75;
      let statusTextShort = "BALANCED";
      let statusColor = "#34d399";
      if (share < minShare) {
        statusTextShort = "LOW";
        statusColor = "#60a5fa";
      } else if (share > maxShare) {
        statusTextShort = "HIGH";
        statusColor = "#f87171";
      }

      ctx.save();

      // Soft upward glow radiating from the chute opening.
      const glow = ctx.createRadialGradient(chute.x, chute.y - 6, 8, chute.x, chute.y - 6, 76);
      glow.addColorStop(0, chute.glow);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(chute.x, chute.y - 8, 76, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trapezoid hopper/chute body.
      ctx.fillStyle = chute.bg;
      ctx.strokeStyle = statusColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left - 12, top - 6);
      ctx.lineTo(left + chute.width + 12, top - 6);
      ctx.lineTo(left + chute.width - 10, chute.y + 8);
      ctx.lineTo(left + 10, chute.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Live throughput share bar across the top of the chute.
      const barW = chute.width - 16;
      const barX = chute.x - barW / 2;
      const barY = top;
      ctx.fillStyle = "rgba(8, 12, 20, 0.85)";
      ctx.fillRect(barX, barY, barW, 5);
      ctx.fillStyle = statusColor;
      ctx.fillRect(barX, barY, barW * Math.max(0.02, Math.min(1, share)), 5);

      // Chute destination label, share %, status, and total intake counter.
      ctx.fillStyle = chute.color;
      ctx.font = "700 9.5px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(chute.label, chute.x, top + 18);

      ctx.fillStyle = "#e6eef8";
      ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
      const rateVal = isA ? state.chuteARate : state.chuteBRate;
      ctx.fillText(`${count}  •  ${rateVal.toFixed(1)}/s  •  ${pct}% `, chute.x - 16, top + 32);
      ctx.fillStyle = statusColor;
      ctx.fillText(statusTextShort, chute.x + 42, top + 32);

      ctx.restore();
    }
  }

  function drawCanvasOverlay() {
    ctx.save();
    ctx.fillStyle = "rgba(230, 238, 248, 0.78)";
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      "LEVEL 1: 2-NODE SYSTEM  •  CLICK OR 1-2 / TAB TO SELECT  •  A/D OR ←/→ ANGLE  •  SPACE GUST",
      center.x,
      ARENA.y - 16
    );

    if (!state.levelComplete && state.balanceTimer <= 0.05) {
      // Introductory Level 1 instruction strip.
      const cardW = 540;
      const cardH = 42;
      const cardX = center.x - cardW / 2;
      const cardY = ARENA.y + 14;
      ctx.fillStyle = "rgba(10, 15, 24, 0.72)";
      ctx.strokeStyle = "rgba(124, 232, 255, 0.28)";
      ctx.lineWidth = 1;
      roundedRectPath(cardX, cardY, cardW, cardH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#7ce8ff";
      ctx.font = "700 10.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        state.level === 1
          ? "LEVEL 1  •  BALANCE THE TWO-NODE ANEMOMETER"
          : "LEVEL 2  •  ADVANCED 4-NODE GEODE HOLLOW",
        center.x,
        cardY + 16
      );

      ctx.fillStyle = "rgba(230, 238, 248, 0.85)";
      ctx.font = "500 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        state.level === 1
          ? "1. Click a rotor (1/2/Tab)   2. Tilt with A/D or ←/→   3. Press L for Level 2"
          : "1. Select NODE 1–4 (or Tab)   2. Tune cross-linked flow   3. Balance all gauges & chutes",
        center.x,
        cardY + 32
      );
    }

    if (state.levelFailed) {
      ctx.fillStyle = "rgba(20, 8, 12, 0.78)";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      const cw = 370;
      const ch = 166;
      const cx = center.x - cw / 2;
      const cy = center.y - ch / 2;
      ctx.fillStyle = "#261218";
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 2.5;
      roundedRectPath(cx, cy, cw, ch, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f87171";
      ctx.font = "700 22px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText("TIME EXPIRED", center.x, cy + 44);
      ctx.fillStyle = "#fee2e2";
      ctx.font = "500 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`Level ${state.level} balance objective was not completed in time.`, center.x, cy + 74);
      ctx.fillStyle = "rgba(230, 238, 248, 0.9)";
      ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`Progress: ${Math.round((state.balanceTimer / state.balanceGoal) * 100)}%   •   Quartz: ${Math.floor(state.quartz)}`, center.x, cy + 106);
      ctx.fillStyle = "#7ce8ff";
      ctx.fillText("Press R to Retry", center.x, cy + 140);
    } else if (state.levelComplete) {
      // Level Complete overlay screen.
      ctx.fillStyle = "rgba(8, 12, 20, 0.72)";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      const cw = 390;
      const ch = 196;
      const cx = center.x - cw / 2;
      const cy = center.y - ch / 2;
      ctx.fillStyle = "#10212b";
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2.5;
      roundedRectPath(cx, cy, cw, ch, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#34d399";
      ctx.font = "700 22px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`LEVEL ${state.level} COMPLETE`, center.x, cy + 44);

      ctx.fillStyle = "#d1fae5";
      ctx.font = "500 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText("All tower gauges equalized & output chutes balanced!", center.x, cy + 70);

      ctx.fillStyle = "rgba(230, 238, 248, 0.9)";
      ctx.font = "600 11.5px 'Segoe UI', system-ui, sans-serif";
      const pctA = Math.round(state.chuteAShare * 100);
      const pctB = Math.round(state.chuteBShare * 100);
      ctx.fillText(
        `${towers.length} Nodes Balanced   •   Avg Wind: ${(state.avgWindSpeed ?? state.windSpeed).toFixed(1)} m/s`,
        center.x,
        cy + 106
      );
      ctx.fillText(
        `Chute Split:  ${pctA}% Core  /  ${pctB}% Forge`,
        center.x,
        cy + 128
      );
      ctx.fillText(
        `Time: ${state.elapsed.toFixed(1)}s   •   Quartz Collected: ${Math.floor(state.quartz)}`,
        center.x,
        cy + 150
      );

      ctx.fillStyle = "#7ce8ff";
      ctx.font = "600 11.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        state.level === 1 ? "Press N for Level 2   •   R to Replay" : "Press R to Replay   •   L for Level 1",
        center.x,
        cy + 178
      );
    } else {
      // Compact objective progress checklist in the top-left of the arena.
      const towerTol = state.level === 2 ? 0.9 : 1.2;
      const minShare = state.level === 2 ? 0.3 : 0.25;
      const maxShare = state.level === 2 ? 0.7 : 0.75;
      const towersOk = towers.every((t) => Math.abs(t.windSpeed - t.targetWind) <= towerTol);
      const chutesOk = state.chuteAShare >= minShare && state.chuteAShare <= maxShare;
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(10, 15, 24, 0.72)";
      ctx.strokeStyle = "rgba(142, 163, 190, 0.25)";
      ctx.lineWidth = 1;
      roundedRectPath(ARENA.x + 14, ARENA.y + 66, 196, 44, 7);
      ctx.fill();
      ctx.stroke();

      ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = towersOk ? "#34d399" : "#94a3b8";
      ctx.fillText(
        `${towersOk ? "✓" : "○"} Gauges (±${towerTol.toFixed(2)} m/s)`,
        ARENA.x + 24,
        ARENA.y + 84
      );
      ctx.fillStyle = chutesOk ? "#34d399" : "#94a3b8";
      ctx.fillText(
        `${chutesOk ? "✓" : "○"} Chutes (${Math.round(minShare * 100)}–${Math.round(maxShare * 100)}%)`,
        ARENA.x + 24,
        ARENA.y + 100
      );
      ctx.textAlign = "center";

      // Compact top-right level/time/balance status badge.
      const isBalancedNow = towersOk && chutesOk;
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(10, 15, 24, 0.72)";
      ctx.strokeStyle = "rgba(142, 163, 190, 0.25)";
      ctx.lineWidth = 1;
      roundedRectPath(ARENA.x + ARENA.width - 178, ARENA.y + 66, 164, 44, 7);
      ctx.fill();
      ctx.stroke();

      ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = state.timeRemaining < 15 ? "#f87171" : "#7ce8ff";
      ctx.fillText(
        `LVL ${state.level}  •  ${Math.ceil(state.timeRemaining)}s LEFT`,
        ARENA.x + ARENA.width - 24,
        ARENA.y + 84
      );
      ctx.fillStyle = isBalancedNow ? "#34d399" : "#f6c177";
      ctx.fillText(
        `${isBalancedNow ? "BALANCED" : "UNBALANCED"}  •  ${Math.round((state.balanceTimer / state.balanceGoal) * 100)}%`,
        ARENA.x + ARENA.width - 24,
        ARENA.y + 100
      );
      ctx.textAlign = "center";

      if (state.balanceTimer > 0.05) {
        const pct = Math.min(1, state.balanceTimer / state.balanceGoal);
        const bw = 200;
        const bx = center.x - bw / 2;
        const by = ARENA.y + 20;
        ctx.fillStyle = "rgba(10, 15, 24, 0.85)";
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 1.2;
        ctx.fillRect(bx, by, bw, 10);
        ctx.strokeRect(bx, by, bw, 10);
        ctx.fillStyle = "#34d399";
        ctx.fillRect(bx + 1, by + 1, (bw - 2) * pct, 8);
        ctx.fillStyle = "#d1fae5";
        ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText("LOCKING BALANCE...", center.x, by + 23);
      }
    }

    if (state.paused) {
      ctx.fillStyle = "rgba(8, 11, 18, 0.58)";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.fillStyle = "#e6eef8";
      ctx.font = "700 28px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText("PAUSED", center.x, center.y - 8);
      ctx.font = "400 14px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#8ea3be";
      ctx.fillText("Press P to resume", center.x, center.y + 20);
    }
    ctx.restore();
  }

  function updateHud() {
    const shownWind = state.avgWindSpeed ?? state.windSpeed;
    hudWind.textContent = `${shownWind.toFixed(1)} m/s`;
    hudQuartz.textContent = `${Math.floor(state.quartz)}`;
    hudResonance.textContent = `${state.resonance.toFixed(1)}`;
  }

  // Main game loop with delta-time clamping and FPS tracking.
  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsTimer = 0;

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    update(dt);
    drawOuterGeodeShell();
    drawArenaInterior();
    drawCrystalFormations();
    drawArenaBoundary();
    drawWindLinks();
    drawTowers();
    drawResonantShards();
    drawChutes();
    drawCanvasOverlay();
    updateHud();

    fpsFrames += 1;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      const fps = Math.round(fpsFrames / fpsTimer);
      fpsCounter.textContent = `${fps} FPS`;
      fpsFrames = 0;
      fpsTimer = 0;
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
