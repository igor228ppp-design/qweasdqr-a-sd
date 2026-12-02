import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BRANCHES,
  DIFFICULTY_LEVELS,
  ITEMS_BY_ID,
  ITEMS_LIST,
  computeHeroStats,
  getItemSellValue,
} from './itemsData';
import { getItemIconUrl } from './iconGenerator';
import ArenaCanvas, { getBossInfo } from './ArenaCanvas';
import MergeShop from './MergeShop';
import TreeAtlasModal from './TreeAtlasModal';
import {
  SFX,
  getUserMuted,
  setUserMuted,
  unlockAudioOnce,
} from './soundEngine';
import {
  initYandexSDK,
  loadYandexCloudSave,
  maybeShowInterstitialAd,
  onYandexPauseChange,
  saveYandexCloudSave,
  setGameplayActive,
  showRewardedAd,
} from './yandexSdk';

const SAVE_KEY = 'altushka_merge_yandex_save_v2';
const META_KEY = 'altushka_merge_yandex_meta_v1';

export function calcPersistentRerollCost(rerollCount = 0) {
  return Math.round(8 + rerollCount * 6 + Math.pow(rerollCount, 1.5) * 2.2);
}

function makeUid() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

function rollShopOffers(unlockedBranches, forgeLevel) {
  const offers = [];
  for (let i = 0; i < 4; i++) {
    const bIdx = unlockedBranches[Math.floor(Math.random() * unlockedBranches.length)] ?? 0;
    const branch = BRANCHES[bIdx] || BRANCHES[0];

    // Tight, earned Forge probabilities — no effortless skipping straight to T5/T6!
    let tier = 1;
    const r = Math.random();
    if (forgeLevel >= 6) {
      tier = r < 0.08 ? 4 : r < 0.45 ? 3 : 2;
    } else if (forgeLevel === 5) {
      tier = r < 0.25 ? 3 : r < 0.8 ? 2 : 1;
    } else if (forgeLevel === 4) {
      tier = r < 0.12 ? 3 : r < 0.58 ? 2 : 1;
    } else if (forgeLevel === 3) {
      tier = r < 0.38 ? 2 : 1;
    } else if (forgeLevel === 2) {
      tier = r < 0.2 ? 2 : 1;
    }

    const itemId = `b${bIdx}_t${tier}`;
    // Higher-tier shop offers cost 2.25^(tier-1), rewarding manual merging!
    const cost = Math.max(
      12,
      Math.round(branch.starterCost * Math.pow(2.25, tier - 1))
    );
    offers.push({ itemId, cost, sold: false });
  }
  return offers;
}

function createFreshRun() {
  // Strictly Wave 1 with ONLY Attribute #1 (`Сухая Веточка`) unlocked!
  const starterId = 'b0_t1';
  const equipped = [
    { uid: makeUid(), itemId: starterId, star: 0 },
    null,
    null,
    null,
    null,
    null,
  ];
  const bag = Array(12).fill(null);
  return {
    wave: 1,
    roundsPlayed: 0,
    difficulty: 'normal',
    gold: 18,
    equipped,
    unlockedSlots: 2,
    bag,
    unlockedBranches: [0],
    forgeLevel: 1,
    rerollCount: 0,
    rerollCost: calcPersistentRerollCost(0),
    freeRerollAvailable: true,
    shopAdGoldClaimed: false,
    shopLocked: false,
    shopOffers: rollShopOffers([0], 1),
    activeRunes: { damage: 0, hp: 0, arcane: 0, gold: 0 },
  };
}

function findTerminalGodItems(startItemId) {
  const out = [];
  const visit = (id) => {
    const it = ITEMS_BY_ID[id];
    if (!it) return;
    if (it.tier === 9) {
      out.push(it);
      return;
    }
    (it.nextIds || []).forEach(visit);
  };
  visit(startItemId);
  return out;
}

