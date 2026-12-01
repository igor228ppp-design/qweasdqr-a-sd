import React, { useMemo, useState } from 'react';
import {
  BRANCHES,
  BRANCH_ORDER,
  DIFFICULTY_LEVELS,
  ITEMS_BY_ID,
  REWARDED_RUNES,
  computeHeroStats,
  getItemSellValue,
} from './itemsData';
import { getItemIconUrl } from './iconGenerator';
import { isBossWave, getBossInfo } from './ArenaCanvas';
import ItemInfoModal from './ItemInfoModal';
import BestiaryPanel from './BestiaryPanel';
import { SFX } from './soundEngine';

export const FORGE_UPGRADE_COSTS = [0, 160, 420, 980, 2200, 4800];

const FORGE_TIER_ODDS = {
  1: '100% Тир 1 (честный старт)',
  2: '80% Тир 1 • 20% Тир 2',
  3: '62% Тир 1 • 38% Тир 2',
  4: '42% Тир 1 • 46% Тир 2 • 12% Тир 3',
  5: '20% Тир 1 • 55% Тир 2 • 25% Тир 3',
  6: '55% Тир 2 • 37% Тир 3 • 8% Тир 4 ★',
};

const PAIR_PALETTE = [
  { border: '#4ade80', bg: 'rgba(74, 222, 128, 0.16)', tag: '#22c55e', label: 'СЛИТЬ #1' },
  { border: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', tag: '#0ea5e9', label: 'СЛИТЬ #2' },
  { border: '#facc15', bg: 'rgba(250, 204, 21, 0.16)', tag: '#eab308', label: 'СЛИТЬ #3' },
  { border: '#f472b6', bg: 'rgba(244, 114, 182, 0.16)', tag: '#ec4899', label: 'СЛИТЬ #4' },
];

export default function MergeShop({
  wave,
  difficulty = 'normal',
  onChangeDifficulty,
  gold,
  equipped,
  unlockedSlots,
  bag,
  unlockedBranches,
  shopOffers,
  shopLocked,
  forgeLevel,
  rerollCost,
  rerollCount,
  freeRerollAvailable = true,
  shopAdGoldClaimed = false,
  onWatchShopGoldAd,
  activeRunes,
  discoveredCount,
  onBuyOffer,
  onRerollShop,
  onToggleLock,
  onUpgradeForge,
  onEarlyUnlockBranch,
  onMoveOrMerge,
  onAutoMergeLowTiers,
  onSellSelected,
  onActivateRuneAd,
  onOpenAtlas,
  onStartWave,
}) {
  // 'main' = ONLY Fight + Rewarded Runes + Current Equipped Inventory!
  // 'forge' = Merge Table + Shop + Upgrades!
  const [activeTab, setActiveTab] = useState('main');
  const [selectedLoc, setSelectedLoc] = useState(null); // { area: 'equip' | 'bag', index }
  const [inspectedItem, setInspectedItem] = useState(null); // { item, star }

  const heroStats = useMemo(
    () => computeHeroStats(equipped, activeRunes),
    [equipped, activeRunes]
  );

  // Build explicit list of all mergeable pairs across equip + bag so player NEVER gets confused!
  const mergeAnalysis = useMemo(() => {
    const groups = new Map();
    equipped.forEach((inst, idx) => {
      if (!inst || idx >= unlockedSlots) return;
      const it = ITEMS_BY_ID[inst.itemId];
      if (!it || (it.tier === 9 && (inst.star || 0) >= 5)) return;
      const k = `${inst.itemId}_${inst.star || 0}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push({ area: 'equip', index: idx, inst, item: it });
    });
    bag.forEach((inst, idx) => {
      if (!inst) return;
      const it = ITEMS_BY_ID[inst.itemId];
      if (!it || (it.tier === 9 && (inst.star || 0) >= 5)) return;
      const k = `${inst.itemId}_${inst.star || 0}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push({ area: 'bag', index: idx, inst, item: it });
    });

    const readyPairs = [];
    const slotStyleByKey = new Map();
    let colorIdx = 0;

    for (const [k, list] of groups.entries()) {
      if (list.length >= 2) {
        const pal = PAIR_PALETTE[colorIdx % PAIR_PALETTE.length];
        colorIdx += 1;
        slotStyleByKey.set(k, pal);
        // Prefer merging INTO equip slot if one of the pair is already equipped!
        const sorted = [...list].sort((a, b) =>
          a.area === 'equip' && b.area !== 'equip' ? -1 : 1
        );
        readyPairs.push({
          key: k,
          to: sorted[0], // keep/upgrade in this slot
          from: sorted[1], // consume from this slot
          item: sorted[0].item,
          star: sorted[0].inst.star || 0,
          palette: pal,
          count: list.length,
        });
      }
    }

    return { readyPairs, slotStyleByKey };
  }, [equipped, unlockedSlots, bag]);

  const bagItemCount = useMemo(() => bag.filter(Boolean).length, [bag]);

  const getSelectedInstance = () => {
    if (!selectedLoc) return null;
    return selectedLoc.area === 'equip'
      ? equipped[selectedLoc.index]
      : bag[selectedLoc.index];
  };

  const selectedInst = getSelectedInstance();
  const selectedItem = selectedInst ? ITEMS_BY_ID[selectedInst.itemId] : null;

  const handleSlotTap = (area, index) => {
    if (area === 'equip' && index >= unlockedSlots) return;
    const targetInst = area === 'equip' ? equipped[index] : bag[index];

    if (!selectedLoc) {
      if (targetInst) {
        SFX.click();
        setSelectedLoc({ area, index });
      }
      return;
    }

    if (selectedLoc.area === area && selectedLoc.index === index) {
      setSelectedLoc(null);
      return;
    }

    onMoveOrMerge(selectedLoc, { area, index });
    setSelectedLoc(null);
  };

  const openInfoPopup = (e, item, star = 0) => {
    e.stopPropagation();
    SFX.click();
    setInspectedItem({ item, star });
  };

  const forgeUpgradeCost = FORGE_UPGRADE_COSTS[forgeLevel] || 99999;
  const orderedBranches = useMemo(
    () => BRANCH_ORDER.map((id) => BRANCHES[id]),
    []
  );
  const nextLockedBranch = orderedBranches.find((b) => !unlockedBranches.includes(b.index));
  const upcomingBoss = isBossWave(wave) ? getBossInfo(wave) : null;
  const waveSec = upcomingBoss
    ? 75
    : wave === 1
    ? 48
    : wave === 2
    ? 54
    : Math.min(66, 58 + Math.floor(wave * 0.35));
  const unlockWaveBySlot = [1, 1, 3, 6, 10, 15];

  // Clear derived combat metrics so Altushka's stats are 100% transparent!
  const totalRegen = Math.round((heroStats.hpRegen + (heroStats.maxHp * heroStats.hpRegenPct) / 100) * 10) / 10;
  const handShotDmg = Math.round(heroStats.physDmg + heroStats.magDmg * 0.55);
  const shotsPerSec = Math.round(1.45 * (1 + heroStats.atkSpeedPct / 100) * 100) / 100;
  const armorMitPct = Math.round((1 - 100 / (100 + Math.max(0, heroStats.armor) * 4.2)) * 100);

  const renderMergeGridSlot = (area, idx, inst, locked = false, unlockHint = '') => {
    const isSel = selectedLoc && selectedLoc.area === area && selectedLoc.index === idx;
    const item = inst ? ITEMS_BY_ID[inst.itemId] : null;
    const pairKey = inst ? `${inst.itemId}_${inst.star || 0}` : '';
    const pairPalette = inst ? mergeAnalysis.slotStyleByKey.get(pairKey) : null;

    const isExactMergePartner =
      selectedInst &&
      !isSel &&
      inst &&
      inst.itemId === selectedInst.itemId &&
      (inst.star || 0) === (selectedInst.star || 0) &&
      !(item?.tier === 9 && (inst.star || 0) >= 5);

    const shouldDim =
      selectedInst && !isSel && !isExactMergePartner && Boolean(inst);

    return (
      <div
        key={`${area}_${idx}`}
        draggable={Boolean(inst && !locked)}
        onDragStart={(e) => {
          if (!inst || locked) return;
          setSelectedLoc({ area, index: idx });
          e.dataTransfer.setData('text/plain', JSON.stringify({ area, index: idx }));
        }}
        onDragOver={(e) => {
          if (!locked) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (locked) return;
          try {
            const from = JSON.parse(e.dataTransfer.getData('text/plain'));
            if (from && (from.area !== area || from.index !== idx)) {
              onMoveOrMerge(from, { area, index: idx });
              setSelectedLoc(null);
            }
          } catch {
            // ignore
          }
        }}
        onClick={() => !locked && handleSlotTap(area, idx)}
        style={
          pairPalette && !isSel && !isExactMergePartner
            ? { borderColor: pairPalette.border, background: pairPalette.bg }
            : undefined
        }
        className={`inv-slot ${locked ? 'locked' : ''} ${isSel ? 'selected' : ''} ${
          isExactMergePartner ? 'merge-target' : ''
        } ${shouldDim ? 'dimmed-slot' : ''} ${item?.isGod ? 'god' : ''} ${
          item?.isFork ? 'fork' : ''
        }`}
      >
        {locked ? (
          <div className="inv-lock-box">
            <span>🔒</span>
            <small>{unlockHint}</small>
          </div>
        ) : item ? (
          <>
            {/* Dedicated ⓘ Info Button right on the item! */}
            <button
              type="button"
              className="item-info-btn"
              title="Что даёт этот предмет?"
              onClick={(e) => openInfoPopup(e, item, inst.star || 0)}
            >
              i
            </button>

            <img src={getItemIconUrl(item, inst.star || 0)} alt={item.name} className="inv-icon" />
            <span className="inv-tier-badge">{item.tierLabel}</span>

            {isExactMergePartner ? (
              <span className="pair-ribbon target">СЮДА = СЛИТЬ!</span>
            ) : pairPalette ? (
              <span
                className="pair-ribbon"
                style={{ background: pairPalette.tag }}
              >
                {pairPalette.label}
              </span>
            ) : null}

            <span className="inv-item-caption">{item.name}</span>
          </>
        ) : (
          <span className="inv-empty-lbl">{area === 'equip' ? `Слот ${idx + 1}` : 'Пусто'}</span>
        )}
      </div>
    );
  };

  return (
    <div className="shop-screen">
      {/* Persistent Top Header: Wave, Gold (Saved Automatically!) & 2 Clean Tabs */}
      <div className="shop-topbar">
        <div className="shop-status-group">
          <div className="shop-wave-pill">
            <span className="wave-num">ВОЛНА {wave}</span>
            <span className="wave-sub">⏱ {waveSec}с</span>
            <span className="autosave-pill">💾 Прогресс сохранён</span>
            {upcomingBoss && <span className="boss-alert-chip">👹 БОСС: {upcomingBoss.name}</span>}
          </div>
          <div className="gold-pill">🪙 {gold}</div>
          <button
            type="button"
            disabled={shopAdGoldClaimed}
            onClick={onWatchShopGoldAd}
            className={`btn-top-ad-gold ${shopAdGoldClaimed ? 'claimed' : ''}`}
            title="Посмотреть короткий ролик и сразу получить мешок монет!"
          >
            {shopAdGoldClaimed
              ? '✓ Бонус монет взят'
              : `🎬 +${24 + wave * 10}🪙 за рекламу`}
          </button>
        </div>

        <div className="shop-main-tabs">
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'main' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('main');
            }}
          >
            ⚔️ Главная (В бой)
          </button>

          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'forge' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('forge');
            }}
          >
            ⚒️ Слияние и Магазин
            {mergeAnalysis.readyPairs.length > 0 && (
              <span className="tab-merge-count">{mergeAnalysis.readyPairs.length}</span>
            )}
          </button>

          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'bestiary' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('bestiary');
            }}
          >
            📂 Крипы и Боссы
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ВКЛАДКА 1: ⚔️ ГЛАВНАЯ — СТРОГО: КНОПКА В БОЙ + РУНЫ + ТЕКУЩИЙ ИНВЕНТАРЬ!  */}
      {/* ========================================================================= */}
      {activeTab === 'main' && (
        <div className="main-hub-wrap">
          {/* 1. BIG FIGHT BUTTON + DIFFICULTY SWITCHER (EASY / NORMAL / HARD) + 4 REWARDED AD RUNES */}
          <div className="launch-and-runes-bar">
            <div className="fight-launch-col">
              <button type="button" className="btn-fight-top" onClick={onStartWave}>
                <span className="fight-top-main">
                  {upcomingBoss
                    ? `⚔️ В БОЙ С БОССОМ ВОЛНЫ ${wave}!`
                    : `⚔️ В БОЙ — ВОЛНА ${wave}!`}
                </span>
                <span className="fight-top-sub">
                  Волна {waveSec} сек • {(DIFFICULTY_LEVELS[difficulty] || DIFFICULTY_LEVELS.normal).badge}
                </span>
              </button>

              {/* 3-Mode Difficulty Selector switchable freely between waves! */}
              <div className="difficulty-selector-box">
                <div className="diff-buttons-row">
                  {Object.values(DIFFICULTY_LEVELS).map((d) => {
                    const isAct = difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        className={`diff-opt-btn ${isAct ? 'active' : ''}`}
                        style={{ '--diff-col': d.color }}
                        onClick={() => onChangeDifficulty && onChangeDifficulty(d.id)}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
                <div className="diff-hint-line">
                  {(DIFFICULTY_LEVELS[difficulty] || DIFFICULTY_LEVELS.normal).hint}
                </div>
              </div>
            </div>

            <div className="top-runes-strip">
              <div className="top-runes-label">🎬 Руны за рекламу (бафф на 2 волны):</div>
              <div className="top-runes-row">
                {REWARDED_RUNES.map((r) => {
                  const rem = activeRunes[r.id] || 0;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onActivateRuneAd(r.id)}
                      className={`top-rune-chip ${rem > 0 ? 'active' : ''}`}
                      style={{ '--rune-col': r.color }}
                      title={r.desc}
                    >
                      <span className="tr-emoji">{r.emoji}</span>
                      <span className="tr-txt">
                        <strong>{r.shortLabel}</strong>
                        <small>{rem > 0 ? `Активна (${rem} в.)` : 'За рекламу 🎬'}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. CLEAR ALTUSHKA CHARACTERISTICS RIGHT UP TOP SO YOU IMMEDIATELY UNDERSTAND HER POWER! */}
          <div className="hero-stats-top-panel">
            <div className="hst-title-row">
              <span className="hst-title">📊 ХАРАКТЕРИСТИКИ АЛЬТУХИ СЕЙЧАС</span>
              <span className="hst-sub">Пересчитываются сразу от надетых слотов и активных рун</span>
            </div>
            <div className="hst-cards-grid">
              <div className="hst-card">
                <span className="hst-lbl">❤️ Здоровье и Реген</span>
                <strong className="hst-val">{heroStats.maxHp} ХП</strong>
                <small className="hst-desc">
                  Реген: +{totalRegen} ХП/сек
                  {heroStats.lifestealPct > 0 ? ` • Вампир: ${Math.round(heroStats.lifestealPct)}%` : ''}
                </small>
              </div>

              <div className="hst-card">
                <span className="hst-lbl">🗡️ Тычка с руки</span>
                <strong className="hst-val">{handShotDmg} урона</strong>
                <small className="hst-desc">
                  Физ: {heroStats.physDmg} • Крит: {heroStats.critChance}% (×{heroStats.critMult.toFixed(2)})
                </small>
              </div>

              <div className="hst-card">
                <span className="hst-lbl">🔮 Магия и КД скиллов</span>
                <strong className="hst-val">
                  {heroStats.magDmg} Маг • -{heroStats.cdrPct}% КД
                </strong>
                <small className="hst-desc">Усиливает авто-скиллы всех слотов и режет перезарядку</small>
              </div>

              <div className="hst-card">
                <span className="hst-lbl">🛡️ Броня и Уворот</span>
                <strong className="hst-val">
                  {heroStats.armor} Брони (-{armorMitPct}% физ)
                </strong>
                <small className="hst-desc">
                  Уворот: {heroStats.evasionPct}%
                  {heroStats.flatBlock > 0 ? ` • Блок: -${Math.round(heroStats.flatBlock)} ур.` : ''}
                </small>
              </div>

              <div className="hst-card">
                <span className="hst-lbl">⚡ Скорость боя и бега</span>
                <strong className="hst-val">
                  {shotsPerSec} выстр/с • +{heroStats.moveSpeedPct}% бег
                </strong>
                <small className="hst-desc">Атака: +{Math.round(heroStats.atkSpeedPct)}% к базовой частоте</small>
              </div>

              <div className="hst-card gold-stat">
                <span className="hst-lbl">🪙 Золото и Магнит</span>
                <strong className="hst-val">+{Math.round(heroStats.goldBonusPct)}% с мобов</strong>
                <small className="hst-desc">
                  🧲 Круг подбора: {95 + Math.round(heroStats.magnetBonus)} ед.
                  {heroStats.goldPerSec > 0
                    ? ` • +${Math.round(heroStats.goldPerSec * 10) / 10} 🪙/с`
                    : ''}
                </small>
              </div>
            </div>
          </div>

          {/* 3. CURRENT EQUIPPED INVENTORY OF ALTUSHKA (WITH ⓘ INFO BUTTONS!) */}
          <div className="shop-panel main-equip-showcase">
            <div className="panel-head-row">
              <div>
                <div className="panel-title">
                  🖤 ТЕКУЩИЙ БОЕВОЙ ИНВЕНТАРЬ АЛЬТУХИ ({unlockedSlots} / 6 СЛОТОВ)
                </div>
                <div className="panel-hint">
                  Нажми значок <strong>ⓘ</strong> на любом предмете, чтобы посмотреть что именно он даёт!
                </div>
              </div>
              <button
                type="button"
                className="btn-go-forge"
                onClick={() => {
                  SFX.click();
                  setActiveTab('forge');
                }}
              >
                ⚒️ Открыть Магазин и Слияние{' '}
                {mergeAnalysis.readyPairs.length > 0
                  ? `(готово слияний: ${mergeAnalysis.readyPairs.length}!)`
                  : bagItemCount > 0
                  ? `(в сумке: ${bagItemCount})`
                  : '→'}
              </button>
            </div>

            <div className="main-equip-cards-grid">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const locked = idx >= unlockedSlots;
                const inst = !locked ? equipped[idx] : null;
                const item = inst ? ITEMS_BY_ID[inst.itemId] : null;

                if (locked) {
                  return (
                    <div key={idx} className="main-eq-card locked">
                      <span className="meq-lock-ico">🔒</span>
                      <div className="meq-lock-title">Боевой слот #{idx + 1}</div>
                      <div className="meq-lock-sub">
                        Откроется с Босса {unlockWaveBySlot[idx]}-й волны
                      </div>
                    </div>
                  );
                }

                if (!item) {
                  return (
                    <div
                      key={idx}
                      className="main-eq-card empty"
                      onClick={() => {
                        SFX.click();
                        setActiveTab('forge');
                      }}
                    >
                      <span className="meq-empty-plus">+</span>
                      <div className="meq-lock-title">Свободный слот #{idx + 1}</div>
                      <div className="meq-lock-sub">Нажми, чтобы купить или надеть шмотку</div>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className={`main-eq-card filled ${item.isGod ? 'god' : ''}`}
                    onClick={(e) => openInfoPopup(e, item, inst.star || 0)}
                  >
                    <button
                      type="button"
                      className="item-info-btn big"
                      title="Что даёт этот предмет?"
                      onClick={(e) => openInfoPopup(e, item, inst.star || 0)}
                    >
                      i
                    </button>

                    <div className="meq-top">
                      <img
                        src={getItemIconUrl(item, inst.star || 0)}
                        alt={item.name}
                        className="meq-icon"
                      />
                      <div className="meq-meta">
                        <span className="meq-tier">
                          {item.tierLabel}{' '}
                          {(inst.star || 0) > 0 ? '★'.repeat(inst.star) : ''}
                        </span>
                        <div className="meq-name">{item.name}</div>
                      </div>
                    </div>
                    <div className="meq-st1">{item.st1}</div>
                    <div className="meq-st2">
                      {item.skill
                        ? `⚡ Авто-скилл (КД ${item.skill.cd}с): ${item.skill.label}`
                        : `Пассивка: ${item.st2}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ВКЛАДКА 2: ⚒️ СЛИЯНИЕ, МАГАЗИН И ПРОКАЧКА (ЯРКАЯ ПОДСВЕТКА ПАР + ⓘ!)     */}
      {/* ========================================================================= */}
      {activeTab === 'forge' && (
        <div className="forge-tab-scroll">
          {/* Live Top Hero Stats Bar inside Forge/Shop so player sees every upgrade immediately! */}
          <div className="forge-live-stats-bar">
            <span className="fls-badge">📊 Альтуха:</span>
            <span>❤️ <strong>{heroStats.maxHp} ХП</strong> (+{totalRegen}/с)</span>
            <span>🗡️ Тычка: <strong>{handShotDmg}</strong> (физ {heroStats.physDmg})</span>
            <span>🔮 Маг: <strong>{heroStats.magDmg}</strong> (КД -{heroStats.cdrPct}%)</span>
            <span>🛡️ Броня: <strong>{heroStats.armor}</strong> (-{armorMitPct}%)</span>
            <span>⚡ Скорость: <strong>{shotsPerSec}/с</strong> • Бег <strong>+{heroStats.moveSpeedPct}%</strong></span>
            <span>🪙 Золото: <strong>+{Math.round(heroStats.goldBonusPct)}%</strong></span>
          </div>
          {/* 1. SUPER VISIBLE READY-TO-MERGE STRIP SO YOU NEVER GET CONFUSED! */}
          {mergeAnalysis.readyPairs.length > 0 && (
            <div className="ready-merges-banner">
              <div className="rm-head">
                <div className="rm-title">
                  🔥 ДОСТУПНО СЛИЯНИЙ СЕЙЧАС: {mergeAnalysis.readyPairs.length}! НАЖМИ, ЧТОБЫ СЛИТЬ ПАРУ:
                </div>
                <button
                  type="button"
                  className="btn-quick-merge"
                  onClick={onAutoMergeLowTiers}
                >
                  ⚡ Слить все Т1–Т3 разом
                </button>
              </div>

              <div className="rm-cards-row">
                {mergeAnalysis.readyPairs.map((pair) => {
                  const nextIds = pair.item.nextIds || [];
                  const singleNext = nextIds.length === 1 ? ITEMS_BY_ID[nextIds[0]] : null;
                  const isFork = nextIds.length > 1;
                  return (
                    <div
                      key={pair.key}
                      className="rm-pair-card"
                      style={{ borderColor: pair.palette.border }}
                    >
                      <div className="rm-visual">
                        <img src={getItemIconUrl(pair.item, pair.star)} alt={pair.item.name} />
                        <span className="rm-plus">+</span>
                        <img src={getItemIconUrl(pair.item, pair.star)} alt={pair.item.name} />
                        <span className="rm-arrow">➔</span>
                        {singleNext ? (
                          <div className="rm-result">
                            <img src={getItemIconUrl(singleNext, 0)} alt={singleNext.name} />
                            <button
                              type="button"
                              className="item-info-btn mini"
                              onClick={(e) => openInfoPopup(e, singleNext, 0)}
                              title="Посмотреть что даст новый предмет"
                            >
                              i
                            </button>
                          </div>
                        ) : (
                          <div className="rm-fork-badge">
                            {isFork ? `🌟 ВЫБОР ИЗ ${nextIds.length}` : `★${pair.star + 1}`}
                          </div>
                        )}
                      </div>

                      <div className="rm-names">
                        2× «{pair.item.name}» ➔{' '}
                        <strong>
                          {singleNext
                            ? `${singleNext.tierLabel} ${singleNext.name}`
                            : isFork
                            ? 'Развилка ветки!'
                            : `Пробуждение ★${pair.star + 1}`}
                        </strong>
                      </div>

                      <button
                        type="button"
                        className="btn-do-pair-merge"
                        style={{ background: pair.palette.border }}
                        onClick={() => {
                          onMoveOrMerge(
                            { area: pair.from.area, index: pair.from.index },
                            { area: pair.to.area, index: pair.to.index }
                          );
                          setSelectedLoc(null);
                        }}
                      >
                        {isFork ? '🌟 СЛИТЬ И ВЫБРАТЬ ПУТЬ!' : '⚒️ СЛИТЬ В ТИР ВЫШЕ!'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. TWO-COLUMN MERGE GRID + ITEM STORE */}
          <div className="shop-columns">
            {/* LEFT: Slots + Bag */}
            <div className="shop-panel">
              <div className="panel-head-row">
                <div>
                  <div className="panel-title">
                    🖤 НАДЕТО НА АЛЬТУХУ ({unlockedSlots}/6) — КНОПКА ⓘ ПОКАЖЕТ ОПИСАНИЕ
                  </div>
                  <div className="panel-hint">
                    Одинаковые предметы подсвечены одним цветом и плашкой «СЛИТЬ»!
                  </div>
                </div>
              </div>

              <div className="equip-grid">
                {[0, 1, 2, 3, 4, 5].map((idx) =>
                  renderMergeGridSlot(
                    'equip',
                    idx,
                    equipped[idx],
                    idx >= unlockedSlots,
                    `Босс В.${unlockWaveBySlot[idx]}`
                  )
                )}
              </div>

              <div className="bag-head-row">
                <div className="panel-title">🎒 СУМКА ДЛЯ ПОКУПОК И СЛИЯНИЯ</div>
                <button
                  type="button"
                  className="btn-quick-merge"
                  onClick={onAutoMergeLowTiers}
                >
                  ⚡ Авто-мердж Т1–Т3
                </button>
              </div>

              <div className="bag-grid">
                {bag.map((inst, idx) => renderMergeGridSlot('bag', idx, inst, false))}
              </div>

              {selectedItem ? (
                <div className="selected-item-bar">
                  <img
                    src={getItemIconUrl(selectedItem, selectedInst.star || 0)}
                    alt={selectedItem.name}
                    className="sel-bar-icon"
                  />
                  <div className="sel-bar-info">
                    <div className="sel-bar-title">
                      <span className="sel-tier">{selectedItem.tierLabel}</span>
                      <strong>{selectedItem.name}</strong>
                    </div>
                    <div className="sel-bar-desc">
                      {selectedItem.st1} • {selectedItem.st2}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-info-inline"
                    onClick={(e) => openInfoPopup(e, selectedItem, selectedInst.star || 0)}
                  >
                    ⓘ Подробнее
                  </button>
                  <button
                    type="button"
                    className="btn-sell"
                    onClick={() => {
                      onSellSelected(selectedLoc);
                      setSelectedLoc(null);
                    }}
                  >
                    Продать +{getItemSellValue(selectedInst)}🪙
                  </button>
                </div>
              ) : (
                <div className="selected-item-placeholder">
                  💡 Выбери любой предмет, чтобы переставить его в боевой слот или продать. Нажми кружок <strong>i</strong> в углу иконки, чтобы узнать всё про предмет!
                </div>
              )}
            </div>

            {/* RIGHT: Store + Forge Level + Early Gold/Branch Unlocks */}
            <div className="shop-panel right-col">
              <div className="panel-head-row">
                <div>
                  <div className="panel-title">🏪 МАГАЗИН АРТЕФАКТОВ (КУЗНЯ УР. {forgeLevel})</div>
                  <div className="panel-hint">
                    Нажми <strong>i</strong> в углу товара, чтобы прочитать что он даёт до покупки!
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-atlas-small"
                  onClick={() => {
                    SFX.click();
                    onOpenAtlas();
                  }}
                >
                  📖 Древо 168 ({discoveredCount}/168)
                </button>
              </div>

              <div className="offers-grid">
                {shopOffers.map((off, i) => {
                  if (!off || off.sold) {
                    return (
                      <div key={i} className="offer-card sold">
                        <span>КУПЛЕНО ✓</span>
                      </div>
                    );
                  }
                  const item = ITEMS_BY_ID[off.itemId];
                  const canAfford = gold >= off.cost;
                  return (
                    <div
                      key={i}
                      onClick={() => canAfford && onBuyOffer(i)}
                      className={`offer-card ${canAfford ? 'affordable' : 'expensive-card'}`}
                    >
                      <button
                        type="button"
                        className="item-info-btn"
                        title="Что даёт этот предмет?"
                        onClick={(e) => openInfoPopup(e, item, 0)}
                      >
                        i
                      </button>

                      <div className="offer-top">
                        <img src={getItemIconUrl(item, 0)} alt={item.name} className="offer-icon" />
                        <div className="offer-meta">
                          <span className="offer-tier">{item.tierLabel}</span>
                          <span className="offer-name">{item.name}</span>
                        </div>
                      </div>
                      <div className="offer-stats">{item.st1}</div>
                      <div className="offer-sub">{item.st2}</div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={(e) => {
                          e.stopPropagation();
                          onBuyOffer(i);
                        }}
                        className="offer-price-btn"
                      >
                        Купить за {off.cost} 🪙
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="shop-controls-row">
                <button
                  type="button"
                  disabled={!freeRerollAvailable && gold < rerollCost}
                  className={`btn-shop-util reroll ${freeRerollAvailable ? 'free-reroll-ready' : ''}`}
                  onClick={onRerollShop}
                >
                  {freeRerollAvailable
                    ? '🔄 Обновить БЕСПЛАТНО (1 раз до покупки!)'
                    : `🔄 Обновить за ${rerollCost}🪙 (исп. ${rerollCount})`}
                </button>

                <button
                  type="button"
                  className={`btn-shop-util lock-btn ${shopLocked ? 'locked-on' : ''}`}
                  onClick={onToggleLock}
                >
                  {shopLocked ? '🔒 Заморожено' : '🔓 Заморозить'}
                </button>
              </div>

              {/* Compact Upgrades Box: Next Attribute (Gold is #2 right at the start!) + Forge */}
              <div className="compact-upgrades-box">
                <div className="cub-title">🛠️ ПРОКАЧКА КУЗНИ И ОТКРЫТИЕ ВЕТОК ({unlockedBranches.length}/6):</div>

                {nextLockedBranch && (
                  <div className="next-branch-banner">
                    <div className="nb-text">
                      <strong>
                        Следующая ветка: {nextLockedBranch.emoji} {nextLockedBranch.shortName}
                      </strong>
                      <span>
                        Бесплатно с Босса {nextLockedBranch.unlockWave}-й волны (+ боевой слот!)
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={gold < nextLockedBranch.unlockEarlyCost}
                      onClick={() => onEarlyUnlockBranch(nextLockedBranch)}
                      className="btn-early-unlock"
                    >
                      Открыть сейчас ({nextLockedBranch.unlockEarlyCost}🪙)
                    </button>
                  </div>
                )}

                {forgeLevel < 6 && (
                  <div className="next-branch-banner forge-row">
                    <div className="nb-text">
                      <strong>
                        🔥 Кузня Ур.{forgeLevel} ➔ Ур.{forgeLevel + 1}
                      </strong>
                      <span>Шансы витрины станут: {FORGE_TIER_ODDS[forgeLevel + 1]}</span>
                    </div>
                    <button
                      type="button"
                      disabled={gold < forgeUpgradeCost}
                      onClick={() => onUpgradeForge(forgeUpgradeCost)}
                      className="btn-early-unlock orange"
                    >
                      Улучшить ({forgeUpgradeCost}🪙)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ВКЛАДКА 3: 📂 ПАПКА КРИПОВ И БОССОВ (БЕСТИАРИЙ)                           */}
      {/* ========================================================================= */}
      {activeTab === 'bestiary' && <BestiaryPanel currentWave={wave} />}

      {/* Detailed ⓘ Item Info Popup */}
      {inspectedItem && (
        <ItemInfoModal
          item={inspectedItem.item}
          star={inspectedItem.star}
          onClose={() => setInspectedItem(null)}
        />
      )}
    </div>
  );
}
