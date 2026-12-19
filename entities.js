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
    ctx.arc(0, 0 ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(120, 220, 255, ${0.35 + pulse * 0.35})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(180, 240, 255, ${0.18 + pulse * 0.22})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

  function drawPlayer(ctx, player, time) {
    if (!ctx || !player) return;

    ctx.save();
    ctx.translate(player.x, player.y);

    const flicker = 0.7 + Math.sin((time || 0) * 28) * 0.3;
    const glow = ctx.createRadialGradient(
      0, player.radius * 0.9, 2,
      0, player.radius * 0.9, player.radius * 1.6
    );
    glow.addColorStop(0, `rgba(120, 230, 255, ${0.55 * flicker})`);
    glow.addColorStop(1, 'rgba(120, 230, 255, 0)');

    ctx.beginPath();
    ctx.arc(0, player.radius * 0.9, player.radius * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -player.radius * 1.25);
    ctx.lineTo(player.radius * 0.85, player.radius * 0.75);
    ctx.lineTo(0, player.radius * 0.35);
    ctx.lineTo(-player.radius * 0.85, player.radius * 0.75);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(0, -player.radius, 0, player.radius);
    bodyGrad.addColorStop(0, '#e8fbff');
    bodyGrad.addColorStop(0.45, '#6fd6ff');
    bodyGrad.addColorStop(1, '#1a6fb0');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(200, 245, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -player.radius * 0.15, player.radius * 0.28, player.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 40, 70, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 235, 255, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    if (player.shield > 0) {
      drawShield(ctx, player, time);
    }
  }

  function drawEnemies(ctx, store, time) {
    if (!ctx || !store) return;

    for (let i = 0; i < store.enemies.length; i++) {
      const e = store.enemies[i];
      const t = time || 0;

      ctx.save();
      ctx.translate(e.x, e.y);

      const wobble = Math.sin(t * 3 + e.phase) * 0.08;
      ctx.rotate(wobble);

      ctx.shadowColor = 'rgba(255, 90, 120, 0.75)';
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.moveTo(0, e.r * 1.15);
      ctx.lineTo(e.r * 0.95, -e.r * 0.55);
      ctx.lineTo(e.r * 0.35, -e.r * 0.15);
      ctx.lineTo(0, -e.r * 0.95);
      ctx.lineTo(-e.r * 0.35, -e.r * 0.15);
      ctx.lineTo(-e.r * 0.95, -e.r * 0.55);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, -e.r, 0, e.r);
      grad.addColorStop(0, '#ffd0d8');
      grad.addColorStop(0.4, '#ff6b8a');
      grad.addColorStop(1, '#8a1030');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 200, 210, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 240, 245, 0.9)';
      ctx.fill();

      ctx.restore();
    }
  }

  function drawStars(ctx, store) {
    if (!ctx || !store) return;

    for (let i = 0; i < store.stars.length; i++) {
      const s = store.stars[i];
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }

    ctx.globalAlpha = 1;
  }

  function render(ctx, store, time) {
    if (!ctx || !store) return;

    const w = store.width;
    const h = store.height;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#020814');
    bg.addColorStop(0.55, '#041226');
    bg.addColorStop(1, '#01040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    drawStars(ctx, store);
    drawBonuses(ctx, store);
    drawEnemies(ctx, store, time);
    drawBullets(ctx, store);
    drawParticles(ctx, store);

    if (store.player && store.player.alive) {
      drawPlayer(ctx, store.player, time);
    }

    ctx.save();
    ctx.font = '600 14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(210, 245, 255, 0.9)';
    ctx.fillText(`SCORE ${store.score}`, 16, 14);
    ctx.fillText(`WAVE ${store.wave}`, 16, 34);

    if (store.player) {
      const hp = Math.max(0, store.player.hp);
      const maxHp = store.player.maxHp || 100;
      const barW = 140;
      const barH = 8;
      const x = w - barW - 16;
      const y = 16;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(x, y, barW, barH);

      const hpGrad = ctx.createLinearGradient(x, y, x + barW, y);
      hpGrad.addColorStop(0, '#5ad1ff');
      hpGrad.addColorStop(1, '#a6f0ff');
      ctx.fillStyle = hpGrad;
      ctx.fillRect(x, y, barW * (hp / maxHp), barH);

      ctx.strokeStyle = 'rgba(180, 240, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, barW - 1, barH - 1);
    }

    ctx.restore();
  }
