import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Flame,
  Trophy,
  Star,
  Lightbulb,
  Volume2,
  VolumeX,
  Timer,
  Sparkles,
  Eye,
  Headphones,
  FileText,
  UserCheck,
  Keyboard,
  RotateCcw,
  Layers,
  ShoppingBag,
  Tv,
} from 'lucide-react';
import dotaData from './data/dotaData.json';
import { createQuestion } from './utils/quiz';
import {
  playStreakOrCorrectSound,
  playWrongSound,
  playBlitzEndSound,
  playBuybackSound,
  getMultikillInfo,
  setGlobalAudioSuspension,
} from './utils/sound';
import {
  initYandexGamesSDK,
  tryShowYandexRewardedAd,
} from './utils/yandexGames';
import AbilityFrame from './components/AbilityFrame';
import RevealPanel from './components/RevealPanel';
import HardcoreInput from './components/HardcoreInput';
import SkillAudioPlayer from './components/SkillAudioPlayer';
import ShadowFiendShop from './components/ShadowFiendShop';
import { getIconUrl } from './utils/iconUrl';

const MODES = [
  { id: 'icon', label: 'По иконке', icon: Eye },
  { id: 'sound', label: 'По звуку', icon: Headphones },
  { id: 'desc', label: 'По описанию', icon: FileText },
  { id: 'hero', label: 'Чей скилл?', icon: UserCheck },
  { id: 'hardcore', label: 'Ввод вручную', icon: Keyboard },
  { id: 'shop', label: '3D Герои и Магазин', icon: ShoppingBag, isShop: true },
];

const MOD_KEYS = [
  { id: 'bw', label: 'Ч/Б', bonus: 50 },
  { id: 'blur', label: 'Размыто', bonus: 75 },
  { id: 'reverse', label: 'Реверс', bonus: 50 },
];

const ALL_COMBO_EXTRA = 125; // 50 + 75 + 50 + 125 = +300 bonus for "Все сразу"

const STORAGE_KEY = 'dota_skill_quiz_stats_v2';

const DEFAULT_SF_EQUIPPED = {
  torso: null,
  hat: null,
  glasses: null,
  neck: null,
  hand: null,
  dance: 'dance_flex',
};

const DEFAULT_ALT_EQUIPPED = {
  torso: null,
  hat: null,
  glasses: null,
  neck: null,
  hand: null,
  dance: 'alt_dance_kawaii',
};

const DEFAULT_STATE = {
  points: 0,
  removedInfinitePointsV1: true,
  streak: 0,
  bestStreak: 0,
  correct: 0,
  total: 0,
  bestBlitz: 0,
  activeCharacter: 'sf',
  unlockedCharacters: ['sf'],
  sfOwnedItems: ['dance_flex'],
  sfEquipped: DEFAULT_SF_EQUIPPED,
  altOwnedItems: ['alt_dance_kawaii'],
  altEquipped: DEFAULT_ALT_EQUIPPED,
  ownedThemes: ['default'],
  activeTheme: 'default',
};

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);

    // Cleanly remove the old temporary infinite-points cheat if present
    let cleanPoints = typeof parsed.points === 'number' ? parsed.points : 0;
    if (!parsed.removedInfinitePointsV1 || cleanPoints >= 900000000) {
      cleanPoints = Math.max(0, (parsed.correct || 0) * 150);
    }

    const legacyOwned = Array.isArray(parsed.ownedItems) ? parsed.ownedItems : ['dance_flex'];
    const legacyEq = parsed.equipped || {};

    return {
      ...DEFAULT_STATE,
      ...parsed,
      points: cleanPoints,
      infiniteMoney: false,
      removedInfinitePointsV1: true,
      activeCharacter: parsed.activeCharacter || 'sf',
      unlockedCharacters: Array.isArray(parsed.unlockedCharacters)
        ? parsed.unlockedCharacters
        : ['sf'],
      sfOwnedItems: Array.isArray(parsed.sfOwnedItems) ? parsed.sfOwnedItems : legacyOwned,
      sfEquipped: { ...DEFAULT_SF_EQUIPPED, ...legacyEq, ...(parsed.sfEquipped || {}) },
      altOwnedItems: Array.isArray(parsed.altOwnedItems)
        ? parsed.altOwnedItems
        : ['alt_dance_kawaii'],
      altEquipped: { ...DEFAULT_ALT_EQUIPPED, ...(parsed.altEquipped || {}) },
      ownedThemes: Array.isArray(parsed.ownedThemes) ? parsed.ownedThemes : ['default'],
      activeTheme: parsed.activeTheme || 'default',
    };
  } catch {
    return DEFAULT_STATE;
  }
}