export default function App() {
  // Boots directly into saved run — ZERO reset-to-start menu/tab!
  const [screen, setScreen] = useState('shop'); // 'shop' | 'arena'
  const [muted, setMuted] = useState(() => getUserMuted());
  const [sdkPaused, setSdkPaused] = useState(false);

  const [meta, setMeta] = useState(() =>
    loadJson(META_KEY, { bestWave: 1, discoveredIds: ['b0_t1'] })
  );
  const [run, setRun] = useState(() => loadJson(SAVE_KEY, null) || createFreshRun());
  const runRef = useRef(run);
  runRef.current = run;

  // Modals & Overlays
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [forkChoice, setForkChoice] = useState(null); // { fromLoc, toLoc, choices: [itemId...], star }
  const [waveBanner, setWaveBanner] = useState(null); // post-wave summary / boss unlock modal
  const [comebackModal, setComebackModal] = useState(null); // { finishDefeat }
  const [reviveSignal, setReviveSignal] = useState(0);
  const [simAdCountdown, setSimAdCountdown] = useState(null);
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  // Init Yandex Games SDK on mount, restore Yandex Cloud Player save if newer, & call LoadingAPI.ready()
  useEffect(() => {
    initYandexSDK({ markReady: true });
    loadYandexCloudSave().then((cloud) => {
      if (cloud?.altushkaSaveV2?.wave) {
        setRun((local) =>
          !local || cloud.altushkaSaveV2.wave > local.wave
            ? cloud.altushkaSaveV2
            : local
        );
      }
      if (cloud?.altushkaMetaV1?.discoveredIds) {
        setMeta((local) => {
          const mergedIds = Array.from(
            new Set([
              ...(local?.discoveredIds || []),
              ...(cloud.altushkaMetaV1.discoveredIds || []),
            ])
          );
          return {
            bestWave: Math.max(local?.bestWave || 1, cloud.altushkaMetaV1.bestWave || 1),
            discoveredIds: mergedIds,
          };
        });
      }
    });
    return onYandexPauseChange((paused) => setSdkPaused(paused));
  }, []);

  // Report GameplayAPI active state to Yandex SDK
  useEffect(() => {
    const isPlaying =
      screen === 'arena' && !comebackModal && !simAdCountdown && !sdkPaused;
    setGameplayActive(isPlaying);
  }, [screen, comebackModal, simAdCountdown, sdkPaused]);

  // Persist run & meta automatically on EVERY change (localStorage + Yandex Cloud)
  useEffect(() => {
    if (run) {
      saveJson(SAVE_KEY, run);
      saveYandexCloudSave({ altushkaSaveV2: run, altushkaMetaV1: meta });
    }
  }, [run, meta]);

  const discoverItems = useCallback((ids) => {
    setMeta((prev) => {
      const set = new Set(prev.discoveredIds || []);
      let changed = false;
      ids.forEach((id) => {
        if (id && !set.has(id)) {
          set.add(id);
          changed = true;
        }
      });
      return changed ? { ...prev, discoveredIds: Array.from(set) } : prev;
    });
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setUserMuted(next);
    setMuted(next);
    if (!next) {
      unlockAudioOnce();
      SFX.click();
    }
  };

  const runSimulatedAdFallback = useCallback((done) => {
    setSimAdCountdown('🎬 Рекламный ролик за вознаграждение Яндекс Игр (тест)...');
    setTimeout(() => {
      setSimAdCountdown(null);
      done();
    }, 1150);
  }, []);

  const runSimulatedInterstitialFallback = useCallback((done) => {
    setSimAdCountdown('📺 Межстраничная реклама Яндекс Игр (после каждого 3-го раунда)...');
    setTimeout(() => {
      setSimAdCountdown(null);
      done();
    }, 1250);
  }, []);

  const startNewRun = () => {
    unlockAudioOnce();
    SFX.buy();
    const fresh = createFreshRun();
    setRun(fresh);
    discoverItems(['b0_t1']);
    setScreen('shop');
  };

  const continueRun = () => {
    unlockAudioOnce();
    SFX.click();
    if (!run) {
      startNewRun();
      return;
    }
    setScreen('shop');
  };

  // Place a new item instance into first empty slot (equip first if empty, else bag)
  const addInstanceToInventory = (equipArr, bagArr, unlockedSlots, newInst) => {
    for (let i = 0; i < unlockedSlots; i++) {
      if (!equipArr[i]) {
        equipArr[i] = newInst;
        return true;
      }
    }
    for (let i = 0; i < bagArr.length; i++) {
      if (!bagArr[i]) {
        bagArr[i] = newInst;
        return true;
      }
    }
    return false;
  };

  const handleBuyOffer = (offerIdx) => {
    unlockAudioOnce();
    setRun((prev) => {
      if (!prev) return prev;
      const off = prev.shopOffers[offerIdx];
      if (!off || off.sold || prev.gold < off.cost) return prev;

      const eq = [...prev.equipped];
      const bg = [...prev.bag];
      const newInst = { uid: makeUid(), itemId: off.itemId, star: 0 };
      const placed = addInstanceToInventory(eq, bg, prev.unlockedSlots, newInst);
      if (!placed) {
        showToast('🎒 Сумка полна! Слей одинаковые предметы или продай лишнее!');
        return prev;
      }

      SFX.buy();
      discoverItems([off.itemId]);
      const nextOffers = prev.shopOffers.map((o, idx) =>
        idx === offerIdx ? { ...o, sold: true } : o
      );
      return {
        ...prev,
        gold: prev.gold - off.cost,
        equipped: eq,
        bag: bg,
        // Buying an item consumes the pre-purchase free reroll opportunity for this wave!
        freeRerollAvailable: false,
        shopOffers: nextOffers,
      };
    });
  };

  const handleRerollShop = () => {
    unlockAudioOnce();
    setRun((prev) => {
      if (!prev) return prev;
      // 1 FREE refresh before buying anything on this wave!
      if (prev.freeRerollAvailable !== false) {
        SFX.click();
        showToast('🔄 Бесплатное обновление до покупки использовано!');
        return {
          ...prev,
          freeRerollAvailable: false,
          shopLocked: false,
          shopOffers: rollShopOffers(prev.unlockedBranches, prev.forgeLevel),
        };
      }

      const curCount = prev.rerollCount || 0;
      const curCost = prev.rerollCost ?? calcPersistentRerollCost(curCount);
      if (prev.gold < curCost) return prev;
      const nextCount = curCount + 1;
      SFX.click();
      return {
        ...prev,
        gold: prev.gold - curCost,
        rerollCount: nextCount,
        rerollCost: calcPersistentRerollCost(nextCount),
        shopLocked: false,
        shopOffers: rollShopOffers(prev.unlockedBranches, prev.forgeLevel),
      };
    });
  };

  const handleWatchShopGoldAd = () => {
    unlockAudioOnce();
    if (!run || run.shopAdGoldClaimed) return;
    const rewardCoins = 24 + (run.wave || 1) * 10;
    showRewardedAd({
      simulateFallback: runSimulatedAdFallback,
      onRewarded: () => {
        SFX.goldTouch();
        setRun((prev) =>
          prev
            ? {
                ...prev,
                gold: prev.gold + rewardCoins,
                shopAdGoldClaimed: true,
              }
            : prev
        );
        showToast(`💰 Получено +${rewardCoins} 🪙 за просмотр рекламы!`);
      },
      onError: () => {
        showToast('Реклама сейчас недоступна, попробуй чуть позже');
      },
    });
  };

  const handleWatchDoublePouchAd = () => {
    unlockAudioOnce();
    if (!waveBanner || !waveBanner.pouchGold || waveBanner.pouchDoubled) return;
    const bonus = waveBanner.pouchGold;
    showRewardedAd({
      simulateFallback: runSimulatedAdFallback,
      onRewarded: () => {
        SFX.goldTouch();
        setRun((prev) => (prev ? { ...prev, gold: prev.gold + bonus } : prev));
        setWaveBanner((wb) => (wb ? { ...wb, pouchDoubled: true } : wb));
        showToast(`💰 Мешок монет удвоен! +${bonus} 🪙!`);
      },
      onError: () => {
        showToast('Реклама сейчас недоступна, попробуй чуть позже');
      },
    });
  };

  const handleToggleLock = () => {
    SFX.click();
    setRun((prev) => (prev ? { ...prev, shopLocked: !prev.shopLocked } : prev));
  };

  const handleUpgradeForge = (cost) => {
    unlockAudioOnce();
    setRun((prev) => {
      if (!prev || prev.gold < cost || prev.forgeLevel >= 6) return prev;
      SFX.merge(prev.forgeLevel + 2);
      const nextLvl = prev.forgeLevel + 1;
      showToast(`🔥 Кузня улучшена до Ур.${nextLvl}! В лавке выпадают тиры выше!`);
      return {
        ...prev,
        gold: prev.gold - cost,
        forgeLevel: nextLvl,
        shopOffers: rollShopOffers(prev.unlockedBranches, nextLvl),
      };
    });
  };

  const handleEarlyUnlockBranch = (branchObj) => {
    unlockAudioOnce();
    setRun((prev) => {
      if (!prev || prev.gold < branchObj.unlockEarlyCost) return prev;
      if (prev.unlockedBranches.includes(branchObj.index)) return prev;

      SFX.godMerge();
      const nextUnlocked = [...prev.unlockedBranches, branchObj.index];
      const nextSlots = Math.min(6, prev.unlockedSlots + 1);
      const nextBag =
        branchObj.index === 5 && prev.bag.length < 16
          ? [...prev.bag, null, null, null, null]
          : [...prev.bag];
      const nextEquip = [...prev.equipped];
      const starterId = `b${branchObj.index}_t1`;
      addInstanceToInventory(nextEquip, nextBag, nextSlots, {
        uid: makeUid(),
        itemId: starterId,
        star: 0,
      });
      discoverItems([starterId]);
      showToast(
        `${branchObj.emoji} Открыта ветка «${branchObj.shortName}» + подарен предмет и боевой слот!`
      );

      return {
        ...prev,
        gold: prev.gold - branchObj.unlockEarlyCost,
        unlockedBranches: nextUnlocked,
        unlockedSlots: nextSlots,
        equipped: nextEquip,
        bag: nextBag,
        shopOffers: rollShopOffers(nextUnlocked, prev.forgeLevel),
      };
    });
  };

  const handleMoveOrMerge = (fromLoc, toLoc) => {
    unlockAudioOnce();
    if (!run) return;

    const getAt = (state, loc) =>
      loc.area === 'equip' ? state.equipped[loc.index] : state.bag[loc.index];

    const a = getAt(run, fromLoc);
    const b = getAt(run, toLoc);
    if (!a) return;

    // Check if A and B can MERGE!
    if (b && a.itemId === b.itemId && (a.star || 0) === (b.star || 0)) {
      const item = ITEMS_BY_ID[a.itemId];
      if (item) {
        // Case 1: Divine Tier 9 Awakening Merge (★0 -> ★1 -> ... -> ★5)!
        if (item.tier === 9 && (a.star || 0) < 5) {
          const nextStar = (a.star || 0) + 1;
          SFX.godMerge();
          setRun((prev) => {
            const eq = [...prev.equipped];
            const bg = [...prev.bag];
            const setSlot = (loc, val) => {
              if (loc.area === 'equip') eq[loc.index] = val;
              else bg[loc.index] = val;
            };
            setSlot(fromLoc, null);
            setSlot(toLoc, { uid: makeUid(), itemId: item.id, star: nextStar });
            return { ...prev, equipped: eq, bag: bg };
          });
          showToast(`🌟 ПРОБУЖДЕНИЕ БОГА ${'★'.repeat(nextStar)}: ${item.name}!`);
          return;
        }

        // Case 2: Fork Merge (Tier 4 ★ -> 3 choices, or Tier 6 ★ -> 2 choices)!
        if (item.nextIds && item.nextIds.length > 1) {
          SFX.merge(item.tier + 1);
          setForkChoice({
            sourceItem: item,
            fromLoc,
            toLoc,
            choices: item.nextIds,
          });
          return;
        }

        // Case 3: Linear Merge (1 nextId)!
        if (item.nextIds && item.nextIds.length === 1) {
          const nextId = item.nextIds[0];
          const nextItem = ITEMS_BY_ID[nextId];
          if (nextItem?.tier === 9) SFX.godMerge();
          else SFX.merge(nextItem?.tier || 2);

          discoverItems([nextId]);
          setRun((prev) => {
            const eq = [...prev.equipped];
            const bg = [...prev.bag];
            const setSlot = (loc, val) => {
              if (loc.area === 'equip') eq[loc.index] = val;
              else bg[loc.index] = val;
            };
            setSlot(fromLoc, null);
            setSlot(toLoc, { uid: makeUid(), itemId: nextId, star: 0 });
            return { ...prev, equipped: eq, bag: bg };
          });
          if (nextItem?.tier === 9) {
            showToast(`👑 СОБРАН БОЖЕСТВЕННЫЙ ТИР 9: ${nextItem.name}!`);
          }
          return;
        }
      }
    }

    // Otherwise simple swap / move between slots!
    SFX.click();
    setRun((prev) => {
      const eq = [...prev.equipped];
      const bg = [...prev.bag];
      const curA = fromLoc.area === 'equip' ? eq[fromLoc.index] : bg[fromLoc.index];
      const curB = toLoc.area === 'equip' ? eq[toLoc.index] : bg[toLoc.index];
      if (fromLoc.area === 'equip') eq[fromLoc.index] = curB;
      else bg[fromLoc.index] = curB;
      if (toLoc.area === 'equip') eq[toLoc.index] = curA;
      else bg[toLoc.index] = curA;
      return { ...prev, equipped: eq, bag: bg };
    });
  };

  const confirmForkSelection = (chosenItemId) => {
    if (!forkChoice) return;
    const chosen = ITEMS_BY_ID[chosenItemId];
    SFX.godMerge();
    discoverItems([chosenItemId]);

    setRun((prev) => {
      if (!prev) return prev;
      const eq = [...prev.equipped];
      const bg = [...prev.bag];
      const { fromLoc, toLoc } = forkChoice;
      if (fromLoc.area === 'equip') eq[fromLoc.index] = null;
      else bg[fromLoc.index] = null;
      const forged = { uid: makeUid(), itemId: chosenItemId, star: 0 };
      if (toLoc.area === 'equip') eq[toLoc.index] = forged;
      else bg[toLoc.index] = forged;
      return { ...prev, equipped: eq, bag: bg };
    });

    setForkChoice(null);
    if (chosen) {
      showToast(`✨ Выбран путь: ${chosen.tierLabel} «${chosen.name}»!`);
    }
  };

  const handleAutoMergeLowTiers = () => {
    unlockAudioOnce();
    if (!run) return;

    let eq = [...run.equipped];
    let bg = [...run.bag];
    let mergesCount = 0;
    const newlySeen = [];

    // Repeatedly merge matching linear T1..T3 pairs (never auto-picks T4/T6 forks!)
    let progress = true;
    while (progress) {
      progress = false;
      const slots = [
        ...eq.slice(0, run.unlockedSlots).map((v, i) => ({ area: 'equip', index: i, val: v })),
        ...bg.map((v, i) => ({ area: 'bag', index: i, val: v })),
      ];

      for (let i = 0; i < slots.length && !progress; i++) {
        const s1 = slots[i];
        if (!s1.val) continue;
        const it = ITEMS_BY_ID[s1.val.itemId];
        if (!it || it.tier > 3 || !it.nextIds || it.nextIds.length !== 1) continue;

        for (let j = i + 1; j < slots.length; j++) {
          const s2 = slots[j];
          if (!s2.val || s2.val.itemId !== s1.val.itemId) continue;

          const nextId = it.nextIds[0];
          newlySeen.push(nextId);
          const upgraded = { uid: makeUid(), itemId: nextId, star: 0 };
          if (s1.area === 'equip') eq[s1.index] = upgraded;
          else bg[s1.index] = upgraded;
          if (s2.area === 'equip') eq[s2.index] = null;
          else bg[s2.index] = null;

          mergesCount += 1;
          progress = true;
          break;
        }
      }
    }

    if (mergesCount > 0) {
      SFX.merge(4);
      discoverItems(newlySeen);
      setRun((prev) => ({ ...prev, equipped: eq, bag: bg }));
      showToast(`⚡ Выполнено авто-слияний (Т1–Т3): ${mergesCount}!`);
    } else {
      SFX.click();
      showToast('Нет одинаковых пар Т1–Т3 (развилки Т4★ и Т6★ сливаются вручную с выбором!)');
    }
  };

  const handleSellSelected = (loc) => {
    if (!loc || !run) return;
    const inst = loc.area === 'equip' ? run.equipped[loc.index] : run.bag[loc.index];
    if (!inst) return;
    const val = getItemSellValue(inst);
    SFX.buy();
    setRun((prev) => {
      const eq = [...prev.equipped];
      const bg = [...prev.bag];
      if (loc.area === 'equip') eq[loc.index] = null;
      else bg[loc.index] = null;
      return { ...prev, gold: prev.gold + val, equipped: eq, bag: bg };
    });
  };

  // Rewarded Ad: Activate one of the 4 Sacred Runes!
  const handleActivateRuneAd = (runeId) => {
    unlockAudioOnce();
    showRewardedAd({
      simulateFallback: runSimulatedAdFallback,
      onRewarded: () => {
        SFX.godMerge();
        setRun((prev) => {
          if (!prev) return prev;
          const nextRunes = {
            ...prev.activeRunes,
            [runeId]: (prev.activeRunes[runeId] || 0) + 2,
          };
          return { ...prev, activeRunes: nextRunes };
        });
        showToast('🎬 Руна заряжена на +2 волны!');
      },
      onError: () => {
        showToast('Реклама сейчас недоступна, попробуй чуть позже');
      },
    });
  };

  const handleStartWave = () => {
    unlockAudioOnce();
    SFX.click();
    setComebackModal(null);
    setScreen('arena');
  };

  const handleWaveComplete = useCallback(
    ({ won, bossKilled, bossTimeout, goldEarned, kills, droppedItems, dpsReport }) => {
      setComebackModal(null);
      const curSnap = runRef.current;
      const baseRounds =
        curSnap?.roundsPlayed ?? Math.max(0, (curSnap?.wave || 1) - 1);
      const syncNextRounds = baseRounds + 1;
      const shouldTriggerInterstitial =
        syncNextRounds >= 3 && syncNextRounds % 3 === 0;

      setRun((prev) => {
        if (!prev) return prev;
        const prevRounds = prev.roundsPlayed ?? Math.max(0, (prev.wave || 1) - 1);
        const nextRoundsPlayed = prevRounds + 1;

        const stats = computeHeroStats(prev.equipped, prev.activeRunes);
        const diffCfg = DIFFICULTY_LEVELS[prev.difficulty || 'normal'] || DIFFICULTY_LEVELS.normal;
        // Guaranteed Coin Pouch reward for clearing a wave ("мешок монет вознаграждения за пройденный уровень")!
        const pouchGold = won ? Math.round((14 + prev.wave * 7) * diffCfg.goldMult) : 0;
        // Bank Interest (`Корона Магната` / `Философский Камень`)
        const interest =
          won && stats.bankInterestPct > 0
            ? Math.round((prev.gold * stats.bankInterestPct) / 100)
            : 0;
        const totalGoldGain = Math.max(4, goldEarned + pouchGold + interest);
        let nextGold = prev.gold + totalGoldGain;
        let nextWave = won ? prev.wave + 1 : prev.wave;
        let nextUnlocked = [...prev.unlockedBranches];
        let nextSlots = prev.unlockedSlots;
        let eq = [...prev.equipped];
        let bg = [...prev.bag];
        let newlyUnlockedBranchObj = null;
        const bonusDropsNames = [];
        const newDiscoveries = [];

        // Check Boss Attribute Unlock on Victory!
        if (won) {
          const bInfo = getBossInfo(prev.wave);
          if (bInfo && bInfo.unlockBranch !== null && !nextUnlocked.includes(bInfo.unlockBranch)) {
            const bObj = BRANCHES[bInfo.unlockBranch];
            nextUnlocked.push(bInfo.unlockBranch);
            nextSlots = Math.min(6, nextSlots + 1);
            if (bInfo.unlockBranch === 5 && bg.length < 16) {
              bg = [...bg, null, null, null, null];
            }
            newlyUnlockedBranchObj = bObj;

            // Gift starter item of the newly unlocked branch!
            const giftId = `b${bObj.index}_t1`;
            addInstanceToInventory(eq, bg, nextSlots, {
              uid: makeUid(),
              itemId: giftId,
              star: 0,
            });
            newDiscoveries.push(giftId);
            bonusDropsNames.push(`${bObj.emoji} ${ITEMS_BY_ID[giftId].name}`);
          } else if (bossKilled) {
            // Boss chest drop (strictly Tier 1..2 so high tiers stay earned!)
            const randB = nextUnlocked[Math.floor(Math.random() * nextUnlocked.length)] ?? 0;
            const dropTier = prev.wave >= 25 ? 2 : 1;
            const chestId = `b${randB}_t${dropTier}`;
            if (
              addInstanceToInventory(eq, bg, nextSlots, {
                uid: makeUid(),
                itemId: chestId,
                star: 0,
              })
            ) {
              newDiscoveries.push(chestId);
              bonusDropsNames.push(`🎁 ${ITEMS_BY_ID[chestId].name} (${ITEMS_BY_ID[chestId].tierLabel})`);
            }
          }
        }

        // Contraband combat item drops
        (droppedItems || []).forEach((tLvl) => {
          const randB = nextUnlocked[Math.floor(Math.random() * nextUnlocked.length)] ?? 0;
          const dId = `b${randB}_t${Math.min(4, tLvl)}`;
          if (
            addInstanceToInventory(eq, bg, nextSlots, {
              uid: makeUid(),
              itemId: dId,
              star: 0,
            })
          ) {
            newDiscoveries.push(dId);
            bonusDropsNames.push(`🎁 ${ITEMS_BY_ID[dId].name}`);
          }
        });

        if (newDiscoveries.length > 0) discoverItems(newDiscoveries);

        // Decrement active rune wave counters after wave
        const nextRunes = {
          damage: Math.max(0, (prev.activeRunes.damage || 0) - 1),
          hp: Math.max(0, (prev.activeRunes.hp || 0) - 1),
          arcane: Math.max(0, (prev.activeRunes.arcane || 0) - 1),
          gold: Math.max(0, (prev.activeRunes.gold || 0) - 1),
        };

        // Update best wave record
        setMeta((m) => ({ ...m, bestWave: Math.max(m.bestWave || 1, nextWave) }));

        setWaveBanner({
          won,
          clearedWave: prev.wave,
          bossTimeout,
          goldEarned: Math.max(0, goldEarned),
          pouchGold,
          pouchDoubled: false,
          interest,
          kills,
          unlockedBranch: newlyUnlockedBranchObj,
          bonusDropsNames,
          dpsReport: dpsReport || [],
        });

        const curRerollCount = prev.rerollCount || 0;
        return {
          ...prev,
          wave: nextWave,
          roundsPlayed: nextRoundsPlayed,
          gold: nextGold,
          equipped: eq,
          bag: bg,
          unlockedBranches: nextUnlocked,
          unlockedSlots: nextSlots,
          activeRunes: nextRunes,
          rerollCount: curRerollCount,
          rerollCost: prev.rerollCost ?? calcPersistentRerollCost(curRerollCount),
          // Grant fresh 1 free pre-purchase refresh & reset shop ad gold for the new wave!
          freeRerollAvailable: true,
          shopAdGoldClaimed: false,
          shopOffers: prev.shopLocked
            ? prev.shopOffers
            : rollShopOffers(nextUnlocked, prev.forgeLevel),
        };
      });

      if (shouldTriggerInterstitial) {
        maybeShowInterstitialAd({
          simulateFallback: runSimulatedInterstitialFallback,
          onDone: () => setScreen('shop'),
        });
      } else {
        setScreen('shop');
      }
    },
    [discoverItems, runSimulatedInterstitialFallback]
  );

  const handleWatchComebackAd = () => {
    unlockAudioOnce();
    showRewardedAd({
      simulateFallback: runSimulatedAdFallback,
      onRewarded: () => {
        setComebackModal(null);
        setReviveSignal((n) => n + 1);
      },
      onError: () => {
        showToast('Не удалось загрузить ролик');
      },
    });
  };

  const handleChangeDifficulty = (nextDiff) => {
    unlockAudioOnce();
    SFX.click();
    setRun((prev) => (prev ? { ...prev, difficulty: nextDiff } : prev));
    const names = {
      easy: '🌱 Сложность волны: ИЗИ (мобы слабее)',
      normal: '⚔️ Сложность волны: СРЕДНЯЯ (стандарт)',
      hard: '💀 Сложность волны: ХАРД (+35% золота!)',
    };
    showToast(names[nextDiff] || names.normal);
  };

  return (
    <div className="app-root">
      {/* Persistent Top Corner Sound Control (NO reset-to-start menu!) */}
      <div className="floating-corner-controls">
        {screen === 'arena' && (
          <button
            type="button"
            className="corner-pill"
            onClick={() => {
              SFX.click();
              setComebackModal(null);
              setScreen('shop');
            }}
          >
            🏪 В Лавку
          </button>
        )}
        <button type="button" className="corner-pill" onClick={toggleMute}>
          {muted ? '🔇 Без звука' : '🔊 Звук'}
        </button>
      </div>

      {/* MERGE SHOP / MAIN HUB SCREEN */}
      {screen === 'shop' && run && (
        <MergeShop
          wave={run.wave}
          difficulty={run.difficulty || 'normal'}
          onChangeDifficulty={handleChangeDifficulty}
          gold={run.gold}
          equipped={run.equipped}
          unlockedSlots={run.unlockedSlots}
          bag={run.bag}
          unlockedBranches={run.unlockedBranches}
          shopOffers={run.shopOffers}
          shopLocked={run.shopLocked}
          forgeLevel={run.forgeLevel}
          rerollCost={run.rerollCost ?? calcPersistentRerollCost(run.rerollCount || 0)}
          rerollCount={run.rerollCount || 0}
          freeRerollAvailable={run.freeRerollAvailable !== false}
          shopAdGoldClaimed={Boolean(run.shopAdGoldClaimed)}
          onWatchShopGoldAd={handleWatchShopGoldAd}
          activeRunes={run.activeRunes}
          discoveredCount={(meta.discoveredIds || []).length}
          onBuyOffer={handleBuyOffer}
          onRerollShop={handleRerollShop}
          onToggleLock={handleToggleLock}
          onUpgradeForge={handleUpgradeForge}
          onEarlyUnlockBranch={handleEarlyUnlockBranch}
          onMoveOrMerge={handleMoveOrMerge}
          onAutoMergeLowTiers={handleAutoMergeLowTiers}
          onSellSelected={handleSellSelected}
          onActivateRuneAd={handleActivateRuneAd}
          onOpenAtlas={() => setAtlasOpen(true)}
          onStartWave={handleStartWave}
        />
      )}

      {/* LIVE ARENA SCREEN */}
      {screen === 'arena' && run && (
        <ArenaCanvas
          wave={run.wave}
          difficulty={run.difficulty || 'normal'}
          equipped={run.equipped}
          unlockedSlots={run.unlockedSlots}
          activeRunes={run.activeRunes}
          gold={run.gold}
          sdkPaused={sdkPaused || Boolean(simAdCountdown)}
          reviveSignal={reviveSignal}
          onLowHpComebackOffer={(payload) => setComebackModal(payload)}
          onWaveComplete={handleWaveComplete}
        />
      )}

      {/* FORK EVOLUTION CHOICE MODAL (Tier 4 ★ -> 3 Schools | Tier 6 ★ -> 2 God Paths) */}
      {forkChoice && (
        <div className="modal-backdrop">
          <div className="fork-modal">
            <div className="fork-badge">
              ⚡ РАЗВИЛКА ЭВОЛЮЦИИ ({forkChoice.sourceItem.tierLabel} +{' '}
              {forkChoice.sourceItem.tierLabel})
            </div>
            <h2 className="fork-title">ВЫБЕРИ ПУТЬ ПРОКАЧКИ ПРЕДМЕТА!</h2>
            <p className="fork-sub">
              Два предмета «{forkChoice.sourceItem.name}» сливаются — выбери, в какую школу увести сборку:
            </p>

            <div className="fork-cards-row">
              {forkChoice.choices.map((cid) => {
                const opt = ITEMS_BY_ID[cid];
                const gods = findTerminalGodItems(cid);
                return (
                  <button
                    key={cid}
                    type="button"
                    className="fork-choice-card"
                    onClick={() => confirmForkSelection(cid)}
                  >
                    <img src={getItemIconUrl(opt, 0)} alt={opt.name} className="fork-opt-icon" />
                    <span className="fork-opt-tier">{opt.tierLabel}</span>
                    <div className="fork-opt-name">{opt.name}</div>
                    <div className="fork-opt-st1">{opt.st1}</div>
                    <div className="fork-opt-st2">{opt.st2}</div>

                    {gods.length > 0 && (
                      <div className="fork-god-preview">
                        <small>Ведёт к Тиру 9 БОГ:</small>
                        {gods.map((g) => (
                          <div key={g.id} className="fork-god-chip">
                            <img src={getItemIconUrl(g, 0)} alt={g.name} />
                            <span>{g.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="fork-pick-cta">Выбрать этот путь ✓</div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="btn-cancel-fork"
              onClick={() => setForkChoice(null)}
            >
              Отмена (оставить как есть)
            </button>
          </div>
        </div>
      )}

      {/* WAVE COMPLETE / BOSS UNLOCK SUMMARY MODAL */}
      {waveBanner && (
        <div className="modal-backdrop" onClick={() => setWaveBanner(null)}>
          <div className="summary-modal" onClick={(e) => e.stopPropagation()}>
            <div className={`summary-head ${waveBanner.won ? 'win' : 'retry'}`}>
              {waveBanner.won
                ? `🏆 ВОЛНА ${waveBanner.clearedWave} ПРОЙДЕНА!`
                : waveBanner.bossTimeout
                ? `⏳ БОСС ВОЛНЫ ${waveBanner.clearedWave} ВЫЖИЛ!`
                : `💔 АЛЬТУХА ОТСТУПИЛА В ЛАВКУ`}
            </div>

            <div className="summary-gold-line">
              Собрано в бою: <strong>+{waveBanner.goldEarned} 🪙</strong>
              {waveBanner.interest > 0 ? ` • Банк: +${waveBanner.interest}🪙` : ''} • Убито мобов:{' '}
              <strong>{waveBanner.kills}</strong>
            </div>

            {/* Guaranteed Coin Pouch for clearing the wave + Rewarded Ad Doubler! */}
            {waveBanner.won && waveBanner.pouchGold > 0 && (
              <div className="reward-pouch-card">
                <div className="rpc-top">
                  <span className="rpc-bag-ico">💰</span>
                  <div className="rpc-txt">
                    <div className="rpc-title">МЕШОК МОНЕТ ЗА ПРОЙДЕННЫЙ УРОВЕНЬ!</div>
                    <div className="rpc-val">
                      +{waveBanner.pouchGold} 🪙{' '}
                      {waveBanner.pouchDoubled ? '(УДВОЕНО ×2!)' : 'уже в твоём кошельке'}
                    </div>
                  </div>
                </div>
                {!waveBanner.pouchDoubled && (
                  <button
                    type="button"
                    className="btn-watch-ad pouch-ad-btn"
                    onClick={handleWatchDoublePouchAd}
                  >
                    🎬 Посмотреть рекламу — получить ещё +{waveBanner.pouchGold} 🪙!
                  </button>
                )}
              </div>
            )}

            {/* Post-Wave DPS / Slot Contribution Meter (Idea #5!) */}
            {waveBanner.dpsReport?.length > 0 && (
              <div className="dps-meter-box">
                <div className="dps-meter-title">📊 ВКЛАД ПРЕДМЕТОВ ЗА ВОЛНУ (ДПС-МЕТР):</div>
                <div className="dps-rows">
                  {(() => {
                    const maxDmg = Math.max(
                      1,
                      ...waveBanner.dpsReport.map((r) => r.dmg || 0)
                    );
                    return waveBanner.dpsReport.map((r) => {
                      const it = r.itemId ? ITEMS_BY_ID[r.itemId] : null;
                      const pct = Math.max(4, Math.round(((r.dmg || 0) / maxDmg) * 100));
                      return (
                        <div key={r.key} className="dps-row">
                          <div className="dps-row-head">
                            <span className="dps-item-lbl">
                              {it ? (
                                <>
                                  <img
                                    src={getItemIconUrl(it, r.star || 0)}
                                    alt={it.name}
                                    className="dps-mini-ico"
                                  />
                                  {it.name}
                                </>
                              ) : (
                                `🗡️ ${r.label}`
                              )}
                            </span>
                            <span className="dps-nums">
                              ⚔️ {r.dmg} ур.
                              {r.heal > 0 ? ` • 💚 +${r.heal} ХП` : ''}
                              {r.gold > 0 ? ` • 🪙 +${r.gold}` : ''}
                            </span>
                          </div>
                          <div className="dps-bar-track">
                            <div
                              className={`dps-bar-fill ${r.isHand ? 'hand' : ''}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            {waveBanner.unlockedBranch && (
              <div className="unlock-celebration">
                <div className="unlock-big-emoji">{waveBanner.unlockedBranch.emoji}</div>
                <div>
                  <div className="unlock-headline">
                    ОТКРЫТ НОВЫЙ АТРИБУТ + БОЕВОЙ СЛОТ!
                  </div>
                  <div className="unlock-bname">{waveBanner.unlockedBranch.shortName}</div>
                  <div className="unlock-bdesc">{waveBanner.unlockedBranch.desc}</div>
                </div>
              </div>
            )}

            {waveBanner.bonusDropsNames?.length > 0 && (
              <div className="summary-drops">
                Трофеи в сумку: <strong>{waveBanner.bonusDropsNames.join(', ')}</strong>
              </div>
            )}

            {!waveBanner.won && (
              <p className="summary-tip">
                Всё золото и артефакты сохранены! Слей предметы в Тир выше или возьми Руну в Алтаре и разнеси эту волну!
              </p>
            )}

            <button
              type="button"
              className="btn-menu-primary"
              onClick={() => {
                SFX.click();
                setWaveBanner(null);
              }}
            >
              Продолжить в Лавку →
            </button>
          </div>
        </div>
      )}

      {/* REWARDED AD COMEBACK MODAL ON LETHAL HIT */}
      {comebackModal && (
        <div className="modal-backdrop">
          <div className="summary-modal comeback">
            <div className="summary-head retry">⚡ АЛЬТУХА УПАЛА В БОЮ!</div>
            <p className="summary-tip">
              Мгновенно встать посреди боя со <strong>100% ХП, щитом и 3.5 сек Золотого Бессмертия Аватара</strong>!
              Взрыв уничтожит обычных призраков <strong>только в ближнем круге</strong> вокруг Альтухи (боссов оттолкнёт и оглушит без урона).
            </p>
            <div className="comeback-actions">
              <button
                type="button"
                className="btn-watch-ad big"
                onClick={handleWatchComebackAd}
              >
                🎬 ВОСКРЕСНУТЬ ЗА РЕКЛАМУ (100% ХП + АВАТАР!)
              </button>
              <button
                type="button"
                className="btn-cancel-fork"
                onClick={() => {
                  const fn = comebackModal.finishDefeat;
                  setComebackModal(null);
                  fn?.();
                }}
              >
                Отступить в Лавку (сохранить золото и шмот)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL 168-ITEM TREE ATLAS MODAL */}
      {atlasOpen && (
        <TreeAtlasModal
          unlockedBranches={run ? run.unlockedBranches : [0, 1, 2, 3, 4, 5]}
          discoveredIds={meta.discoveredIds || ITEMS_LIST.slice(0, 1).map((x) => x.id)}
          initialBranch={0}
          onClose={() => setAtlasOpen(false)}
        />
      )}

      {/* Simulated Ad Countdown (Preview environment outside Yandex iframe) */}
      {simAdCountdown && (
        <div className="modal-backdrop ad-sim">
          <div className="ad-sim-box">{simAdCountdown}</div>
        </div>
      )}

      {/* Floating Notification Toast */}
      {toast && <div className="game-toast">{toast}</div>}
    </div>
  );
}
