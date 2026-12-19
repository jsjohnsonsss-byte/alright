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
    bonusMaxInterval: 15,
    comboWindow: 2.6,
    comboStep: 3,
    comboRainbowAt: 18,
    laserBeamHeight: 78
  };

  /* ---------- Палитра лазера по комбо ---------- */
  const LASER_COLORS = [
    { name: 'ЦИАН', color: '#8fe9ff', glow: 'rgba(120, 230, 255, 0.95)' },
    { name: 'ЗЕЛЁНЫЙ', color: '#8dffb8', glow: 'rgba(90, 255, 160, 0.95)' },
    { name: 'ЖЁЛТЫЙ', color: '#ffe98a', glow: 'rgba(255, 230, 90, 0.95)' },
    { name: 'ОРАНЖЕВЫЙ', color: '#ffb877', glow: 'rgba(255, 160, 80, 0.95)' },
    { name: 'МАДЖЕНТА', color: '#ff92e4', glow: 'rgba(255, 120, 220, 0.95)' },
    { name: 'ФИОЛЕТОВЫЙ', color: '#bda0ff', glow: 'rgba(160, 120, 255, 0.95)' }
  ];

  /* ---------- Утилиты ---------- */
  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function ensureStore(store) {
    if (!store) return null;

    if (!Array.isArray(store.bullets)) store.bullets = [];
    if (!Array.isArray(store.particles)) store.particles = [];
    if (!Array.isArray(store.bonuses)) store.bonuses = [];
    if (typeof store.bulletTimer !== 'number') store.bulletTimer = 0;
    if (typeof store.bonusTimer !== 'number') {
      store.bonusTimer = rand(CONFIG.bonusMinInterval, CONFIG.bonusMaxInterval);
    }
    if (typeof store.combo !== 'number') store.combo = 0;
    if (typeof store.comboBest !== 'number') store.comboBest = 0;
    if (typeof store.comboTimer !== 'number') store.comboTimer = 0;
    if (typeof store.laserTime !== 'number') store.laserTime = 0;

    return store;
  }

  /* ---------- Хранилище сущностей ---------- */
  function createStore() {
    return {
      bullets: [],
      particles: [],
      bonuses: [],
      bulletTimer: 0,
      bonusTimer: rand(CONFIG.bonusMinInterval, CONFIG.bonusMaxInterval),
      combo: 0,
      comboBest: 0,
      comboTimer: 0,
      laserTime: 0
    };
  }

  function reset(store) {
    if (!ensureStore(store)) return;

    store.bullets.length = 0;
    store.particles.length = 0;
    store.bonuses.length = 0;
    store.bulletTimer = 0;
    store.bonusTimer = rand(CONFIG.bonusMinInterval, CONFIG.bonusMaxInterval);
    store.combo = 0;
    store.comboBest = 0;
    store.comboTimer = 0;
    store.laserTime = 0;
  }

  /* ---------- Комбо и палитра лазера ---------- */
  function getComboTier(store) {
    const combo = store && typeof store.combo === 'number' ? store.combo : 0;

    if (combo >= CONFIG.comboRainbowAt) return LASER_COLORS.length;

    const tier = Math.floor(combo / CONFIG.comboStep);
    return Math.min(tier, LASER_COLORS.length - 1);
  }

  function getLaserPalette(store, time) {
    const tier = getComboTier(store);

    if (tier >= LASER_COLORS.length) {
      const hue = (((time || 0) * 220) % 360 + 360) % 360;

      return {
        tier: tier,
        rainbow: true,
        name: 'ВСЕ КРАСКИ',
        color: 'hsl(' + hue.toFixed(1) + ', 100%, 72%)',
        glow: 'hsla(' + hue.toFixed(1) + ', 100%, 65%, 0.95)',
        hue: hue
      };
    }

    const c = LASER_COLORS[tier];

    return {
      tier: tier,
      rainbow: false,
      name: c.name,
      color: c.color,
      glow: c.glow,
      hue: null
    };
  }

  function registerKill(store, count) {
    if (!ensureStore(store)) return 0;

    const add = Math.max(1, count || 1);

    store.combo += add;
    store.comboTimer = CONFIG.comboWindow;

    if (store.combo > store.comboBest) {
      store.comboBest = store.combo;
    }

    return store.combo;
  }

  function updateCombo(store, dt) {
    if (!ensureStore(store)) return;

    store.laserTime += dt;

    if (store.combo <= 0) {
      store.combo = 0;
      store.comboTimer = 0;
      return;
    }

    store.comboTimer -= dt;

    if (store.comboTimer <= 0) {
      store.combo = 0;
      store.comboTimer = 0;
    }
  }

  /* ---------- Снаряды ---------- */
  function fireBullet(store, x, y, palette) {
    if (!ensureStore(store)) return;

    const p = palette || getLaserPalette(store, store.laserTime);

    store.bullets.push({
      x: x,
      y: y,
      r: CONFIG.bulletRadius,
      life: CONFIG.bulletLife,
      color: p.color,
      glow: p.glow,
      rainbow: !!p.rainbow
    });
  }

  function updateFire(store, dt, player, time) {
    if (!ensureStore(store) || !player) return;

    store.bulletTimer -= dt;

    if (store.bulletTimer <= 0) {
      store.bulletTimer = CONFIG.bulletCooldown;

      const palette = getLaserPalette(store, typeof time === 'number' ? time : store.laserTime);
      fireBullet(store, player.x, player.y - player.radius * 1.25, palette);
    }
  }

  function updateBullets(store, dt) {
    if (!ensureStore(store)) return;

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
    if (!ensureStore(store)) return;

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
    if (!ensureStore(store)) return;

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
    if (!ensureStore(store)) return;

    const r = CONFIG.bonusRadius;
    const minX = r + 8;
    const maxX = Math.max(minX, (width || 360) - r - 8);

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
    if (!ensureStore(store)) return false;
    if (store.bonuses.length >= 2) return false;
    if (Math.random() >= CONFIG.bonusChance) return false;

    spawnBonus(store, width);
    return true;
  }

  function updateBonuses(store, dt, width, height) {
    if (!ensureStore(store)) return;

    for (let i = store.bonuses.length - 1; i >= 0; i--) {
      const b = store.bonuses[i];
      b.y += b.speed * dt;
      b.phase += dt * 3;

      if (b.y - b.r > (height || 640) + 20) {
        store.bonuses.splice(i, 1);
      }
    }
  }

  /* ---------- Столкновения ---------- */
  function collideBullets(store, meteors) {
    if (!ensureStore(store) || !meteors) return 0;

    let destroyed = 0;

    for (let i = store.bullets.length - 1; i >= 0; i--) {
      const b = store.bullets[i];

      for (let j = meteors.length - 1; j >= 0; j--) {
        const m = meteors[j];
        const dx = m.x - b.x;
        const dy = m.y - b.y;
        const rr = m.r * 0.9 + b.r;

        if (dx * dx + dy * dy <= rr * rr) {
          spawnParticles(store, m.x, m.y, CONFIG.particleCount, b.color || '#ffb347');
          spawnParticles(store, b.x, b.y, 6, b.color || '#7fe3ff');

          meteors.splice(j, 1);
          store.bullets.splice(i, 1);
          destroyed++;
          break;
        }
      }
    }

    if (destroyed > 0) {
      registerKill(store, destroyed);
    }

    return destroyed * CONFIG.bulletScore;
  }

  function collectBonuses(store, player) {
    if (!ensureStore(store) || !player) return 0;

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
    if (!ctx || !ensureStore(store)) return;

    for (let i = 0; i < store.bullets.length; i++) {
      const b = store.bullets[i];
      const color = b.color || '#bff4ff';
      const glow = b.glow || 'rgba(120, 230, 255, 0.95)';

      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * 0.75, b.r * 2.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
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
    if (!ctx || !ensureStore(store)) return;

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
    if (!ctx || !ensureStore(store)) return;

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

    const fill = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    fill.addColorStop(0, 'rgba(90, 200, 255, 0)');
    fill.addColorStop(1, 'rgba(90, 200, 255, ' + (0.1 + pulse * 0.12).toFixed(3) + ')');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120, 220, 255, ' + (0.35 + pulse * 0.35).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(180, 240, 255, ' + (0.18 + pulse * 0.22).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  /* Лазерный луч из носа корабля — цвет зависит от комбо */
  function drawLaser(ctx, store, player, time) {
    if (!ctx || !player) return;

    const palette = getLaserPalette(store, time);
    const combo = store && typeof store.combo === 'number' ? store.combo : 0;
    const power = Math.min(1, combo / 12);
    const noseY = player.y - player.radius * 1.25;
    const beamH = CONFIG.laserBeamHeight * (0.7 + power * 0.7);
    const halfW = player.radius * (0.18 + power * 0.12);

    ctx.save();

    const grad = ctx.createLinearGradient(0, noseY, 0, noseY - beamH);
    grad.addColorStop(0, palette.glow);
    grad.addColorStop(0.5, palette.color);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.globalAlpha = 0.5 + power * 0.3;
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(player.x - halfW, noseY);
    ctx.lineTo(player.x + halfW, noseY);
    ctx.lineTo(player.x + halfW * 0.35, noseY - beamH);
    ctx.lineTo(player.x - halfW * 0.35, noseY - beamH);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 18;

    ctx.beginPath();
    ctx.arc(player.x, noseY, player.radius * (0.28 + power * 0.14), 0, Math.PI * 2);
    ctx.fillStyle = palette.color;
    ctx.fill();

    ctx.restore();
  }

  /* Индикатор комбо и текущей краски лазера */
  function drawCombo(ctx, store, width) {
    if (!ctx || !store) return;
    if (typeof store.combo !== 'number' || store.combo <= 0) return;

    const palette = getLaserPalette(store, store.laserTime || 0);
    const x = (width || 0) / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    ctx.font = '700 18px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = palette.color;
    ctx.fillText('COMBO ×' + store.combo, x, 14);

    ctx.shadowBlur = 0;
    ctx.font = '600 11px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = 'rgba(210, 245, 255, 0.78)';
    ctx.fillText('ЛАЗЕР: ' + palette.name, x, 38);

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
    glow.addColorStop(0, 'rgba(120, 230, 255, ' + (0.55 * flicker).toFixed(3) + ')');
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
    if (!ctx || !store || !Array.isArray(store.enemies)) return;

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
      ctx.lineTo(-e.r * 0.35, -e.r *0.15);
      ctx.closePath();

      const enemyGrad = ctx.createRadialGradient(0, 0, e.r * 0.1, 0, 0, e.r * 1.2);
      enemyGrad.addColorStop(0, '#ff9db0');
      enemyGrad.addColorStop(0.6, '#e03a5a');
      enemyGrad.addColorStop(1, '#7a0f24');
      ctx.fillStyle = enemyGrad;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 200, 210, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -e.r * 0.1, e.r * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 240, 240, 0.9)';
      ctx.fill();

      ctx.restore();
    }
  }

  function drawBullets(ctx, store) {
    if (!ctx || !store || !Array.isArray(store.bullets)) return;

    for (let i = 0; i < store.bullets.length; i++) {
      const b = store.bullets[i];
      ctx.save();
      ctx.translate(b.x, b.y);

      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, b.r * 2.5);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.4, 'rgba(120, 230, 255, 0.8)');
      grad.addColorStop(1, 'rgba(120, 230, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fillStyle = '#eaffff';
      ctx.fill();

      ctx.restore();
    }
  }

  function drawParticles(ctx, store) {
    if (!ctx || !store || !Array.isArray(store.particles)) return;

    for (let i = 0; i < store.particles.length; i++) {
      const p = store.particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color || 'rgba(255, 200, 120, 0.9)';
      ctx.fill();
      ctx.restore();
    }
  }

  function drawStars(ctx, store, time) {
    if (!ctx || !store || !Array.isArray(store.stars)) return;

    const t = time || 0;
    for (let i = 0; i < store.stars.length; i++) {
      const s = store.stars[i];
      const twinkle = 0.5 + Math.sin(t * s.speed + s.phase) * 0.5;
      ctx.save();
      ctx.globalAlpha = s.alpha * twinkle;
      ctx.fillStyle = s.color || '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHUD(ctx, store) {
    if (!ctx || !store) return;

    const w = ctx.canvas.width;
    const h = ctx.canvas.height;

    ctx.save();
    ctx.font = '600 16px -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = 'rgba(220, 245, 255, 0.9)';
    ctx.textAlign = 'left';
    ctx.fillText('SCORE ' + (store.score || 0), 18, 30);

    ctx.textAlign = 'right';
    ctx.fillText('WAVE ' + (store.wave || 1), w - 18, 30);

    const hp = Math.max(0, store.player ? store.player.hp : 0);
    const maxHp = store.player ? store.player.maxHp : 100;
    const barW = 180;
    const barH = 10;
    const barX = 18;
    const barY = h - 28;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(barX, barY, barW, barH);

    const hpRatio = maxHp > 0 ? hp / maxHp : 0;
    const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    hpGrad.addColorStop(0, '#5ef0a0');
    hpGrad.addColorStop(0.6, '#f0e05e');
    hpGrad.addColorStop(1, '#f05e5e');
    ctx.fillStyle = hpGrad;
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    ctx.strokeStyle = 'rgba(200, 245, 255, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.restore();
  }

  function render(ctx, store, time) {
    if (!ctx || !store) return;

    const w = ctx.canvas.width;
    const h = ctx.canvas.height;

    ctx.clearRect(0, 0, w, h);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#050a18');
    bg.addColorStop(0.5, '#0a1428');
    bg.addColorStop(1, '#02040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    drawStars(ctx, store, time);
    drawParticles(ctx, store);
    drawBullets(ctx, store);
    drawEnemies(ctx, store, time);
    drawPlayer(ctx, store.player, time);
    drawHUD(ctx, store);
  }

  return {
    render,
    drawPlayer,
    drawEnemies,
    drawBullets,
    drawParticles,
    drawStars,
    drawHUD
  };
})();
