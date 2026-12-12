(function () {
const { WORLD } = window.MarioDuel;

function renderRunnerCanvas(ctx, runner, timeSec) {
  const W = WORLD.WIDTH;
  const H = WORLD.HEIGHT;
  const charDef = runner.charDef;

  ctx.save();

  // Screen shake when taking damage or stomping
  if (runner.shakeTime > 0) {
    const mag = runner.shakeTime * 18;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // 1. Sky Gradient + Smooth Day/Night (Bowser Night) Cycle
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD.GROUND_Y);
  skyGrad.addColorStop(0, charDef.skyTop);
  skyGrad.addColorStop(1, charDef.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  if (runner.nightFactor > 0.01) {
    drawNightSkyOverlay(ctx, runner.nightFactor, timeSec);
  }

  // Subtle Sun / Crescent Moon Glow
  drawSunOrMoon(ctx, charDef, runner.nightFactor, timeSec);

  // 2. Parallax Clouds
  drawClouds(ctx, runner.scrollOffset * 0.14, W, runner.nightFactor);

  // 3. Distant Princess Castle (always visible ahead on the horizon!)
  drawPrincessCastle(ctx, W - 118, WORLD.GROUND_Y - 122, timeSec, runner.alive);

  // 4. Parallax Mario Hills
  drawHills(ctx, runner.scrollOffset * 0.25, charDef.hillBack, 115, 195, WORLD.GROUND_Y, runner.nightFactor);
  drawHills(ctx, runner.scrollOffset * 0.45, charDef.hillFront, 68, 145, WORLD.GROUND_Y, runner.nightFactor);

  // 5. Ambient Seasonal Particles (petals, sparks, leaves, snow)
  drawWeather(ctx, runner.weather, charDef, runner.nightFactor);

  // 6. Ground & Brick Floor + Lethal Lava Pits
  drawGroundWithPits(ctx, runner.scrollOffset, charDef, runner.pits, timeSec, runner.nightFactor);

  // 7. Question Blocks
  for (const qb of runner.qblocks) {
    drawQuestionBlock(ctx, qb, timeSec);
  }

  // 8. Collectibles (Character Favorite Food, Super Mushrooms, Stars)
  for (const item of runner.items) {
    if (item.collected) continue;
    if (item.type === 'coin') drawFavoriteFood(ctx, item, charDef, timeSec);
    else if (item.type === 'mushroom') drawMushroom(ctx, item, timeSec);
    else if (item.type === 'star') drawStar(ctx, item, timeSec);
  }

  // 9. Obstacles & Warnings
  for (const obs of runner.obstacles) {
    drawObstacle(ctx, obs, timeSec);
  }

  // 10. Double-Jump Air Rings & Player Character
  drawAirRings(ctx, runner.rings);
  drawPlayerEntity(ctx, runner, timeSec);

  // 11. Burst Particles & Floating Text
  drawParticles(ctx, runner.particles);
  drawPopups(ctx, runner.popups);

  // 12. Speed lines when moving fast!
  if (runner.speedMult > 1.45 && runner.alive) {
    drawSpeedLines(ctx, runner.speedMult, timeSec);
  }

  // 13. Damage flash tint & PvP attack danger border
  if (runner.damageFlash > 0) {
    ctx.fillStyle = `rgba(255, 50, 70, ${runner.damageFlash * 0.42})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (runner.attackWarningTimer > 0) {
    const pulse = 0.35 + Math.abs(Math.sin(timeSec * 16)) * 0.55;
    ctx.strokeStyle = `rgba(255, 42, 68, ${pulse})`;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
  }

  ctx.restore();
}

function drawNightSkyOverlay(ctx, nightFactor, timeSec) {
  ctx.save();
  ctx.globalAlpha = nightFactor * 0.9;
  const nightGrad = ctx.createLinearGradient(0, 0, 0, WORLD.GROUND_Y);
  nightGrad.addColorStop(0, '#0b0924');
  nightGrad.addColorStop(0.65, '#1d1445');
  nightGrad.addColorStop(1, '#3b1847');
  ctx.fillStyle = nightGrad;
  ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.GROUND_Y);

  // Twinkling Chrome Dino night stars
  ctx.fillStyle = '#fff9db';
  const stars = [
    [55, 65], [140, 95], [210, 52], [295, 86], [370, 58],
    [445, 92], [515, 60], [585, 84], [175, 132], [335, 128], [485, 138],
  ];
  stars.forEach(([sx, sy], i) => {
    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(timeSec * 3.5 + i * 1.4));
    ctx.globalAlpha = nightFactor * twinkle;
    const sz = i % 3 === 0 ? 3 : 2;
    ctx.fillRect(sx, sy, sz, sz);
  });
  ctx.restore();
}

function drawSunOrMoon(ctx, charDef, nightFactor, timeSec) {
  const x = 92;
  const y = 88;
  const pulse = Math.sin(timeSec * 2.2) * 4;

  // Sun fades out at night
  if (nightFactor < 0.95) {
    ctx.save();
    ctx.globalAlpha = 1 - nightFactor;
    const rad = ctx.createRadialGradient(x, y, 8, x, y, 56 + pulse);
    if (charDef.id === 'dong') {
      rad.addColorStop(0, 'rgba(255,255,255,0.9)');
      rad.addColorStop(0.5, 'rgba(200,240,255,0.35)');
      rad.addColorStop(1, 'rgba(200,240,255,0)');
    } else {
      rad.addColorStop(0, 'rgba(255,250,210,0.95)');
      rad.addColorStop(0.45, 'rgba(255,220,120,0.35)');
      rad.addColorStop(1, 'rgba(255,220,120,0)');
    }
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(x, y, 58 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Crescent moon fades in during Night Mode!
  if (nightFactor > 0.05) {
    ctx.save();
    ctx.globalAlpha = nightFactor;
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120e33';
    ctx.beginPath();
    ctx.arc(x + 9, y - 5, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawClouds(ctx, offset, W, nightFactor = 0) {
  const spacing = 220;
  const start = -(offset % spacing) - 80;
  for (let i = 0; i < 5; i++) {
    const cx = start + i * spacing;
    const cy = 92 + (i % 2) * 34;
    ctx.save();
    ctx.fillStyle = nightFactor > 0.5 ? 'rgba(130, 120, 175, 0.42)' : 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy - 8, 24, 0, Math.PI * 2);
    ctx.arc(cx + 46, cy, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = nightFactor > 0.5 ? '#ffd166' : '#33415c';
    ctx.fillRect(cx + 17, cy - 6, 3, 7);
    ctx.fillRect(cx + 27, cy - 6, 3, 7);
    ctx.restore();
  }
}

function drawPrincessCastle(ctx, x, y, timeSec, alive) {
  ctx.save();
  ctx.globalAlpha = 0.88;

  // Main stone castle body
  ctx.fillStyle = '#e9d8c4';
  ctx.fillRect(x, y + 48, 92, 74);
  ctx.strokeStyle = '#a98d72';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y + 48, 92, 74);

  // Side towers
  ctx.fillStyle = '#f2e4d3';
  ctx.fillRect(x - 10, y + 32, 26, 90);
  ctx.fillRect(x + 76, y + 32, 26, 90);

  // Central high tower where Princess waves
  ctx.fillStyle = '#f8ede0';
  ctx.fillRect(x + 24, y + 10, 44, 62);
  ctx.strokeRect(x + 24, y + 10, 44, 62);

  // Pink Mario-castle roofs
  ctx.fillStyle = '#ff4d8d';
  drawRoof(ctx, x - 14, y + 32, 34, 24);
  drawRoof(ctx, x + 72, y + 32, 34, 24);
  drawRoof(ctx, x + 18, y + 10, 56, 30);

  // Flag waving at top
  const wave = Math.sin(timeSec * 6) * 3;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 46, y - 20);
  ctx.lineTo(x + 46, y - 36);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(x + 46, y - 36);
  ctx.lineTo(x + 62, y - 31 + wave);
  ctx.lineTo(x + 46, y - 26);
  ctx.closePath();
  ctx.fill();

  // Balcony window
  ctx.fillStyle = '#3d2c5e';
  ctx.beginPath();
  ctx.arc(x + 46, y + 34, 11, Math.PI, 0);
  ctx.lineTo(x + 57, y + 48);
  ctx.lineTo(x + 35, y + 48);
  ctx.closePath();
  ctx.fill();

  // Cute Princess in window waving!
  const bob = Math.sin(timeSec * 5) * 1.6;
  // Dress
  ctx.fillStyle = '#ff75b5';
  ctx.fillRect(x + 41, y + 37 + bob, 10, 11);
  // Head
  ctx.fillStyle = '#ffe0c8';
  ctx.beginPath();
  ctx.arc(x + 46, y + 33 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  // Blonde hair + tiny crown
  ctx.fillStyle = '#ffd43b';
  ctx.beginPath();
  ctx.arc(x + 46, y + 31 + bob, 5.2, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffbe0b';
  ctx.fillRect(x + 43, y + 25 + bob, 6, 3);

  // Floating heart above princess
  if (alive) {
    const heartY = y + 16 + Math.sin(timeSec * 4) * 3;
    ctx.fillStyle = '#ff4d6d';
    ctx.font = '12px sans-serif';
    ctx.fillText('❤', x + 58, heartY);
  }

  // Castle gate
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.arc(x + 46, y + 96, 15, Math.PI, 0);
  ctx.lineTo(x + 61, y + 122);
  ctx.lineTo(x + 31, y + 122);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawRoof(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w / 2, y - h);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();
}

function drawHills(ctx, offset, color, height, spacing, groundY, nightFactor = 0) {
  const start = -(offset % spacing) - spacing;
  ctx.save();
  ctx.fillStyle = color;
  for (let x = start; x < WORLD.WIDTH + spacing; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.quadraticCurveTo(x + spacing * 0.5, groundY - height * 1.4, x + spacing, groundY);
    ctx.closePath();
    ctx.fill();

    // Classic Mario hill spots
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(x + spacing * 0.44, groundY - height * 0.45, 7, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(x + spacing * 0.58, groundY - height * 0.28, 6, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
  }
  if (nightFactor > 0.05) {
    ctx.fillStyle = `rgba(18, 12, 42, ${nightFactor * 0.48})`;
    ctx.fillRect(0, groundY - height, WORLD.WIDTH, height);
  }
  ctx.restore();
}

function drawWeather(ctx, weather, charDef, nightFactor = 0) {
  ctx.save();
  for (const p of weather) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = nightFactor > 0.55 ? '#ff9e00' : charDef.particleColor;
    if (charDef.particleType === 'petal') {
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (charDef.particleType === 'leaf') {
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 1.1, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 1.1, 0);
      ctx.closePath();
      ctx.fill();
    } else if (charDef.particleType === 'snow') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.size * 0.4, -p.size, p.size * 0.8, p.size * 2);
      ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawGroundWithPits(ctx, scrollOffset, charDef, pits, timeSec, nightFactor = 0) {
  const y = WORLD.GROUND_Y;
  const H = WORLD.HEIGHT;
  const tileW = 40;

  // Underground Mario brick base
  ctx.fillStyle = nightFactor > 0.5 ? '#59291e' : '#b55628';
  ctx.fillRect(0, y + 14, WORLD.WIDTH, H - y - 14);

  const startX = -(scrollOffset % tileW);
  ctx.strokeStyle = nightFactor > 0.5 ? '#2e120d' : '#6e2d10';
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    const ry = y + 16 + row * 24;
    const rowShift = (row % 2) * (tileW / 2);
    for (let x = startX - tileW; x < WORLD.WIDTH + tileW; x += tileW) {
      const alt = (Math.floor((x + scrollOffset) / tileW) + row) % 2 === 0;
      ctx.fillStyle = nightFactor > 0.5
        ? (alt ? '#6c3428' : '#59291e')
        : (alt ? '#c46231' : '#b25325');
      ctx.fillRect(x + rowShift, ry, tileW - 2, 22);
      ctx.strokeRect(x + rowShift, ry, tileW - 2, 22);
    }
  }

  // Top seasonal grass / snow strip
  ctx.fillStyle = charDef.grassTop;
  ctx.fillRect(0, y, WORLD.WIDTH, 14);
  ctx.fillStyle = charDef.grassEdge;
  ctx.fillRect(0, y + 12, WORLD.WIDTH, 5);

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let x = startX; x < WORLD.WIDTH + tileW; x += tileW) {
    ctx.fillRect(x + 6, y + 3, 14, 3);
  }

  // Carve lethal glowing Lava Pits cleanly through the ground!
  for (const pit of pits) {
    ctx.save();
    // Dark chasm cavity
    ctx.fillStyle = '#1b080c';
    ctx.fillRect(pit.x, y, pit.w, H - y);

    // Side cliff borders so jump edge is unmistakable
    ctx.fillStyle = '#4a1b0f';
    ctx.fillRect(pit.x - 4, y, 6, H - y);
    ctx.fillRect(pit.x + pit.w - 2, y, 6, H - y);

    // Bubbling glowing magma near bottom
    const lavaY = y + 26;
    const lavaGrad = ctx.createLinearGradient(0, lavaY, 0, H);
    lavaGrad.addColorStop(0, '#ffbe0b');
    lavaGrad.addColorStop(0.35, '#fb5607');
    lavaGrad.addColorStop(1, '#b5001b');
    ctx.fillStyle = lavaGrad;
    ctx.beginPath();
    ctx.moveTo(pit.x, H);
    ctx.lineTo(pit.x, lavaY);
    for (let lx = pit.x; lx <= pit.x + pit.w; lx += 12) {
      const wave = Math.sin(timeSec * 10 + lx * 0.14) * 4;
      ctx.lineTo(lx, lavaY + wave);
    }
    ctx.lineTo(pit.x + pit.w, H);
    ctx.closePath();
    ctx.fill();

    // Hot orange glow rising from pit
    const glow = ctx.createLinearGradient(0, y - 14, 0, lavaY);
    glow.addColorStop(0, 'rgba(255, 110, 0, 0)');
    glow.addColorStop(1, 'rgba(255, 110, 0, 0.42)');
    ctx.fillStyle = glow;
    ctx.fillRect(pit.x, y - 14, pit.w, lavaY - y + 14);
    ctx.restore();
  }
}

function drawQuestionBlock(ctx, qb, timeSec) {
  const bounceY = qb.bumpOffset || 0;
  const x = qb.x;
  const y = qb.y + bounceY;
  const s = qb.size;

  ctx.save();
  ctx.fillStyle = qb.used ? '#8c7258' : '#ffb703';
  ctx.strokeStyle = '#5c3400';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, s, s, 6);
  ctx.fill();
  ctx.stroke();

  // Inner shine
  if (!qb.used) {
    const pulse = 0.8 + Math.sin(timeSec * 7) * 0.2;
    ctx.fillStyle = `rgba(255, 245, 190, ${pulse})`;
    ctx.fillRect(x + 4, y + 4, s - 8, 4);
  }

  // Corner bolts
  ctx.fillStyle = '#5c3400';
  ctx.fillRect(x + 4, y + 4, 3, 3);
  ctx.fillRect(x + s - 7, y + 4, 3, 3);
  ctx.fillRect(x + 4, y + s - 7, 3, 3);
  ctx.fillRect(x + s - 7, y + s - 7, 3, 3);

  // Question mark
  if (!qb.used) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x + s / 2 + 1, y + s / 2 + 2);
    ctx.fillStyle = '#6b2d00';
    ctx.fillText('?', x + s / 2, y + s / 2 + 1);
  }
  ctx.restore();
}

function drawFavoriteFood(ctx, item, charDef, timeSec) {
  const floatY = Math.sin(timeSec * 5.2 + item.phase) * 3.5;
  const tilt = Math.sin(timeSec * 3.4 + item.phase) * 0.14;
  const cx = item.x;
  const cy = item.y + floatY;
  const foodType = charDef.food ? charDef.food.type : 'carrot';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Soft warm sparkle glow behind treat
  ctx.fillStyle = 'rgba(255, 240, 170, 0.34)';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1b1d30';
  ctx.lineWidth = 1.8;

  if (foodType === 'carrot') {
    // 🥕 Cute vibrant Orange Carrot for Thỏ Xuân!
    ctx.rotate(0.45);
    // Leafy green tuft on top
    ctx.fillStyle = '#38b000';
    ctx.beginPath();
    ctx.ellipse(-3, -10, 3, 6, -0.45, 0, Math.PI * 2);
    ctx.ellipse(0, -11, 3, 6.5, 0, 0, Math.PI * 2);
    ctx.ellipse(3, -10, 3, 6, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tapered bright orange carrot body
    ctx.fillStyle = '#ff7b00';
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.quadraticCurveTo(0, -9, 6, -6);
    ctx.lineTo(1.5, 11);
    ctx.quadraticCurveTo(0, 13, -1.5, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Carrot ridges + shine
    ctx.strokeStyle = '#c85500';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-3.5, -2);
    ctx.lineTo(1.5, -2);
    ctx.moveTo(-2, 3);
    ctx.lineTo(2.5, 3);
    ctx.stroke();
  } else if (foodType === 'corn') {
    // 🌽 Golden Sweet Corn Cob for Vịt Hạ!
    ctx.rotate(0.25);
    // Golden corn cob
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.ellipse(0, -1, 6.2, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Kernel grid texture
    ctx.strokeStyle = '#d98a00';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, -9);
    ctx.lineTo(-2, 6);
    ctx.moveTo(2, -9);
    ctx.lineTo(2, 6);
    ctx.moveTo(-5, -4);
    ctx.lineTo(5, -4);
    ctx.moveTo(-5, 1);
    ctx.lineTo(5, 1);
    ctx.stroke();

    // Green corn husks wrapping bottom
    ctx.strokeStyle = '#1b1d30';
    ctx.lineWidth = 1.6;
    ctx.fillStyle = '#43aa35';
    ctx.beginPath();
    ctx.moveTo(-7.5, -1);
    ctx.quadraticCurveTo(-8, 10, 0, 11);
    ctx.quadraticCurveTo(-2, 5, -7.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(7.5, -1);
    ctx.quadraticCurveTo(8, 10, 0, 11);
    ctx.quadraticCurveTo(2, 5, 7.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (foodType === 'acorn') {
    // 🌰 Glossy Chestnut / Acorn for Sóc Thu!
    // Nut body
    ctx.fillStyle = '#d9822b';
    ctx.beginPath();
    ctx.moveTo(-7.5, -2);
    ctx.quadraticCurveTo(-7.5, 9, 0, 11.5);
    ctx.quadraticCurveTo(7.5, 9, 7.5, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gloss shine
    ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-3, 3, 2, 4, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Textured dark brown acorn cap + stem
    ctx.fillStyle = '#6f3711';
    ctx.beginPath();
    ctx.ellipse(0, -3.5, 9, 4.8, 0, Math.PI, 0);
    ctx.quadraticCurveTo(9, 0, 0, 0);
    ctx.quadraticCurveTo(-9, 0, -9, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Little stem on top
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(1.5, -12);
    ctx.stroke();
  } else {
    // 🐟 Shiny Sky-Blue Fish for Cánh Cụt Đông!
    // Tail fin on right
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(13, -6);
    ctx.lineTo(11, 0);
    ctx.lineTo(13, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plump silver-blue fish body
    const fGrad = ctx.createLinearGradient(0, -7, 0, 7);
    fGrad.addColorStop(0, '#38bdf8');
    fGrad.addColorStop(0.65, '#bae6fd');
    fGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.ellipse(-1.5, 0, 10, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Little top fin
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(2, -10);
    ctx.lineTo(4, -5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute fish eye
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-6.5, -1, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-7, -1.5, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMushroom(ctx, item, timeSec) {
  const x = item.x;
  const y = item.y + Math.sin(timeSec * 8) * 2;
  const r = item.r;

  ctx.save();
  // Glow aura
  ctx.fillStyle = 'rgba(255, 70, 70, 0.25)';
  ctx.beginPath();
  ctx.arc(x, y, r + 6, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.fillStyle = '#ffe5c4';
  ctx.strokeStyle = '#5c2b0e';
  ctx.lineWidth = 2;
  roundRect(ctx, x - r * 0.52, y, r * 1.04, r * 0.85, 4);
  ctx.fill();
  ctx.stroke();

  // Eyes on stem
  ctx.fillStyle = '#222';
  ctx.fillRect(x - 4, y + 3, 2.5, 5);
  ctx.fillRect(x + 1.5, y + 3, 2.5, 5);

  // Red cap
  ctx.fillStyle = '#e52521';
  ctx.beginPath();
  ctx.arc(x, y + 2, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White spots
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y - r * 0.48, r * 0.3, 0, Math.PI * 2);
  ctx.arc(x - r * 0.62, y - r * 0.12, r * 0.22, 0, Math.PI * 2);
  ctx.arc(x + r * 0.62, y - r * 0.12, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, item, timeSec) {
  const x = item.x;
  const y = item.y + Math.sin(timeSec * 7) * 4;
  const r = item.r;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(timeSec * 4) * 0.2);

  // Rainbow halo
  const hue = (timeSec * 240) % 360;
  ctx.fillStyle = `hsla(${hue}, 95%, 65%, 0.32)`;
  ctx.beginPath();
  ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffdf2b';
  ctx.strokeStyle = '#b86b00';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.48;
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute eyes
  ctx.fillStyle = '#222';
  ctx.fillRect(-4, -3, 2.5, 6);
  ctx.fillRect(1.5, -3, 2.5, 6);
  ctx.restore();
}

function drawObstacle(ctx, obs, timeSec) {
  if (obs.defeated) return;

  if (obs.type === 'pipe' || obs.type === 'piranha') {
    const { x, y, w, h } = obs;
    // Piranha plant head emerging above pipe
    if (obs.type === 'piranha') {
      const bite = Math.abs(Math.sin(timeSec * 8)) * 0.45;
      const headX = x + w / 2;
      const headY = y - 16;
      // Stem
      ctx.fillStyle = '#2d9e38';
      ctx.fillRect(headX - 6, headY + 6, 12, 20);
      // Red spotted head
      ctx.save();
      ctx.translate(headX, headY);
      ctx.fillStyle = '#e52521';
      ctx.strokeStyle = '#4a0c0a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, -Math.PI * 0.5 + bite, Math.PI * 1.5 - bite);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White spots
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-6, 4, 3, 0, Math.PI * 2);
      ctx.arc(6, 5, 3, 0, Math.PI * 2);
      ctx.arc(0, -6, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pipe shaft
    const pipeGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    pipeGrad.addColorStop(0, '#1e7a28');
    pipeGrad.addColorStop(0.28, '#6ee358');
    pipeGrad.addColorStop(0.65, '#32a83c');
    pipeGrad.addColorStop(1, '#15591d');

    ctx.fillStyle = pipeGrad;
    ctx.strokeStyle = '#0d3b13';
    ctx.lineWidth = 2.5;
    ctx.fillRect(x + 4, y + 16, w - 8, h - 16);
    ctx.strokeRect(x + 4, y + 16, w - 8, h - 16);

    // Pipe rim
    roundRect(ctx, x, y, w, 18, 4);
    ctx.fill();
    ctx.stroke();
  } else if (obs.type === 'goomba') {
    const { x, y, w, h } = obs;
    const step = Math.sin(timeSec * 14) * 3;
    ctx.save();
    // Feet
    ctx.fillStyle = '#2b1b12';
    ctx.beginPath();
    ctx.ellipse(x + 11, y + h - 4 + step * 0.4, 8, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w - 11, y + h - 4 - step * 0.4, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stem
    ctx.fillStyle = '#f2c89b';
    ctx.fillRect(x + 10, y + h - 16, w - 20, 12);

    // Brown mushroom cap
    ctx.fillStyle = '#9c4f1c';
    ctx.strokeStyle = '#3b1905';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + h - 12);
    ctx.quadraticCurveTo(x + w / 2, y - 8, x + w - 2, y + h - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Angry eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 10, y + 12, 6, 8);
    ctx.fillRect(x + w - 16, y + 12, 6, 8);
    ctx.fillStyle = '#111';
    ctx.fillRect(x + 12, y + 14, 3, 5);
    ctx.fillRect(x + w - 15, y + 14, 3, 5);
    // Angry eyebrows
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 10);
    ctx.lineTo(x + 17, y + 14);
    ctx.moveTo(x + w - 8, y + 10);
    ctx.lineTo(x + w - 17, y + 14);
    ctx.stroke();
    ctx.restore();
  } else if (obs.type === 'bee') {
    // Stage 1 stompable Mario-style Bee!
    const { x, y, w, h } = obs;
    const wingFlap = Math.sin(timeSec * 36 + (obs.phase || 0)) * 6;
    ctx.save();
    // Translucent flapping wings on top
    ctx.fillStyle = 'rgba(230, 248, 255, 0.85)';
    ctx.strokeStyle = '#4895ef';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.45, y + 3 + wingFlap * 0.5, 9, 6, -0.3, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.65, y + 4 - wingFlap * 0.5, 8, 5, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Little stinger pointing back-right
    ctx.fillStyle = '#1b1d30';
    ctx.beginPath();
    ctx.moveTo(x + w - 4, y + h * 0.55);
    ctx.lineTo(x + w + 5, y + h * 0.6);
    ctx.lineTo(x + w - 4, y + h * 0.68);
    ctx.closePath();
    ctx.fill();

    // Plump yellow body
    ctx.fillStyle = '#ffd43b';
    ctx.strokeStyle = '#1b1d30';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.48, y + h * 0.58, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Black bee stripes
    ctx.fillStyle = '#1b1d30';
    ctx.fillRect(x + w * 0.36, y + h * 0.24, 5, h * 0.68);
    ctx.fillRect(x + w * 0.58, y + h * 0.26, 5, h * 0.64);

    // Cute eye looking left
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + 11, y + h * 0.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(x + 9.5, y + h * 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (obs.type === 'spiked_ball') {
    // Stage 2 rolling metallic Spiked Ball (-1/2 heart!)
    const { x, y, w, h } = obs;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = w / 2 - 4;
    const spin = -timeSec * 8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spin);

    // 8 sharp spikes around perimeter
    ctx.fillStyle = '#e5e7eb';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-4, -r + 2);
      ctx.lineTo(0, -r - 8);
      ctx.lineTo(4, -r + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Red danger tip
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(-1.8, -r - 3);
      ctx.lineTo(0, -r - 8);
      ctx.lineTo(1.8, -r - 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e5e7eb';
      ctx.restore();
    }

    // Iron sphere core
    const ballGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, r);
    ballGrad.addColorStop(0, '#6b7280');
    ballGrad.addColorStop(0.55, '#2b3040');
    ballGrad.addColorStop(1, '#11131c');
    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bolt
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (obs.type === 'bomb') {
    // Stage 3 iconic Mario Bob-omb (-1 full heart!)
    const { x, y, w, h } = obs;
    const step = Math.sin(timeSec * 16) * 3;
    const cx = x + w / 2;
    const cy = y + h * 0.56;
    ctx.save();

    // Golden wind-up key on back
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy);
    ctx.lineTo(cx + 21, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 22, cy - 4, 4, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy + 4, 4, 0, Math.PI * 2);
    ctx.stroke();

    // Walking orange feet
    ctx.fillStyle = '#fb8500';
    ctx.strokeStyle = '#1b1d30';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx - 7, y + h - 4 + step * 0.5, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 6, y + h - 4 - step * 0.5, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Matte black bomb body (flashes red slightly like ticking bomb!)
    const tickFlash = Math.sin(timeSec * 18) > 0.65;
    ctx.fillStyle = tickFlash ? '#590d22' : '#1b1e2b';
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 5, 4, 0, Math.PI * 2);
    ctx.fill();

    // Big glaring white eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - 6, cy - 1, 3, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 1, cy - 1, 3, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fuse cap + burning spark on top!
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(cx - 4, cy - 17, 8, 5);
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 17);
    ctx.quadraticCurveTo(cx + 5, cy - 25, cx + 10, cy - 23);
    ctx.stroke();

    // Glowing fuse spark
    const sparkR = 4.5 + Math.sin(timeSec * 40) * 2;
    ctx.fillStyle = '#ffbe0b';
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 23, sparkR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff0054';
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 23, sparkR * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (obs.type === 'spiny') {
    const { x, y, w, h } = obs;
    ctx.save();
    // Red spiky shell
    ctx.fillStyle = '#d90429';
    ctx.strokeStyle = '#4a0010';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h - 6, w / 2 - 2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp white spikes (visual cue: DO NOT STOMP!)
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) {
      const sx = x + 9 + i * 11;
      const sy = y + 7 - (i === 1 ? 5 : 0);
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy + 8);
      ctx.lineTo(sx, sy - 4);
      ctx.lineTo(sx + 4, sy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Little face
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x + 4, y + h - 10, 10, 8);
    ctx.fillStyle = '#111';
    ctx.fillRect(x + 6, y + h - 8, 2.5, 3.5);
    ctx.restore();
  } else if (obs.type === 'paratroopa') {
    // Winged Flying Koopa Paratroopa (Chrome Dino Pterodactyl homage!)
    const { x, y, w, h } = obs;
    const flap = Math.sin(timeSec * 22 + (obs.phase || 0)) * 11;
    ctx.save();

    // Flapping white wings
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1b1d30';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.52, y + 8);
    ctx.quadraticCurveTo(x + w * 0.8, y - 14 + flap, x + w + 4, y + 2 + flap);
    ctx.lineTo(x + w * 0.65, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red/magenta flying shell
    ctx.fillStyle = obs.alt === 'mid' ? '#e63946' : '#ff6d00';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.56, y + h * 0.58, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shell rim
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x + w * 0.36, y + h * 0.65, 19, 4);

    // Koopa head pointing left
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(x + 11, y + h * 0.52, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Angry eye
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(x + 8, y + h * 0.46, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (obs.type === 'bullet') {
    const { x, y, w, h } = obs;
    const isPvp = !!obs.isPvpAttack;
    // Edge warning indicator while off-screen right
    if (x > WORLD.WIDTH - 8) {
      const blink = Math.floor(timeSec * 16) % 2 === 0;
      if (blink) {
        ctx.save();
        ctx.fillStyle = isPvp ? '#ff0054' : '#ff2a44';
        roundRect(ctx, WORLD.WIDTH - (isPvp ? 54 : 36), y + h / 2 - 16, isPvp ? 48 : 30, 32, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${isPvp ? 13 : 20}px "Baloo 2", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isPvp ? '🚀!' : '!', WORLD.WIDTH - (isPvp ? 30 : 21), y + h / 2 + 1);
        ctx.restore();
      }
      return;
    }

    ctx.save();
    // Smoke / flame trail behind Bullet Bill
    ctx.fillStyle = isPvp ? 'rgba(255, 120, 0, 0.72)' : 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(x + w + 8, y + h / 2 + Math.sin(timeSec * 20) * 2, 7, 0, Math.PI * 2);
    ctx.arc(x + w + 18, y + h / 2 - Math.sin(timeSec * 20) * 3, 5, 0, Math.PI * 2);
    ctx.fill();

    // Black (or Crimson PvP!) metallic rocket body
    ctx.fillStyle = isPvp ? '#a4133c' : '#1d2233';
    ctx.strokeStyle = isPvp ? '#ffccd5' : '#090b12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x + h / 2, y + h / 2, h / 2, Math.PI * 0.5, Math.PI * 1.5);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shine highlight
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(x + 14, y + 4, w - 20, 5);

    // Angry white eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(x + 18, y + 13, 6, 4.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isPvp ? '#ffbe0b' : '#111';
    ctx.beginPath();
    ctx.arc(x + 16, y + 13, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Red stripe / duck badge cue
    ctx.fillStyle = isPvp ? '#ffbe0b' : '#ff4d6d';
    ctx.fillRect(x + w - 9, y + 2, 5, h - 4);
    ctx.restore();
  } else if (obs.type === 'beam') {
    const { x, y, w, h } = obs;
    ctx.save();
    // Hanging brick/spiked barrier (clear space underneath to DUCK!)
    ctx.fillStyle = '#a44a24';
    ctx.strokeStyle = '#4a1b07';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.stroke();

    // Brick seams
    ctx.strokeStyle = '#5c240d';
    ctx.lineWidth = 2;
    for (let bx = x + 22; bx < x + w; bx += 22) {
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx, y + h);
      ctx.stroke();
    }

    // Yellow hazard chevron strip along bottom
    ctx.fillStyle = '#ffbe0b';
    ctx.fillRect(x + 3, y + h - 7, w - 6, 5);

    // Subtle "CÚI ↓" hint arrows underneath
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = 'bold 11px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↓ CÚI ↓', x + w / 2, y + h + 13);
    ctx.restore();
  } else if (obs.type === 'fireball') {
    const { x, y, w, h } = obs;
    ctx.save();
    // Ground target shadow/reticle before impact!
    if (y < WORLD.GROUND_Y - 26) {
      const progress = Math.max(0, Math.min(1, (y + 60) / WORLD.GROUND_Y));
      ctx.fillStyle = `rgba(255, 60, 20, ${0.22 + progress * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(x + w / 2, WORLD.GROUND_Y - 2, 18 * (0.5 + progress * 0.6), 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blazing Bowser Fireball
    const cx = x + w / 2;
    const cy = y + h / 2;
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, w * 0.7);
    grad.addColorStop(0, '#fff9c4');
    grad.addColorStop(0.45, '#ff9800');
    grad.addColorStop(1, '#e52521');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, w / 2 + 2, 0, Math.PI * 2);
    ctx.fill();

    // Flame tail upward
    ctx.fillStyle = 'rgba(255, 110, 0, 0.72)';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 4);
    ctx.lineTo(cx, cy - 26 - Math.sin(timeSec * 30) * 5);
    ctx.lineTo(cx + 10, cy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayerEntity(ctx, runner, timeSec) {
  const p = runner.player;
  // Invincibility blink after hit
  if (p.invincibleTimer > 0 && p.starTimer <= 0 && Math.floor(timeSec * 18) % 2 === 0) {
    return;
  }

  ctx.save();

  // Ground shadow
  const shadowScale = Math.max(0.35, 1 - (WORLD.GROUND_Y - (p.y + p.h)) / 240);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + p.w / 2, WORLD.GROUND_Y + 2, 22 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const cx = p.x + p.w / 2;
  const bottomY = p.y + p.h;

  // Star invincibility rainbow ring
  if (p.starTimer > 0) {
    const hue = (timeSec * 420) % 360;
    ctx.strokeStyle = `hsl(${hue}, 100%, 62%)`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, p.y + p.h / 2, Math.max(p.w, p.h) * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.hasMushroomShield) {
    // Super Mushroom Shield golden bubble
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
    ctx.fillStyle = 'rgba(255, 224, 102, 0.14)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, p.y + p.h / 2, Math.max(p.w, p.h) * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawCharacterSprite(ctx, runner.charDef, {
    cx,
    bottomY,
    scale: p.hasMushroomShield ? 1.12 : 1.0,
    crouching: p.crouching,
    onGround: p.onGround,
    vy: p.vy,
    runPhase: runner.alive ? runner.animTime * 15 : 0,
    rainbow: p.starTimer > 0,
    timeSec,
  });

  ctx.restore();
}

/**
 * Reusable adorable animal sprite renderer (used in gameplay + Character Select previews!)
 */
function drawCharacterSprite(ctx, charDef, state) {
  const {
    cx,
    bottomY,
    scale = 1,
    crouching = false,
    onGround = true,
    vy = 0,
    runPhase = 0,
    rainbow = false,
    timeSec = 0,
  } = state;

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);

  if (rainbow) {
    ctx.filter = `hue-rotate(${(timeSec * 360) % 360}deg) saturate(1.4)`;
  }

  const legSwing = onGround ? Math.sin(runPhase) * 7 : 5;
  const bob = onGround && !crouching ? Math.abs(Math.cos(runPhase)) * 3 : 0;

  if (crouching) {
    // Low sleek crouch / slide silhouette (visibly ~55% height!)
    ctx.save();
    // Tail behind
    drawTail(ctx, charDef, -22, -13, true, runPhase);

    // Body squashed horizontally
    ctx.fillStyle = charDef.bodyPrimary;
    ctx.strokeStyle = '#1b1d30';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -13, 23, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Belly
    ctx.fillStyle = charDef.bellyColor;
    ctx.beginPath();
    ctx.ellipse(3, -10, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tucked arms / wings / flippers while crouching & sliding
    drawLimb(ctx, charDef, { x: -3, y: -13, crouching: true, onGround: true, runPhase, isBack: false });

    // Folded ears / head forward
    drawEars(ctx, charDef, 6, -21, true);

    // Face forward
    drawFace(ctx, charDef, 12, -15);

    // Mario Cap tucked low
    drawMarioCap(ctx, charDef, 8, -24, 0.86);
    ctx.restore();
    ctx.restore();
    return;
  }

  // Standing / Running / Jumping Pose
  const yOff = -bob;

  // Tail behind
  drawTail(ctx, charDef, -16, -20 + yOff, false, runPhase);

  // Back arm / flipper peeking forward behind torso
  drawLimb(ctx, charDef, { x: 9, y: -22 + yOff, crouching: false, onGround, vy, runPhase, isBack: true });

  // Back foot
  ctx.fillStyle = charDef.bodySecondary;
  ctx.strokeStyle = '#1b1d30';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-5 - legSwing * 0.65, -5, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Body torso
  ctx.fillStyle = charDef.bodyPrimary;
  ctx.beginPath();
  ctx.ellipse(0, -21 + yOff, 15, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute belly patch
  ctx.fillStyle = charDef.bellyColor;
  ctx.beginPath();
  ctx.ellipse(4, -20 + yOff, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front foot
  ctx.fillStyle = charDef.bodySecondary;
  ctx.beginPath();
  ctx.ellipse(6 + legSwing * 0.75, -5, 7.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears behind head
  drawEars(ctx, charDef, 0, -44 + yOff, false, vy);

  // Head
  ctx.fillStyle = charDef.bodyPrimary;
  ctx.beginPath();
  ctx.arc(2, -41 + yOff, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Face details
  drawFace(ctx, charDef, 8, -41 + yOff);

  // Mario-style seasonal cap!
  drawMarioCap(ctx, charDef, 1, -52 + yOff, 1);

  // Cute winter scarf for Penguin Đông
  if (charDef.animal === 'penguin') {
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(-10, -31 + yOff, 22, 5);
    ctx.beginPath();
    ctx.moveTo(-8, -28 + yOff);
    ctx.lineTo(-18, -21 + yOff + Math.sin(runPhase) * 2);
    ctx.lineTo(-12, -18 + yOff + Math.sin(runPhase) * 2);
    ctx.closePath();
    ctx.fill();
  }

  // Front arm / wing / flipper layered cleanly over body & scarf!
  drawLimb(ctx, charDef, { x: -2, y: -22 + yOff, crouching: false, onGround, vy, runPhase, isBack: false });

  ctx.restore();
}

function drawLimb(ctx, charDef, opts) {
  const { x, y, crouching, onGround, vy = 0, runPhase = 0, isBack = false } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#1b1d30';
  ctx.lineWidth = 2;

  const swing = onGround ? Math.sin(runPhase) * 0.55 : (vy < 0 ? -0.75 : -0.3);

  if (charDef.animal === 'duck') {
    if (isBack) {
      // Far wing peeking forward when jumping/running
      ctx.rotate(onGround ? -swing * 0.5 : -0.6);
      ctx.fillStyle = '#f4c400';
      ctx.beginPath();
      ctx.ellipse(4, 1, 7.5, 4, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.rotate(crouching ? -0.15 : (onGround ? swing * 0.45 : -0.75));
      ctx.fillStyle = '#ffd000';
      ctx.beginPath();
      ctx.ellipse(crouching ? -2 : -4, 2, 10, 5.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (charDef.animal === 'penguin') {
    // Sleek penguin flippers / wings!
    if (isBack) {
      ctx.rotate(onGround ? -swing * 0.65 - 0.15 : -0.85);
      ctx.fillStyle = charDef.bodySecondary;
      ctx.beginPath();
      ctx.ellipse(5, 2, 9.5, 4.2, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.rotate(crouching ? -0.25 : (onGround ? swing * 0.7 : -0.95));
      ctx.fillStyle = charDef.bodyPrimary;
      ctx.beginPath();
      ctx.ellipse(crouching ? -3 : -3, 3, 11, 4.8, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Subtle icy highlight on flipper
      ctx.fillStyle = 'rgba(200, 235, 255, 0.25)';
      ctx.beginPath();
      ctx.ellipse(crouching ? -3 : -3, 1.5, 6.5, 1.8, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (charDef.animal === 'bunny') {
    // Cute pink bunny arms with rosy paws!
    if (isBack) {
      ctx.rotate(onGround ? -swing * 0.85 - 0.1 : -0.85);
      ctx.fillStyle = charDef.bodySecondary;
      ctx.beginPath();
      ctx.ellipse(5, 2, 7.5, 3.8, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.rotate(crouching ? 0.25 : (onGround ? swing * 0.85 : -0.75));
      ctx.fillStyle = charDef.bodyPrimary;
      ctx.beginPath();
      ctx.ellipse(crouching ? 4 : 3, 3, 8.5, 4.2, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Rosy paw tip
      ctx.fillStyle = charDef.bodySecondary;
      ctx.beginPath();
      ctx.arc(crouching ? 10 : 9.5, 4.8, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (charDef.animal === 'squirrel') {
    // Cute agile chestnut-brown squirrel arms with dark paws!
    if (isBack) {
      ctx.rotate(onGround ? -swing * 0.85 - 0.15 : -0.8);
      ctx.fillStyle = charDef.bodySecondary;
      ctx.beginPath();
      ctx.ellipse(5, 2, 7.5, 3.8, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.rotate(crouching ? 0.2 : (onGround ? swing * 0.85 : -0.75));
      ctx.fillStyle = charDef.bodyPrimary;
      ctx.beginPath();
      ctx.ellipse(crouching ? 4 : 3, 3, 8.5, 4.2, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cute dark paw tip
      ctx.fillStyle = charDef.bodySecondary;
      ctx.beginPath();
      ctx.arc(crouching ? 10 : 9.5, 4.6, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawTail(ctx, charDef, x, y, crouching, runPhase) {
  const wag = Math.sin(runPhase * 0.8) * 3;
  ctx.save();
  ctx.strokeStyle = '#1b1d30';
  ctx.lineWidth = 2;
  if (charDef.animal === 'bunny') {
    ctx.fillStyle = '#ffe5ec';
    ctx.beginPath();
    ctx.arc(x, y + 3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (charDef.animal === 'duck') {
    // Perky little yellow duck tail feathers!
    ctx.fillStyle = charDef.bodyPrimary;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x - 10, y - 5 + wag * 0.4);
    ctx.lineTo(x - 5, y + 3);
    ctx.lineTo(x - 11, y + 5 + wag * 0.4);
    ctx.lineTo(x + 4, y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (charDef.animal === 'squirrel') {
    ctx.fillStyle = charDef.bodyPrimary;
    ctx.beginPath();
    ctx.arc(x - 6, y - (crouching ? 2 : 10) + wag * 0.4, crouching ? 9 : 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = charDef.bellyColor;
    ctx.beginPath();
    ctx.arc(x - 5, y - (crouching ? 2 : 10) + wag * 0.4, crouching ? 4 : 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Penguin little wing/tail
    ctx.fillStyle = charDef.bodySecondary;
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 2, 7, 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEars(ctx, charDef, x, y, crouching, vy = 0) {
  ctx.save();
  ctx.strokeStyle = '#1b1d30';
  ctx.lineWidth = 2;
  if (charDef.animal === 'bunny') {
    const tilt = crouching ? -1.25 : Math.max(-0.35, Math.min(0.25, vy * 0.0004));
    for (const dx of [-5, 4]) {
      ctx.save();
      ctx.translate(x + dx, y);
      ctx.rotate(tilt);
      ctx.fillStyle = charDef.bodyPrimary;
      ctx.beginPath();
      ctx.ellipse(0, -11, 4.5, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff5c8a';
      ctx.beginPath();
      ctx.ellipse(0, -10, 2.5, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (charDef.animal === 'duck') {
    // Cute little yellow head feather tuft poking behind cap
    ctx.fillStyle = charDef.bodyPrimary;
    ctx.beginPath();
    ctx.ellipse(x - 11, y - 2, 5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (charDef.animal === 'squirrel') {
    ctx.fillStyle = charDef.bodyPrimary;
    for (const dx of [-7, 5]) {
      ctx.beginPath();
      ctx.arc(x + dx, y - 5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFace(ctx, charDef, x, y) {
  // Bright eye
  ctx.fillStyle = '#161a2e';
  ctx.beginPath();
  ctx.arc(x, y - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + 1, y - 3, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek
  ctx.fillStyle = charDef.animal === 'bunny' ? 'rgba(255, 71, 126, 0.65)' : 'rgba(255, 110, 145, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x - 3, y + 3, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Duck bill, Penguin beak, or cute nose
  if (charDef.animal === 'duck') {
    // Wide friendly rounded orange duck bill!
    ctx.fillStyle = '#ff8800';
    ctx.strokeStyle = '#1b1d30';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(x + 9, y + 3, 7.5, 4, 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Smile line on bill
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + 15, y + 3.5);
    ctx.stroke();
  } else if (charDef.animal === 'penguin') {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(x + 4, y - 1);
    ctx.lineTo(x + 12, y + 2);
    ctx.lineTo(x + 4, y + 5);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = charDef.animal === 'bunny' ? '#ff477e' : '#261812';
    ctx.beginPath();
    ctx.arc(x + 6, y + 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMarioCap(ctx, charDef, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = charDef.capColor;
  ctx.strokeStyle = '#1b1d30';
  ctx.lineWidth = 2;

  // Dome
  ctx.beginPath();
  ctx.arc(0, 3, 13, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Visor pointing right
  ctx.beginPath();
  ctx.ellipse(10, 3, 9, 3.5, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // White emblem badge on cap
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(4, -3, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = charDef.capColor;
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(charDef.capEmblem, 4, -2.5);
  ctx.restore();
}

function drawAirRings(ctx, rings) {
  if (!rings || rings.length === 0) return;
  ctx.save();
  for (const ring of rings) {
    const alpha = Math.max(0, ring.life / ring.maxLife);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
    ctx.lineWidth = 3 * alpha + 1;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, ring.r, ring.r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPopups(ctx, popups) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const pop of popups) {
    const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife * 1.4));
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${pop.size || 16}px "Baloo 2", sans-serif`;
    ctx.strokeStyle = 'rgba(16, 18, 36, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color || '#ffe066';
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.restore();
}

function drawSpeedLines(ctx, speedMult, timeSec) {
  const intensity = Math.min(0.45, (speedMult - 1.45) * 0.45);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 255, 255, ${intensity})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const y = 75 + ((i * 58 + timeSec * 140) % (WORLD.GROUND_Y - 100));
    const x = WORLD.WIDTH - (((timeSec * 900 + i * 173) % (WORLD.WIDTH + 160)) - 60);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 48 + speedMult * 15, y);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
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

window.MarioDuel.renderRunnerCanvas = renderRunnerCanvas;
window.MarioDuel.drawCharacterSprite = drawCharacterSprite;
})();
