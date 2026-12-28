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

  // Logical canvas resolution (scaled crisply with devicePixelRatio).
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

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
    paused: false,
    elapsed: 0,
    windSpeed: 3.2, // m/s
    baseWind: 3.2,
    quartz: 0,
    resonance: 0,
    rotorAngle: 0,
    angularVelocity: 0.8,
    pulseFlash: 0,
    particles: [],
  };

  const center = {
    x: LOGICAL_WIDTH / 2,
    y: LOGICAL_HEIGHT / 2 + 12,
  };

  function createParticle(randomX = false) {
    return {
      x: randomX ? Math.random() * LOGICAL_WIDTH : -20,
      y: 40 + Math.random() * (LOGICAL_HEIGHT - 80),
      length: 14 + Math.random() * 28,
      speedFactor: 0.7 + Math.random() * 0.8,
      alpha: 0.14 + Math.random() * 0.28,
    };
  }

  for (let i = 0; i < 42; i++) {
    state.particles.push(createParticle(true));
  }

  function triggerGust() {
    if (state.paused) return;
    state.windSpeed = Math.min(state.windSpeed + 2.8, 22);
    state.pulseFlash = 1;
    statusText.textContent = "Gust captured! Rotor resonance spiking.";
  }

  function togglePause() {
    state.paused = !state.paused;
    btnPause.textContent = state.paused ? "Resume (P)" : "Pause (P)";
    statusText.textContent = state.paused
      ? "Paused — press P or click Resume to continue."
      : "Running — click the anemometer or press Space to pulse the wind.";
  }

  // Input listeners.
  btnGust.addEventListener("click", triggerGust);
  btnPause.addEventListener("click", togglePause);
  canvas.addEventListener("click", triggerGust);

  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      triggerGust();
    } else if (event.key.toLowerCase() === "p") {
      togglePause();
    }
  });

  // Update simulation.
  function update(dt) {
    if (state.paused) return;

    state.elapsed += dt;

    // Gentle ambient wind oscillation + decay back toward base wind.
    const targetWind =
      state.baseWind +
      Math.sin(state.elapsed * 0.55) * 0.9 +
      Math.cos(state.elapsed * 0.23) * 0.4;
    state.windSpeed += (targetWind - state.windSpeed) * Math.min(dt * 0.9, 1);

    // Rotor spin follows wind speed smoothly.
    const targetOmega = state.windSpeed * 0.42;
    state.angularVelocity += (targetOmega - state.angularVelocity) * Math.min(dt * 3, 1);
    state.rotorAngle += state.angularVelocity * dt;

    // Basic resource accumulation.
    state.quartz += state.angularVelocity * 0.9 * dt;
    state.resonance += Math.max(0, state.windSpeed - 2.5) * 0.18 * dt;

    // Decay gust flash.
    state.pulseFlash = Math.max(0, state.pulseFlash - dt * 2.5);

    // Update wind streak particles.
    for (const p of state.particles) {
      p.x += (40 + state.windSpeed * 38) * p.speedFactor * dt;
      if (p.x - p.length > LOGICAL_WIDTH) {
        Object.assign(p, createParticle(false));
      }
    }
  }

  // Render background cavern & subtle radial glow.
  function drawBackground() {
    const grad = ctx.createRadialGradient(
      center.x,
      center.y,
      30,
      center.x,
      center.y,
      460
    );
    grad.addColorStop(0, "#16243a");
    grad.addColorStop(0.55, "#0d1421");
    grad.addColorStop(1, "#080b12");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle measurement rings.
    ctx.save();
    ctx.strokeStyle = "rgba(124, 232, 255, 0.08)";
    ctx.lineWidth = 1;
    for (const r of [90, 150, 210]) {
      ctx.beginPath();
      ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
      ctx.stroke();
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

  function drawAnemometer() {
    ctx.save();
    ctx.translate(center.x, center.y);

    // Pulse aura when a gust is triggered.
    if (state.pulseFlash > 0) {
      const auraRadius = 90 + (1 - state.pulseFlash) * 75;
      ctx.strokeStyle = `rgba(124, 232, 255, ${state.pulseFlash * 0.45})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mounting pedestal.
    ctx.strokeStyle = "#334766";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 155);
    ctx.stroke();

    ctx.fillStyle = "#1a2639";
    ctx.strokeStyle = "#3c5478";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-42, 168);
    ctx.lineTo(42, 168);
    ctx.lineTo(24, 148);
    ctx.lineTo(-24, 148);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rotating quartz-facet arms.
    ctx.rotate(state.rotorAngle);
    const armCount = 4;
    const armLength = 104;

    for (let i = 0; i < armCount; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / armCount);

      // Arm strut.
      ctx.strokeStyle = "#7a93b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(armLength, 0);
      ctx.stroke();

      // Quartz facet cup at the end of the arm.
      ctx.translate(armLength, 0);
      ctx.fillStyle = "rgba(124, 232, 255, 0.28)";
      ctx.strokeStyle = "#8ef0ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10, -18);
      ctx.lineTo(18, -6);
      ctx.lineTo(10, 18);
      ctx.lineTo(-14, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner facet highlight.
      ctx.fillStyle = "rgba(183, 148, 246, 0.32)";
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(12, -3);
      ctx.lineTo(2, 10);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    // Center crystal hub.
    const hubGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 22);
    hubGrad.addColorStop(0, "#e6faff");
    hubGrad.addColorStop(0.5, "#7ce8ff");
    hubGrad.addColorStop(1, "#4c3b8a");
    ctx.fillStyle = hubGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#c4f4ff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  function drawCanvasOverlay() {
    ctx.save();
    ctx.fillStyle = "rgba(230, 238, 248, 0.85)";
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("QUARTZ-FACET ANEMOMETER  •  CLICK OR PRESS SPACE FOR A GUST", center.x, 34);

    if (state.paused) {
      ctx.fillStyle = "rgba(8, 11, 18, 0.55)";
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
    hudWind.textContent = `${state.windSpeed.toFixed(1)} m/s`;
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
    drawBackground();
    drawWindParticles();
    drawAnemometer();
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
