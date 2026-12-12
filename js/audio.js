class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmSpeedMult = 1.0;
    this.bgmPlaying = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'square', volume = 0.08, delay = 0, freqEnd = null) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect() {
    this.playTone(520, 0.06, 'square', 0.06, 0, 740);
  }

  playReady() {
    this.playTone(587, 0.07, 'triangle', 0.09, 0);
    this.playTone(880, 0.11, 'triangle', 0.09, 0.07);
  }

  playJump() {
    this.playTone(260, 0.14, 'square', 0.07, 0, 620);
  }

  playDoubleJump() {
    this.playTone(390, 0.1, 'square', 0.07, 0, 760);
    this.playTone(580, 0.12, 'triangle', 0.08, 0.05, 980);
  }

  playExplosion() {
    this.playTone(150, 0.22, 'sawtooth', 0.12, 0, 42);
    this.playTone(95, 0.28, 'square', 0.1, 0.04, 34);
  }

  playCrouch() {
    this.playTone(220, 0.06, 'triangle', 0.05, 0, 140);
  }

  playCoin() {
    this.playTone(987.77, 0.07, 'square', 0.07, 0);
    this.playTone(1318.51, 0.16, 'square', 0.07, 0.065);
  }

  playMushroom() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, i) => {
      this.playTone(n, 0.08, 'square', 0.075, i * 0.055);
    });
  }

  playStar() {
    const notes = [659, 784, 988, 1318, 988, 1318];
    notes.forEach((n, i) => {
      this.playTone(n, 0.07, 'triangle', 0.09, i * 0.05);
    });
  }

  playStomp() {
    this.playTone(440, 0.09, 'sawtooth', 0.08, 0, 160);
    this.playTone(620, 0.1, 'square', 0.07, 0.05, 880);
  }

  playBump() {
    this.playTone(170, 0.09, 'triangle', 0.1, 0, 100);
  }

  playHit() {
    this.playTone(300, 0.12, 'sawtooth', 0.1, 0, 110);
    this.playTone(180, 0.18, 'square', 0.09, 0.08, 70);
  }

  playKO() {
    const notes = [440, 392, 349, 293, 220];
    notes.forEach((n, i) => {
      this.playTone(n, 0.13, 'sawtooth', 0.09, i * 0.09, n * 0.88);
    });
  }

  playCountdown(isGo = false) {
    if (isGo) {
      this.playTone(880, 0.1, 'square', 0.09, 0);
      this.playTone(1174.66, 0.24, 'square', 0.1, 0.09);
    } else {
      this.playTone(523.25, 0.11, 'square', 0.08, 0);
    }
  }

  playSpeedUp() {
    this.playTone(523.25, 0.07, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.07, 'triangle', 0.08, 0.06);
    this.playTone(783.99, 0.11, 'triangle', 0.09, 0.12);
  }

  // Classic Chrome Dino 100-point crisp double-beep!
  playMilestone() {
    this.playTone(1046.5, 0.075, 'square', 0.075, 0);
    this.playTone(1567.98, 0.17, 'square', 0.08, 0.085);
  }

  playAttack() {
    this.playTone(680, 0.08, 'sawtooth', 0.085, 0, 260);
    this.playTone(920, 0.12, 'square', 0.075, 0.07, 420);
  }

  playNightShift(enteringNight) {
    if (enteringNight) {
      this.playTone(392, 0.12, 'triangle', 0.07, 0, 220);
      this.playTone(293.66, 0.2, 'triangle', 0.07, 0.1, 164.81);
    } else {
      this.playTone(330, 0.1, 'triangle', 0.07, 0, 523.25);
      this.playTone(523.25, 0.16, 'triangle', 0.07, 0.09, 659.25);
    }
  }

  playVictory() {
    const melody = [
      [523.25, 0.1, 0],
      [659.25, 0.1, 0.11],
      [783.99, 0.1, 0.22],
      [1046.5, 0.22, 0.33],
      [783.99, 0.1, 0.57],
      [1046.5, 0.36, 0.69],
    ];
    melody.forEach(([f, d, t]) => this.playTone(f, d, 'square', 0.085, t));
  }

  setBgmSpeed(mult) {
    this.bgmSpeedMult = Math.max(1.0, Math.min(1.65, mult));
  }

  startBgm() {
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.scheduleNextBgmNote();
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  scheduleNextBgmNote() {
    if (!this.bgmPlaying) return;

    // Cheerful retro adventure chiptune loop (original melody inspired by classic platformers)
    const lead = [
      659, 0, 659, 784, 880, 0, 784, 659,
      587, 659, 784, 0, 659, 0, 523, 0,
      587, 0, 659, 784, 988, 0, 880, 784,
      659, 587, 523, 587, 659, 0, 0, 0,
    ];
    const bass = [
      262, 0, 196, 0, 220, 0, 196, 0,
      294, 0, 196, 0, 262, 0, 196, 0,
      294, 0, 220, 0, 247, 0, 196, 0,
      262, 0, 196, 0, 262, 0, 196, 0,
    ];

    if (this.musicEnabled && this.ctx && this.ctx.state === 'running') {
      const idx = this.bgmStep % lead.length;
      const stepSec = 0.145 / (0.78 + 0.22 * this.bgmSpeedMult);
      const lFreq = lead[idx];
      const bFreq = bass[idx];

      if (lFreq > 0) {
        this._playMusicVoice(lFreq, stepSec * 0.78, 'square', 0.024);
      }
      if (bFreq > 0) {
        this._playMusicVoice(bFreq, stepSec * 0.85, 'triangle', 0.036);
      }
    }

    this.bgmStep++;
    const stepMs = (145 / (0.78 + 0.22 * this.bgmSpeedMult));
    this.bgmTimer = setTimeout(() => this.scheduleNextBgmNote(), stepMs);
  }

  _playMusicVoice(freq, duration, type, volume) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = ctxGain(this.ctx, now, duration, volume);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}

function ctxGain(ctx, now, duration, volume) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  return gain;
}

window.MarioDuel = window.MarioDuel || {};
window.MarioDuel.sound = new SoundEngine();
