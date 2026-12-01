import { setGlobalAudioSuspension } from './sound';

let ysdkInstance = null;

/**
 * Initializes Yandex Games SDK (`window.YaGames`) when hosted on Yandex Games,
 * signals `LoadingAPI.ready()`, and installs mandatory moderation handlers:
 * - Pause audio when tab/app goes to background (`visibilitychange`)
 * - Prevent accidental browser contextmenu on game UI
 */
export async function initYandexGamesSDK() {
  if (typeof window === 'undefined') return null;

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

  // Dynamically load /sdk.js only when hosted inside Yandex Games domain
  const host = window.location?.hostname || '';
  const isYandexHost = host.includes('yandex') || host.includes('games.s3');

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
      ysdkInstance = await window.YaGames.init();
      ysdkInstance.features?.LoadingAPI?.ready?.();
      return ysdkInstance;
    } catch {
      return null;
    }
  }
  return null;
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
