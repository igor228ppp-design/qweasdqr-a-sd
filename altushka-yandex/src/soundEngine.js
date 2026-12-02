// Procedural WebAudio SFX Engine for Yandex Games (0 external audio files, <1ms latency, strict pause compliance)

let ctx = null;
let userMuted = false;
let tabHidden = false;
let sdkPaused = false;
let adPlaying = false;

function isAudioAllowed() {
  return !userMuted && !tabHidden && !sdkPaused && !adPlaying;
}

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended' && isAudioAllowed()) {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function syncSuspension() {
  if (!ctx) return;
  if (!isAudioAllowed()) {
    if (ctx.state === 'running') ctx.suspend().catch(() => {});
  } else {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
}

export function setUserMuted(v) {
  userMuted = Boolean(v);
  syncSuspension();
}

export function getUserMuted() {
  return userMuted;
}

export function setTabHiddenAudio(v) {
  tabHidden = Boolean(v);
  syncSuspension();
}

export function setSdkPausedAudio(v) {
  sdkPaused = Boolean(v);
  syncSuspension();
}

export function setAdPlayingAudio(v) {
  adPlaying = Boolean(v);
  syncSuspension();
}

export function unlockAudioOnce() {
  if (!isAudioAllowed()) return;
  getCtx();
}

function playTone(freq, endFreq, dur, type = 'sine', vol = 0.12, delay = 0) {
  if (!isAudioAllowed()) return;
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freq), now);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

let lastHitAt = 0;
let lastCoinAt = 0;

export const SFX = {
  click() {
    playTone(520, 680, 0.06, 'triangle', 0.08);
  },
  buy() {
    playTone(587, 880, 0.09, 'triangle', 0.11, 0);
    playTone(880, 1174, 0.12, 'sine', 0.11, 0.06);
  },
  merge(tier = 2) {
    const base = 360 + tier * 48;
    playTone(base, base * 1.25, 0.11, 'triangle', 0.14, 0);
    playTone(base * 1.25, base * 1.5, 0.15, 'sine', 0.14, 0.07);
    if (tier >= 4) {
      playTone(base * 1.5, base * 2, 0.24, 'sine', 0.15, 0.13);
    }
  },
  godMerge() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => playTone(n, n * 1.03, 0.24, 'triangle', 0.15, i * 0.065));
  },
  hit() {
    const t = performance.now();
    if (t - lastHitAt < 65) return;
    lastHitAt = t;
    playTone(210, 95, 0.055, 'sawtooth', 0.05);
  },
  coin() {
    const t = performance.now();
    if (t - lastCoinAt < 80) return;
    lastCoinAt = t;
    playTone(1046, 1568, 0.07, 'sine', 0.06);
  },
  laser() {
    playTone(920, 220, 0.18, 'sawtooth', 0.11);
  },
  block() {
    playTone(980, 1480, 0.14, 'sine', 0.13, 0);
    playTone(1480, 1960, 0.16, 'triangle', 0.1, 0.05);
  },
  polymorph() {
    playTone(340, 190, 0.11, 'square', 0.07, 0);
    playTone(240, 420, 0.11, 'square', 0.07, 0.08);
  },
  avatar() {
    playTone(293.66, 587.33, 0.32, 'triangle', 0.16, 0);
    playTone(440, 880, 0.35, 'sine', 0.14, 0.06);
  },
  goldTouch() {
    playTone(784, 1175, 0.11, 'triangle', 0.13, 0);
    playTone(1175, 1568, 0.16, 'sine', 0.13, 0.06);
    playTone(1568, 2093, 0.2, 'sine', 0.11, 0.12);
  },
  bossWarn() {
    playTone(165, 130, 0.35, 'sawtooth', 0.15, 0);
    playTone(155, 110, 0.42, 'sawtooth', 0.15, 0.28);
  },
  waveWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
      playTone(n, n, 0.18, 'triangle', 0.13, i * 0.07)
    );
  },
  defeat() {
    [392, 349.23, 311.13, 261.63].forEach((n, i) =>
      playTone(n, n * 0.96, 0.22, 'sawtooth', 0.11, i * 0.09)
    );
  },
};
