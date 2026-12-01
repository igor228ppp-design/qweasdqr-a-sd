import React, { useState, useRef, useEffect } from 'react';
import {
  Star,
  Check,
  Sparkles,
  Flame,
  Palette,
  Shirt,
  Eye,
  Play,
  Pause,
  Lock,
  Heart,
} from 'lucide-react';
import {
  CHARACTERS,
  SF_ITEMS,
  ALT_ITEMS,
  SLOT_LABELS,
  UI_THEMES,
} from '../data/shopItems';
import ShadowFiend3DStage from './ShadowFiend3DStage';
import { getIconUrl } from '../utils/iconUrl';
import { isGloballyAudioSuspended, subscribeAudioSuspension } from '../utils/sound';

export default function ShadowFiendShop({
  points,
  activeCharacter,
  unlockedCharacters,
  onSelectCharacter,
  onUnlockCharacter,
  sfOwnedItems,
  sfEquipped,
  altOwnedItems,
  altEquipped,
  ownedThemes,
  activeTheme,
  onBuyAndEquipItem,
  onToggleEquipItem,
  onBuyAndApplyTheme,
  onApplyTheme,
  onPreviewTheme,
  sfSounds = {},
  soundEnabled = true,
}) {
  const [shopTab, setShopTab] = useState('clothes'); // 'clothes' | 'themes'
  const [selectedSlotFilter, setSelectedSlotFilter] = useState('all');
  const [isDancing, setIsDancing] = useState(true);
  const [coilTriggerCount, setCoilTriggerCount] = useState(0);
  const [requiemTriggerCount, setRequiemTriggerCount] = useState(0);
  const [heartTriggerCount, setHeartTriggerCount] = useState(0);

  // Allow temporary 5-second 3D outfit try-on for locked/unbought items!
  const [previewItem, setPreviewItem] = useState(null);
  const previewItemTimerRef = useRef(null);
  const sfxRef = useRef(null);

  const isAltView = activeCharacter === 'altushka';
  const isAltUnlocked = unlockedCharacters.includes('altushka');
  const altCharMeta = CHARACTERS.find((c) => c.id === 'altushka');

  useEffect(() => {
    return subscribeAudioSuspension((muted) => {
      if (muted && sfxRef.current) {
        sfxRef.current.pause();
      }
    });
  }, []);

  const playAbilitySfx = (url) => {
    if (!url || !soundEnabled || isGloballyAudioSuspended()) return;
    try {
      if (sfxRef.current) sfxRef.current.pause();
      const audio = new window.Audio();
      audio.volume = 0.82;
      audio.src = getIconUrl(url);
      sfxRef.current = audio;
      audio.play().catch(() => {});
    } catch {
      // ignore
    }
  };

  const triggerShadowraze = () => {
    setCoilTriggerCount((c) => c + 1);
    playAbilitySfx(sfSounds.shadowraze);
  };

  const triggerRequiem = () => {
    setRequiemTriggerCount((c) => c + 1);
    playAbilitySfx(sfSounds.requiem);
  };

  const triggerHearts = () => {
    setHeartTriggerCount((c) => c + 1);
  };

  const triggerTryOnItem = (charId, item) => {
    if (previewItemTimerRef.current) clearTimeout(previewItemTimerRef.current);
    setPreviewItem({ charId, slot: item.slot, id: item.id });
    previewItemTimerRef.current = setTimeout(() => {
      setPreviewItem(null);
    }, 5500);
  };

  const effectiveSfEquipped =
    previewItem && previewItem.charId === 'sf'
      ? { ...sfEquipped, [previewItem.slot]: previewItem.id }
      : sfEquipped;

  const effectiveAltEquipped =
    previewItem && previewItem.charId === 'altushka'
      ? { ...altEquipped, [previewItem.slot]: previewItem.id }
      : altEquipped;

  const catalogList = isAltView ? ALT_ITEMS : SF_ITEMS;
  const ownedList = isAltView ? altOwnedItems : sfOwnedItems;
  const currentEq = isAltView ? altEquipped : sfEquipped;

  const filteredItems =
    selectedSlotFilter === 'all'
      ? catalogList
      : catalogList.filter((it) => it.slot === selectedSlotFilter);

  const altProgressPct = Math.min(100, Math.round((points / 50000) * 100));

  return (
    <div className="sf-shop-wrapper">
      {/* 3D STAGE CARD */}
      <section className={`sf-stage-card theme-stage-${activeTheme}`}>
        <div className="sf-stage-top">
          <div>
            <h2 className="sf-stage-title">
              {isAltView ? '3D Примерочная Альтушки' : '3D Примерочная Демона Теней'}
            </h2>
            <p className="sf-stage-sub">
              {isAltView
                ? 'Большие блестящие глазки и белые хвостики — крути на 360° и примеряй наряды!'
                : 'Крути 3D-модель мышкой на 360°, одевай в Три Полоски и кастуй койлы!'}
            </p>
          </div>

          <div className="sf-balance-row">
            <div className="sf-balance-chip">
              <Star size={16} />
              <span>Баланс:</span>
              <strong>{points.toLocaleString('ru-RU')} очков</strong>
            </div>
          </div>
        </div>

        {/* CHARACTER SELECTOR: Демон Теней vs Альтушка (50 000 очков) */}
        <div className="character-switcher-row">
          {CHARACTERS.map((ch) => {
            const unlocked = ch.defaultUnlocked || unlockedCharacters.includes(ch.id);
            const selected = activeCharacter === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                className={`char-select-card ${selected ? 'is-selected' : ''} ${
                  ch.id === 'altushka' ? 'is-alt-card' : ''
                }`}
                onClick={() => onSelectCharacter(ch.id)}
              >
                <div className="char-card-top">
                  <span className="char-card-name">
                    {ch.id === 'altushka' ? '🤍 ' : '🔥 '}
                    {ch.name}
                  </span>
                  <span className={`char-card-badge ${unlocked ? 'is-open' : 'is-locked'}`}>
                    {unlocked ? 'ОТКРЫТО' : ch.badge}
                  </span>
                </div>
                <span className="char-card-desc">{ch.desc}</span>
              </button>
            );
          })}
        </div>

        {/* UNLOCK BANNER FOR 50 000 PT ALTUSHKA */}
        {isAltView && !isAltUnlocked && (
          <div className="alt-unlock-banner">
            <div className="alt-unlock-info">
              <div className="alt-unlock-headline">
                <Lock size={16} />
                <span>
                  Режим 3D-предпросмотра! Накопи <strong>50 000 очков</strong>, чтобы разблокировать Альтушку навсегда и открывать ей наряды.
                </span>
              </div>
              <div className="alt-progress-track">
                <div
                  className="alt-progress-fill"
                  style={{ width: `${altProgressPct}%` }}
                />
              </div>
              <span className="alt-progress-meta">
                Прогресс: <strong>{points.toLocaleString('ru-RU')}</strong> из 50 000 очков ({altProgressPct}%)
              </span>
            </div>

            <button
              type="button"
              className="alt-unlock-buy-btn"
              disabled={points < altCharMeta.price}
              onClick={() => onUnlockCharacter(altCharMeta)}
            >
              <Sparkles size={16} />
              <span>Открыть за 50 000 очков</span>
            </button>
          </div>
        )}

        {/* Interactive 3D WebGL Stage */}
        <ShadowFiend3DStage
          characterId={activeCharacter}
          sfEquipped={effectiveSfEquipped}
          altEquipped={effectiveAltEquipped}
          activeTheme={activeTheme}
          isDancing={isDancing}
          coilTriggerCount={coilTriggerCount}
          requiemTriggerCount={requiemTriggerCount}
          heartTriggerCount={heartTriggerCount}
        />

        {/* Stage Action Controls */}
        <div className="sf-stage-actions">
          {isAltView ? (
            <button
              type="button"
              className="sf-action-btn is-alt-heart"
              onClick={triggerHearts}
            >
              <Heart size={16} />
              <span>Послать сердечки 💖</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="sf-action-btn is-coil"
                onClick={triggerShadowraze}
              >
                <Flame size={16} />
                <span>Дать Z-X-C Койлы</span>
              </button>

              <button
                type="button"
                className="sf-action-btn is-ult"
                onClick={triggerRequiem}
              >
                <Sparkles size={16} />
                <span>Ультануть (Крылья Душ)</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="sf-action-btn"
            onClick={() => setIsDancing((d) => !d)}
          >
            {isDancing ? <Pause size={16} /> : <Play size={16} />}
            <span>{isDancing ? 'Стоять спокойно (Осмотр 360°)' : 'Танцевать'}</span>
          </button>
        </div>
      </section>

      {/* SHOP TABS: Гардероб vs Темы Интерфейса */}
      <section className="quiz-card shop-catalog-card">
        <div className="shop-subtabs">
          <button
            type="button"
            className={`shop-subtab ${shopTab === 'clothes' ? 'is-active' : ''}`}
            onClick={() => setShopTab('clothes')}
          >
            <Shirt size={17} />
            <span>{isAltView ? '3D Гардероб Альтушки' : '3D Гардероб Демона'}</span>
          </button>
          <button
            type="button"
            className={`shop-subtab ${shopTab === 'themes' ? 'is-active' : ''}`}
            onClick={() => setShopTab('themes')}
          >
            <Palette size={17} />
            <span>Темы интерфейса (от цветочков до ада)</span>
          </button>
        </div>

        {shopTab === 'clothes' ? (
          <>
            <div className="slot-filter-row">
              <button
                type="button"
                className={`slot-chip ${selectedSlotFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setSelectedSlotFilter('all')}
              >
                Все вещи
              </button>
              {Object.entries(SLOT_LABELS).map(([slotKey, label]) => (
                <button
                  key={slotKey}
                  type="button"
                  className={`slot-chip ${selectedSlotFilter === slotKey ? 'is-active' : ''}`}
                  onClick={() => setSelectedSlotFilter(slotKey)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="shop-items-grid">
              {filteredItems.map((item) => {
                const defaultDance = isAltView ? 'alt_dance_kawaii' : 'dance_flex';
                const isOwned = item.defaultOwned || ownedList.includes(item.id);
                const isEquipped =
                  item.slot === 'dance'
                    ? (currentEq.dance || defaultDance) === item.id
                    : currentEq[item.slot] === item.id;
                const charLocked = isAltView && !isAltUnlocked;
                const canAfford = !charLocked && points >= item.price;

                return (
                  <div
                    key={item.id}
                    className={`shop-item-card ${isEquipped ? 'is-equipped' : ''}`}
                  >
                    <div className="shop-item-top">
                      <span className="shop-slot-tag">{SLOT_LABELS[item.slot]}</span>
                      {item.badge && <span className="shop-hit-badge">{item.badge}</span>}
                    </div>

                    <h3 className="shop-item-title">{item.name}</h3>
                    <p className="shop-item-desc">{item.desc}</p>

                    <div className="shop-item-footer theme-footer-row">
                      {isOwned && !charLocked ? (
                        <button
                          type="button"
                          className={`shop-buy-btn ${isEquipped ? 'is-on' : 'is-owned'}`}
                          onClick={() => onToggleEquipItem(activeCharacter, item)}
                        >
                          {isEquipped ? (
                            <>
                              <Check size={15} />
                              <span>{item.slot === 'dance' ? 'Выбран' : 'Надето (Снять)'}</span>
                            </>
                          ) : (
                            <span>{item.slot === 'dance' ? 'Выбрать танец' : 'Надеть'}</span>
                          )}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="shop-buy-btn"
                            disabled={!canAfford}
                            onClick={() => onBuyAndEquipItem(activeCharacter, item)}
                            title={
                              charLocked
                                ? 'Сначала разблокируйте Альтушку за 50 000 очков'
                                : ''
                            }
                          >
                            {charLocked ? <Lock size={14} /> : <Star size={14} />}
                            <span>
                              {charLocked
                                ? `${item.price} очк. (Нужна Альтушка)`
                                : `Купить за ${item.price} очков`}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="preview-theme-btn"
                            onClick={() => triggerTryOnItem(activeCharacter, item)}
                            title="Примерить вещь на 3D модели на 5 секунд"
                          >
                            <Eye size={14} />
                            <span>5 сек</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="shop-items-grid">
            {UI_THEMES.map((theme) => {
              const isOwned = theme.price === 0 || ownedThemes.includes(theme.id);
              const isActive = activeTheme === theme.id;
              const canAfford = points >= theme.price;

              return (
                <div
                  key={theme.id}
                  className={`shop-item-card ${isActive ? 'is-equipped' : ''}`}
                >
                  <div className="theme-preview-strip">
                    <span className="theme-emoji">{theme.emoji}</span>
                    <div className="theme-swatches">
                      {theme.previewColors.map((col, idx) => (
                        <span
                          key={idx}
                          className="theme-swatch"
                          style={{ background: col }}
                        />
                      ))}
                    </div>
                  </div>

                  <h3 className="shop-item-title">{theme.name}</h3>
                  <p className="shop-item-desc">{theme.desc}</p>

                  <div className="shop-item-footer theme-footer-row">
                    {isOwned ? (
                      <button
                        type="button"
                        className={`shop-buy-btn ${isActive ? 'is-on' : 'is-owned'}`}
                        onClick={() => onApplyTheme(theme.id)}
                      >
                        {isActive ? (
                          <>
                            <Check size={15} />
                            <span>Тема активна</span>
                          </>
                        ) : (
                          <span>Включить тему</span>
                        )}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="shop-buy-btn"
                          disabled={!canAfford}
                          onClick={() => onBuyAndApplyTheme(theme)}
                        >
                          <Star size={14} />
                          <span>Купить ({theme.price})</span>
                        </button>
                        <button
                          type="button"
                          className="preview-theme-btn"
                          onClick={() => onPreviewTheme(theme.id)}
                          title="Примерить оформление на 5 секунд бесплатно"
                        >
                          <Eye size={14} />
                          <span>5 сек</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
