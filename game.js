(() => {
  'use strict';

  /* ---------- DOM ---------- */
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayText = document.getElementById('overlay-text');
  const overlayScore = document.getElementById('overlay-score');
  const finalScoreEl = document.getElementById('final-score');
  const restartBtn = document.getElementById('restart');

  /* ---------- Модуль сущностей (entities.js) ---------- */
  let ENT = window.SpaceEntities || null;
  let entities = ENT ? ENT.createStore() : null;
  let entitiesRequested = false;

  function attachEntities() {
    if (ENT) return true;
    if (!window.SpaceEntities) return false;

    ENT = window.SpaceEntities;
    entities = ENT.createStore();
    return true;
  }

  function ensureEntities() {
    if (attachEntities()) return true;
    if (entitiesRequested) return false;

    entitiesRequested = true;

    const script = document.createElement('script');
    script.src = 'entities.js';
    script.async = false;
    script.onload = function () {
      attachEntities();
    };
    script.onerror = function () {
      /* модуль недоступен — механики остаются отключёнными */
    };

    (document.head || document.documentElement).appendChild(script);
    return false;
  }

  /* ---------- Константы ---------- */
  const STATE = { READY: 'ready', PLAYING: 'playing', OVER: 'over' };

  const CONFIG = {
    playerRadius: 18,
    playerBottomOffset: 96,
    baseSpawnInterval: 0.95,
    minSpawnInterval: 0.3,
    spawnRamp: 0.012,
    baseMeteorSpeed: 150,
    speedRamp: 9,
    scoreRate: 12,
    maxMeteors: 40,
    keySpeed: 900,
    followRate: 22
  };

  /* ---------- Состояние ---------- */
  let width = 0;
  let height = 0;
  let dpr = 1;
  let bgGradient = null;

  const state = {
    phase: STATE.READY,
    score: 0,
    shownScore: 0,
    elapsed: 0,
    spawnTimer: 0,
    meteors: [],
    stars: [],
    lastTime: 0,
    rafId: 0
  };

  const player = {
    x: 0,
    y: 0,
    targetX: 0,
    radius: CONFIG.playerRadius,
    tilt: 0,
    shield: false
  };

  const input = {
    pointerActive: false,
    pointerX: 0,
    left: false,
    right: false
  };

  /* ---------- Утилиты ---------- */
  function clamp(value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  /* ---------- Размер и фон ---------- */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    bgGradient = ctx.createLinearGradient(0, 0, 0, height);
    bgGradient.addColorStop(0, '#070a1c');
    bgGradient.addColorStop(0.55, '#0a0f24');
    bgGradient.addColorStop(1, '#05060f');

    player.y = height - CONFIG.playerBottomOffset;
    player.radius = CONFIG.playerRadius;

    if (!player.x) {
      player.x = width / 2;
      player.targetX = width / 2;
    }

    player.x = clamp(player.x, player.radius, width - player.radius);
    player.targetX = clamp(player.targetX, player.radius, width - player.radius);

    createStars();
  }

  function createStars() {
    const count = Math.round((width * height) / 9000);
    const total = clamp(count, 40, 140);

    state.stars = [];
    for (let i = 0; i < total; i++) {
      state.stars.push({
        x: rand(0, width),
        y: rand(0, height),
        r: rand(0.5, 1.8),
        speed: rand(8, 42),
        alpha: rand(0.25, 0.9)
      });
    }
  }

  function updateStars(dt) {
    for (let i = 0; i < state.stars.length; i++) {
      const s = state.stars[i];
      s.y += s.speed * dt;
      if (s.y > height + 2) {
        s.y = -2;
        s.x = rand(0, width);
      }
    }
  }

  /* ---------- Игровой цикл ---------- */
  function loop(now) {
    state.rafId = requestAnimationFrame(loop);

    if (!state.lastTime) state.lastTime = now;

    let dt = (now - state.lastTime) / 1000;
    state.lastTime = now;

    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;

    update(dt);
    draw();
  }

  function update(dt) {
    updateStars(dt);

    if (state.phase !== STATE.PLAYING) return;

    state.elapsed += dt;
    state.score += dt * CONFIG.scoreRate;

    const shown = Math.floor(state.score);
    if (shown !== state.shownScore) {
      state.shownScore = shown;
      scoreEl.textContent = String(shown);
    }

    updatePlayer(dt);
    updateMeteors(dt);
    updateSpawner(dt);
    updateEntities(dt);
    checkCollisions();
  }

  function updatePlayer(dt) {
    if (input.left) player.targetX -= CONFIG.keySpeed * dt;
    if (input.right) player.targetX += CONFIG.keySpeed * dt;
    if (input.pointerActive) player.targetX = input.pointerX;

    player.targetX = clamp(player.targetX, player.radius, width - player.radius);

    const prevX = player.x;
    const k = Math.min(1, dt * CONFIG.followRate);
    player.x += (player.targetX - player.x) * k;
    player.x = clamp(player.x, player.radius, width - player.radius);

    const vx = (player.x - prevX) / Math.max(dt, 0.0001);
    const targetTilt = clamp(vx / 900, -0.5, 0.5);
    player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 12);
  }

  function updateMeteors(dt) {
    for (let i = state.meteors.length - 1; i >= 0; i--) {
      const m = state.meteors[i];
      m.y += m.speed * dt;
      m.rot += m.rotSpeed * dt;

      if (m.y - m.r > height + 20) {
        state.meteors.splice(i, 1);
      }
    }
  }

  function updateSpawner(dt) {
    state.spawnTimer -= dt;

    if (state.spawnTimer <= 0) {
      spawnMeteor();

      const interval = Math.max(
        CONFIG.minSpawnInterval,
        CONFIG.baseSpawnInterval - state.elapsed * CONFIG.spawnRamp
      );

      state.spawnTimer = interval * rand(0.75, 1.25);
    }
  }

  function spawnMeteor() {
    /* 5% шанс: вместо метеорита падает бонус «Энергетический щит» */
    if (ENT && entities && ENT.spawnBonusChance(entities, width)) {
      return;
    }

    if (state.meteors.length >= CONFIG.maxMeteors) return;

    const r = rand(12, 30);
    const speed = (CONFIG.baseMeteorSpeed + state.elapsed * CONFIG.speedRamp) * rand(0.85, 1.25);

    const shape = [];
    const points = 9;
    for (let i = 0; i < points; i++) {
      shape.push(rand(0.72, 1.12));
    }

    const minX = r;
    const maxX = Math.max(r, width - r);

    state.meteors.push({
      x: rand(minX, maxX),
      y: -r - 10,
      r: r,
      speed: speed,
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-2.2, 2.2),
      shape: shape
    });
  }

  /* ---------- Снаряды, частицы, бонусы ---------- */
  function updateEntities(dt) {
    if (!ENT && !ensureEntities()) return;
    if (!ENT || !entities) return;

    ENT.updateFire(entities, dt, player);
    ENT.updateBullets(entities, dt);
    ENT.updateParticles(entities, dt);
    ENT.updateBonuses(entities, dt, width, height);

    const gained = ENT.collideBullets(entities, state.meteors);
    if (gained > 0) {
      state.score += gained;
    }

    if (ENT.collectBonuses(entities, player) > 0) {
      player.shield = true;
    }
  }

  function checkCollisions() {
    const hitPad = 0.82;

    for (let i = 0; i < state.meteors.length; i++) {
      const m = state.meteors[i];
      const dx = m.x - player.x;
      const dy = m.y - player.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < m.r * hitPad + player.radius * 0.8) {
        if (player.shield) {
          player.shield = false;

          if (ENT && entities) {
            ENT.spawnParticles(entities, m.x, m.y, 22, '#5ad1ff');
          }

          state.meteors.splice(i, 1);
          return;
        }

        endGame();
        return;
      }
    }
  }

  /* ---------- Управление состоянием ---------- */
  function resetGame() {
    state.score = 0;
    state.shownScore = 0;
    state.elapsed = 0;
    state.spawnTimer = 0;
    state.meteors.length = 0;

    player.x = width / 2;
    player.targetX = width / 2;
    player.tilt = 0;
    player.shield = false;

    if (ENT && entities) {
      ENT.reset(entities);
    }

    scoreEl.textContent = '0';
  }

  function startGame() {
    resetGame();

    state.phase = STATE.PLAYING;
    overlayScore.classList.add('hidden');
    overlay.classList.add('hidden');
  }

  function endGame() {
    state.phase = STATE.OVER;

    finalScoreEl.textContent = String(Math.floor(state.score));
    overlayTitle.textContent = 'Столкновение!';
    overlayText.textContent = 'Метеорит задел корабль. Попробуй продержаться дольше.';
    overlayScore.classList.remove('hidden');
    restartBtn.textContent = 'Начать заново';
    overlay.classList.remove('hidden');
  }

  /* ---------- Отрисовка ---------- */
  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawBackground();
    drawStars();

    if (ENT && entities) {
      ENT.drawBonuses(ctx, entities);
      ENT.drawBullets(ctx, entities);
    }

    drawMeteors();

    if (ENT && entities) {
      ENT.drawParticles(ctx, entities);
    }

    drawPlayer();

    if (player.shield && ENT && entities) {
      ENT.drawShield(ctx, player, state.elapsed);
    }
  }

  function drawBackground() {
    if (bgGradient) {
      ctx.fillStyle = bgGradient;
    } else {
      ctx.fillStyle = '#05060f';
    }
    ctx.fillRect(0, 0, width, height);
  }

  function drawStars() {
    for (let i = 0; i < state.stars.length; i++) {
      const s = state.stars[i];
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + s.alpha.toFixed(3) + ')';
      ctx.fill();
    }
  }

  function drawMeteors() {
    for (let i = 0; i < state.meteors.length; i++) {
      const m = state.meteors[i];

      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rot);

      ctx.beginPath();
      const n = m.shape.length;
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2;
        const rr = m.r * m.shape[j];
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (j === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(
        -m.r * 0.3, -m.r * 0.3, m.r * 0.15,
        0, 0, m.r * 1.1
      );
      grad.addColorStop(0, '#b9a48f');
      grad.addColorStop(0.55, '#7a6552');
      grad.addColorStop(1, '#3a2f27');

      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 190, 120, 0.35)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(m.r * 0.25, -m.r * 0.2, m.r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(40, 30, 24, 0.55)';
      ctx.fill();

      ctx.restore();
    }
  }

  function drawPlayer() {
    const r = player.radius;

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.tilt);

    ctx.shadowColor = 'rgba(90, 200, 255, 0.9)';
    ctx.shadowBlur = 18;

    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.85, r * 0.9);
    ctx.lineTo(0, r * 0.5);
    ctx.lineTo(-r * 0.85, r * 0.9);
    ctx.closePath();
    ctx.fillStyle = '#7fe3ff';
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#0b2a44';
    ctx.fill();

    const flame = r * (0.6 + Math.random() * 0.35);
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, r * 0.85);
    ctx.lineTo(0, r * 0.85 + flame);
    ctx.lineTo(r * 0.35, r * 0.85);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
    ctx.fill();

    ctx.restore();
  }

  /* ---------- События ---------- */
  function setPointer(clientX) {
    const rect = canvas.getBoundingClientRect();
    input.pointerX = clamp(clientX - rect.left, player.radius, width - player.radius);
  }

  function onPointerDown(e) {
    input.pointerActive = true;
    setPointer(e.clientX);

    if (state.phase === STATE.READY) {
      startGame();
    }

    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        /* игнорируем: захват указателя не критичен */
      }
    }
  }

  function onPointerMove(e) {
    if (!input.pointerActive) return;
    setPointer(e.clientX);
  }

  function onPointerUp() {
    input.pointerActive = false;
  }

  function onKeyDown(e) {
    const key = e.key;

    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      input.left = true;
      e.preventDefault();
      return;
    }

    if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      input.right = true;
      e.preventDefault();
      return;
    }

    if (key === ' ' || key === 'Enter') {
      if (state.phase !== STATE.PLAYING) {
        startGame();
      }
      e.preventDefault();
    }
  }

  function onKeyUp(e) {
    const key = e.key;

    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      input.left = false;
    }

    if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      input.right = false;
    }
  }

  function bindEvents() {
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => {
      setTimeout(resize, 150);
    });
    window.addEventListener('load', resize);

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    restartBtn.addEventListener('click', (e) => {
      e.preventDefault();
      startGame();
    });

    overlay.addEventListener('pointerdown', (e) => {
      if (e.target === overlay) {
        startGame();
      }
    });
  }

  /* ---------- Запуск ---------- */
  function init() {
    resize();
    bindEvents();
    ensureEntities();
    resetGame();

    state.phase = STATE.READY;
    state.lastTime = 0;
    state.rafId = requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
