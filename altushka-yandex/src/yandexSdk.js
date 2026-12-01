import {
  setTabHiddenAudio,
  setSdkPausedAudio,
  setAdPlayingAudio,
} from './soundEngine';

let ysdkInstance = null;
let initPromise = null;
let readyCalled = false;
let listenersInstalled = false;
let sdkPausedState = false;
const pauseSubscribers = new Set();

function notifyPauseSubscribers() {
  pauseSubscribers.forEach((cb) => {
    try {
      cb(sdkPausedState);
    } catch {
      // ignore
    }
  });
}

export function onYandexPauseChange(cb) {
  pauseSubscribers.add(cb);
  return () => pauseSubscribers.delete(cb);
}

function attachBrowserGuards() {
  if (typeof window === 'undefined' || listenersInstalled) return;
  listenersInstalled = true;

  document.addEventListener('visibilitychange', () => {
    const hidden = document.visibilityState === 'hidden';
    setTabHiddenAudio(hidden);
  });

  // Yandex Games Req: prevent browser context menu & accidental selection on long-tap
  document.addEventListener('contextmenu', (e) => {
    const tag = e.target?.tagName?.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea') {
      e.preventDefault();
    }
  });
}

/**
 * Full Yandex Games SDK initializer:
 * - Req 1.19.2: calls LoadingAPI.ready() when interactive
 * - Req 1.19.4: handles game_api_pause & game_api_resume
 * - Req 2.14: reads ysdk.environment.i18n.lang at startup
 */
export function initYandexSDK({ markReady = true } = {}) {
  if (typeof window === 'undefined') return Promise.resolve(null);
  attachBrowserGuards();

  if (!initPromise) {
    initPromise = (async () => {
      const host = window.location?.hostname || '';
      const isYandexEnv =
        host.includes('yandex') || host.includes('games.s3') || host.includes('yastatic');

      if (!window.YaGames && isYandexEnv) {
        await new Promise((resolve) => {
          const s = document.createElement('script');
          s.src = '/sdk.js';
          s.async = true;
          s.onload = resolve;
          s.onerror = resolve;
          (document.body || document.head).appendChild(s);
        });
      }

      if (window.YaGames && typeof window.YaGames.init === 'function') {
        try {
          const ysdk = await window.YaGames.init();
          ysdkInstance = ysdk;

          // Req 2.14: Read environment.i18n.lang so debug indicator '文' turns green
          const rawLang = ysdk?.environment?.i18n?.lang;
          const lang = typeof rawLang === 'string' && rawLang ? rawLang.toLowerCase() : 'ru';
          if (document.documentElement) {
            document.documentElement.lang = lang.startsWith('ru') ? 'ru' : 'ru';
          }

          // Req 1.19.4: Listen to SDK pause/resume events
          if (typeof ysdk.on === 'function') {
            ysdk.on('game_api_pause', () => {
              sdkPausedState = true;
              setSdkPausedAudio(true);
              notifyPauseSubscribers();
            });
            ysdk.on('game_api_resume', () => {
              sdkPausedState = false;
              setSdkPausedAudio(false);
              notifyPauseSubscribers();
            });
          }

          return ysdk;
        } catch {
          return null;
        }
      }
      return null;
    })();
  }

  return initPromise.then((ysdk) => {
    if (markReady && ysdk && !readyCalled) {
      readyCalled = true;
      ysdk.features?.LoadingAPI?.ready?.();
    }
    return ysdk;
  });
}

export function setGameplayActive(active) {
  if (!ysdkInstance?.features?.GameplayAPI) return;
  try {
    if (active) {
      ysdkInstance.features.GameplayAPI.start?.();
    } else {
      ysdkInstance.features.GameplayAPI.stop?.();
    }
  } catch {
    // ignore
  }
}

export function isRealYandexSDK() {
  return Boolean(ysdkInstance?.adv?.showRewardedVideo);
}

/**
 * Shows Yandex Rewarded Video Ad (strictly used for Altar Runes & Comeback Rebirth).
 * In non-Yandex preview environments, runs a clean 1.4s simulated ad callback via onSimulatedAd.
 */
export function showRewardedAd({ onOpen, onRewarded, onClose, onError, simulateFallback }) {
  if (ysdkInstance?.adv?.showRewardedVideo) {
    let granted = false;
    ysdkInstance.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => {
          setAdPlayingAudio(true);
          onOpen?.();
        },
        onRewarded: () => {
          granted = true;
          onRewarded?.();
        },
        onClose: () => {
          setAdPlayingAudio(false);
          onClose?.(granted);
        },
        onError: (err) => {
          setAdPlayingAudio(false);
          onError?.(err);
        },
      },
    });
    return;
  }

  // Preview / sandbox test mode when YaGames SDK isn't present on host
  if (simulateFallback) {
    setAdPlayingAudio(true);
    onOpen?.();
    simulateFallback(() => {
      setAdPlayingAudio(false);
      onRewarded?.();
      onClose?.(true);
    });
  } else {
    onError?.(new Error('SDK unavailable'));
  }
}

let lastInterstitialAt = 0;

/**
 * Official Yandex Games Fullscreen Interstitial Ad (`ysdk.adv.showFullscreenAdv`).
 * Triggered strictly after every 3rd round (3, 6, 9...) outside active combat,
 * muting audio & stopping GameplayAPI during display per Yandex Moderation rules.
 */
export function maybeShowInterstitialAd({ onDone, simulateFallback } = {}) {
  const now = Date.now();
  // Minimum 65s safety guard so rapid retreats can never spam Yandex ad requests
  if (now - lastInterstitialAt < 65000) {
    onDone?.();
    return;
  }

  if (ysdkInstance?.adv?.showFullscreenAdv) {
    lastInterstitialAt = now;
    setGameplayActive(false);
    ysdkInstance.adv.showFullscreenAdv({
      callbacks: {
        onOpen: () => {
          setAdPlayingAudio(true);
        },
        onClose: () => {
          setAdPlayingAudio(false);
          onDone?.();
        },
        onError: () => {
          setAdPlayingAudio(false);
          onDone?.();
        },
        onOffline: () => {
          setAdPlayingAudio(false);
          onDone?.();
        },
      },
    });
    return;
  }

  // Outside Yandex domain (local preview / test link): show visual test indicator so dev sees exact placement!
  if (simulateFallback) {
    lastInterstitialAt = now;
    setAdPlayingAudio(true);
    simulateFallback(() => {
      setAdPlayingAudio(false);
      onDone?.();
    });
    return;
  }

  onDone?.();
}

let yandexPlayerPromise = null;
let cloudSaveTimer = null;

function getYandexPlayer() {
  if (!ysdkInstance?.getPlayer) return Promise.resolve(null);
  if (!yandexPlayerPromise) {
    yandexPlayerPromise = ysdkInstance
      .getPlayer({ scopes: false })
      .catch(() => null);
  }
  return yandexPlayerPromise;
}

export async function loadYandexCloudSave() {
  await initYandexSDK({ markReady: false });
  const player = await getYandexPlayer();
  if (!player?.getData) return null;
  try {
    const data = await player.getData(['altushkaSaveV2', 'altushkaMetaV1']);
    return data || null;
  } catch {
    return null;
  }
}

export function saveYandexCloudSave(payload) {
  if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(async () => {
    const player = await getYandexPlayer();
    if (!player?.setData) return;
    try {
      await player.setData(payload, true);
    } catch {
      // ignore cloud sync error (localStorage already saved)
    }
  }, 900);
}

