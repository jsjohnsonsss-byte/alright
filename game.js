(() => {
  'use strict';

  /* ---------- Состояния игры ---------- */
  const STATE = {
    MENU: 'menu',
    PLAYING: 'playing',
    GAME_OVER: 'gameover'
  };

  /* ---------- Конфигурация ---------- */
  const CONFIG = {
    playerRadius: 16,
    playerSpeed: 560,
    playerBottomOffset: 46,
    meteorMinRadius: 14,
    meteorMaxRadius: 34,
    meteorMinSpeed: 120,
    meteorMaxSpeed: 250,
    meteorSpawnMin: 0.42,
    meteorSpawnMax: 0.9,
    scorePerSecond: 10,
    starCount: 90
  };

  /* ---------- Состояние модуля ---------- */
  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;

  let state = STATE.MENU;
  let score = 0;
  let elapsed = 0;
  let lastTime = 0;
  let rafId = 0;
  let spawnTimer = 0;

  let player = null;
  let meteors = [];
  let stars = [];

  let entities = null;
  let store = null;
  let entitiesLoading = false;

  const keys = { left: false, right: false };
  let pointerActive = false;
  let pointerX = 0;

  let scoreEl = null;
  let overlayEl = null;
  let overlayTitle = null;
  let overlayText = null;
  let overlayScore = null;
  let finalScore = null;
  let restartBtn = null;

  /* ---------- Утилиты ---------- */
  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  /* ---------- Связка с entities.js ---------- */
  function getEntities() {
    if (typeof window !== 'undefined' && window.SpaceEntities) {
      return window.SpaceEntities;
    }
    return null;
  }

  function attachEntities() {
    const mod = getEntities();
    if (!mod) return false;

    entities = mod;

    if (!store) {
      store = mod.createStore();
    }

    return true;
  }

  function ensureEntities() {
    if (attachEntities()) return true;
    if (entitiesLoading) return false;

    entitiesLoading = true;

    try {
      const script = document.createElement('script');
      script.src = 'entities.js';
      script.async = false;
      script.onload = function () {
        entitiesLoading = false;
        attachEntities();
      };
      script.onerror = function () {
        entitiesLoading = false;
      };
      document.head.appendChild(script);
    } catch (err) {
      entitiesLoading = false;
    }

    return false;
  }

  /* ---------- Размеры canvas ---------- */
  function resize() {
    if (!canvas) return;

    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    width = canvas.clientWidth || window.innerWidth || 360;
    height = canvas.clientHeight || window.innerHeight || 640;

    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));

    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (player) {
      player.y = height - player.radius - CONFIG.playerBottomOffset;
      const minX = player.radius + 6;
      const maxX = Math.max(minX, width - player.radius - 6);
      if (player.x < minX) player.x = minX;
      if (player.x > maxX) player.x = maxX;
    }
  }

  /* ---------- Звёздный фон ---------- */
  function createStars() {
    stars = [];

    for (let i = 0; i < CONFIG.starCount; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        r: rand(0.6, 1.9),
        speed: rand(0.02, 0.12),
        alpha: rand(0.25, 0.9)
      });
    }
  }

  function updateStars(dt) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y += s.speed * dt;

      if (s.y > 1) {
        s.y = 0;
        s.x = Math.random();
      }
    }
  }

  function drawStars() {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];

      ctx.globalAlpha = s.alpha;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fillStyle = '#cfe9ff';
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  /* ---------- HUD и оверлей ---------- */
  function updateScore() {
    if (scoreEl) {
      scoreEl.textContent = String(Math.floor(score));
    }
  }

  function showOverlay(title, text, finalScoreValue, buttonLabel) {
    if (!overlayEl) return;

    if (overlayTitle) overlayTitle.textContent = title;
    if (overlayText) overlayText.textContent = text;

    if (overlayScore) {
      if (typeof finalScoreValue === 'number') {
        overlayScore.classList.remove('hidden');
        if (finalScore) finalScore.textContent = String(finalScoreValue);
      } else {
        overlayScore.classList.add('hidden');
      }
    }

    if (restartBtn && buttonLabel) {
      restartBtn.textContent = buttonLabel;
    }

    overlayEl.classList.remove('hidden');
  }

  function hideOverlay() {
    if (overlayEl) {
      overlayEl.classList.add('hidden');
    }
  }

  /* ---------- Сброс и старт ---------- */
  function resetGame() {
    score = 0;
    elapsed = 0;
    spawnTimer = 0.6;
    meteors = [];

    player = {
      x: width / 2,
      y: height - CONFIG.playerRadius - CONFIG.playerBottomOffset,
      radius: CONFIG.playerRadius,
      vx: 0,
      shield: false
    };

    keys.left = false;
    keys.right = false;
    pointerActive = false;

    if (entities && store) {
      entities.reset(store);
    }

    updateScore();
  }

  function startGame() {
    ensureEntities();
    resetGame();
    state = STATE.PLAYING;
    hideOverlay();
  }

  function gameOver() {
    state = STATE.GAME_OVER;
    pointerActive = false;
    keys.left = false;
    keys.right = false;

    if (entities && store && player) {
      entities.spawnParticles(store, player.x, player.y, 30, '#7fe3ff');
    }

    showOverlay(
      'Игра окончена',
      'Нажми «Играть снова», чтобы попробовать ещё раз.',
      Math.floor(score),
      'Играть снова'
    );
  }

  /* ---------- Метеориты ---------- */
  function makeMeteorShape() {
    const points = 9;
    const shape = [];

    for (let i = 0; i < points; i++) {
      shape.push(rand(0.78, 1.12));
    }

    return shape;
  }

  function spawnMeteor() {
    if (entities && store && entities.spawnBonusChance(store, width)) {
      return;
    }

    const r = rand(CONFIG.meteorMinRadius, CONFIG.meteorMaxRadius);
    const minX = r + 8;
    const maxX = Math.max(minX, width - r - 8);
    const speedBoost = 1 + Math.min(1.2, elapsed / 90);

    meteors.push({
      x: rand(minX, maxX),
      y: -r - 10,
      r: r,
      speed: rand(CONFIG.meteorMinSpeed, CONFIG.meteorMaxSpeed) * speedBoost,
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-2.2, 2.2),
      shape: makeMeteorShape()
    });
  }

  function updateSpawner(dt) {
    spawnTimer -= dt;

    if (spawnTimer <= 0) {
      spawnTimer = rand(CONFIG.meteorSpawnMin, CONFIG.meteorSpawnMax);
      spawnMeteor();
    }
  }

  function updateMeteors(dt) {
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];

      m.y += m.speed * dt;
      m.rot += m.rotSpeed * dt;

      if (m.y - m.r > height + 30) {
        meteors.splice(i, 1);
      }
    }
  }

  function drawMeteor(m) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.rot);

    const n = m.shape.length;

    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = m.r * m.shape[i];
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;

      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();

    const grad = ctx.createRadialGradient(
      -m.r * 0.3, -m.r * 0.35, m.r * 0.15,
      0, 0, m.r * 1.1
    );
    grad.addColorStop(0, '#9aa7bd');
    grad.addColorStop(0.5, '#5c6a82');
    grad.addColorStop(1, '#2a3345');

    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(180, 205, 235, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(20, 26, 38, 0.45)';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(
        Math.cos(a) * m.r * 0.42,
        Math.sin(a) * m.r * 0.42,
        m.r * 0.18,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.restore();
  }

  /* ---------- Корабль ---------- */
  function updatePlayer(dt) {
    if (!player) return;

    const step = CONFIG.playerSpeed * dt;

    if (pointerActive) {
      const diff = pointerX - player.x;

      if (Math.abs(diff) <= step) {
        player.x = pointerX;
      } else {
        player.x += Math.sign(diff) * step;
      }
    } else {
      let dir = 0;

      if (keys.left) dir -= 1;
      if (keys.right) dir += 1;

      player.x += dir * step;
    }

    const minX = player.radius + 6;
    const maxX = Math.max(minX, width - player.radius - 6);

    if (player.x < minX) player.x = minX;
    if (player.x > maxX) player.x = maxX;

    player.y = height - player.radius - CONFIG.playerBottomOffset;
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    const flame = 0.7 + Math.sin(elapsed * 22) * 0.3;

    ctx.beginPath();
    ctx.moveTo(-player.radius * 0.42, player.radius * 0.75);
    ctx.lineTo(0, player.radius * (1.5 + flame * 0.7));
    ctx.lineTo(player.radius * 0.42, player.radius * 0.75);
    ctx.closePath();

    ctx.fillStyle = 'rgba(120, 220, 255, 0.75)';
    ctx.shadowColor = 'rgba(90, 200, 255, 0.9)';
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.moveTo(0, -player.radius * 1.35);
    ctx.lineTo(player.radius * 0.95, player.radius * 0.85);
    ctx.lineTo(0, player.radius * 0.45);
    ctx.lineTo(-player.radius * 0.95, player.radius * 0.85);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -player.radius, 0, player.radius);
    grad.addColorStop(0, '#eaf9ff');
    grad.addColorStop(0.5, '#7fe3ff');
    grad.addColorStop(1, '#2b8fd6');

    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(230, 250, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -player.radius * 0.25, player.radius * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 30, 55, 0.85)';
    ctx.fill();

    ctx.restore();
  }

  /* ---------- Интеграция с entities.js ---------- */
  function updateEntities(dt) {
    if (!entities) {
      ensureEntities();
      return;
    }

    if (!store) {
      store = entities.createStore();
    }

    if (!player) return;

    if (state === STATE.PLAYING) {
      entities.updateFire(store, dt, player);
    }

    entities.updateBullets(store, dt);
    entities.updateParticles(store, dt);
    entities.updateBonuses(store, dt, width, height);

    if (state === STATE.PLAYING) {
      const gained = entities.collideBullets(store, meteors);

      if (gained > 0) {
        score += gained;
        updateScore();
      }

      const picked = entities.collectBonuses(store, player);

      if (picked > 0) {
        player.shield = true;
      }
    }
  }

  function drawEntities() {
    if (!entities || !store || !ctx) return;

    entities.drawBonuses(ctx, store);
    entities.drawBullets(ctx, store);
    entities.drawParticles(ctx, store);
  }

  /* ---------- Столкновения корабля ---------- */
  function checkCollisions() {
    if (!player) return;

    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      const dx = m.x - player.x;
      const dy = m.y - player.y;
      const rr = m.r * 0.85 + player.radius * 0.85;

      if (dx * dx + dy * dy <= rr * rr) {
        if (player.shield) {
          player.shield = false;

          if (entities && store) {
            entities.spawnParticles(store, m.x, m.y, 22, '#5ad1ff');
          }

          meteors.splice(i, 1);
          continue;
        }

        gameOver();
        return;
      }
    }
  }

  /* ---------- Игровой цикл ---------- */
  function update(dt) {
    updateStars(dt);

    if (state === STATE.PLAYING) {
      elapsed += dt;
      score += CONFIG.scorePerSecond * dt;
      updateScore();

      updatePlayer(dt);
      updateMeteors(dt);
      updateSpawner(dt);
      updateEntities(dt);
      checkCollisions();
    } else {
      updateEntities(dt);
    }
  }

  function draw() {
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#05060f');
    bg.addColorStop(0.55, '#070b1a');
    bg.addColorStop(1, '#0a1024');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    drawStars();

    for (let i = 0; i < meteors.length; i++) {
      drawMeteor(meteors[i]);
    }

    drawEntities();

    if (player) {
      drawPlayer();

      if (player.shield && entities && store) {
        entities.drawShield(ctx, player, elapsed);
      }
    }
  }

  function loop(timestamp) {
    rafId = requestAnimationFrame(loop);

    if (!lastTime) {
      lastTime = timestamp;
    }

    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;

    update(dt);
    draw();
  }

  /* ---------- Ввод ---------- */
  function pointerToCanvasX(clientX) {
    if (!canvas) return 0;

    const rect = canvas.getBoundingClientRect();
    return clientX - rect.left;
  }

  function onPointerDown(e) {
    if (state !== STATE.PLAYING) return;

    pointerActive = true;
    pointerX = pointerToCanvasX(e.clientX);

    if (canvas && canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        /* игнорируем */
      }
    }

    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!pointerActive) return;

    pointerX = pointerToCanvasX(e.clientX);
    e.preventDefault();
  }

  function onPointerUp(e) {
    pointerActive = false;

    if (canvas && canvas.releasePointerCapture) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch (err) {
        /* игнорируем */
      }
    }
  }

  function isLeftKey(key) {
    return key === 'ArrowLeft' || key === 'a' || key === 'A' || key === 'ф' || key === 'Ф';
  }

  function isRightKey(key) {
    return key === 'ArrowRight' || key === 'd' || key === 'D' || key === 'в' || key === 'В';
  }

  function bindEvents() {
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);

    window.addEventListener('keydown', function (e) {
      const key = e.key;

      if (isLeftKey(key)) {
        keys.left = true;
        e.preventDefault();
      } else if (isRightKey(key)) {
        keys.right = true;
        e.preventDefault();
      } else if (key === ' ' || key === 'Enter' || key === 'Spacebar') {
        e.preventDefault();

        if (state !== STATE.PLAYING) {
          startGame();
        }
      }
    });

    window.addEventListener('keyup', function (e) {
      const key = e.key;

      if (isLeftKey(key)) {
        keys.left = false;
      } else if (isRightKey(key)) {
        keys.right = false;
      }
    });

    window.addEventListener('blur', function () {
      keys.left = false;
      keys.right = false;
      pointerActive = false;
    });

    if (canvas) {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('pointerleave', onPointerUp);
    }

    if (restartBtn) {
      restartBtn.addEventListener('click', function (e) {
        e.preventDefault();
        startGame();
      });
    }

    if (overlayEl) {
      overlayEl.addEventListener('pointerdown', function (e) {
        if (e.target === overlayEl && state !== STATE.PLAYING) {
          startGame();
        }
      });
    }
  }

  /* ---------- Инициализация ---------- */
  function init() {
    canvas = document.getElementById('game');
    if (!canvas) return;

    ctx = canvas.getContext('2d');

    scoreEl = document.getElementById('score');
    overlayEl = document.getElementById('overlay');
    overlayTitle = document.getElementById('overlay-title');
    overlayText = document.getElementById('overlay-text');
    overlayScore = document.getElementById('overlay-score');
    finalScore = document.getElementById('final-score');
    restartBtn = document.getElementById('restart');

    createStars();
    resize();

    ensureEntities();

    if (entities && !store) {
      store = entities.createStore();
    }

    resetGame();
    state = STATE.MENU;

    showOverlay(
      'Космический уклонист',
      'Уклоняйся от метеоритов: веди палец по экрану или жми стрелки ← →',
      null,
      'Начать игру'
    );

    bindEvents();

    lastTime = 0;

    if (rafId) {
      cancelAnimationFrame(rafId);
    }

    rafId = requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
