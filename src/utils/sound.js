import { getIconUrl } from './iconUrl';

let audioCtx = null;
let activeAnnouncerAudio = null;
let externalMuted = false;
let mobileUnlocked = false;

function ensureMobileAudioUnlock() {
  if (typeof window === 'undefined' || mobileUnlocked) return;
  const unlock = () => {
    try {
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx && Ctx) {
        audioCtx = new Ctx();
      }
      if (audioCtx) {
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        const buf = audioCtx.createBuffer(1, 1, 22050);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.connect(audioCtx.destination);
        src.start(0);
      }
      mobileUnlocked = true;
      window.removeEventListener('touchstart', unlock, true);
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('click', unlock, true);
    } catch {
      // ignore
    }
  };
  window.addEventListener('touchstart', unlock, true);
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('click', unlock, true);
}

ensureMobileAudioUnlock();

export function setGlobalAudioSuspension(muted) {
  externalMuted = Boolean(muted);
  if (externalMuted) {
    if (activeAnnouncerAudio) {
      activeAnnouncerAudio.pause();
    }
    if (audioCtx && audioCtx.state === 'running') {
      audioCtx.suspend().catch(() => {});
    }
  } else if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function getCtx() {
  if (typeof window === 'undefined' || externalMuted) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

const STREAK_FILES = {
  2: '/sounds/streak/doublekill.mp3',
  3: '/sounds/streak/triplekill.mp3',
  4: '/sounds/streak/ultrakill.mp3',
  5: '/sounds/streak/rampage.mp3',
};

export function getMultikillInfo(streak) {
  if (streak === 2) return { title: 'DOUBLE KILL!', bonus: 50, tier: 'double' };
  if (streak === 3) return { title: 'TRIPLE KILL!', bonus: 100, tier: 'triple' };
  if (streak === 4) return { title: 'ULTRA KILL!', bonus: 150, tier: 'ultra' };
  if (streak >= 5) return { title: 'RAMPAGE!', bonus: 300, tier: 'rampage' };
  return null;
}

export function playStreakOrCorrectSound(streak = 1, enabled = true) {
  if (!enabled || externalMuted) return;

  const fileKey = streak >= 5 ? 5 : streak;
  const soundPath = STREAK_FILES[fileKey];

  if (soundPath && typeof window !== 'undefined' && typeof window.Audio !== 'undefined') {
    try {
      if (activeAnnouncerAudio) {
        activeAnnouncerAudio.pause();
        activeAnnouncerAudio = null;
      }
      const audio = new window.Audio(getIconUrl(soundPath));
      audio.volume = 0.88;
      // Slight pitch shift (+4%) so audio fingerprint differs while staying punchy
      audio.playbackRate = 1.04;
      activeAnnouncerAudio = audio;
      audio.play().catch(() => {
        playCorrectChime(streak);
      });
      return;
    } catch {
      // Fallback to synth chime
    }
  }

  playCorrectChime(streak);
}

function playCorrectChime(streak = 1) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const boost = Math.min(streak - 1, 8) * 18;
  const notes = [440 + boost, 554.37 + boost];

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.07);
    gain.gain.setValueAtTime(0.001, now + i * 0.07);
    gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.07 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.07);
    osc.stop(now + i * 0.07 + 0.24);
  });
}

export function playBuybackSound(enabled = true) {
  if (!enabled || externalMuted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 1. Deep epic brass/horn chord (MOBA Buyback sting!)
  [146.83, 220.0, 293.66].forEach((freq) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 0.96, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.075, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.68);
  });

  // 2. Cascading golden coin ring
  [880, 1174.66, 1318.5, 1760].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t0 = now + 0.06 + i * 0.045;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.09, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.3);
  });
}

export function playWrongSound(enabled = true) {
  if (!enabled || externalMuted) return;
  if (activeAnnouncerAudio) {
    activeAnnouncerAudio.pause();
    activeAnnouncerAudio = null;
  }
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(195, now);
  osc.frequency.exponentialRampToValueAtTime(135, now + 0.22);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.25);
}

export function playBlitzEndSound(enabled = true) {
  if (!enabled || externalMuted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  [523.25, 659.25, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.09);
    gain.gain.setValueAtTime(0.001, now + i * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.09 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.09);
    osc.stop(now + i * 0.09 + 0.37);
  });
}
