import React, { useMemo, useState } from 'react';
import {
  BRANCHES,
  ITEMS_BY_ID,
  REWARDED_RUNES,
  computeHeroStats,
  getItemSellValue,
} from './itemsData';
import { getItemIconUrl } from './iconGenerator';
import { isBossWave, getBossInfo } from './ArenaCanvas';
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

export default function MergeShop({
  wave,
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
  const [activeTab, setActiveTab] = useState('battle'); // 'battle' | 'upgrades'
  const [selectedLoc, setSelectedLoc] = useState(null); // { area: 'equip' | 'bag', index }

  const heroStats = useMemo(
    () => computeHeroStats(equipped, activeRunes),
    [equipped, activeRunes]
  );

  // Highlight matching mergeable pairs across equip + bag
  const pairCounts = useMemo(() => {
    const map = new Map();
    const scan = (inst) => {
      if (!inst) return;
      const it = ITEMS_BY_ID[inst.itemId];
      if (!it) return;
      if (it.tier === 9 && (inst.star || 0) >= 5) return;
      const k = `${inst.itemId}_${inst.star || 0}`;
      map.set(k, (map.get(k) || 0) + 1);
    };
    equipped.forEach((inst, i) => i < unlockedSlots && scan(inst));
    bag.forEach(scan);
    return map;
  }, [equipped, unlockedSlots, bag]);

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

  const forgeUpgradeCost = FORGE_UPGRADE_COSTS[forgeLevel] || 99999;
  const nextLockedBranch = BRANCHES.find((b) => !unlockedBranches.includes(b.index));
  const upcomingBoss = isBossWave(wave) ? getBossInfo(wave) : null;
  const waveSec = upcomingBoss ? 75 : Math.min(66, 58 + Math.floor(wave * 0.35));

  const renderSlotCell = (area, idx, inst, locked = false, unlockHint = '') => {
    const isSel = selectedLoc && selectedLoc.area === area && selectedLoc.index === idx;
    const item = inst ? ITEMS_BY_ID[inst.itemId] : null;
    const pairKey = inst ? `${inst.itemId}_${inst.star || 0}` : '';
    const hasMergeMate = inst && (pairCounts.get(pairKey) || 0) >= 2;
    const isExactMatchToSelected =
      selectedInst &&
      !isSel &&
      inst &&
      inst.itemId === selectedInst.itemId &&
      (inst.star || 0) === (selectedInst.star || 0) &&
      !(item?.tier === 9 && (inst.star || 0) >= 5);

    return (
      <button
        key={`${area}_${idx}`}
        type="button"
        disabled={locked}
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
        onClick={() => handleSlotTap(area, idx)}
        className={`inv-slot ${locked ? 'locked' : ''} ${isSel ? 'selected' : ''} ${
          isExactMatchToSelected ? 'merge-target' : hasMergeMate ? 'has-pair' : ''
        } ${item?.isGod ? 'god' : ''} ${item?.isFork ? 'fork' : ''}`}
      >
        {locked ? (
          <div className="inv-lock-box">
            <span>🔒</span>
            <small>{unlockHint}</small>
          </div>
        ) : item ? (
          <>
            <img src={getItemIconUrl(item, inst.star || 0)} alt={item.name} className="inv-icon" />
            <span className="inv-tier-badge">{item.tierLabel}</span>
            {hasMergeMate && <span className="inv-merge-dot">⚡</span>}
            <span className="inv-item-caption">{item.name}</span>
          </>
        ) : (
          <span className="inv-empty-lbl">{area === 'equip' ? `Слот ${idx + 1}` : '+'}</span>
        )}
      </button>
    );
  };

  return (
    <div className="shop-screen">
      {/* Top Bar with Wave, Gold & Main 2-Tab Switcher */}
      <div className="shop-topbar">
        <div className="shop-status-group">
          <div className="shop-wave-pill">
            <span className="wave-num">ВОЛНА {wave}</span>
            <span className="wave-sub">⏱ {waveSec} сек</span>
            {upcomingBoss && <span className="boss-alert-chip">👹 БОСС: {upcomingBoss.name}</span>}
          </div>
          <div className="gold-pill">🪙 {gold}</div>
        </div>

        <div className="shop-main-tabs">
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'battle' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('battle');
            }}
          >
            ⚔️ Бой и Лавка
          </button>
          <button
            type="button"
            className={`main-tab-btn ${activeTab === 'upgrades' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('upgrades');
            }}
          >
            🛠️ Улучшения и Ветки
            {(forgeLevel < 6 && gold >= forgeUpgradeCost) ||
            (nextLockedBranch && gold >= nextLockedBranch.unlockEarlyCost) ? (
              <span className="tab-notify-dot" />
            ) : null}
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: ⚔️ БОЙ (В САМОМ НАЧАЛЕ + РУНЫ ЗА РЕКЛАМУ) + ЛАВКА  */}
      {/* ======================================================== */}
      {activeTab === 'battle' && (
        <>
          {/* TOP HERO LAUNCH + REWARDED RUNES BAR RIGHT AT THE START! */}
          <div className="launch-and-runes-bar">
            <button type="button" className="btn-fight-top" onClick={onStartWave}>
              <span className="fight-top-main">
                {upcomingBoss
                  ? `⚔️ В БОЙ С БОССОМ ВОЛНЫ ${wave}!`
                  : `⚔️ В БОЙ — ВОЛНА ${wave}!`}
              </span>
              <span className="fight-top-sub">
                Длительность {waveSec}с • ХП Альтухи: {heroStats.maxHp} • Урон: {heroStats.physDmg} физ / {heroStats.magDmg} маг
              </span>
            </button>

            <div className="top-runes-strip">
              <div className="top-runes-label">🎬 Руны за рекламу (на 2 волны):</div>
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

          {/* Two-Column Inventory + Item Shop */}
          <div className="shop-columns">
            {/* LEFT: Equipped Slots + Merge Bag */}
            <div className="shop-panel">
              <div className="panel-head-row">
                <div>
                  <div className="panel-title">
                    🖤 БОЕВЫЕ СЛОТЫ АЛЬТУХИ ({unlockedSlots}/6)
                  </div>
                  <div className="panel-hint">
                    Не стой АФК в бою — манси! Все слоты ниже бьют и сейвят по своему КД.
                  </div>
                </div>
              </div>

              <div className="equip-grid">
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const unlockWaveMap = [1, 1, 3, 6, 10, 15];
                  return renderSlotCell(
                    'equip',
                    idx,
                    equipped[idx],
                    idx >= unlockedSlots,
                    `Босс В.${unlockWaveMap[idx]}`
                  );
                })}
              </div>

              <div className="bag-head-row">
                <div className="panel-title">🎒 СУМКА СЛИЯНИЯ (2 ОДИНАКОВЫХ = ТИР ВЫШЕ)</div>
                <button
                  type="button"
                  className="btn-quick-merge"
                  onClick={onAutoMergeLowTiers}
                >
                  ⚡ Авто-мердж Т1–Т3
                </button>
              </div>

              <div className="bag-grid">
                {bag.map((inst, idx) => renderSlotCell('bag', idx, inst, false))}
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
                      {(selectedInst.star || 0) > 0 && (
                        <span className="sel-stars">{'★'.repeat(selectedInst.star)}</span>
                      )}
                    </div>
                    <div className="sel-bar-desc">
                      {selectedItem.st1} • {selectedItem.st2}
                    </div>
                  </div>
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
                  💡 Нажми на предмет, затем на такой же со значком ⚡ для слияния. На Тире 4 ★ и Тире 6 ★ выберешь путь ветки!
                </div>
              )}
            </div>

            {/* RIGHT: Pure Item Shop + Persistent Escalating Reroll */}
            <div className="shop-panel right-col">
              <div className="panel-head-row">
                <div>
                  <div className="panel-title">🏪 МАГАЗИН ПРЕДМЕТОВ</div>
                  <div className="panel-hint">
                    Кузня Ур.{forgeLevel} • Открыто веток: {unlockedBranches.length}/6 (прокачка во вкладке «Улучшения»)
                  </div>
                </div>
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
                    <button
                      key={i}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyOffer(i)}
                      className={`offer-card ${canAfford ? 'affordable' : 'expensive'}`}
                    >
                      <div className="offer-top">
                        <img src={getItemIconUrl(item, 0)} alt={item.name} className="offer-icon" />
                        <div className="offer-meta">
                          <span className="offer-tier">{item.tierLabel}</span>
                          <span className="offer-name">{item.name}</span>
                        </div>
                      </div>
                      <div className="offer-stats">{item.st1}</div>
                      <div className="offer-sub">{item.st2}</div>
                      <div className="offer-price">Купить за {off.cost} 🪙</div>
                    </button>
                  );
                })}
              </div>

              <div className="shop-controls-row">
                <button
                  type="button"
                  disabled={gold < rerollCost}
                  className="btn-shop-util reroll"
                  onClick={onRerollShop}
                >
                  🔄 Обновить за {rerollCost}🪙 (исп. {rerollCount} • дорожает!)
                </button>

                <button
                  type="button"
                  className={`btn-shop-util lock-btn ${shopLocked ? 'locked-on' : ''}`}
                  onClick={onToggleLock}
                >
                  {shopLocked ? '🔒 Заморожено' : '🔓 Заморозить'}
                </button>
              </div>

              <div className="reroll-note">
                ⚠️ Цена обновления лавки <strong>не сбрасывается между волнами</strong> и растёт с каждым нажатием — крути с умом!
              </div>
            </div>
          </div>
        </>
      )}

      {/* ======================================================== */}
      {/* TAB 2: 🛠️ УЛУЧШЕНИЯ (КУЗНЯ, ОТКРЫТИЕ АТРИБУТОВ, КНИГА)   */}
      {/* ======================================================== */}
      {activeTab === 'upgrades' && (
        <div className="upgrades-tab-grid">
          {/* Card 1: Forge Level + Tree Atlas */}
          <div className="shop-panel">
            <div className="panel-title">🔥 УЛУЧШЕНИЕ КУЗНИ ЛАВКИ (УР. {forgeLevel} / 6)</div>
            <div className="panel-hint">
              Повышает тиры предметов, которые напрямую появляются на витрине магазина:
            </div>

            <div className="forge-info-box">
              <div>
                Текущий Ур. {forgeLevel}: <strong>{FORGE_TIER_ODDS[forgeLevel]}</strong>
              </div>
              {forgeLevel < 6 ? (
                <div className="forge-next-line">
                  Следующий Ур. {forgeLevel + 1}: <span>{FORGE_TIER_ODDS[forgeLevel + 1]}</span>
                </div>
              ) : (
                <div className="forge-next-line">Достигнут максимальный уровень Кузни!</div>
              )}
            </div>

            {forgeLevel < 6 && (
              <button
                type="button"
                disabled={gold < forgeUpgradeCost}
                className="btn-upgrade-big"
                onClick={() => onUpgradeForge(forgeUpgradeCost)}
              >
                🔥 Прокачать Кузню до Ур.{forgeLevel + 1} за {forgeUpgradeCost} 🪙
              </button>
            )}

            <div className="panel-title" style={{ marginTop: 10 }}>
              📖 СПРАВОЧНИК И ХАРАКТЕРИСТИКИ АЛЬТУХИ
            </div>

            <div className="hero-stats-strip">
              <span>❤️ ХП: {heroStats.maxHp}</span>
              <span>💚 Реген: {heroStats.hpRegen}/с</span>
              <span>🛡️ Броня: {heroStats.armor}</span>
              <span>⚔️ Физ. урон: {heroStats.physDmg}</span>
              <span>🔮 Маг. урон: {heroStats.magDmg}</span>
              <span>💥 Крит: {heroStats.critChance}% (×{heroStats.critMult.toFixed(1)})</span>
              <span>⚡ Скор. атаки: +{heroStats.atkSpeedPct}%</span>
              <span>👟 Бег: +{heroStats.moveSpeedPct}%</span>
              <span>💨 Уворот: {heroStats.evasionPct}%</span>
              <span>⏱️ Ускор. КД: -{heroStats.cdrPct}%</span>
              <span>🧛 Вампирик: {heroStats.lifestealPct}%</span>
              <span>💰 Бонус голды: +{Math.round(heroStats.goldBonusPct)}%</span>
            </div>

            <button
              type="button"
              className="btn-open-atlas-big"
              onClick={() => {
                SFX.click();
                onOpenAtlas();
              }}
            >
              📖 Открыть Полное Древо Всех 6 Веток ({discoveredCount} / 168 шмоток)
            </button>
          </div>

          {/* Card 2: Sequential Attribute Unlocks (6 Branches) */}
          <div className="shop-panel">
            <div className="panel-title">🌿 ВЕТКИ АТРИБУТОВ ({unlockedBranches.length} / 6 ОТКРЫТО)</div>
            <div className="panel-hint">
              Новые атрибуты и боевые слоты падают бесплатно с Боссов волн по очереди — либо следующую ветку можно выкупить досрочно за монеты:
            </div>

            <div className="branches-upgrade-list">
              {BRANCHES.map((b) => {
                const isOpen = unlockedBranches.includes(b.index);
                const isNext = nextLockedBranch && nextLockedBranch.index === b.index;
                return (
                  <div
                    key={b.index}
                    className={`branch-upg-row ${isOpen ? 'open' : isNext ? 'next' : 'locked'}`}
                  >
                    <div className="bu-emoji">{b.emoji}</div>
                    <div className="bu-info">
                      <div className="bu-title">
                        <span>
                          Ветка №{b.index + 1}: {b.shortName}
                        </span>
                        {isOpen ? (
                          <span className="bu-tag open">ОТКРЫТО ✓</span>
                        ) : (
                          <span className="bu-tag boss">Бесплатно с Босса В.{b.unlockWave}</span>
                        )}
                      </div>
                      <div className="bu-desc">{b.desc}</div>
                    </div>
                    {isNext && (
                      <button
                        type="button"
                        disabled={gold < b.unlockEarlyCost}
                        onClick={() => onEarlyUnlockBranch(b)}
                        className="btn-early-unlock"
                      >
                        Купить ({b.unlockEarlyCost}🪙)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
