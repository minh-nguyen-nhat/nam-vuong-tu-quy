(function () {
const { WORLD, STAGES, CHARACTERS, PRINCESS_LINES, sound, RunnerInstance, renderRunnerCanvas, drawCharacterSprite } = window.MarioDuel;

// DOM Elements
const canvasP1 = document.getElementById('canvasP1');
const canvasP2 = document.getElementById('canvasP2');
const ctxP1 = canvasP1.getContext('2d');
const ctxP2 = canvasP2.getContext('2d');

const globalTimerEl = document.getElementById('globalTimer');
const globalSpeedEl = document.getElementById('globalSpeed');
const globalStageEl = document.getElementById('globalStage');
const princessCalloutEl = document.getElementById('princessCallout');

const p1CharNameEl = document.getElementById('p1CharName');
const p2CharNameEl = document.getElementById('p2CharName');
const p1HeartsEl = document.getElementById('p1Hearts');
const p2HeartsEl = document.getElementById('p2Hearts');
const p1FoodIconEl = document.getElementById('p1FoodIcon');
const p2FoodIconEl = document.getElementById('p2FoodIcon');
const p1CoinsEl = document.getElementById('p1Coins');
const p2CoinsEl = document.getElementById('p2Coins');
const p1DistEl = document.getElementById('p1Dist');
const p2DistEl = document.getElementById('p2Dist');
const p1PowerFillEl = document.getElementById('p1PowerFill');
const p2PowerFillEl = document.getElementById('p2PowerFill');
const p1PowerLabelEl = document.getElementById('p1PowerLabel');
const p2PowerLabelEl = document.getElementById('p2PowerLabel');

const p1KoOverlay = document.getElementById('p1KoOverlay');
const p2KoOverlay = document.getElementById('p2KoOverlay');
const p1KoStatsEl = document.getElementById('p1KoStats');
const p2KoStatsEl = document.getElementById('p2KoStats');

const selectOverlay = document.getElementById('selectOverlay');
const countdownOverlay = document.getElementById('countdownOverlay');
const countdownNumber = document.getElementById('countdownNumber');
const pauseOverlay = document.getElementById('pauseOverlay');
const victoryOverlay = document.getElementById('victoryOverlay');

const p1CharCardsEl = document.getElementById('p1CharCards');
const p2CharCardsEl = document.getElementById('p2CharCards');
const p1ReadyBtn = document.getElementById('p1ReadyBtn');
const p2ReadyBtn = document.getElementById('p2ReadyBtn');
const btnStartGame = document.getElementById('btnStartGame');
const btnSound = document.getElementById('btnSound');
const btnMusic = document.getElementById('btnMusic');
const btnPause = document.getElementById('btnPause');
const btnBackMenu = document.getElementById('btnBackMenu');
const btnResume = document.getElementById('btnResume');
const btnRestartFromPause = document.getElementById('btnRestartFromPause');
const btnMenuFromPause = document.getElementById('btnMenuFromPause');
const btnRematch = document.getElementById('btnRematch');
const btnChangeChars = document.getElementById('btnChangeChars');

// State
let gameState = 'SELECT'; // SELECT | COUNTDOWN | PLAYING | PAUSED | FINISHED
let p1SelectedIdx = 0; // Xuân (Thỏ Xuân)
let p2SelectedIdx = 1; // Hạ (Cáo Hạ)
let p1Ready = false;
let p2Ready = false;

let runner1 = null;
let runner2 = null;
let lastSpeedMilestone = 1;
let finishDelayTimer = 0;
let pendingWinner = null;
let lastFrameTime = performance.now();
let previewAnimTime = 0;
let previewCanvases = [];

// Keyboard state keyed by physical e.code (works seamlessly with Vietnamese IME!)
const keysDown = new Set();

function setupCanvasResolution(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(canvas.width / WORLD.WIDTH, 0, 0, canvas.height / WORLD.HEIGHT, 0, 0);
}

function handleResize() {
  setupCanvasResolution(canvasP1, ctxP1);
  setupCanvasResolution(canvasP2, ctxP2);
}

window.addEventListener('resize', handleResize);

// Build Character Selection Cards
function buildCharacterCards() {
  previewCanvases = [];
  p1CharCardsEl.innerHTML = '';
  p2CharCardsEl.innerHTML = '';

  CHARACTERS.forEach((ch, idx) => {
    const card1 = createCharCard(ch, idx, 1);
    const card2 = createCharCard(ch, idx, 2);
    p1CharCardsEl.appendChild(card1);
    p2CharCardsEl.appendChild(card2);
  });

  refreshSelectionUI();
}

function createCharCard(ch, idx, playerNum) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'char-card';
  card.dataset.idx = String(idx);

  const canvas = document.createElement('canvas');
  canvas.width = 144;
  canvas.height = 144;
  canvas.className = 'char-preview-canvas';
  previewCanvases.push({ canvas, charDef: ch, playerNum, idx });

  const tag = document.createElement('span');
  tag.className = 'char-season-tag';
  tag.style.background = ch.tagBg;
  tag.textContent = ch.seasonTag;

  const title = document.createElement('div');
  title.className = 'char-card-title';
  title.textContent = ch.name;

  const desc = document.createElement('div');
  desc.className = 'char-card-desc';
  desc.textContent = `${ch.tagline} · Thích ${ch.food.icon} ${ch.food.label}`;

  card.append(canvas, tag, title, desc);
  card.addEventListener('click', () => {
    sound.ensureContext();
    sound.playSelect();
    if (playerNum === 1) {
      p1SelectedIdx = idx;
      p1Ready = false;
    } else {
      p2SelectedIdx = idx;
      p2Ready = false;
    }
    refreshSelectionUI();
    initIdlePreviewRunners();
  });

  return card;
}

function refreshSelectionUI() {
  [...p1CharCardsEl.children].forEach((el, i) => {
    el.classList.toggle('selected-p1', i === p1SelectedIdx);
  });
  [...p2CharCardsEl.children].forEach((el, i) => {
    el.classList.toggle('selected-p2', i === p2SelectedIdx);
  });

  p1ReadyBtn.classList.toggle('is-ready', p1Ready);
  p1ReadyBtn.textContent = p1Ready
    ? `✅ P1 Sẵn sàng (${CHARACTERS[p1SelectedIdx].name})`
    : 'Chưa sẵn sàng — Nhấn W hoặc Bấm';

  p2ReadyBtn.classList.toggle('is-ready', p2Ready);
  p2ReadyBtn.textContent = p2Ready
    ? `✅ P2 Sẵn sàng (${CHARACTERS[p2SelectedIdx].name})`
    : 'Chưa sẵn sàng — Nhấn ↑ hoặc Bấm';

  p1CharNameEl.textContent = CHARACTERS[p1SelectedIdx].name;
  p2CharNameEl.textContent = CHARACTERS[p2SelectedIdx].name;
  p1FoodIconEl.textContent = CHARACTERS[p1SelectedIdx].food.icon;
  p2FoodIconEl.textContent = CHARACTERS[p2SelectedIdx].food.icon;
}

function toggleReady(playerNum) {
  sound.ensureContext();
  if (playerNum === 1) {
    p1Ready = !p1Ready;
  } else {
    p2Ready = !p2Ready;
  }
  sound.playReady();
  refreshSelectionUI();

  if (p1Ready && p2Ready) {
    startCountdownAndMatch();
  }
}

p1ReadyBtn.addEventListener('click', () => toggleReady(1));
p2ReadyBtn.addEventListener('click', () => toggleReady(2));
btnStartGame.addEventListener('click', () => {
  sound.ensureContext();
  startCountdownAndMatch();
});

btnSound.addEventListener('click', () => {
  sound.ensureContext();
  sound.sfxEnabled = !sound.sfxEnabled;
  btnSound.classList.toggle('muted', !sound.sfxEnabled);
  btnSound.textContent = sound.sfxEnabled ? '🔊 Âm thanh' : '🔇 Tắt tiếng';
});

btnMusic.addEventListener('click', () => {
  sound.ensureContext();
  sound.musicEnabled = !sound.musicEnabled;
  btnMusic.classList.toggle('muted', !sound.musicEnabled);
  btnMusic.textContent = sound.musicEnabled ? '🎵 Nhạc' : '🎵 Tắt nhạc';
});

btnPause.addEventListener('click', () => togglePause());
btnResume.addEventListener('click', () => togglePause(false));
btnRestartFromPause.addEventListener('click', () => startCountdownAndMatch());
btnMenuFromPause.addEventListener('click', () => openCharacterSelect());
btnBackMenu.addEventListener('click', () => openCharacterSelect());
btnRematch.addEventListener('click', () => startCountdownAndMatch());
btnChangeChars.addEventListener('click', () => openCharacterSelect());

function handlePvpAttack(senderPlayerIdx) {
  if (senderPlayerIdx === 1 && runner2 && runner2.alive) {
    runner2.receiveAttack();
  } else if (senderPlayerIdx === 2 && runner1 && runner1.alive) {
    runner1.receiveAttack();
  }
}

function initIdlePreviewRunners() {
  const seed = 202612;
  runner1 = new RunnerInstance(1, CHARACTERS[p1SelectedIdx], seed, handlePvpAttack);
  runner2 = new RunnerInstance(2, CHARACTERS[p2SelectedIdx], seed, handlePvpAttack);
  updatePlayerHUD(runner1, p1HeartsEl, p1CoinsEl, p1DistEl, p1PowerFillEl, p1PowerLabelEl);
  updatePlayerHUD(runner2, p2HeartsEl, p2CoinsEl, p2DistEl, p2PowerFillEl, p2PowerLabelEl);
}

function openCharacterSelect() {
  gameState = 'SELECT';
  sound.stopBgm();
  p1Ready = false;
  p2Ready = false;
  pendingWinner = null;
  finishDelayTimer = 0;

  selectOverlay.classList.remove('hidden');
  pauseOverlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  countdownOverlay.classList.add('hidden');
  p1KoOverlay.classList.add('hidden');
  p2KoOverlay.classList.add('hidden');
  btnPause.classList.add('hidden');
  btnBackMenu.classList.add('hidden');

  globalTimerEl.textContent = '00:00.0';
  globalSpeedEl.textContent = '1.0x';
  globalStageEl.textContent = 'Cấp 1';
  princessCalloutEl.textContent = 'Công Chúa đang chờ anh hùng!';

  refreshSelectionUI();
  initIdlePreviewRunners();
}

let countdownTimeouts = [];
function clearCountdowns() {
  countdownTimeouts.forEach((id) => clearTimeout(id));
  countdownTimeouts = [];
}

function startCountdownAndMatch() {
  clearCountdowns();
  sound.ensureContext();
  sound.stopBgm();

  const matchSeed = Math.floor(Math.random() * 1000000000);
  runner1 = new RunnerInstance(1, CHARACTERS[p1SelectedIdx], matchSeed, handlePvpAttack);
  runner2 = new RunnerInstance(2, CHARACTERS[p2SelectedIdx], matchSeed, handlePvpAttack);
  lastSpeedMilestone = 1;
  pendingWinner = null;
  finishDelayTimer = 0;

  selectOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  p1KoOverlay.classList.add('hidden');
  p2KoOverlay.classList.add('hidden');
  btnPause.classList.remove('hidden');
  btnBackMenu.classList.remove('hidden');

  refreshSelectionUI();
  globalTimerEl.textContent = '00:00.0';
  globalSpeedEl.textContent = '1.0x';
  globalStageEl.textContent = 'Cấp 1';
  princessCalloutEl.textContent = 'Chuẩn bị xuất phát giải cứu Công Chúa!';
  updatePlayerHUD(runner1, p1HeartsEl, p1CoinsEl, p1DistEl, p1PowerFillEl, p1PowerLabelEl);
  updatePlayerHUD(runner2, p2HeartsEl, p2CoinsEl, p2DistEl, p2PowerFillEl, p2PowerLabelEl);

  gameState = 'COUNTDOWN';
  countdownOverlay.classList.remove('hidden');

  const steps = ['3', '2', '1', 'CHẠY!'];
  steps.forEach((label, idx) => {
    const id = setTimeout(() => {
      if (gameState !== 'COUNTDOWN') return;
      countdownNumber.textContent = label;
      countdownNumber.style.animation = 'none';
      void countdownNumber.offsetWidth;
      countdownNumber.style.animation = 'countPop 0.65s ease-out';
      sound.playCountdown(idx === steps.length - 1);

      if (idx === steps.length - 1) {
        gameState = 'PLAYING';
        sound.setBgmSpeed(1.0);
        sound.startBgm();
        const hideId = setTimeout(() => {
          countdownOverlay.classList.add('hidden');
        }, 480);
        countdownTimeouts.push(hideId);
      }
    }, idx * 650);
    countdownTimeouts.push(id);
  });
}

function togglePause(forcePause = null) {
  if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;
  const shouldPause = forcePause !== null ? forcePause : gameState === 'PLAYING';
  if (shouldPause) {
    gameState = 'PAUSED';
    pauseOverlay.classList.remove('hidden');
    sound.stopBgm();
  } else {
    gameState = 'PLAYING';
    pauseOverlay.classList.add('hidden');
    sound.startBgm();
  }
}

// Keyboard handling
window.addEventListener('keydown', (e) => {
  const gameCodes = [
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'Enter', 'Escape', 'KeyP', 'KeyM',
  ];
  if (gameCodes.includes(e.code)) {
    e.preventDefault();
  }

  if (e.repeat) {
    keysDown.add(e.code);
    return;
  }

  keysDown.add(e.code);
  sound.ensureContext();

  if (e.code === 'KeyM') {
    btnSound.click();
    return;
  }

  if (gameState === 'SELECT') {
    if (e.code === 'KeyA') {
      p1SelectedIdx = (p1SelectedIdx + CHARACTERS.length - 1) % CHARACTERS.length;
      p1Ready = false;
      sound.playSelect();
      refreshSelectionUI();
      initIdlePreviewRunners();
    } else if (e.code === 'KeyD') {
      p1SelectedIdx = (p1SelectedIdx + 1) % CHARACTERS.length;
      p1Ready = false;
      sound.playSelect();
      refreshSelectionUI();
      initIdlePreviewRunners();
    } else if (e.code === 'KeyW') {
      toggleReady(1);
    } else if (e.code === 'ArrowLeft') {
      p2SelectedIdx = (p2SelectedIdx + CHARACTERS.length - 1) % CHARACTERS.length;
      p2Ready = false;
      sound.playSelect();
      refreshSelectionUI();
      initIdlePreviewRunners();
    } else if (e.code === 'ArrowRight') {
      p2SelectedIdx = (p2SelectedIdx + 1) % CHARACTERS.length;
      p2Ready = false;
      sound.playSelect();
      refreshSelectionUI();
      initIdlePreviewRunners();
    } else if (e.code === 'ArrowUp') {
      toggleReady(2);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      startCountdownAndMatch();
    }
  } else if (gameState === 'PLAYING' || gameState === 'PAUSED') {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
    }
  } else if (gameState === 'FINISHED') {
    if (e.code === 'Enter' || e.code === 'Space') {
      startCountdownAndMatch();
    }
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

window.addEventListener('blur', () => {
  keysDown.clear();
});

function formatTime(sec) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function renderHeartSvg(state, idPrefix) {
  // state: 'full' | 'half' | 'empty'
  const heartPath = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  if (state === 'full') {
    return `<svg class="heart-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${heartPath}" fill="#ff3b5c" stroke="#66071d" stroke-width="1.6"/></svg>`;
  }
  if (state === 'half') {
    return `<svg class="heart-svg" viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${idPrefix}"><rect x="0" y="0" width="12" height="24"/></clipPath></defs><path d="${heartPath}" fill="#2b2f4a" stroke="#66071d" stroke-width="1.6"/><path d="${heartPath}" fill="#ff3b5c" clip-path="url(#${idPrefix})"/></svg>`;
  }
  return `<svg class="heart-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${heartPath}" fill="#2b2f4a" stroke="#474e75" stroke-width="1.6"/></svg>`;
}

function updatePlayerHUD(runner, heartsEl, coinsEl, distEl, fillEl, labelEl) {
  const totalSlots = WORLD.MAX_HALF_HEARTS / 2;
  let html = '';
  for (let i = 0; i < totalSlots; i++) {
    const slotUnits = runner.halfHearts - i * 2;
    const st = slotUnits >= 2 ? 'full' : slotUnits === 1 ? 'half' : 'empty';
    html += renderHeartSvg(st, `hh_${runner.playerIndex}_${i}`);
  }
  if (runner.alive && runner.player.hasMushroomShield) {
    html += '<span title="Siêu Khiên Nấm">🛡️</span>';
  }
  if (runner.alive && runner.player.starTimer > 0) {
    html += '<span title="Sao Bất Tử">⭐</span>';
  }
  heartsEl.innerHTML = html;
  coinsEl.textContent = String(runner.coins);
  distEl.textContent = `${runner.distance}m`;
  distEl.parentElement.classList.toggle('milestone-flash', runner.milestoneFlashTimer > 0);

  const pct = Math.min(100, (runner.coinMeter / WORLD.COINS_FOR_POWER) * 100);
  fillEl.style.width = `${pct}%`;
  let nextReward = '🍄 Hồi Tim';
  if (runner.halfHearts >= WORLD.MAX_HALF_HEARTS) {
    nextReward = runner.player.hasMushroomShield ? '🚀 Bắn Tên Lửa!' : '🛡️ Siêu Khiên';
  }
  const food = runner.charDef.food;
  labelEl.textContent = `${runner.coinMeter}/${WORLD.COINS_FOR_POWER} ${food.icon} ${food.name} → ${nextReward}`;
}

function showVictoryScreen() {
  gameState = 'FINISHED';
  sound.stopBgm();
  sound.playVictory();

  const t1 = runner1.alive ? runner1.elapsed : (runner1.koTime ?? runner1.elapsed);
  const t2 = runner2.alive ? runner2.elapsed : (runner2.koTime ?? runner2.elapsed);

  let winner = pendingWinner; // 1 | 2 | 0 (draw)
  if (winner === null) {
    if (runner1.alive && !runner2.alive) winner = 1;
    else if (runner2.alive && !runner1.alive) winner = 2;
    else if (Math.abs(t1 - t2) > 0.05) winner = t1 > t2 ? 1 : 2;
    else if (runner1.coins !== runner2.coins) winner = runner1.coins > runner2.coins ? 1 : 2;
    else winner = 0;
  }

  const titleEl = document.getElementById('victoryTitle');
  const storyEl = document.getElementById('victoryStory');
  const scoreCardP1 = document.getElementById('scoreCardP1');
  const scoreCardP2 = document.getElementById('scoreCardP2');

  scoreCardP1.classList.toggle('winner-card', winner === 1);
  scoreCardP2.classList.toggle('winner-card', winner === 2);

  if (winner === 1) {
    titleEl.textContent = `🏆 NGƯỜI CHƠI 1 CHIẾN THẮNG!`;
    storyEl.textContent = `${runner1.charDef.name} đã trụ lại lâu nhất và giải cứu thành công Công Chúa!`;
  } else if (winner === 2) {
    titleEl.textContent = `🏆 NGƯỜI CHƠI 2 CHIẾN THẮNG!`;
    storyEl.textContent = `${runner2.charDef.name} đã trụ lại lâu nhất và giải cứu thành công Công Chúa!`;
  } else {
    titleEl.textContent = `🤝 HÒA NHAU KỊCH TÍNH!`;
    storyEl.textContent = `Cả ${runner1.charDef.name} và ${runner2.charDef.name} cùng trụ ngang tài ngang sức!`;
  }

  document.getElementById('resP1Char').textContent = runner1.charDef.name;
  document.getElementById('resP2Char').textContent = runner2.charDef.name;
  document.getElementById('resP1Time').textContent = `${t1.toFixed(1)} giây`;
  document.getElementById('resP2Time').textContent = `${t2.toFixed(1)} giây`;
  document.getElementById('resP1Coins').textContent = `${runner1.coins} ${runner1.charDef.food.icon} ${runner1.charDef.food.label}`;
  document.getElementById('resP2Coins').textContent = `${runner2.coins} ${runner2.charDef.food.icon} ${runner2.charDef.food.label}`;
  document.getElementById('resP1Dist').textContent = `${runner1.distance}m`;
  document.getElementById('resP2Dist').textContent = `${runner2.distance}m`;

  const maxSpd = Math.max(runner1.speedMult, runner2.speedMult);
  document.getElementById('victoryMeta').textContent = `⚡ Tốc độ cực đại đạt được: ${maxSpd.toFixed(2)}x`;

  victoryOverlay.classList.remove('hidden');
}

function renderCharacterSelectPreviews(timeSec) {
  if (gameState !== 'SELECT') return;
  for (const item of previewCanvases) {
    const ctx = item.canvas.getContext('2d');
    ctx.clearRect(0, 0, 144, 144);
    const isSel =
      (item.playerNum === 1 && item.idx === p1SelectedIdx) ||
      (item.playerNum === 2 && item.idx === p2SelectedIdx);
    drawCharacterSprite(ctx, item.charDef, {
      cx: 72,
      bottomY: 126,
      scale: isSel ? 1.52 : 1.32,
      crouching: false,
      onGround: true,
      vy: 0,
      runPhase: isSel ? timeSec * 12 : timeSec * 3,
      timeSec,
    });
  }
}

function tick(now) {
  const rawDt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  const dt = Math.min(0.04, Math.max(0.001, rawDt));
  previewAnimTime += dt;

  handleResize();

  if (gameState === 'PLAYING' && runner1 && runner2) {
    const p1Input = {
      left: keysDown.has('KeyA'),
      right: keysDown.has('KeyD'),
      up: keysDown.has('KeyW'),
      down: keysDown.has('KeyS'),
    };
    const p2Input = {
      left: keysDown.has('ArrowLeft'),
      right: keysDown.has('ArrowRight'),
      up: keysDown.has('ArrowUp'),
      down: keysDown.has('ArrowDown'),
    };

    runner1.update(dt, p1Input);
    runner2.update(dt, p2Input);

    // Update top bar time, speed, stage & princess callout
    const leadElapsed = Math.max(runner1.elapsed, runner2.elapsed);
    const leadSpeed = Math.max(runner1.speedMult, runner2.speedMult);
    const leadStage = Math.max(runner1.stage, runner2.stage);
    globalTimerEl.textContent = formatTime(leadElapsed);
    globalSpeedEl.textContent = `${leadSpeed.toFixed(1)}x`;
    globalStageEl.textContent = `Cấp ${leadStage}`;
    sound.setBgmSpeed(leadSpeed);

    const lineIdx = Math.floor(leadElapsed / 6) % PRINCESS_LINES.length;
    princessCalloutEl.textContent = PRINCESS_LINES[lineIdx];

    // Speed milestone fanfare every +0.3x!
    const currentMilestone = Math.floor((leadSpeed - 1.0) / 0.3) + 1;
    if (currentMilestone > lastSpeedMilestone && (runner1.alive || runner2.alive)) {
      lastSpeedMilestone = currentMilestone;
      sound.playSpeedUp();
      if (runner1.alive) runner1._addPopup(WORLD.WIDTH / 2, 130, `⚡ TĂNG TỐC ${leadSpeed.toFixed(1)}x!`, '#ffd166', 22);
      if (runner2.alive) runner2._addPopup(WORLD.WIDTH / 2, 130, `⚡ TĂNG TỐC ${leadSpeed.toFixed(1)}x!`, '#ffd166', 22);
    }

    // Check KO overlays
    if (!runner1.alive && p1KoOverlay.classList.contains('hidden')) {
      p1KoOverlay.classList.remove('hidden');
      p1KoStatsEl.textContent = `${runner1.koReason} · Trụ ${runner1.koTime.toFixed(1)}s · ${runner1.coins} ${runner1.charDef.food.icon}`;
    }
    if (!runner2.alive && p2KoOverlay.classList.contains('hidden')) {
      p2KoOverlay.classList.remove('hidden');
      p2KoStatsEl.textContent = `${runner2.koReason} · Trụ ${runner2.koTime.toFixed(1)}s · ${runner2.coins} ${runner2.charDef.food.icon}`;
    }

    // Competitive Victory Check: Whoever survives longest wins!
    if (!runner1.alive || !runner2.alive) {
      if (pendingWinner === null) {
        if (runner1.alive && !runner2.alive) {
          pendingWinner = 1;
        } else if (runner2.alive && !runner1.alive) {
          pendingWinner = 2;
        } else {
          // Both KO'd on the exact same frame -> tie-break by gold coins
          if (runner1.coins > runner2.coins) pendingWinner = 1;
          else if (runner2.coins > runner1.coins) pendingWinner = 2;
          else pendingWinner = 0;
        }
        finishDelayTimer = 0.85;
      } else {
        finishDelayTimer -= dt;
        if (finishDelayTimer <= 0) {
          showVictoryScreen();
        }
      }
    }

    updatePlayerHUD(runner1, p1HeartsEl, p1CoinsEl, p1DistEl, p1PowerFillEl, p1PowerLabelEl);
    updatePlayerHUD(runner2, p2HeartsEl, p2CoinsEl, p2DistEl, p2PowerFillEl, p2PowerLabelEl);
  } else if (runner1 && runner2) {
    // Gentle idle animation on select/countdown background
    runner1.animTime += dt * 0.6;
    runner2.animTime += dt * 0.6;
  }

  if (runner1 && runner2) {
    renderRunnerCanvas(ctxP1, runner1, previewAnimTime);
    renderRunnerCanvas(ctxP2, runner2, previewAnimTime);
  }

  renderCharacterSelectPreviews(previewAnimTime);
  requestAnimationFrame(tick);
}

// Initialize
buildCharacterCards();
initIdlePreviewRunners();
handleResize();
requestAnimationFrame(tick);
})();
