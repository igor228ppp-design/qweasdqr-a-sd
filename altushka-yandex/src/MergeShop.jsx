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
  activeRunes,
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
  const [selectedLoc, setSelectedLoc] = useState(null); // { area: 'equip' | 'bag', index }
  const [showRunesModal, setShowRunesModal] = useState(false);

  const heroStats = useMemo(
    () => computeHeroStats(equipped, activeRunes),
    [equipped, activeRunes]
  );

  // Detect duplicate pairs (`itemId + star`) across equip + bag to highlight mergeable items!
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

  const forgeUpgradeCost = Math.round(45 * Math.pow(2.45, forgeLevel - 1));
  const nextLockedBranch = BRANCHES.find((b) => !unlockedBranches.includes(b.index));
  const upcomingBoss = isBossWave(wave) ? getBossInfo(wave) : null;

  const activeRuneCount = Object.values(activeRunes).filter((v) => v > 0).length;

  const renderSlotCell = (area, idx, inst, locked = false, unlockHint = '') => {
    const isSel = selectedLoc && selectedLoc.area === area && selectedLoc.index === idx;
    const item = inst ? ITEMS_BY_ID[inst.itemId] : null;
    const pairKey = inst ? `${inst.itemId}_${inst.star || 0}` : '';
    const hasMergeMate = inst && (pairCounts.get(pairKey) || 0) >= 2;
    const isExactMatchToSelected =
      selectedInst &&
      !(isSel) &&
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
      {/* Top Status & Action Bar */}
      <div className="shop-topbar">
        <div className="shop-wave-pill">
          <span className="wave-num">ВОЛНА {wave}</span>
          {upcomingBoss ? (
            <span className="boss-alert-chip">👹 БОСС: {upcomingBoss.name}!</span>
          ) : (
            <span className="wave-sub">Спокойная сборка перед боем</span>
          )}
        </div>

        <div className="shop-top-actions">
          <div className="gold-pill">🪙 {gold}</div>

          <button
            type="button"
            className={`btn-top-action rune-btn ${activeRuneCount > 0 ? 'has-active' : ''}`}
            onClick={() => {
              SFX.click();
              setShowRunesModal(true);
            }}
          >
            🎬 Алтарь Рун {activeRuneCount > 0 ? `(${activeRuneCount})` : ''}
          </button>

          <button
            type="button"
            className="btn-top-action atlas-btn"
            onClick={() => {
              SFX.click();
              onOpenAtlas();
            }}
          >
            📖 Все Ветки (168)
          </button>
        </div>
      </div>

      {/* Main Two-Column Responsive Layout */}
      <div className="shop-columns">
        {/* LEFT COLUMN: Altushka Combat Slots + Merge Bag + Selected Inspector */}
        <div className="shop-panel">
          <div className="panel-head-row">
            <div>
              <div className="panel-title">🖤 ЭКИПИРОВКА АЛЬТУХИ ({unlockedSlots}/6 СЛОТОВ)</div>
              <div className="panel-hint">Только предметы в этих слотах стреляют и сейвят в бою!</div>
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

          {/* Compact Hero Stats Strip */}
          <div className="hero-stats-strip">
            <span>❤️ {heroStats.maxHp} ХП</span>
            <span>⚔️ {heroStats.physDmg} Ур</span>
            <span>🔮 {heroStats.magDmg} Маг</span>
            <span>⚡ +{heroStats.atkSpeedPct}% Атк</span>
            <span>🛡️ {heroStats.armor} Бр</span>
            <span>⏱️ -{heroStats.cdrPct}% КД</span>
            {heroStats.lifestealPct > 0 && <span>🧛 {heroStats.lifestealPct}% Вамп</span>}
            {heroStats.goldBonusPct > 0 && <span>💰 +{Math.round(heroStats.goldBonusPct)}% Голд</span>}
          </div>

          {/* Merge Backpack Grid */}
          <div className="bag-head-row">
            <div className="panel-title">🎒 СУМКА СЛИЯНИЯ (НАЖМИ НА 2 ОДИНАКОВЫХ = ТИР ВЫШЕ!)</div>
            <button
              type="button"
              className="btn-quick-merge"
              onClick={onAutoMergeLowTiers}
              title="Автоматически сливает одинаковые предметы Т1–Т3"
            >
              ⚡ Авто-мердж Т1–Т3
            </button>
          </div>

          <div className="bag-grid">
            {bag.map((inst, idx) => renderSlotCell('bag', idx, inst, false))}
          </div>

          {/* Selected Item Tooltip & Sell Button */}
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
              💡 Подсказка: нажми на предмет и затем на такой же с молнией ⚡, чтобы слить их в новый Тир! На Тире 4 ★ и Тире 6 ★ откроется выбор ветки!
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Shop Offers + Forge Upgrade + Unlocked Branches + Fight Button */}
        <div className="shop-panel right-col">
          <div className="panel-head-row">
            <div>
              <div className="panel-title">🏪 ЛАВКА АРТЕФАКТОВ (КУЗНЯ УР. {forgeLevel})</div>
              <div className="panel-hint">
                Открыто веток атрибутов: {unlockedBranches.length} из 6
              </div>
            </div>
            <div className="unlocked-badges">
              {BRANCHES.map((b) => {
                const open = unlockedBranches.includes(b.index);
                return (
                  <span
                    key={b.index}
                    className={`branch-mini-dot ${open ? 'open' : 'closed'}`}
                    title={
                      open
                        ? `${b.shortName} (Открыто)`
                        : `${b.shortName} — Босс ${b.unlockWave}-й волны`
                    }
                  >
                    {open ? b.emoji : '🔒'}
                  </span>
                );
              })}
            </div>
          </div>

          {/* 4 Shop Offer Cards */}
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

          {/* Shop Utility Buttons: Reroll, Lock, Upgrade Forge */}
          <div className="shop-controls-row">
            <button
              type="button"
              disabled={gold < rerollCost}
              className="btn-shop-util"
              onClick={onRerollShop}
            >
              🔄 Обновить ({rerollCost}🪙)
            </button>

            <button
              type="button"
              className={`btn-shop-util ${shopLocked ? 'locked-on' : ''}`}
              onClick={onToggleLock}
            >
              {shopLocked ? '🔒 Заморожено' : '🔓 Заморозить'}
            </button>

            {forgeLevel < 6 && (
              <button
                type="button"
                disabled={gold < forgeUpgradeCost}
                className="btn-shop-util forge-up"
                onClick={() => onUpgradeForge(forgeUpgradeCost)}
              >
                🔥 Кузня Ур.{forgeLevel + 1} ({forgeUpgradeCost}🪙)
              </button>
            )}
          </div>

          {/* Next Attribute Unlock Progress / Early Buy Option */}
          {nextLockedBranch && (
            <div className="next-branch-banner">
              <div className="nb-text">
                <strong>
                  Следующий атрибут: {nextLockedBranch.emoji} {nextLockedBranch.shortName}
                </strong>
                <span>
                  Упадёт бесплатно с Босса {nextLockedBranch.unlockWave}-й волны (+ новый боевой слот!)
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

          {/* Rewarded Rune Quick Strip */}
          <div className="rune-mini-cta" onClick={() => setShowRunesModal(true)}>
            <span>🎬 Нужен буст урона, ХП, КД или ×2 Голды на босса?</span>
            <strong>Алтарь 4 Рун (За рекламу) →</strong>
          </div>

          {/* START WAVE BIG CTA */}
          <button type="button" className="btn-fight-wave" onClick={onStartWave}>
            {upcomingBoss
              ? `⚔️ В БОЙ С БОССОМ ВОЛНЫ ${wave}!`
              : `⚔️ В БОЙ — ВОЛНА ${wave}!`}
          </button>
        </div>
      </div>

      {/* Rewarded-Ad Altar of Runes Modal (STRICTLY FOR YANDEX REWARDED ADS!) */}
      {showRunesModal && (
        <div className="modal-backdrop" onClick={() => setShowRunesModal(false)}>
          <div className="runes-modal" onClick={(e) => e.stopPropagation()}>
            <div className="atlas-header">
              <div>
                <div className="atlas-title">🎬 АЛТАРЬ ДРЕВНИХ РУН (ЗА РЕКЛАМУ)</div>
                <div className="atlas-sub">
                  Посмотри короткий ролик — заряди Альтуху мощной руной на 2 полные волны! Можно включать сразу несколько рун!
                </div>
              </div>
              <button
                type="button"
                className="btn-close-x"
                onClick={() => setShowRunesModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="runes-grid">
              {REWARDED_RUNES.map((r) => {
                const rem = activeRunes[r.id] || 0;
                return (
                  <div key={r.id} className="rune-card" style={{ borderColor: r.color }}>
                    <div className="rune-card-head">
                      <span className="rune-big-emoji">{r.emoji}</span>
                      <div>
                        <div className="rune-name" style={{ color: r.color }}>
                          {r.name}
                        </div>
                        <div className="rune-status">
                          {rem > 0 ? `✅ Активна ещё ${rem} волн(ы)` : 'Не активна'}
                        </div>
                      </div>
                    </div>
                    <p className="rune-desc">{r.desc}</p>
                    <button
                      type="button"
                      className="btn-watch-ad"
                      onClick={() => onActivateRuneAd(r.id)}
                    >
                      🎬 {rem > 0 ? 'Продлить (+2 волны) за рекламу' : 'Взять Руну за рекламу'}
                    </button>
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
