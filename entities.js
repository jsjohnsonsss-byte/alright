(() => {
  'use strict';

  /* ---------- Конфигурация модуля ---------- */
  const CONFIG = {
    bulletSpeed: 640,
    bulletRadius: 4,
    bulletCooldown: 0.4,
    bulletLife: 3,
    bulletScore: 5,
    particleLife: 0.6,
    particleCount: 16,
    particleSpeed: 220,
    maxParticles: 260,
    bonusRadius: 15,
    bonusSpeed: 90,
    bonusChance: 0.05,
    bonusMinInterval: 8,
    bonusMaxInterval: 15
  };

  /* ---------- Утилиты ---------- */
  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  /* ---------- Хранилище сущностей ---------- */
  function createStore() {
    return {
      bullets: [],
      particles: [],
      bonuses: [],
      bulletTimer: 0,
      bonusTimer: rand(CONFIG.bonusMinInterval, CONFIG.bonusMaxInterval)
    };
  }

  function reset(store) {
    if (!store) return;

    store.bullets.length = 0;
    store.particles.length = 0;
    store.bonuses.length = 0;
    store.bulletTimer = 0;
    store.bonusTimer = rand(CONFIG.bonusMinInterval, CONFIG.bonusMaxInterval);
  }

  /* ---------- Снаряды ---------- */
  function fireBullet(store, x, y) {
    store.bullets.push({
      x: x,
      y: y,
      r: CONFIG.bulletRadius,
      life: CONFIG.bulletLife
    });
  }

  function updateFire(store, dt, player) {
    if (!store || !player) return;

    store.bulletTimer -= dt;

    if (store.bulletTimer <= 0) {
      store.bulletTimer = CONFIG.bulletCooldown;
      fireBullet(store, player.x, player.y - player.radius * 1.25);
    }
  }

  function updateBullets(store, dt) {
    if (!store) return;

    for (let i = store.bullets.length - 1; i >= 0; i--) {
      const b = store.bullets[i];
      b.y -= CONFIG.bulletSpeed * dt;
      b.life -= dt;

      if (b.y + b.r < -10 || b.life <= 0) {
        store.bullets.splice(i, 1);
      }
    }
  }

  /* ---------- Частицы ---------- */
  function spawnParticles(store, x, y, count, color) {
    if (!store) return;

    const total = count || CONFIG.particleCount;

    for (let i = 0; i < total; i++) {
      if (store.particles.length >= CONFIG.maxParticles) break;

      const angle = rand(0, Math.PI * 2);
      const speed = rand(CONFIG.particleSpeed * 0.25, CONFIG.particleSpeed);
      const life = rand(CONFIG.particleLife * 0.6, CONFIG.particleLife);

      store.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: rand(1.2, 3.4),
        life: life,
        maxLife: life,
        color: color || '#ffb347'
      });
    }
  }

  function updateParticles(store, dt) {
    if (!store) return;

    for (let i = store.particles.length - 1; i >= 0; i--) {
      const p = store.particles[i];
      p.life -= dt;

      if (p.life <= 0) {
        store.particles.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const drag = 1 - Math.min(1, dt * 2.2);
      p.vx *= drag;
      p.vy *= drag;
    }
  }

  /* ---------- Бонусы ---------- */
  function spawnBonus(store, width) {
    if (!store) return;

    const r = CONFIG.bonusRadius;
    const minX = r + 8;
    const maxX = Math.max(minX, width - r - 8);

    store.bonuses.push({
      x: rand(minX, maxX),
      y: -r - 10,
      r: r,
      speed: CONFIG.bonusSpeed,
      phase: rand(0, Math.PI * 2)
    });
  }

  /* Шанс спавна бонуса вместо метеорита (по умолчанию 5%) */
  function spawnBonusChance(store, width) {
    if (!store) return false;
    if (store.bonuses.length >= 2) return false;
    if (Math.random() >= CONFIG.bonusChance) return false;

    spawnBonus(store, width);
    return true;
  }

  function updateBonuses(store, dt, width, height) {
    if (!store) return;

    for (let i = store.bonuses.length - 1; i >= 0; i--) {
      const b = store.bonuses[i];
      b.y += b.speed * dt;
      b.phase += dt * 3;

      if (b.y - b.r > height + 20) {
        store.bonuses.splice(i, 1);
      }
    }
  }

  /* ---------- Столкновения ---------- */
  function collideBullets(store, meteors) {
    if (!store || !meteors) return 0;

    let destroyed = 0;

    for (let i = store.bullets.length - 1; i >= 0; i--) {
      const b = store.bullets[i];

      for (let j = meteors.length - 1; j >= 0; j--) {
        const m = meteors[j];
        const dx = m.x - b.x;
        const dy = m.y - b.y;
        const rr = m.r * 0.9 + b.r;

        if (dx * dx + dy * dy <= rr * rr) {
          spawnParticles(store, m.x, m.y, CONFIG.particleCount, '#ffb347');
          spawnParticles(store, b.x, b.y, 6, '#7fe3ff');

          meteors.splice(j, 1);
          store.bullets.splice(i, 1);
          destroyed++;
          break;
        }
      }
    }

    return destroyed * CONFIG.bulletScore;
  }

  function collectBonuses(store, player) {
    if (!store || !player) return 0;

    let picked = 0;

    for (let i = store.bonuses.length - 1; i >= 0; i--) {
      const b = store.bonuses[i];
      const dx = b.x - player.x;
      const dy = b.y - player.y;
      const rr = b.r + player.radius;

      if (dx * dx + dy * dy <= rr * rr) {
        spawnParticles(store, b.x, b.y, 18, '#5ad1ff');
        store.bonuses.splice(i, 1);
        picked++;
      }
    }

    return picked;
  }

  /* ---------- Отрисовка ---------- */
  function drawBullets(ctx, store) {
    if (!ctx || !store) return;

    for (let i = 0; i < store.bullets.length; i++) {
      const b = store.bullets[i];

      ctx.save();
      ctx.shadowColor = 'rgba(120, 230, 255, 0.95)';
      ctx.shadowBlur = 14;

      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * 0.75, b.r * 2.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#bff4ff';
      ctx.fill();

      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * 0.35, b.r * 1.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.restore();
    }
  }

  function drawParticles(ctx, store) {
    if (!ctx || !store) return;

    for (let i = 0; i < store.particles.length; i++) {
      const p = store.particles[i];
      const t = Math.max(0, p.life / p.maxLife);

      ctx.globalAlpha = t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.4 + t * 0.6), 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  function drawBonuses(ctx, store) {
    if (!ctx || !store) return;

    for (let i = 0; i < store.bonuses.length; i++) {
      const b = store.bonuses[i];
      const pulse = 0.75 + Math.sin(b.phase) * 0.25;

      ctx.save();
      ctx.shadowColor = 'rgba(80, 190, 255, 0.9)';
      ctx.shadowBlur = 22;

      const grad = ctx.createRadialGradient(
        b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.15,
        b.x, b.y, b.r * 1.15
      );
      grad.addColorStop(0, '#d8f6ff');
      grad.addColorStop(0.45, '#4fc3ff');
      grad.addColorStop(1, '#0b4a8a');

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 1.35 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(140, 225, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawShield(ctx, player, time) {
    if (!ctx || !player) return;

    const r = player.radius * 1.9;
    const pulse = 0.65 + Math.sin((time || 0) * 6) * 0.2;

    ctx.save();
    ctx.translate(player.x, player.y);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(110, 215, 255, ' + pulse.toFixed(3) + ')';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(90, 200, 255, 0.9)';
    ctx.shadowBlur = 18;
    ctx.stroke();

    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(90, 200, 255, 0.12)';
    ctx.fill();

    ctx.restore();
  }

  /* ---------- Экспорт ---------- */
  window.SpaceEntities = {
    CONFIG: CONFIG,
    createStore: createStore,
    reset: reset,
    updateFire: updateFire,
    updateBullets: updateBullets,
    spawnParticles: spawnParticles,
    updateParticles: updateParticles,
    spawnBonus: spawnBonus,
    spawnBonusChance: spawnBonusChance,
    updateBonuses: updateBonuses,
    collideBullets: collideBullets,
    collectBonuses: collectBonuses,
    drawBullets: drawBullets,
    drawParticles: drawParticles,
    drawBonuses: drawBonuses,
    drawShield: drawShield
  };
})();
