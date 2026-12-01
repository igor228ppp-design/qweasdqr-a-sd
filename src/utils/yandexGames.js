import { setGlobalAudioSuspension } from './sound';

let ysdkInstance = null;
let initPromise = null;
let detectedLanguage = 'ru';
let readySignaled = false;
let listenersAttached = false;

function attachPlatformListeners() {
  if (typeof window === 'undefined' || listenersAttached) return;
  listenersAttached = true;

  const onVisChange = () => {
    setGlobalAudioSuspension(document.visibilityState === 'hidden');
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
      // If /sdk.js wasn't already loaded via <script src="/sdk.js"> in <head>, load it on Yandex hosts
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
          // Game is localized in Russian (declared 'Русский' in Console); fallback to 'ru'
          const resolvedLang = detectedLanguage.startsWith('ru') ? 'ru' : 'ru';
          if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.lang = resolvedLang;
          }

          // Requirement 1.19.4: Pause / resume game audio on SDK pause/resume events
          if (typeof ysdk.on === 'function') {
            ysdk.on('game_api_pause', () => setGlobalAudioSuspension(true));
            ysdk.on('game_api_resume', () => {
              if (document.visibilityState !== 'hidden') {
                setGlobalAudioSuspension(false);
              }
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

// Kick off SDK initialization & Requirement 2.14 language auto-detection immediately at startup,
// while deferring LoadingAPI.ready() until <App /> mounts and is interactive!
if (typeof window !== 'undefined') {
  initYandexGamesSDK({ markGameReady: false });
}

/**
 * Triggers Yandex Games Rewarded Video Ad for Rage Buyback!
 * If running outside Yandex Games (local / preview), returns `false`
 * so the UI shows our 3-second Demo Ad modal placeholder.
 */
export function tryShowYandexRewardedAd({ onOpen, onRewarded, onClose, onError }) {
  if (ysdkInstance?.adv?.showRewardedVideo) {
    let rewarded = false;
    ysdkInstance.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => {
          setGlobalAudioSuspension(true);
          onOpen?.();
        },
        onRewarded: () => {
          rewarded = true;
          onRewarded?.();
        },
        onClose: () => {
          setGlobalAudioSuspension(false);
          onClose?.(rewarded);
        },
        onError: (err) => {
          setGlobalAudioSuspension(false);
          onError?.(err);
        },
      },
    });
    return true;
  }
  return false;
}
