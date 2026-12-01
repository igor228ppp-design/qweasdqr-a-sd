import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  Sparkles,
  Tv,
  Coins,
  Zap,
} from 'lucide-react';
import { getIconUrl } from '../utils/iconUrl';

const ATTR_COLORS = {
  str: 'attr-str',
  agi: 'attr-agi',
  int: 'attr-int',
  all: 'attr-all',
};

export default function RevealPanel({
  ability,
  hero,
  isCorrect,
  gaveUp = false,
  rewardInfo = null,
  buybackOffer = null,
  currentPoints = 0,
  onRageBuybackAd,
  onRageBuybackPoints,
  onNext,
}) {
  return (
    <div className={`reveal-panel ${isCorrect ? 'is-correct' : 'is-wrong'}`}>
      <div className="reveal-status-row">
        <div className="reveal-verdict">
          {isCorrect ? (
            <>
              <CheckCircle2 size={20} />
              <span>Верно!</span>
            </>
          ) : (
            <>
              <XCircle size={20} />
              <span>{gaveUp ? 'Ответ открыт:' : 'Неверно! Правильный скилл:'}</span>
            </>
          )}
        </div>

        <div className="reveal-badges-right">
          {isCorrect && rewardInfo && rewardInfo.total > 0 && (
            <span className="points-earned-badge">
              <Sparkles size={13} />
              +{rewardInfo.total} очков
            </span>
          )}
          {ability.isUltimate && <span className="ult-badge">УЛЬТИМЕЙТ</span>}
        </div>
      </div>

      {/* RAGE BUYBACK OFFER WHEN STREAK BREAKS */}
      {!isCorrect && buybackOffer && buybackOffer.lostStreak >= 1 && (
        <div className={`rage-buyback-box ${buybackOffer.used ? 'is-saved' : ''}`}>
          {buybackOffer.used ? (
            <div className="buyback-saved-msg">
              <Zap size={18} />
              <span>
                <strong>РЕЙДЖ БАЙБЕК СРАБОТАЛ!</strong> Серия из{' '}
                <strong>{buybackOffer.lostStreak}</strong> правильных ответов полностью спасена!
              </span>
            </div>
          ) : (
            <>
              <div className="buyback-header">
                <span className="buyback-badge">💢 РЕЙДЖ БАЙБЕК</span>
                <span className="buyback-sub">
                  Обидно потерять серию из <strong>{buybackOffer.lostStreak}</strong> подряд! Вернуть стрик?
                </span>
              </div>

              <div className="buyback-actions">
                <button
                  type="button"
                  className="buyback-btn is-ad-btn"
                  onClick={onRageBuybackAd}
                >
                  <Tv size={16} />
                  <span>Байбек за рекламу (Бесплатно)</span>
                </button>

                <button
                  type="button"
                  className="buyback-btn is-gold-btn"
                  disabled={currentPoints < buybackOffer.pointsCost}
                  onClick={onRageBuybackPoints}
                  title="Выкупить серию за накопленные очки"
                >
                  <Coins size={15} />
                  <span>За {buybackOffer.pointsCost} очков</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {isCorrect && rewardInfo && rewardInfo.breakdown?.length > 1 && (
        <div className="points-breakdown-row">
          {rewardInfo.breakdown.map((item, i) => (
            <span key={i} className="breakdown-chip">
              {item}
            </span>
          ))}
        </div>
      )}

      <div className="reveal-header">
        <div className="reveal-title-block">
          <h3 className="reveal-ability-name">{ability.name}</h3>
          <div className="reveal-meta-tags">
            <span>{ability.behavior}</span>
            {ability.dmgType && (
              <>
                <span className="dot-sep">•</span>
                <span>Урон: {ability.dmgType}</span>
              </>
            )}
          </div>
        </div>

        {hero && (
          <div className="reveal-hero-chip">
            <img src={getIconUrl(hero.icon)} alt={hero.name} className="reveal-hero-img" />
            <div className="reveal-hero-text">
              <span className="reveal-hero-name">{hero.name}</span>
              <span className={`attr-pill ${ATTR_COLORS[hero.attr] || 'attr-all'}`}>
                {hero.attrRu}
              </span>
            </div>
          </div>
        )}
      </div>

      {(ability.cd || (ability.mc && ability.mc !== '0')) && (
        <div className="stat-chips-row">
          {ability.cd && (
            <div className="stat-chip cd-chip" title="Перезарядка">
              <img src={getIconUrl('/icons/ui/ability_cooldown.png')} alt="КД" />
              <span>{ability.cd} сек.</span>
            </div>
          )}
          {ability.mc && ability.mc !== '0' && (
            <div className="stat-chip mc-chip" title="Расход маны">
              <img src={getIconUrl('/icons/ui/ability_manacost.png')} alt="Мана" />
              <span>{ability.mc}</span>
            </div>
          )}
        </div>
      )}

      <p className="reveal-desc">{ability.descFull}</p>

      <button type="button" className="next-btn" onClick={onNext}>
        <span>Следующий скилл</span>
        <ArrowRight size={18} />
        <kbd className="kbd-hint">Пробел</kbd>
      </button>
    </div>
  );
}
