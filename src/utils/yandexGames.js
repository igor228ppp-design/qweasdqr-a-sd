import {
  setTabHiddenAudioSuspension,
  setAdAudioSuspension,
  setSdkPauseAudioSuspension,
} from './sound';

let ysdkInstance = null;
let initPromise = null;
let detectedLanguage = 'ru';
let readySignaled = false;
let listenersAttached = false;

function attachPlatformListeners() {
  if (typeof window === 'undefined' || listenersAttached) return;
  listenersAttached = true;

  const onVisChange = () => {
    setTabHiddenAudioSuspension(document.visibilityState === 'hidden');
  };
  document.addEventListener('visibilitychange', onVisChange);

  const onContextMenu = (e) => {
    const tag = e.target?.tagName?.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea') {
      e.preventDefault();
    }
  };
  document.addEventListener('contextmenu', onContextMenu);
}

/**
 * Initializes Yandex Games SDK (`window.YaGames`), reads `ysdk.environment.i18n.lang`
 * on startup as required by Yandex Games Requirement 2.14 (even for single-language RU games,
 * so the debug indicator `文` turns green: `I18N is used`), hooks `game_api_pause`/`resume`
 * (Requirement 1.19.4), and signals `LoadingAPI.ready()` once the UI is interactive (1.19.2).
 */
export function initYandexGamesSDK({ markGameReady = true } = {}) {
  if (typeof window === 'undefined') return Promise.resolve(null);
  attachPlatformListeners();

  if (!initPromise) {
    initPromise = (async () => {
      const host = window.location?.hostname || '';
      const isYandexHost =
        host.includes('yandex') || host.includes('games.s3') || host.includes('yastatic');

      if (!window.YaGames && isYandexHost) {
        await new Promise((resolve) => {
          const script = document.createElement('script');
          script.src = '/sdk.js';
          script.async = true;
          script.onload = resolve;
          script.onerror = resolve;
          document.head.appendChild(script);
        });
      }

      if (window.YaGames && typeof window.YaGames.init === 'function') {
        try {
          const ysdk = await window.YaGames.init();
          ysdkInstance = ysdk;

          // Requirement 2.14: MUST read environment.i18n.lang during startup
          // so Yandex debug panel marks I18N as used ('文' -> green)
          const rawLang = ysdk?.environment?.i18n?.lang;
          detectedLanguage = typeof rawLang === 'string' && rawLang ? rawLang.toLowerCase() : 'ru';
          const resolvedLang = detectedLanguage.startsWith('ru') ? 'ru' : 'ru';
          if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.lang = resolvedLang;
          }

          // Requirement 1.19.4: Pause / resume game audio on SDK pause/resume events
          if (typeof ysdk.on === 'function') {
            ysdk.on('game_api_pause', () => setSdkPauseAudioSuspension(true));
            ysdk.on('game_api_resume', () => setSdkPauseAudioSuspension(false));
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
    if (markGameReady && ysdk && !readySignaled) {
      readySignaled = true;
      ysdk.features?.LoadingAPI?.ready?.();
    }
    return ysdk;
  });
}

export function getDetectedYandexLang() {
  return detectedLanguage;
}

if (typeof window !== 'undefined') {
  initYandexGamesSDK({ markGameReady: false });
}

/**
 * Triggers Yandex Games Rewarded Video Ad for Rage Buyback!
 */
export function tryShowYandexRewardedAd({ onOpen, onRewarded, onClose, onError }) {
  if (ysdkInstance?.adv?.showRewardedVideo) {
    let rewarded = false;
    ysdkInstance.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => {
          setAdAudioSuspension(true);
          onOpen?.();
        },
        onRewarded: () => {
          rewarded = true;
          onRewarded?.();
        },
        onClose: () => {
          setAdAudioSuspension(false);
          onClose?.(rewarded);
        },
        onError: (err) => {
          setAdAudioSuspension(false);
          onError?.(err);
        },
      },
    });
    return true;
  }
  return false;
}
