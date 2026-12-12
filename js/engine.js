(function () {
const { WORLD, STAGES, sound } = window.MarioDuel;

// Deterministic PRNG so both players face the exact same fair obstacle sequence
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class RunnerInstance {
  constructor(playerIndex, charDef, seed, onSendAttack = null) {
    this.playerIndex = playerIndex; // 1 or 2
    this.charDef = charDef;
    this.rand = mulberry32(seed);
    this.onSendAttack = onSendAttack;

    this.alive = true;
    this.koReason = '';
    this.elapsed = 0;
    this.koTime = null;
    this.animTime = 0;
    this.scrollOffset = 0;
    this.distance = 0;
    this.lastMilestone100 = 0;
    this.milestoneFlashTimer = 0;

    this.stage = 1;
    this.speed = WORLD.BASE_SCROLL_SPEED;
    this.speedMult = 1.0;

    // Day / Night cycle activates in Stage 4 (52s+)
    this.isNight = false;
    this.nightFactor = 0;

    // 3 full hearts = 6 half-hearts
    this.halfHearts = WORLD.START_HALF_HEARTS;
    this.coins = 0;
    this.coinMeter = 0;
    this.attacksSent = 0;

    this.player = {
      x: WORLD.START_PLAYER_X,
      y: WORLD.GROUND_Y - 52,
      w: 34,
      h: 52,
      standW: 34,
      standH: 52,
      crouchW: 40,
      crouchH: 26,
      vx: 0,
      vy: 0,
      onGround: true,
      jumpsLeft: WORLD.MAX_JUMPS,
      doubleJumpSpin: 0,
      crouching: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      invincibleTimer: 0,
      starTimer: 0,
      hasMushroomShield: false,
      wasJumpHeld: false,
      wasCrouchHeld: false,
      fallingInPit: false,
    };

    this.obstacles = [];
    this.pits = [];
    this.items = [];
    this.qblocks = [];
    this.particles = [];
    this.rings = []; // Double-jump air rings
    this.popups = [];
    this.weather = this._initWeather();

    this.nextSpawnDist = 290; // Calm start so players settle in
    this.patternCount = 0;
    this.shakeTime = 0;
    this.damageFlash = 0;
    this.attackWarningTimer = 0;
  }

  _initWeather() {
    const arr = [];
    for (let i = 0; i < 18; i++) {
      arr.push({
        x: Math.random() * WORLD.WIDTH,
        y: Math.random() * WORLD.GROUND_Y,
        size: 3 + Math.random() * 4,
        vx: -25 - Math.random() * 45,
        vy: 18 + Math.random() * 34,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3,
        alpha: 0.35 + Math.random() * 0.45,
      });
    }
    return arr;
  }

  receiveAttack() {
    if (!this.alive) return;
    this.attackWarningTimer = 1.4;
    this.shakeTime = Math.max(this.shakeTime, 0.16);
    sound.playAttack();
    this._addPopup(WORLD.WIDTH / 2, 110, '⚠️ ĐỐI THỦ BẮN TÊN LỬA!', '#ff4d6d', 19);

    const lowShot = Math.random() < 0.45;
    this.obstacles.push({
      type: 'bullet',
      isPvpAttack: true,
      damageHalf: 2, // 1 full heart
      x: WORLD.WIDTH + 150,
      y: lowShot ? WORLD.GROUND_Y - 34 : WORLD.GROUND_Y - 62,
      w: 58,
      h: 28,
      extraSpeed: 175 + this.speedMult * 40,
    });
  }

  update(dt, input) {
    this.animTime += dt;
    this._updateWeather(dt);
    this._updateParticles(dt);
    this._updateRings(dt);
    this._updatePopups(dt);

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 3.0);
    if (this.milestoneFlashTimer > 0) this.milestoneFlashTimer = Math.max(0, this.milestoneFlashTimer - dt);
    if (this.attackWarningTimer > 0) this.attackWarningTimer = Math.max(0, this.attackWarningTimer - dt);

    if (!this.alive) return;

    this.elapsed += dt;
    this.speed = Math.min(
      WORLD.MAX_SCROLL_SPEED,
      WORLD.BASE_SCROLL_SPEED + this.elapsed * WORLD.SPEED_RAMP_PER_SEC
    );
    this.speedMult = this.speed / WORLD.BASE_SCROLL_SPEED;

    // Progressive Stage Transition (Stage 1 -> 2 -> 3 -> 4)
    let newStage = 1;
    for (const st of STAGES) {
      if (this.elapsed >= st.minSec) newStage = st.id;
    }
    if (newStage > this.stage) {
      this.stage = newStage;
      const stDef = STAGES[newStage - 1];
      sound.playSpeedUp();
      this._addPopup(WORLD.WIDTH / 2, 132, stDef.banner, '#ffd166', 18);
    }

    // Day <-> Night Cycle activates only in Stage 4!
    if (this.stage >= 4) {
      const stage4Elapsed = this.elapsed - STAGES[3].minSec;
      const cycleIdx = Math.floor(stage4Elapsed / WORLD.NIGHT_CYCLE_SEC);
      const shouldBeNight = cycleIdx % 2 === 0; // Starts Night when entering Stage 4!
      if (shouldBeNight !== this.isNight) {
        this.isNight = shouldBeNight;
        sound.playNightShift(this.isNight);
        if (cycleIdx > 0) {
          this._addPopup(
            WORLD.WIDTH / 2,
            154,
            this.isNight ? '🌙 ĐÊM BOWSER TRỞ LẠI!' : '☀️ BÌNH MINH · TĂNG TỐC!',
            this.isNight ? '#c77dff' : '#ffd166',
            19
          );
        }
      }
    } else {
      this.isNight = false;
    }
    const targetNight = this.isNight ? 1 : 0;
    this.nightFactor += (targetNight - this.nightFactor) * Math.min(1, dt * 2.0);

    const dx = this.speed * dt;
    this.scrollOffset += dx;
    this.distance = Math.floor(this.scrollOffset / 22);

    // Classic Chrome Dino 100m milestone beep + flash
    const current100 = Math.floor(this.distance / 100);
    if (current100 > this.lastMilestone100) {
      this.lastMilestone100 = current100;
      this.milestoneFlashTimer = 1.2;
      sound.playMilestone();
      this._addPopup(WORLD.WIDTH / 2, 178, `🏁 ${current100 * 100}m!`, '#ffe066', 20);
    }

    this._updateWorldEntities(dt, dx);
    this._updatePlayer(dt, input);
    this._updateSpawning(dx);
    this._checkCollisions();
  }

  _isOverPit(footCenterX) {
    for (const pit of this.pits) {
      if (footCenterX > pit.x + 11 && footCenterX < pit.x + pit.w - 11) {
        return true;
      }
    }
    return false;
  }

  _updatePlayer(dt, input) {
    const p = this.player;
    const prevBottom = p.y + p.h;

    if (p.invincibleTimer > 0) p.invincibleTimer = Math.max(0, p.invincibleTimer - dt);
    if (p.doubleJumpSpin > 0) p.doubleJumpSpin = Math.max(0, p.doubleJumpSpin - dt * 3.5);
    if (p.starTimer > 0) {
      p.starTimer = Math.max(0, p.starTimer - dt);
      if (Math.random() < 0.5) {
        this._spawnParticle(
          p.x + p.w * Math.random(),
          p.y + p.h * Math.random(),
          -100 - Math.random() * 50,
          (Math.random() - 0.5) * 60,
          `hsl(${Math.random() * 360}, 100%, 65%)`,
          4,
          0.32
        );
      }
    }

    // Horizontal movement (A/D or Left/Right)
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.vx = moveDir * WORLD.MOVE_SPEED;
    p.x += p.vx * dt;
    if (p.x < WORLD.MIN_PLAYER_X) p.x = WORLD.MIN_PLAYER_X;
    if (p.x > WORLD.MAX_PLAYER_X) p.x = WORLD.MAX_PLAYER_X;

    // Crouch / Duck & Fast-fall (S or Down)
    const wantsCrouch = !!input.down;
    if (wantsCrouch && !p.crouching) {
      const bottom = p.y + p.h;
      p.crouching = true;
      p.w = p.crouchW;
      p.h = p.crouchH;
      p.y = bottom - p.h;
      if (p.onGround && !p.wasCrouchHeld) {
        sound.playCrouch();
      }
    } else if (!wantsCrouch && p.crouching) {
      const bottom = p.y + p.h;
      p.crouching = false;
      p.w = p.standW;
      p.h = p.standH;
      p.y = bottom - p.h;
    }
    p.wasCrouchHeld = wantsCrouch;

    // Jump + Combo Double Jump!
    const jumpPressedNow = input.up && !p.wasJumpHeld;
    if (jumpPressedNow) {
      p.jumpBufferTimer = WORLD.JUMP_BUFFER_TIME;
    } else if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (p.onGround) {
      p.coyoteTimer = WORLD.COYOTE_TIME;
      p.jumpsLeft = WORLD.MAX_JUMPS;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    // 1st Jump (from ground / pipe top / coyote time)
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0 && !p.fallingInPit) {
      this._standUpIfCrouching();
      p.vy = WORLD.JUMP_VELOCITY;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.jumpsLeft = WORLD.MAX_JUMPS - 1;
      sound.playJump();
      this._spawnBurst(p.x + p.w / 2, p.y + p.h, '#ffffff', 6);
    } else if (jumpPressedNow && !p.onGround && p.jumpsLeft > 0 && !p.fallingInPit) {
      // 2nd Jump (Combo Double Jump in mid-air!)
      this._standUpIfCrouching();
      p.vy = WORLD.DOUBLE_JUMP_VELOCITY;
      p.jumpsLeft--;
      p.jumpBufferTimer = 0;
      p.doubleJumpSpin = 1.0;
      sound.playDoubleJump();
      this.rings.push({ x: p.x + p.w / 2, y: p.y + p.h, r: 8, maxR: 32, life: 0.28, maxLife: 0.28 });
      this._spawnBurst(p.x + p.w / 2, p.y + p.h, '#a5f3fc', 8);
    }

    // Variable jump height on release
    if (!input.up && p.wasJumpHeld && p.vy < -220) {
      p.vy *= WORLD.JUMP_CUT_MULTIPLIER;
    }
    p.wasJumpHeld = !!input.up;

    // Gravity (with fast-fall when holding Down in mid-air)
    const grav = (!p.onGround && wantsCrouch) ? WORLD.FAST_FALL_GRAVITY : WORLD.GRAVITY;
    p.vy += grav * dt;
    p.y += p.vy * dt;

    let landed = false;

    // Solid Standable Green Pipes! (Players can jump onto and run across normal pipes with ZERO damage!)
    for (const obs of this.obstacles) {
      if (obs.defeated || obs.type !== 'pipe') continue;
      const horizOverlap = p.x + p.w - 5 > obs.x && p.x + 5 < obs.x + obs.w;
      // Landing on top of pipe
      if (horizOverlap && p.vy >= 0 && prevBottom <= obs.y + 18 && p.y + p.h >= obs.y) {
        p.y = obs.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.jumpsLeft = WORLD.MAX_JUMPS;
        landed = true;
        break;
      }
      // Front side gentle push (never damages, never traps at left edge!)
      if (
        p.y + p.h > obs.y + 14 &&
        p.y < obs.y + obs.h &&
        p.x + p.w > obs.x &&
        p.x < obs.x + 18 &&
        p.x > WORLD.MIN_PLAYER_X + 2
      ) {
        p.x = Math.max(WORLD.MIN_PLAYER_X, obs.x - p.w);
      }
    }

    // Ground & Lava Pit check (if not standing on a pipe)
    if (!landed) {
      const footCenterX = p.x + p.w / 2;
      const overPit = this._isOverPit(footCenterX);

      if (!overPit && !p.fallingInPit && p.y + p.h >= WORLD.GROUND_Y) {
        p.y = WORLD.GROUND_Y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.jumpsLeft = WORLD.MAX_JUMPS;
      } else {
        p.onGround = false;
        if (overPit && p.y + p.h > WORLD.GROUND_Y + 6) {
          p.fallingInPit = true;
        }
        if (p.y + p.h >= WORLD.GROUND_Y + 24) {
          p.fallingInPit = false;
          p.y = WORLD.GROUND_Y - p.h - 4;
          p.vy = WORLD.JUMP_VELOCITY * 0.96;
          p.jumpsLeft = 1;
          this._damageFromLava();
          return;
        }
      }
    }

    // Running trail particles
    if (p.onGround && Math.random() < 0.24) {
      this._spawnParticle(
        p.x + 6,
        p.y + p.h - 2,
        -70 - Math.random() * 40,
        -14 - Math.random() * 20,
        this.isNight ? '#ff9e00' : this.charDef.particleColor,
        2.5,
        0.28
      );
    }
  }

  _standUpIfCrouching() {
    const p = this.player;
    if (p.crouching) {
      const bottom = p.y + p.h;
      p.crouching = false;
      p.w = p.standW;
      p.h = p.standH;
      p.y = bottom - p.h;
    }
  }

  _updateSpawning(dx) {
    this.nextSpawnDist -= dx;
    if (this.nextSpawnDist > 0) return;

    this.patternCount++;
    const spawnX = WORLD.WIDTH + 55;
    const st = this.stage;

    // Build obstacle pool strictly by progressive stage!
    // Stage 1 (0-16s): Easy warmup! Standable pipes, clear ? reward blocks, stompable Goomba & Bee
    const pool = ['pipe_platform', 'goomba_stomp', 'qblock_clear', 'bee_stomp', 'pipe_and_bee'];

    // Stage 2 (16-34s): Add 1/2-heart hazards (Spiked Ball, Piranha Plant, Low Beam, Paratroopa)
    if (st >= 2) {
      pool.push('spiked_ball', 'piranha_pipe', 'beam_duck', 'paratroopa_wave');
    }

    // Stage 3 (34-52s): Add heavy 1-full-heart hazards (Bullet Rocket, Walking Bomb, Fireball)
    if (st >= 3) {
      pool.push('bullet_rocket', 'bomb_walk', 'fireball_drop', 'pipe_then_rocket');
    }

    // Stage 4 (52s+): Add Lava Pits + intense Dino combos & Night Bowser chaos!
    if (st >= 4) {
      pool.push('lava_pit', 'double_rocket_bomb', 'jump_duck_combo', 'spiked_and_bomb');
    }

    const pick = pool[Math.floor(this.rand() * pool.length)];

    // Periodic bonus Mushroom or rare Star
    const shouldDropBonus = this.patternCount % 8 === 0;
    const bonusIsStar = this.patternCount % 24 === 0;

    let extraPatternWidth = 0;

    switch (pick) {
      // ===== STAGE 1: FRIENDLY WARMUP (Standable Pipes + Stompable Goomba & Bee) =====
      case 'pipe_platform': {
        // Standable wide green pipe! Players can jump right on top & double-jump to high coins!
        const pipeH = 48 + Math.floor(this.rand() * 24);
        const pipeW = 54 + Math.floor(this.rand() * 24);
        this.obstacles.push({
          type: 'pipe',
          x: spawnX,
          y: WORLD.GROUND_Y - pipeH,
          w: pipeW,
          h: pipeH,
          harmlessPlatform: true,
        });
        extraPatternWidth = pipeW;
        // Coins right above the pipe + high arc rewarding double-jump!
        this._spawnCoinArc(spawnX + pipeW / 2, WORLD.GROUND_Y - pipeH - 58, 4, 26, 18);
        break;
      }

      case 'goomba_stomp': {
        // Goomba walks in clear space (NEVER directly under a ? block!)
        this.obstacles.push({
          type: 'goomba',
          x: spawnX,
          y: WORLD.GROUND_Y - 34,
          w: 36,
          h: 34,
          extraSpeed: 32,
          stompable: true,
          damageHalf: 1, // -0.5 heart if hit from side
        });
        this._spawnCoinArc(spawnX + 18, WORLD.GROUND_Y - 94, 3, 28, 14);
        break;
      }

      case 'qblock_clear': {
        // Dedicated ? Reward Block over completely clear flat ground so head-bumping is smooth!
        this.qblocks.push({
          x: spawnX + 35,
          y: WORLD.GROUND_Y - 122,
          size: 38,
          used: false,
          bumpOffset: 0,
          bumpVel: 0,
          reward: this.rand() < 0.42 ? 'mushroom' : 'coins',
        });
        // Flanking treats on either side of the ? block
        this.items.push({ type: 'coin', x: spawnX - 10, y: WORLD.GROUND_Y - 46, r: 12, phase: 0 });
        this.items.push({ type: 'coin', x: spawnX + 112, y: WORLD.GROUND_Y - 46, r: 12, phase: 0.7 });
        extraPatternWidth = 100;
        break;
      }

      case 'bee_stomp': {
        // Cute yellow/black Bee hovering at jump-stomp height!
        const beeY = WORLD.GROUND_Y - (this.rand() < 0.5 ? 58 : 82);
        this.obstacles.push({
          type: 'bee',
          x: spawnX + 10,
          y: beeY,
          baseY: beeY,
          w: 38,
          h: 30,
          extraSpeed: 48,
          phase: this.rand() * 6,
          stompable: true,
          damageHalf: 1, // -0.5 heart on side hit, stomp from top for +3 coins!
        });
        this._spawnCoinArc(spawnX + 26, beeY - 42, 3, 26, 10);
        break;
      }

      case 'pipe_and_bee': {
        // Stand on green pipe -> jump off to stomp the Bee or double-jump for high coins!
        const pipeH = 50;
        const pipeW = 58;
        this.obstacles.push({
          type: 'pipe',
          x: spawnX,
          y: WORLD.GROUND_Y - pipeH,
          w: pipeW,
          h: pipeH,
          harmlessPlatform: true,
        });
        this.obstacles.push({
          type: 'bee',
          x: spawnX + pipeW + 68,
          y: WORLD.GROUND_Y - 86,
          baseY: WORLD.GROUND_Y - 86,
          w: 38,
          h: 30,
          extraSpeed: 35,
          phase: 1.2,
          stompable: true,
          damageHalf: 1,
        });
        extraPatternWidth = pipeW + 90;
        this._spawnCoinArc(spawnX + pipeW + 30, WORLD.GROUND_Y - 148, 3, 28, 12);
        break;
      }

      // ===== STAGE 2: HALF-HEART HAZARDS (-1/2 tim) =====
      case 'spiked_ball': {
        // Rolling metallic Spiked Ball (cannot stomp, deals -0.5 heart!)
        const count = st >= 3 && this.rand() < 0.4 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          this.obstacles.push({
            type: 'spiked_ball',
            x: spawnX + i * 52,
            y: WORLD.GROUND_Y - 36,
            w: 36,
            h: 36,
            extraSpeed: 65 + this.speedMult * 18,
            damageHalf: 1, // -0.5 heart
          });
        }
        extraPatternWidth = (count - 1) * 52;
        this._spawnCoinArc(spawnX + 20, WORLD.GROUND_Y - 102, 4, 24, 16);
        break;
      }

      case 'piranha_pipe': {
        // Pipe with biting Piranha Plant on top! Touching plant deals -0.5 heart!
        const pipeH = 52;
        this.obstacles.push({
          type: 'piranha',
          x: spawnX,
          y: WORLD.GROUND_Y - pipeH,
          w: 44,
          h: pipeH,
          topDangerExtra: 30,
          damageHalf: 1, // -0.5 heart
        });
        this._spawnCoinArc(spawnX + 22, WORLD.GROUND_Y - 144, 3, 28, 14);
        break;
      }

      case 'beam_duck': {
        const beamW = 104 + Math.floor(this.rand() * 38);
        this.obstacles.push({
          type: 'beam',
          x: spawnX,
          y: WORLD.GROUND_Y - 64,
          w: beamW,
          h: 26,
          damageHalf: 1, // -0.5 heart
        });
        extraPatternWidth = beamW;
        for (let i = 0; i < 4; i++) {
          this.items.push({ type: 'coin', x: spawnX + 14 + i * 26, y: WORLD.GROUND_Y - 15, r: 10, phase: i * 0.5 });
        }
        break;
      }

      case 'paratroopa_wave': {
        const roll = this.rand();
        const alt = roll < 0.4 ? 'low' : roll < 0.78 ? 'mid' : 'high';
        const yPos = alt === 'low'
          ? WORLD.GROUND_Y - 40
          : alt === 'mid'
            ? WORLD.GROUND_Y - 66
            : WORLD.GROUND_Y - 110;
        this.obstacles.push({
          type: 'paratroopa',
          alt,
          x: spawnX + 25,
          y: yPos,
          baseY: yPos,
          w: 44,
          h: 28,
          extraSpeed: 80 + this.speedMult * 26,
          phase: this.rand() * 6,
          stompable: true,
          damageHalf: 1, // -0.5 heart
        });
        break;
      }

      // ===== STAGE 3: HEAVY FULL-HEART HAZARDS (-1 tim liền!) =====
      case 'bullet_rocket': {
        // Fast Rocket Bullet Bill (-1 full heart!)
        const yPos = this.rand() < 0.65 ? WORLD.GROUND_Y - 62 : WORLD.GROUND_Y - 34;
        this.obstacles.push({
          type: 'bullet',
          x: spawnX + 95,
          y: yPos,
          w: 58,
          h: 28,
          extraSpeed: 175 + this.speedMult * 42,
          damageHalf: 2, // -1 full heart!
        });
        if (yPos < WORLD.GROUND_Y - 45) {
          for (let i = 0; i < 3; i++) {
            this.items.push({ type: 'coin', x: spawnX + i * 28, y: WORLD.GROUND_Y - 15, r: 10, phase: i * 0.4 });
          }
        }
        break;
      }

      case 'bomb_walk': {
        // Walking ticking Bob-omb (-1 full heart explosion!)
        this.obstacles.push({
          type: 'bomb',
          x: spawnX,
          y: WORLD.GROUND_Y - 38,
          w: 36,
          h: 38,
          extraSpeed: 58 + this.speedMult * 15,
          damageHalf: 2, // -1 full heart!
        });
        this._spawnCoinArc(spawnX + 18, WORLD.GROUND_Y - 112, 4, 26, 16);
        break;
      }

      case 'fireball_drop': {
        const count = st >= 4 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const zoneX = 90 + ((i * 160 + Math.floor(this.rand() * 90)) % 410);
          this.obstacles.push({
            type: 'fireball',
            x: zoneX,
            y: -45 - i * 105,
            w: 26,
            h: 26,
            vy: 230 + this.speedMult * 50,
            stationaryX: true,
            damageHalf: 2, // -1 full heart!
          });
        }
        break;
      }

      case 'pipe_then_rocket': {
        // Jump onto safe green pipe, then immediately duck/double-jump over Rocket!
        this.obstacles.push({
          type: 'pipe',
          x: spawnX,
          y: WORLD.GROUND_Y - 48,
          w: 56,
          h: 48,
          harmlessPlatform: true,
        });
        this.obstacles.push({
          type: 'bullet',
          x: spawnX + 340,
          y: WORLD.GROUND_Y - 62,
          w: 58,
          h: 28,
          extraSpeed: 160,
          damageHalf: 2,
        });
        extraPatternWidth = 140;
        break;
      }

      // ===== STAGE 4: BOWSER NIGHT & EXTREME COMBOS =====
      case 'lava_pit': {
        const pitW = Math.min(130, Math.floor(84 + this.speedMult * 18));
        this.pits.push({ x: spawnX, w: pitW });
        extraPatternWidth = pitW + 30;
        this._spawnCoinArc(spawnX + pitW / 2, WORLD.GROUND_Y - 102, 4, 26, 18);
        break;
      }

      case 'double_rocket_bomb': {
        this.obstacles.push({
          type: 'bomb',
          x: spawnX,
          y: WORLD.GROUND_Y - 38,
          w: 36,
          h: 38,
          extraSpeed: 45,
          damageHalf: 2,
        });
        this.obstacles.push({
          type: 'bullet',
          x: spawnX + 330,
          y: WORLD.GROUND_Y - 62,
          w: 58,
          h: 28,
          extraSpeed: 165,
          damageHalf: 2,
        });
        extraPatternWidth = 200;
        break;
      }

      case 'jump_duck_combo': {
        this.obstacles.push({
          type: 'spiked_ball',
          x: spawnX,
          y: WORLD.GROUND_Y - 36,
          w: 36,
          h: 36,
          extraSpeed: 50,
          damageHalf: 1,
        });
        const gap = Math.floor(195 + this.speedMult * 35);
        this.obstacles.push({
          type: 'beam',
          x: spawnX + gap,
          y: WORLD.GROUND_Y - 64,
          w: 105,
          h: 26,
          damageHalf: 1,
        });
        extraPatternWidth = gap + 105;
        break;
      }

      case 'spiked_and_bomb': {
        this.obstacles.push({
          type: 'spiked_ball',
          x: spawnX,
          y: WORLD.GROUND_Y - 36,
          w: 36,
          h: 36,
          extraSpeed: 45,
          damageHalf: 1,
        });
        this.obstacles.push({
          type: 'bomb',
          x: spawnX + 185,
          y: WORLD.GROUND_Y - 38,
          w: 36,
          h: 38,
          extraSpeed: 45,
          damageHalf: 2,
        });
        extraPatternWidth = 210;
        break;
      }
    }

    if (shouldDropBonus) {
      this.items.push({
        type: bonusIsStar ? 'star' : 'mushroom',
        x: spawnX + extraPatternWidth + 80,
        y: WORLD.GROUND_Y - 118, // Rewards double-jump!
        r: 14,
        phase: 0,
      });
    }

    // Gradual spacing: generous in Stage 1, steadily tighter in Stages 2 -> 3 -> 4!
    const stageTighten = st === 1 ? 1.25 : st === 2 ? 1.05 : st === 3 ? 0.92 : 0.82;
    const baseGap = (230 + this.speedMult * 68) * stageTighten;
    const variance = (45 + this.rand() * 90) * stageTighten;
    this.nextSpawnDist = extraPatternWidth + baseGap + variance;
  }

  _spawnCoinArc(centerX, peakY, count, spacing, arcDepth) {
    const mid = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const norm = mid === 0 ? 0 : (i - mid) / mid;
      this.items.push({
        type: 'coin',
        x: centerX + (i - mid) * spacing,
        y: peakY + norm * norm * arcDepth,
        r: 10,
        phase: i * 0.45,
      });
    }
  }

  _updateWorldEntities(dt, dx) {
    for (const pit of this.pits) {
      pit.x -= dx;
    }
    this.pits = this.pits.filter((pit) => pit.x + pit.w > -60);

    for (const obs of this.obstacles) {
      if (obs.stationaryX) {
        obs.y += obs.vy * dt;
        if (obs.y > WORLD.GROUND_Y + 18) {
          obs.defeated = true;
          this._spawnBurst(obs.x + obs.w / 2, WORLD.GROUND_Y - 4, '#ff6d00', 8);
        }
      } else {
        obs.x -= dx + (obs.extraSpeed || 0) * dt;
        if (obs.type === 'paratroopa' || obs.type === 'bee') {
          obs.y = obs.baseY + Math.sin(this.animTime * (obs.type === 'bee' ? 7 : 8) + obs.phase) * 6;
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => !o.defeated && o.x + o.w > -100);

    for (const qb of this.qblocks) {
      qb.x -= dx;
      if (qb.bumpOffset < 0 || qb.bumpVel !== 0) {
        qb.bumpOffset += qb.bumpVel * dt;
        qb.bumpVel += 950 * dt;
        if (qb.bumpOffset >= 0) {
          qb.bumpOffset = 0;
          qb.bumpVel = 0;
        }
      }
    }
    this.qblocks = this.qblocks.filter((qb) => qb.x + qb.size > -60);

    for (const item of this.items) {
      item.x -= dx * (item.type === 'mushroom' ? 0.92 : 1.0);
      if (item.vy !== undefined) {
        item.vy += 950 * dt;
        item.y += item.vy * dt;
        if (item.y > WORLD.GROUND_Y - item.r) {
          item.y = WORLD.GROUND_Y - item.r;
          item.vy = item.type === 'star' ? -260 : 0;
        }
      }
    }
    this.items = this.items.filter((it) => !it.collected && it.x > -60);
  }

  _checkCollisions() {
    const p = this.player;
    const px = p.x + 4;
    const py = p.y + 3;
    const pw = p.w - 8;
    const ph = p.h - 4;

    // 1. Question Blocks
    for (const qb of this.qblocks) {
      if (qb.used) continue;
      if (
        px < qb.x + qb.size &&
        px + pw > qb.x &&
        py < qb.y + qb.size &&
        py + ph > qb.y
      ) {
        if (p.vy < 0 && py > qb.y + qb.size * 0.35) {
          qb.used = true;
          qb.bumpVel = -220;
          p.vy = 60;
          sound.playBump();
          if (qb.reward === 'mushroom') {
            this.items.push({
              type: 'mushroom',
              x: qb.x + qb.size / 2,
              y: qb.y - 12,
              r: 14,
              vy: -240,
              phase: 0,
            });
            this._addPopup(qb.x + qb.size / 2, qb.y - 16, '🍄 NẤM!', '#ff6b6b', 16);
          } else {
            this._collectCoins(3, qb.x + qb.size / 2, qb.y - 12);
          }
        }
      }
    }

    // 2. Collectibles
    for (const item of this.items) {
      if (item.collected) continue;
      const distX = (px + pw / 2) - item.x;
      const distY = (py + ph / 2) - item.y;
      const hitDist = item.r + Math.max(pw, ph) * 0.45;
      if (distX * distX + distY * distY <= hitDist * hitDist) {
        item.collected = true;
        if (item.type === 'coin') {
          this._collectCoins(1, item.x, item.y);
        } else if (item.type === 'mushroom') {
          this._grantMushroomOrAttack(item.x, item.y);
        } else if (item.type === 'star') {
          p.starTimer = WORLD.STAR_DURATION;
          sound.playStar();
          this._spawnBurst(item.x, item.y, '#ffe066', 14);
          this._addPopup(p.x + p.w / 2, p.y - 14, '⭐ BẤT TỬ!', '#ffe066', 18);
        }
      }
    }

    // 3. Obstacles & Enemies
    for (const obs of this.obstacles) {
      if (obs.defeated) continue;
      // Normal green pipes are safe platforms — NEVER damage!
      if (obs.harmlessPlatform) continue;
      if (obs.type === 'bullet' && obs.x > WORLD.WIDTH - 4) continue;

      let ox, oy, ow, oh;
      if (obs.type === 'piranha') {
        // ONLY the biting Piranha Plant head on top hurts you!
        ox = obs.x + 6;
        oy = obs.y - 30;
        ow = obs.w - 12;
        oh = 34;
      } else {
        ox = obs.x + 4;
        oy = obs.y + 3;
        ow = obs.w - 8;
        oh = obs.h - 5;
      }

      if (px < ox + ow && px + pw > ox && py < oy + oh && py + ph > oy) {
        // Star power smashes everything!
        if (p.starTimer > 0) {
          obs.defeated = true;
          sound.playStomp();
          this._spawnBurst(obs.x + obs.w / 2, obs.y + obs.h / 2, '#ffe066', 12);
          this._collectCoins(2, obs.x + obs.w / 2, obs.y);
          continue;
        }

        // Stompable enemies (Nấm Goomba, Ong Bee, Rùa Bay Paratroopa!)
        if (obs.stompable && p.vy > 0 && (py + ph) - oy < 26) {
          obs.defeated = true;
          p.vy = WORLD.JUMP_VELOCITY * 0.72;
          p.jumpsLeft = Math.max(p.jumpsLeft, 1); // Bonus air jump after stomping!
          sound.playStomp();
          const fIcon = this.charDef.food.icon;
          const burstColor = obs.type === 'bee' ? '#ffd43b' : '#c97a40';
          const label = obs.type === 'bee'
            ? `GIẬM ONG +3${fIcon}`
            : obs.type === 'paratroopa'
              ? `GIẬM RÙA +3${fIcon}`
              : `GIẬM NẤM +3${fIcon}`;
          this._spawnBurst(obs.x + obs.w / 2, obs.y + obs.h / 2, burstColor, 12);
          this._collectCoins(3, obs.x + obs.w / 2, obs.y - 10, label);
          continue;
        }

        if (p.invincibleTimer <= 0) {
          this._takeDamage(obs);
          if (!this.alive) return;
        }
      }
    }
  }

  _collectCoins(amount, x, y, customLabel = null) {
    this.coins += amount;
    this.coinMeter += amount;
    const food = this.charDef.food;
    sound.playCoin();
    this._spawnBurst(x, y, food.color, 6);
    this._addPopup(x, y - 10, customLabel || `+${amount} ${food.icon}`, '#ffe066', 15);

    if (this.coinMeter >= WORLD.COINS_FOR_POWER) {
      this.coinMeter -= WORLD.COINS_FOR_POWER;
      this._grantMushroomOrAttack(this.player.x + this.player.w / 2, this.player.y);
    }
  }

  _grantMushroomOrAttack(x, y) {
    if (this.halfHearts < WORLD.MAX_HALF_HEARTS) {
      // Restore up to +1 full heart (2 half-hearts)
      const gained = Math.min(2, WORLD.MAX_HALF_HEARTS - this.halfHearts);
      this.halfHearts += gained;
      sound.playMushroom();
      this._spawnBurst(x, y, '#69db7c', 12);
      this._addPopup(x, y - 16, gained === 2 ? '🍄 +1 TIM!' : '🍄 +½ TIM!', '#69db7c', 18);
    } else if (!this.player.hasMushroomShield) {
      this.player.hasMushroomShield = true;
      sound.playMushroom();
      this._spawnBurst(x, y, '#ff4d6d', 12);
      this._addPopup(x, y - 16, '🍄 SIÊU KHIÊN!', '#ffd43b', 18);
    } else {
      this.attacksSent++;
      sound.playAttack();
      this._spawnBurst(x, y, '#ff2a44', 14);
      this._addPopup(x, y - 16, '🚀 BẮN TÊN LỬA SANG ĐỐI THỦ!', '#ff6b7b', 17);
      if (this.onSendAttack) {
        this.onSendAttack(this.playerIndex);
      }
    }
  }

  _damageFromLava() {
    const p = this.player;
    this.shakeTime = 0.32;
    this.damageFlash = 1.0;
    this._spawnBurst(p.x + p.w / 2, WORLD.GROUND_Y + 4, '#ff6d00', 18);

    this.halfHearts = Math.max(0, this.halfHearts - 2); // 1 full heart
    if (this.halfHearts <= 0) {
      this._instantKO('Rơi xuống Hố Nham Thạch!', '#ff6d00');
    } else {
      p.invincibleTimer = WORLD.INVINCIBLE_AFTER_HIT;
      sound.playExplosion();
      this._addPopup(p.x + p.w / 2, WORLD.GROUND_Y - 38, '🌋 -1 ❤️ NHẢY LÊN!', '#ff9f1c', 18);
    }
  }

  _takeDamage(obs) {
    const p = this.player;
    const dmgHalf = obs.damageHalf || 1; // 1 = half heart, 2 = full heart!
    const isExplosive = obs.type === 'bomb' || obs.type === 'bullet' || obs.type === 'fireball';

    this.shakeTime = isExplosive ? 0.36 : 0.24;
    this.damageFlash = 1.0;

    if (obs.type !== 'piranha' && obs.type !== 'beam') {
      obs.defeated = true;
    }

    // Mushroom Shield absorbs 1 hit
    if (p.hasMushroomShield) {
      p.hasMushroomShield = false;
      p.invincibleTimer = WORLD.INVINCIBLE_AFTER_HIT;
      sound.playHit();
      this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#ffe066', 14);
      this._addPopup(p.x + p.w / 2, p.y - 16, '💥 VỠ KHIÊN!', '#ffd166', 18);
      return;
    }

    this.halfHearts = Math.max(0, this.halfHearts - dmgHalf);
    if (this.halfHearts <= 0) {
      const reason = obs.type === 'bomb'
        ? 'Trúng Bom Nổ!'
        : obs.type === 'bullet'
          ? 'Trúng Tên Lửa!'
          : obs.type === 'piranha'
            ? 'Bị Hoa Ăn Thịt cắn!'
            : 'Hết mạng do va chạm!';
      this._instantKO(reason, isExplosive ? '#ff6d00' : '#ff4d6d');
    } else {
      p.invincibleTimer = WORLD.INVINCIBLE_AFTER_HIT;
      if (isExplosive) {
        sound.playExplosion();
        this._spawnBurst(obs.x + obs.w / 2, obs.y + obs.h / 2, '#ff8800', 22);
      } else {
        sound.playHit();
        this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#ff5768', 12);
      }
      const dmgLabel = dmgHalf >= 2 ? '💥 -1 ❤️' : '-½ ❤️';
      this._addPopup(p.x + p.w / 2, p.y - 16, dmgLabel, dmgHalf >= 2 ? '#ff4d6d' : '#ff9ebb', dmgHalf >= 2 ? 20 : 17);
    }
  }

  _instantKO(reason, color) {
    const p = this.player;
    this.halfHearts = 0;
    this.alive = false;
    this.koTime = this.elapsed;
    this.koReason = reason;
    this.shakeTime = 0.36;
    this.damageFlash = 1.0;
    sound.playKO();
    this._spawnBurst(p.x + p.w / 2, Math.min(p.y + p.h / 2, WORLD.GROUND_Y), color, 26);
    this._addPopup(p.x + p.w / 2, Math.min(p.y - 12, WORLD.GROUND_Y - 30), '💀 BỊ LOẠI!', '#ff6b7b', 22);
  }

  _updateWeather(dt) {
    for (const w of this.weather) {
      w.x += (w.vx - this.speed * 0.18) * dt;
      w.y += w.vy * dt;
      w.rot += w.vrot * dt;
      if (w.x < -20) w.x = WORLD.WIDTH + 20;
      if (w.y > WORLD.GROUND_Y + 10) {
        w.y = -10;
        w.x = Math.random() * WORLD.WIDTH;
      }
    }
  }

  _spawnParticle(x, y, vx, vy, color, size, life) {
    this.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
  }

  _spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 70 + Math.random() * 150;
      this._spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 40, color, 3 + Math.random() * 3, 0.45);
    }
  }

  _addPopup(x, y, text, color, size = 16) {
    this.popups.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
  }

  _updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  _updateRings(dt) {
    for (const r of this.rings) {
      r.life -= dt;
      const prog = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * prog;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
  }

  _updatePopups(dt) {
    for (const pop of this.popups) {
      pop.y -= 42 * dt;
      pop.life -= dt;
    }
    this.popups = this.popups.filter((pop) => pop.life > 0);
  }
}

window.MarioDuel.RunnerInstance = RunnerInstance;
})();
