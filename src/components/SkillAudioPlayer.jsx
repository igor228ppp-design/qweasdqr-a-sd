import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Square, Volume2, Loader2, FastForward } from 'lucide-react';
import { getIconUrl } from '../utils/iconUrl';
import { subscribeAudioSuspension, isGloballyAudioSuspended } from '../utils/sound';

const STAGES = [10, 30, 60, 100];

export default function SkillAudioPlayer({
  ability,
  soundEnabled = true,
  isPrimaryMode = false,
  isAnswered = false,
  onPlayingChange,
  onUnlockedPctChange,
  onSkipBroken,
}) {
  const urls = ability?.sounds || [];
  const hasSound = urls.length > 0;

  const [urlIdx, setUrlIdx] = useState(0);
  const [selectedPct, setSelectedPct] = useState(10);
  const [unlockedMaxPct, setUnlockedMaxPct] = useState(10);
  const [duration, setDuration] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const audioRef = useRef(null);
  const rafRef = useRef(null);
  const timeoutRef = useRef(null);
  const autoPlayOnSwitchRef = useRef(null);

  const clearLoadTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    clearLoadTimeout();
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // ignore seek error if not loaded yet
      }
    }
    setIsPlaying(false);
    setIsLoading(false);
    onPlayingChange?.(false);
  }, [clearLoadTimeout, onPlayingChange]);

  // Pause skill audio immediately if tab is minimized, SDK pauses, or Rewarded Ad opens (Yandex Req 4.3)
  useEffect(() => {
    return subscribeAudioSuspension((muted) => {
      if (muted) {
        stopPlayback();
      }
    });
  }, [stopPlayback]);

  // Reset when ability changes
  useEffect(() => {
    stopPlayback();
    autoPlayOnSwitchRef.current = null;
    setUrlIdx(0);
    setSelectedPct(10);
    setUnlockedMaxPct(10);
    onUnlockedPctChange?.(10);
    setDuration(0);
    setProgressPct(0);
    setIsLoading(false);
    setLoadError(false);
  }, [ability?.id, stopPlayback]);

  // Unlock 100% automatically when answered
  useEffect(() => {
    if (isAnswered) {
      setSelectedPct(100);
      setUnlockedMaxPct(100);
    }
  }, [isAnswered]);

  // Sync header mute toggle with skill audio element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = !soundEnabled;
    }
  }, [soundEnabled]);

  const startSliceLoop = useCallback(
    (audio, pct) => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      const tick = () => {
        if (audioRef.current !== audio) return;
        const d = audio.duration;
        if (Number.isFinite(d) && d > 0) {
          setDuration(d);
          const limit = pct >= 100 ? d : Math.min(d, Math.max(0.15, (d * pct) / 100));
          const cur = audio.currentTime;
          setProgressPct(Math.min(pct, (cur / d) * 100));

          if (pct < 100 && cur >= limit) {
            audio.pause();
            try {
              audio.currentTime = 0;
            } catch {
              // ignore
            }
            setProgressPct(pct);
            setIsPlaying(false);
            onPlayingChange?.(false);
            return;
          }
        }
        if (!audio.paused && !audio.ended) {
          rafRef.current = requestAnimationFrame(tick);
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [onPlayingChange]
  );

  // Create Audio element for current URL
  useEffect(() => {
    if (!hasSound) return undefined;
    const currentUrl = urls[urlIdx];
    if (!currentUrl) {
      setLoadError(true);
      setIsLoading(false);
      return undefined;
    }

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.playsInline = true;
    audio.volume = 0.88;
    audio.muted = !soundEnabled;
    audioRef.current = audio;

    const onLoadedMeta = () => {
      if (audioRef.current !== audio) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      setLoadError(false);
    };

    const onPlaying = () => {
      if (audioRef.current !== audio) return;
      clearLoadTimeout();
      setIsLoading(false);
      setIsPlaying(true);
      onPlayingChange?.(true);
    };

    const onEnded = () => {
      if (audioRef.current !== audio) return;
      clearLoadTimeout();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setProgressPct(100);
      setIsPlaying(false);
      setIsLoading(false);
      onPlayingChange?.(false);
    };

    const handleFail = () => {
      if (audioRef.current !== audio) return;
      clearLoadTimeout();
      if (urlIdx + 1 < urls.length) {
        setUrlIdx((i) => i + 1);
      } else {
        autoPlayOnSwitchRef.current = null;
        setIsLoading(false);
        setIsPlaying(false);
        setLoadError(true);
        onPlayingChange?.(false);
      }
    };

    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', handleFail);
    audio.src = getIconUrl(currentUrl);

    if (autoPlayOnSwitchRef.current !== null && !isGloballyAudioSuspended()) {
      const pct = autoPlayOnSwitchRef.current;
      audio
        .play()
        .then(() => {
          if (audioRef.current !== audio) return;
          autoPlayOnSwitchRef.current = null;
          clearLoadTimeout();
          setIsLoading(false);
          setIsPlaying(true);
          onPlayingChange?.(true);
          startSliceLoop(audio, pct);
        })
        .catch(() => {
          autoPlayOnSwitchRef.current = null;
          setIsLoading(false);
        });
    }

    return () => {
      clearLoadTimeout();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audio.pause();
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', handleFail);
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
    };
  }, [ability?.id, hasSound, urlIdx, urls, clearLoadTimeout, onPlayingChange, startSliceLoop]);

  const playPercentage = (pct) => {
    if (!hasSound || loadError || isGloballyAudioSuspended()) return;

    try {
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      // ignore
    }

    setSelectedPct(pct);
    setUnlockedMaxPct((prev) => {
      const next = Math.max(prev, pct);
      if (!isAnswered) onUnlockedPctChange?.(next);
      return next;
    });

    const audio = audioRef.current;
    if (!audio) return;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    clearLoadTimeout();
    audio.pause();

    try {
      if (audio.readyState >= 1) {
        audio.currentTime = 0;
      }
    } catch {
      // ignore seek before metadata on iOS
    }

    setProgressPct(0);
    setIsLoading(true);
    autoPlayOnSwitchRef.current = pct;

    timeoutRef.current = setTimeout(() => {
      if (audioRef.current !== audio) return;
      if (audio.paused) {
        audio.pause();
        if (urlIdx + 1 < urls.length) {
          setUrlIdx((i) => i + 1);
        } else {
          autoPlayOnSwitchRef.current = null;
          setIsLoading(false);
          setIsPlaying(false);
          setLoadError(true);
          onPlayingChange?.(false);
        }
      }
    }, 6000);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (audioRef.current !== audio) return;
          autoPlayOnSwitchRef.current = null;
          clearLoadTimeout();
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            setDuration(audio.duration);
          }
          setIsLoading(false);
          setIsPlaying(true);
          onPlayingChange?.(true);
          startSliceLoop(audio, pct);
        })
        .catch((err) => {
          if (audioRef.current !== audio) return;
          if (err && err.name === 'AbortError') return;
          clearLoadTimeout();
          if (urlIdx + 1 < urls.length) {
            setUrlIdx((i) => i + 1);
          } else {
            autoPlayOnSwitchRef.current = null;
            setIsLoading(false);
            setIsPlaying(false);
            setLoadError(true);
            onPlayingChange?.(false);
          }
        });
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying || isLoading) {
      stopPlayback();
    } else {
      playPercentage(selectedPct);
    }
  };

  const handleUnlockNextStage = () => {
    const idx = STAGES.indexOf(selectedPct);
    const nextPct = STAGES[Math.min(STAGES.length - 1, idx + 1)];
    playPercentage(nextPct);
  };

  if (!hasSound) {
    return (
      <div className="audio-player-bar is-silent">
        <Volume2 size={15} />
        <span>У этой способности нет звука применения (пассивная)</span>
      </div>
    );
  }

  const sliceSec =
    duration > 0
      ? selectedPct >= 100
        ? duration
        : Math.min(duration, Math.max(0.15, (duration * selectedPct) / 100))
      : null;

  return (
    <div className={`audio-player-card ${isPrimaryMode ? 'is-primary' : 'is-compact'}`}>
      <div className="audio-top-row">
        <button
          type="button"
          className={`audio-play-btn ${isPlaying ? 'is-playing' : ''}`}
          onClick={handleTogglePlay}
          disabled={loadError}
        >
          {isLoading ? (
            <Loader2 size={17} className="spin-icon" />
          ) : isPlaying ? (
            <Square size={15} />
          ) : (
            <Play size={17} />
          )}
          <span>
            {isLoading
              ? 'Загрузка...'
              : isPlaying
              ? 'Стоп'
              : `Слушать звук (${selectedPct}%)`}
          </span>
        </button>

        <div className="audio-stage-pills" role="group" aria-label="Длительность отрывка звука">
          {STAGES.map((pct) => {
            const active = selectedPct === pct;
            const unlocked = pct <= unlockedMaxPct || isAnswered;
            return (
              <button
                key={pct}
                type="button"
                className={`stage-pill ${active ? 'is-active' : ''} ${unlocked ? 'is-unlocked' : ''}`}
                onClick={() => playPercentage(pct)}
                disabled={loadError}
                title={`Прослушать ${pct}% длительности звука`}
              >
                {pct}%
              </button>
            );
          })}
        </div>

        {isPrimaryMode && !isAnswered && selectedPct < 100 && !loadError && (
          <button
            type="button"
            className="audio-more-btn"
            onClick={handleUnlockNextStage}
            title="Открыть следующий кусок дорожки"
          >
            <FastForward size={14} />
            <span>Ещё +</span>
          </button>
        )}
      </div>

      {/* Timeline Track with 10 / 30 / 60 / 100% markers */}
      <div className="audio-timeline-wrap">
        <div className="audio-timeline-track">
          <div
            className="audio-timeline-unlocked"
            style={{ width: `${selectedPct}%` }}
          />
          <div
            className="audio-timeline-playhead"
            style={{ width: `${progressPct}%` }}
          />
          {[10, 30, 60].map((mark) => (
            <span
              key={mark}
              className="audio-stage-tick"
              style={{ left: `${mark}%` }}
            />
          ))}
        </div>
        <div className="audio-timeline-meta">
          <span>
            Отрывок дорожки: <strong>{selectedPct}%</strong>
            {sliceSec !== null && duration > 0
              ? ` (${sliceSec.toFixed(1)} с из ${duration.toFixed(1)} с)`
              : ''}
          </span>
          {loadError && (
            <span className="audio-err-msg">
              Не удалось загрузить звук{' '}
              {onSkipBroken && (
                <button type="button" className="skip-link-btn" onClick={onSkipBroken}>
                  Пропустить →
                </button>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