const AMBIENT_SYMBOLS = {
  flowers: ['🌸', '🌼', '🌷', '🌺', '🌸', '💮', '🌼', '🌷', '🌸', '🌺'],
  meadow: ['🌻', '🌼', '🍀', '🦋', '🌿', '🌻', '🌼', '🍀', '🦋', '🌼'],
  ice: ['❄️', '❅', '❆', '❄️', '❅', '❆', '❄️', '❅', '❆', '❄️'],
  hell: ['🔥', '🩸', '💀', '🔥', '🌋', '🔥', '💀', '🔥', '🩸', '🔥'],
  zxc: ['💜', '⛓', '🥀', '1000-7', '💜', '🥀', '⛓', '💜', '🥀', '1000-7'],
};

export default function App() {
  const { heroes, abilities } = dotaData;

  const heroesMap = useMemo(() => {
    const m = new Map();
    heroes.forEach((h) => m.set(h.id, h));
    return m;
  }, [heroes]);

  const sfSounds = useMemo(() => {
    const raze = abilities.find((a) => a.id === 'nevermore_shadowraze1')?.sounds?.[0];
    const req = abilities.find((a) => a.id === 'nevermore_requiem')?.sounds?.[0];
    return { shadowraze: raze, requiem: req };
  }, [abilities]);

  const [mode, setMode] = useState('icon');
  const [soundManualInput, setSoundManualInput] = useState(false);

  const [visualMods, setVisualMods] = useState({
    bw: false,
    blur: false,
    reverse: false,
  });

  const [onlyUltimates, setOnlyUltimates] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isPlayingSkillAudio, setIsPlayingSkillAudio] = useState(false);
  const [unlockedSoundPct, setUnlockedSoundPct] = useState(10);
  const [stats, setStats] = useState(loadStats);

  // Temporary 5-second theme preview
  const [previewThemeId, setPreviewThemeId] = useState(null);
  const previewTimerRef = useRef(null);

  const [lastReward, setLastReward] = useState(null);
  const [multikillBanner, setMultikillBanner] = useState(null);

  // Rage Buyback offer when a streak >= 1 breaks!
  const [buybackOffer, setBuybackOffer] = useState(null);
  // Simulated 3-second Rewarded Video Ad modal when running outside Yandex Games
  const [demoAdSeconds, setDemoAdSeconds] = useState(null);
  const demoAdTimerRef = useRef(null);

  const recentIdsRef = useRef([]);

  const [question, setQuestion] = useState(() =>
    createQuestion({
      abilities,
      heroes,
      mode: 'icon',
      onlyUltimates: false,
      recentIds: [],
    })
  );

  const [selectedId, setSelectedId] = useState(null);
  const [hintShown, setHintShown] = useState(false);

  const [hardcoreGuesses, setHardcoreGuesses] = useState([]);
  const [hardcoreSolved, setHardcoreSolved] = useState(false);
  const [hardcoreGaveUp, setHardcoreGaveUp] = useState(false);

  const [blitzActive, setBlitzActive] = useState(false);
  const [blitzSeconds, setBlitzSeconds] = useState(60);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzAttempts, setBlitzAttempts] = useState(0);
  const [blitzSummary, setBlitzSummary] = useState(null);
  const blitzTimeoutRef = useRef(null);

  const effectiveTheme = previewThemeId || stats.activeTheme || 'default';

  // Initialize Yandex Games SDK & moderation compliance hooks on mount
  useEffect(() => {
    initYandexGamesSDK();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme);
  }, [effectiveTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // ignore storage errors
    }
  }, [stats]);

  const allModsActive = visualMods.bw && visualMods.blur && visualMods.reverse;
  const usesManualInput = mode === 'hardcore' || (mode === 'sound' && soundManualInput);
  const showAudioPlayer = mode === 'icon' || mode === 'sound' || mode === 'hero';
  const showModToggles = mode === 'icon' || mode === 'hero';

  const toggleMod = (key) => {
    setVisualMods((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const toggleAllMods = () => {
    const nextVal = !allModsActive;
    setVisualMods({
      bw: nextVal,
      blur: nextVal,
      reverse: nextVal,
    });
  };

  const currentPotentialReward = useMemo(() => {
    let pts = 100;
    const breakdown = ['База +100'];

    if (showModToggles) {
      if (visualMods.bw) {
        pts += 50;
        breakdown.push('Ч/Б +50');
      }
      if (visualMods.blur) {
        pts += 75;
        breakdown.push('Размыто +75');
      }
      if (visualMods.reverse) {
        pts += 50;
        breakdown.push('Реверс +50');
      }
      if (allModsActive) {
        pts += ALL_COMBO_EXTRA;
        breakdown.push(`Комбо «Все сразу» +${ALL_COMBO_EXTRA}`);
      }
    }

    if (mode === 'sound') {
      if (unlockedSoundPct <= 10) {
        pts += 150;
        breakdown.push('По 10% звука +150');
      } else if (unlockedSoundPct <= 30) {
        pts += 75;
        breakdown.push('По 30% звука +75');
      } else if (unlockedSoundPct <= 60) {
        pts += 35;
        breakdown.push('По 60% звука +35');
      }
    }

    if (usesManualInput) {
      pts += 100;
      breakdown.push('Ввод вручную +100');
    }

    return { pts, breakdown };
  }, [showModToggles, visualMods, allModsActive, mode, unlockedSoundPct, usesManualInput]);

  const nextQuestion = useCallback(
    (overrideMode = mode, overrideUlt = onlyUltimates) => {
      if (overrideMode === 'shop') return;
      if (blitzTimeoutRef.current) {
        clearTimeout(blitzTimeoutRef.current);
        blitzTimeoutRef.current = null;
      }

      const q = createQuestion({
        abilities,
        heroes,
        mode: overrideMode,
        onlyUltimates: overrideUlt,
        recentIds: recentIdsRef.current,
      });

      recentIdsRef.current = [...recentIdsRef.current.slice(-24), q.target.id];
      setQuestion(q);
      setSelectedId(null);
      setHintShown(false);
      setIsPlayingSkillAudio(false);
      setUnlockedSoundPct(10);
      setLastReward(null);
      setBuybackOffer(null);
      setHardcoreGuesses([]);
      setHardcoreSolved(false);
      setHardcoreGaveUp(false);
    },
    [abilities, heroes, mode, onlyUltimates]
  );

  const handleModeChange = (nextMode) => {
    if (nextMode === mode) return;
    if (blitzActive) {
      setBlitzActive(false);
      setBlitzSummary(null);
    }
    setMode(nextMode);
    if (nextMode !== 'shop') {
      nextQuestion(nextMode, onlyUltimates);
    }
  };

  const handleToggleUltimates = () => {
    const nextUlt = !onlyUltimates;
    setOnlyUltimates(nextUlt);
    nextQuestion(mode, nextUlt);
  };

  const startBlitz = () => {
    const targetMode = mode === 'hardcore' || mode === 'shop' ? 'icon' : mode;
    if (mode === 'hardcore' || mode === 'shop') setMode('icon');
    if (soundManualInput) setSoundManualInput(false);
    setBlitzScore(0);
    setBlitzAttempts(0);
    setBlitzSeconds(60);
    setBlitzSummary(null);
    setBlitzActive(true);
    nextQuestion(targetMode, onlyUltimates);
  };

  const stopBlitz = () => {
    setBlitzActive(false);
    setBlitzSummary(null);
    nextQuestion(mode, onlyUltimates);
  };

  useEffect(() => {
    if (!blitzActive) return undefined;
    if (blitzSeconds <= 0) {
      setBlitzActive(false);
      setBlitzSummary({ score: blitzScore, attempts: blitzAttempts });
      playBlitzEndSound(soundEnabled);
      setStats((prev) => ({
        ...prev,
        bestBlitz: Math.max(prev.bestBlitz, blitzScore),
      }));
      return undefined;
    }

    const id = setInterval(() => {
      setBlitzSeconds((s) => s - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [blitzActive, blitzSeconds, blitzScore, blitzAttempts, soundEnabled]);

  const recordOutcome = useCallback(
    (isCorrect) => {
      if (!isCorrect) {
        playWrongSound(soundEnabled);
        setLastReward(null);
        setMultikillBanner(null);

        const prevStreak = stats.streak;
        if (prevStreak >= 1 && !blitzActive) {
          setBuybackOffer({
            lostStreak: prevStreak,
            used: false,
            pointsCost: Math.min(2500, 150 * prevStreak),
          });
        } else {
          setBuybackOffer(null);
        }

        setStats((prev) => ({
          ...prev,
          streak: 0,
          total: prev.total + 1,
        }));
        return;
      }

      setBuybackOffer(null);
      const nextStreak = stats.streak + 1;
      const mk = getMultikillInfo(nextStreak);

      let earned = currentPotentialReward.pts;
      const breakdown = [...currentPotentialReward.breakdown];

      if (mk) {
        earned += mk.bonus;
        breakdown.push(`${mk.title} +${mk.bonus}`);
        setMultikillBanner({
          ...mk,
          streak: nextStreak,
          key: Date.now(),
        });
      } else {
        setMultikillBanner(null);
      }

      playStreakOrCorrectSound(nextStreak, soundEnabled);
      setLastReward({ total: earned, breakdown, mk });

      setStats((prev) => ({
        ...prev,
        points: prev.points + earned,
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        correct: prev.correct + 1,
        total: prev.total + 1,
      }));
    },
    [stats.streak, soundEnabled, currentPotentialReward, blitzActive]
  );

  // RAGE BUYBACK: Restore broken streak via Rewarded Ad (Yandex Games SDK or 3s Demo Ad slot)
  const applyStreakBuyback = useCallback(
    (spendPoints = 0) => {
      if (!buybackOffer || buybackOffer.used) return;
      const savedStreak = buybackOffer.lostStreak;
      setStats((prev) => {
        if (spendPoints > 0 && prev.points < spendPoints) return prev;
        return {
          ...prev,
          points: spendPoints > 0 ? prev.points - spendPoints : prev.points,
          streak: savedStreak,
        };
      });
      setBuybackOffer((prev) => (prev ? { ...prev, used: true } : null));
      playBuybackSound(soundEnabled);
    },
    [buybackOffer, soundEnabled]
  );

  const handleRageBuybackAd = useCallback(() => {
    if (!buybackOffer || buybackOffer.used) return;

    // 1. Try real Yandex Games SDK Rewarded Video first
    const usedNativeYaSdk = tryShowYandexRewardedAd({
      onRewarded: () => {
        applyStreakBuyback(0);
      },
    });
    if (usedNativeYaSdk) return;

    // 2. Fallback: 3-second Rewarded Ad Slot preview modal (for local testing before publishing)
    setGlobalAudioSuspension(true);
    setDemoAdSeconds(3);
    let left = 3;
    if (demoAdTimerRef.current) clearInterval(demoAdTimerRef.current);
    demoAdTimerRef.current = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(demoAdTimerRef.current);
        demoAdTimerRef.current = null;
        setDemoAdSeconds(null);
        setGlobalAudioSuspension(false);
        applyStreakBuyback(0);
      } else {
        setDemoAdSeconds(left);
      }
    }, 1000);
  }, [buybackOffer, applyStreakBuyback]);

  const handleRageBuybackPoints = useCallback(() => {
    if (!buybackOffer || buybackOffer.used) return;
    if (stats.points < buybackOffer.pointsCost) return;
    applyStreakBuyback(buybackOffer.pointsCost);
  }, [buybackOffer, stats.points, applyStreakBuyback]);

  const handleSelectOption = useCallback(
    (optionId) => {
      if (selectedId !== null || blitzSummary) return;
      setSelectedId(optionId);
      const isCorrect = optionId === question.correctOptionId;
      recordOutcome(isCorrect);

      if (blitzActive) {
        setBlitzAttempts((a) => a + 1);
        if (isCorrect) setBlitzScore((s) => s + 1);
        blitzTimeoutRef.current = setTimeout(() => {
          nextQuestion(mode, onlyUltimates);
        }, 620);
      }
    },
    [
      selectedId,
      blitzSummary,
      question.correctOptionId,
      recordOutcome,
      blitzActive,
      nextQuestion,
      mode,
      onlyUltimates,
    ]
  );

  const handleHardcoreGuess = (guessedAb) => {
    if (hardcoreSolved || hardcoreGaveUp) return;
    const nextGuesses = [guessedAb, ...hardcoreGuesses];
    setHardcoreGuesses(nextGuesses);

    if (guessedAb.id === question.target.id) {
      setHardcoreSolved(true);
      recordOutcome(true);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleHardcoreGiveUp = () => {
    if (hardcoreSolved || hardcoreGaveUp) return;
    setHardcoreGaveUp(true);
    recordOutcome(false);
  };

  // Character & Shop handlers
  const handleSelectCharacter = (charId) => {
    setStats((prev) => ({
      ...prev,
      activeCharacter: charId,
    }));
  };

  const handleUnlockCharacter = (charMeta) => {
    setStats((prev) => {
      if (prev.unlockedCharacters.includes(charMeta.id)) return prev;
      if (prev.points < charMeta.price) return prev;
      playBuybackSound(soundEnabled);
      return {
        ...prev,
        points: prev.points - charMeta.price,
        unlockedCharacters: [...prev.unlockedCharacters, charMeta.id],
        activeCharacter: charMeta.id,
      };
    });
  };

  const handleBuyAndEquipItem = (charId, item) => {
    setStats((prev) => {
      if (prev.points < item.price) return prev;
      if (charId === 'altushka') {
        if (!prev.unlockedCharacters.includes('altushka')) return prev;
        if (prev.altOwnedItems.includes(item.id)) return prev;
        playStreakOrCorrectSound(1, soundEnabled);
        return {
          ...prev,
          points: prev.points - item.price,
          altOwnedItems: [...prev.altOwnedItems, item.id],
          altEquipped: {
            ...prev.altEquipped,
            [item.slot]: item.id,
          },
        };
      }

      if (prev.sfOwnedItems.includes(item.id)) return prev;
      playStreakOrCorrectSound(1, soundEnabled);
      return {
        ...prev,
        points: prev.points - item.price,
        sfOwnedItems: [...prev.sfOwnedItems, item.id],
        sfEquipped: {
          ...prev.sfEquipped,
          [item.slot]: item.id,
        },
      };
    });
  };

  const handleToggleEquipItem = (charId, item) => {
    setStats((prev) => {
      const eqKey = charId === 'altushka' ? 'altEquipped' : 'sfEquipped';
      const currentInSlot = prev[eqKey][item.slot];
      const nextVal =
        item.slot === 'dance'
          ? item.id
          : currentInSlot === item.id
          ? null
          : item.id;
      return {
        ...prev,
        [eqKey]: {
          ...prev[eqKey],
          [item.slot]: nextVal,
        },
      };
    });
  };

  const handleBuyAndApplyTheme = (theme) => {
    setStats((prev) => {
      if (prev.ownedThemes.includes(theme.id)) return prev;
      if (prev.points < theme.price) return prev;
      playStreakOrCorrectSound(1, soundEnabled);
      setPreviewThemeId(null);
      return {
        ...prev,
        points: prev.points - theme.price,
        ownedThemes: [...prev.ownedThemes, theme.id],
        activeTheme: theme.id,
      };
    });
  };

  const handleApplyTheme = (themeId) => {
    setPreviewThemeId(null);
    setStats((prev) => ({
      ...prev,
      activeTheme: themeId,
    }));
  };

  const handlePreviewTheme = (themeId) => {
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    setPreviewThemeId(themeId);
    previewTimerRef.current = setTimeout(() => {
      setPreviewThemeId(null);
    }, 5000);
  };

  const isAnswered = usesManualInput
    ? hardcoreSolved || hardcoreGaveUp
    : selectedId !== null;

  const isAnswerCorrect = usesManualInput
    ? hardcoreSolved
    : selectedId === question.correctOptionId;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (mode === 'shop' || demoAdSeconds !== null) return;
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (blitzSummary) return;

      if (!isAnswered && !usesManualInput) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          const opt = question.options[idx];
          if (opt) {
            e.preventDefault();
            handleSelectOption(opt.id);
          }
        } else if (e.key.toLowerCase() === 'h' || e.key.toLowerCase() === 'р') {
          setHintShown(true);
        }
      } else if (isAnswered && !blitzActive) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          nextQuestion();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    demoAdSeconds,
    isAnswered,
    usesManualInput,
    question.options,
    handleSelectOption,
    nextQuestion,
    blitzActive,
    blitzSummary,
  ]);

  const resetStats = () => {
    setStats((prev) => ({
      ...prev,
      streak: 0,
      bestStreak: 0,
      correct: 0,
      total: 0,
      bestBlitz: 0,
    }));
    setLastReward(null);
    setMultikillBanner(null);
    setBuybackOffer(null);
  };

  const target = question.target;
  const targetHero = heroesMap.get(target.heroId);
  const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

  const searchPool = useMemo(() => {
    let p = onlyUltimates ? abilities.filter((a) => a.isUltimate) : abilities;
    if (mode === 'sound') {
      p = p.filter((a) => Array.isArray(a.sounds) && a.sounds.length > 0);
    }
    return p;
  }, [abilities, onlyUltimates, mode]);

  const ambientList = AMBIENT_SYMBOLS[effectiveTheme] || null;

  return (
    <div className={`app-shell theme-${effectiveTheme}`}>
      {ambientList && (
        <div className="theme-ambient-layer" aria-hidden="true">
          {ambientList.map((sym, idx) => (
            <span
              key={idx}
              className={`ambient-particle p-${idx}`}
              style={{
                left: `${5 + idx * 9.5}%`,
                animationDelay: `${(idx * 0.85) % 6}s`,
                animationDuration: `${8 + (idx % 4) * 2.2}s`,
              }}
            >
              {sym}
            </span>
          ))}
        </div>
      )}

      {/* Rewarded Ad Modal Slot (for local preview; replaced by YaGames.adv.showRewardedVideo on Yandex Games) */}
      {demoAdSeconds !== null && (
        <div className="rewarded-ad-modal-backdrop" role="dialog" aria-modal="true">
          <div className="rewarded-ad-modal">
            <div className="ad-modal-icon">
              <Tv size={28} />
            </div>
            <h3 className="ad-modal-title">Реклама за вознаграждение</h3>
            <p className="ad-modal-desc">
              В «Яндекс Играх» здесь запускается блок <code>ysdk.adv.showRewardedVideo()</code>.
              До спасения вашей серии осталось:
            </p>
            <div className="ad-countdown-ring">{demoAdSeconds} сек</div>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img src={getIconUrl('/icons/ui/Dota2Logo.svg')} alt="" className="brand-logo" />
            <div className="brand-titles">
              <span className="brand-name">УГАДАЙ СКИЛЛ</span>
              <span className="brand-sub">MOBA Викторина</span>
            </div>
          </div>

          <div className="stats-strip">
            <button
              type="button"
              className="stat-pill points-pill points-pill-btn"
              onClick={() => handleModeChange('shop')}
              title="Нажмите, чтобы открыть 3D Героев и Магазин"
            >
              <Star size={15} />
              <span>Очки:</span>
              <strong>{stats.points.toLocaleString('ru-RU')}</strong>
            </button>

            <div className="stat-pill streak-pill" title="Текущая серия правильных ответов">
              <Flame size={16} />
              <span>Серия:</span>
              <strong>{stats.streak}</strong>
            </div>

            <div className="stat-pill record-pill" title="Лучшая серия подряд">
              <Trophy size={15} />
              <span>Рекорд:</span>
              <strong>{stats.bestStreak}</strong>
            </div>

            <div className="stat-pill score-pill" title="Всего угадано / точность">
              <strong>
                {stats.correct}/{stats.total}
              </strong>
              {stats.total > 0 && <span className="acc-badge">{accuracy}%</span>}
            </div>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setSoundEnabled((s) => !s)}
              title={soundEnabled ? 'Выключить звуки' : 'Включить звуки'}
              aria-label="Переключить звук"
            >
              {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>

            {stats.total > 0 && (
              <button
                type="button"
                className="icon-btn"
                onClick={resetStats}
                title="Сбросить статистику матчей (очки и покупки сохранятся)"
                aria-label="Сбросить статистику"
              >
                <RotateCcw size={16} />
              </button>
            )}
          </div>
        </div>
      </header>

      {previewThemeId && (
        <div className="preview-notice-bar">
          <span>Примерка темы оформления (5 сек.) — купите тему в магазине, чтобы оставить навсегда!</span>
          <button type="button" onClick={() => setPreviewThemeId(null)}>
            Закрыть
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="main-area">
        <nav className="mode-tabs" aria-label="Режимы игры и магазин">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                className={`mode-tab ${active ? 'is-active' : ''} ${m.isShop ? 'is-shop-tab' : ''}`}
                onClick={() => handleModeChange(m.id)}
              >
                <Icon size={16} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </nav>

        {mode === 'shop' ? (
          <ShadowFiendShop
            points={stats.points}
            activeCharacter={stats.activeCharacter}
            unlockedCharacters={stats.unlockedCharacters}
            onSelectCharacter={handleSelectCharacter}
            onUnlockCharacter={handleUnlockCharacter}
            sfOwnedItems={stats.sfOwnedItems}
            sfEquipped={stats.sfEquipped}
            altOwnedItems={stats.altOwnedItems}
            altEquipped={stats.altEquipped}
            ownedThemes={stats.ownedThemes}
            activeTheme={stats.activeTheme}
            onBuyAndEquipItem={handleBuyAndEquipItem}
            onToggleEquipItem={handleToggleEquipItem}
            onBuyAndApplyTheme={handleBuyAndApplyTheme}
            onApplyTheme={handleApplyTheme}
            onPreviewTheme={handlePreviewTheme}
            sfSounds={sfSounds}
            soundEnabled={soundEnabled}
          />
        ) : (
          <>
            <div className="controls-bar">
              <div className="controls-group">
                <button
                  type="button"
                  className={`chip-toggle ${onlyUltimates ? 'is-on' : ''}`}
                  onClick={handleToggleUltimates}
                >
                  <Sparkles size={14} />
                  <span>{onlyUltimates ? 'Только ультимейты (Вкл)' : 'Все скиллы'}</span>
                </button>

                {!usesManualInput && (
                  <button
                    type="button"
                    className={`chip-toggle blitz-toggle ${blitzActive ? 'is-blitz-on' : ''}`}
                    onClick={blitzActive ? stopBlitz : startBlitz}
                  >
                    <Timer size={14} />
                    <span>{blitzActive ? `Стоп Блиц (${blitzSeconds}с)` : 'Блиц 60 сек'}</span>
                  </button>
                )}

                {mode === 'sound' && !blitzActive && (
                  <button
                    type="button"
                    className={`chip-toggle ${soundManualInput ? 'is-on' : ''}`}
                    onClick={() => {
                      setSoundManualInput((v) => !v);
                      setSelectedId(null);
                      setHardcoreGuesses([]);
                      setHardcoreSolved(false);
                      setHardcoreGaveUp(false);
                    }}
                  >
                    <Keyboard size={14} />
                    <span>{soundManualInput ? 'Ответ: Ввод вручную' : 'Ответ: 4 варианта'}</span>
                  </button>
                )}
              </div>

              {showModToggles && (
                <div className="mod-toggles" role="group" aria-label="Усложнения иконки за очки">
                  {MOD_KEYS.map((mk) => {
                    const isOn = visualMods[mk.id];
                    return (
                      <button
                        key={mk.id}
                        type="button"
                        className={`mod-pill ${isOn ? 'is-active' : ''}`}
                        onClick={() => toggleMod(mk.id)}
                        aria-pressed={isOn}
                        title={`Усложнение «${mk.label}» даёт +${mk.bonus} очков`}
                      >
                        <span>
                          {isOn ? '✓ ' : ''}
                          {mk.label}
                        </span>
                        <em className="mod-pts">+{mk.bonus}</em>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className={`mod-pill mod-all-pill ${allModsActive ? 'is-active-all' : ''}`}
                    onClick={toggleAllMods}
                    title="Включить все три усложнения сразу (+300 бонусных очков!)"
                  >
                    <Layers size={13} />
                    <span>{allModsActive ? 'Сбросить' : 'Все сразу'}</span>
                    <em className="mod-pts">+300</em>
                  </button>
                </div>
              )}
            </div>

            {blitzActive && (
              <div className="blitz-bar">
                <div className="blitz-timer">
                  <Timer size={18} />
                  <span>
                    Осталось: <strong>{blitzSeconds} сек.</strong>
                  </span>
                </div>
                <div className="blitz-progress">
                  <div
                    className="blitz-progress-fill"
                    style={{ width: `${(blitzSeconds / 60) * 100}%` }}
                  />
                </div>
                <div className="blitz-score">
                  Угадано: <strong>{blitzScore}</strong>
                </div>
              </div>
            )}

            {multikillBanner && (
              <div
                key={multikillBanner.key}
                className={`multikill-banner tier-${multikillBanner.tier}`}
              >
                <div className="mk-left">
                  <span className="mk-title">{multikillBanner.title}</span>
                  <span className="mk-sub">{multikillBanner.streak} верных ответа подряд</span>
                </div>
                <span className="mk-bonus">+{multikillBanner.bonus} очков</span>
              </div>
            )}

            {blitzSummary ? (
              <section className="quiz-card blitz-result-card">
                <div className="blitz-medal">⚡</div>
                <h2 className="blitz-result-title">Время вышло!</h2>
                <p className="blitz-result-sub">Ваш результат за 60 секунд:</p>

                <div className="blitz-metrics">
                  <div className="blitz-metric">
                    <span className="metric-val">{blitzSummary.score}</span>
                    <span className="metric-label">Угадано скиллов</span>
                  </div>
                  <div className="blitz-metric">
                    <span className="metric-val">
                      {blitzSummary.attempts > 0
                        ? `${Math.round((blitzSummary.score / blitzSummary.attempts) * 100)}%`
                        : '0%'}
                    </span>
                    <span className="metric-label">Точность</span>
                  </div>
                  <div className="blitz-metric">
                    <span className="metric-val">{stats.bestBlitz}</span>
                    <span className="metric-label">Лучший рекорд</span>
                  </div>
                </div>

                <div className="blitz-actions">
                  <button type="button" className="next-btn" onClick={startBlitz}>
                    Сыграть Блиц ещё раз
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      setBlitzSummary(null);
                      nextQuestion();
                    }}
                  >
                    Обычный режим
                  </button>
                </div>
              </section>
            ) : (
              <section className="quiz-card">
                <div className="card-prompt-header">
                  <div className="prompt-left">
                    <h1 className="prompt-title">
                      {mode === 'icon' && 'Что это за способность?'}
                      {mode === 'sound' && 'Угадайте способность по её звуку'}
                      {mode === 'desc' && 'Угадайте способность по описанию'}
                      {mode === 'hero' && 'Какому герою принадлежит этот скилл?'}
                      {mode === 'hardcore' && 'Угадайте скилл без вариантов ответа'}
                    </h1>
                    {!isAnswered && (
                      <span className="potential-pts-tag">
                        Награда за верный ответ: <strong>+{currentPotentialReward.pts} очков</strong>
                      </span>
                    )}
                  </div>

                  {!isAnswered && !usesManualInput && !blitzActive && (
                    <button
                      type="button"
                      className={`hint-btn ${hintShown ? 'is-used' : ''}`}
                      onClick={() => setHintShown(true)}
                      disabled={hintShown}
                    >
                      <Lightbulb size={15} />
                      <span>{hintShown ? 'Подсказка открыта' : 'Подсказка'}</span>
                    </button>
                  )}
                </div>

                <AbilityFrame
                  ability={target}
                  visualMods={visualMods}
                  isHardcore={mode === 'hardcore'}
                  hidden={mode === 'desc' || mode === 'sound'}
                  hiddenType={mode === 'sound' ? 'sound' : 'desc'}
                  isPlayingAudio={isPlayingSkillAudio}
                  hardcoreAttempt={hardcoreGuesses.length}
                  isRevealed={isAnswered}
                />

                {showAudioPlayer && (
                  <SkillAudioPlayer
                    ability={target}
                    soundEnabled={soundEnabled}
                    isPrimaryMode={mode === 'sound'}
                    isAnswered={isAnswered}
                    onPlayingChange={setIsPlayingSkillAudio}
                    onUnlockedPctChange={setUnlockedSoundPct}
                    onSkipBroken={() => nextQuestion()}
                  />
                )}

                {mode === 'hero' && (
                  <div className="hero-mode-skill-banner">
                    <span className="hero-mode-skill-name">{target.name}</span>
                    <span className="hero-mode-skill-type">{target.behavior}</span>
                  </div>
                )}

                {mode === 'desc' && !isAnswered && (
                  <div className="desc-clue-box">
                    <div className="clue-badges">
                      <span className="clue-badge">{target.behavior}</span>
                      {target.dmgType && <span className="clue-badge">Урон: {target.dmgType}</span>}
                      {target.cd && (
                        <span className="clue-badge cd">
                          <img src={getIconUrl('/icons/ui/ability_cooldown.png')} alt="" />
                          {target.cd} с
                        </span>
                      )}
                      {target.mc && target.mc !== '0' && (
                        <span className="clue-badge mc">
                          <img src={getIconUrl('/icons/ui/ability_manacost.png')} alt="" />
                          {target.mc}
                        </span>
                      )}
                    </div>
                    <p className="desc-clue-text">{target.descClue}</p>
                  </div>
                )}

                {hintShown && !isAnswered && !usesManualInput && (
                  <div className="hint-callout">
                    <Lightbulb size={16} />
                    <div>
                      {(mode === 'icon' || mode === 'sound') && (
                        <span>
                          Герой с атрибутом <strong>«{targetHero?.attrRu}»</strong> ({targetHero?.attackType})
                          {target.cd ? ` • КД: ${target.cd} сек.` : ' • Пассивная / без КД'}
                        </span>
                      )}
                      {mode === 'desc' && (
                        <span>
                          Владелец скилла — <strong>{targetHero?.name}</strong> ({targetHero?.attrRu})
                        </span>
                      )}
                      {mode === 'hero' && <span>{target.descClue}</span>}
                    </div>
                  </div>
                )}

                {usesManualInput && !isAnswered && hardcoreGuesses.length > 0 && (
                  <div className="hardcore-hints">
                    {hardcoreGuesses.length >= 1 && (
                      <div className="hc-hint-item">
                        <strong>Подсказка 1 (Параметры):</strong> {target.behavior}
                        {target.cd ? ` • КД: ${target.cd} с` : ''}
                        {target.mc && target.mc !== '0' ? ` • Мана: ${target.mc}` : ''}
                      </div>
                    )}
                    {hardcoreGuesses.length >= 2 && (
                      <div className="hc-hint-item">
                        <strong>Подсказка 2 (Описание):</strong> {target.descClue}
                      </div>
                    )}
                    {hardcoreGuesses.length >= 4 && (
                      <div className="hc-hint-item">
                        <strong>Подсказка 3 (Герой):</strong> {targetHero?.name} ({targetHero?.attrRu})
                      </div>
                    )}
                  </div>
                )}

                {!usesManualInput ? (
                  <div className={`options-grid ${mode === 'hero' ? 'hero-grid' : ''}`}>
                    {question.options.map((opt, idx) => {
                      const isCorrectOpt = opt.id === question.correctOptionId;
                      const isPickedOpt = opt.id === selectedId;

                      let stateClass = '';
                      if (selectedId !== null) {
                        if (isCorrectOpt) stateClass = 'is-correct';
                        else if (isPickedOpt) stateClass = 'is-wrong';
                        else stateClass = 'is-dimmed';
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`option-btn ${stateClass}`}
                          onClick={() => handleSelectOption(opt.id)}
                          disabled={selectedId !== null}
                        >
                          <span className="option-keycap">{idx + 1}</span>
                          {mode === 'hero' ? (
                            <div className="hero-option-content">
                              <img src={getIconUrl(opt.icon)} alt={opt.name} className="hero-option-img" />
                              <div className="hero-option-info">
                                <span className="option-main-label">{opt.name}</span>
                                <span className="hero-option-sub">{opt.attrRu}</span>
                              </div>
                            </div>
                          ) : (
                            <span className="option-main-label">{opt.name}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <HardcoreInput
                    abilities={searchPool}
                    heroesMap={heroesMap}
                    target={target}
                    guesses={hardcoreGuesses}
                    onGuess={handleHardcoreGuess}
                    onGiveUp={handleHardcoreGiveUp}
                    disabled={isAnswered}
                  />
                )}

                {isAnswered && !blitzActive && (
                  <RevealPanel
                    ability={target}
                    hero={targetHero}
                    isCorrect={isAnswerCorrect}
                    gaveUp={hardcoreGaveUp}
                    rewardInfo={lastReward}
                    buybackOffer={buybackOffer}
                    currentPoints={stats.points}
                    onRageBuybackAd={handleRageBuybackAd}
                    onRageBuybackPoints={handleRageBuybackPoints}
                    onNext={() => nextQuestion()}
                  />
                )}
              </section>
            )}
          </>
        )}

        <footer className="yg-disclaimer-footer">
          Фанатская интеллектуальная викторина • Все изображения художественно стилизованы • Не является официальным продуктом правообладателей MOBA-игр
        </footer>
      </main>
    </div>
  );
}
