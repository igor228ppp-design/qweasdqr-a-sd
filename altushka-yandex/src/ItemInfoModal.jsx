import React from 'react';
import { BRANCHES, ITEMS_BY_ID, getStarMultiplier } from './itemsData';
import { getItemIconUrl } from './iconGenerator';

const STAT_LABELS_RU = {
  physDmg: (v) => `⚔️ +${Math.round(v)} к Физическому урону с руки`,
  magDmg: (v) => `🔮 +${Math.round(v)} к Магическому урону и силе скиллов`,
  maxHp: (v) => `❤️ +${Math.round(v)} к Максимальному ХП Альтухи`,
  armor: (v) => `🛡️ +${Math.round(v)} к Броне (снижает физ. урон мобов)`,
  flatBlock: (v) => `🧱 Блокирует ${Math.round(v)} ед. урона от каждой тычки`,
  dmgReductionPct: (v) => `🛡️ Снижает весь входящий урон на ${Math.round(v)}%`,
  thornsPct: (v) => `🌵 Возвращает врагам ${Math.round(v)}% полученного урона шипами`,
  atkSpeedPct: (v) => `⚡ +${Math.round(v)}% к Скорости базовой атаки`,
  moveSpeedPct: (v) => `👟 +${Math.round(v)}% к Скорости бега Альтухи на арене`,
  critChance: (v) => `💥 +${Math.round(v)}% Шанс критического удара`,
  critMult: (v) => `💥 Сила крита: ×${Number(v).toFixed(2)}`,
  armorPierce: (v) =>
    v >= 90
      ? '🗡️ Полностью игнорирует броню любых боссов и танков'
      : `🗡️ Пробивает ${Math.round(v)} ед. брони врагов`,
  cleavePct: (v) => `🪓 Сплэш-урон по соседним врагам: ${Math.round(v)}%`,
  evasionPct: (v) => `💨 +${Math.round(v)}% Шанс полностью увернуться от удара`,
  cdrPct: (v) => `⏱️ Ускоряет перезарядку (КД) всех предметов на ${Math.round(v)}%`,
  hpRegen: (v) => `💚 Восстанавливает +${Number(v).toFixed(1).replace('.0', '')} ХП каждую секунду`,
  hpRegenPct: (v) => `💚 Восстанавливает +${v}% от Макс. ХП каждую секунду`,
  lifestealPct: (v) => `🧛 Вампиризм: лечит на ${Math.round(v)}% от физ. ударов`,
  spellvampPct: (v) => `🔮 Маг-вампиризм: лечит на ${Math.round(v)}% от урона авто-скиллов`,
  goldBonusPct: (v) => `💰 +${Math.round(v)}% больше монет со всех мобов и Печати Златоплава`,
  goldPerSec: (v) => `🪙 Пассивно капает +${Number(v).toFixed(1).replace('.0', '')} монет/сек в бою`,
  clones: (v) => `👯 Призывает ${v} вечных клона Альтухи, которые бегают рядом и стреляют`,
  magnetBonus: (v) => `🧲 Расширяет золотую обводку подбора монет на +${Math.round(v)} ед.`,
  hpToDmgPct: (v) => `💪 Превращает ${v}% твоего Макс. ХП в дополнительный урон`,
  oneshotCapPct: (v) => `👼 Защита от ваншота: один удар не может снести больше ${v}% ХП`,
  overhealShield: () => `🩸 Лишнее лечение не пропадает, а копится в розовый Щит Крови поверх ХП`,
  healToDmg: (v) => `☀️ Каждая единица твоего лечения наносит ×${v} чистого урона врагам рядом`,
  rebirthTier: (v) =>
    v >= 9
      ? '🔥 Бесконечное перерождение Феникса при смерти (раз в 20 сек) со взрывом!'
      : `🔥 Спасает от смерти 1 раз за волну (воскрешает с ${v >= 8 ? '100%' : '55%'} ХП и станом)`,
  killHeal: (v) => `👻 Лечит +${Math.round(v)} ХП за каждого убитого моба`,
  radianceDps: (v) => `🔥 Аура Солнечного Пекла: жжёт всех врагов вокруг на ${Math.round(v)} ур./сек`,
  goldToDmgPct: (v) => `👑 Добавляет +${v}% от твоего текущего золота прямо в урон Альтухи`,
  bankInterestPct: (v) => `🏦 Банк: в конце победной волны начисляет +${v}% сверху на всё твоё золото`,
  lootDropTier: (v) => `🎁 Контрабанда: шанс выбить в бою бесплатную шмотку Тира ${v}`,
};

function describeSkillRu(skill, starMult = 1) {
  if (!skill) {
    return 'Пассивный предмет: постоянно усиливает характеристики Альтухи без перезарядки.';
  }
  const p = Math.round((skill.power || 25) * starMult);
  switch (skill.type) {
    case 'manaPulse':
    case 'healBurst':
    case 'holyBarrier':
      return `Каждые ${skill.cd} сек автоматически лечит Альтуху (+${p} ХП), снимает замедление и бьёт волной врагов рядом.`;
    case 'spellblock':
      return skill.reflect > 0
        ? `Вешает вокруг Альтухи Водную Сферу (КД ${skill.cd} сек): автоматически блокирует хекс шамана или удар босса и ОТРАЖАЕТ проклятие обратно во врага!`
        : `Вешает вокруг Альтухи Водную Сферу (КД ${skill.cd} сек): автоматически блокирует вражеское проклятие шамана или магический снаряд!`;
    case 'laser':
      return `Каждые ${skill.cd} сек сам бьёт мощным красным лучом по самому жирному врагу/боссу (база ${p} + маг. урон)${
        skill.healPct > 0 ? ' и лечит Альтуху от нанесённого урона!' : '.'
      }`;
    case 'meteor':
      return `Каждые ${skill.cd} сек обрушивает с неба ${skill.count || 1} огненных метеора по скоплению врагов (по ${p} + маг. урон по площади).`;
    case 'chrono':
      return `Каждые ${skill.cd} сек ставит купол Хроносферы на ${skill.dur} сек: полностью замораживает мобов и босса внутри купола!`;
    case 'hex':
      return `Каждые ${skill.cd} сек превращает ${skill.targets || 1} самых опасных врагов в безобидных зелёных жабок на ${skill.dur} сек (+45% урона по жабкам)!`;
    case 'rootChains':
      return `Каждые ${skill.cd} сек сковывает до 5 ближайших врагов магическими цепями на ${skill.dur} сек и наносит урон.`;
    case 'chainLightning':
      return `Каждые ${skill.cd} сек выпускает цепную молнию, которая прыгает сразу по ${skill.bounces || 4} врагам!`;
    case 'multishot':
    case 'clonePulse':
      return `Каждые ${skill.cd} сек выпускает веерный залп из ${skill.arrows || 5} пробивающих снарядов по толпе!`;
    case 'autoBlink':
      return `Умный Авто-Блинк (КД ${skill.cd} сек): когда враги зажимают вплотную или под ногами горит круг удара — сам телепортирует Альтуху в сторону с неуязвимостью!`;
    case 'goldenBkb':
      return `Каждые ${skill.cd} сек включает ЗОЛОТОЙ АВАТАР (БКБ) на ${skill.dur} сек: Альтуха увеличивается и становится ПОЛНОСТЬЮ НЕУЯЗВИМА к любому урону и контролю!`;
    case 'frostNova':
      return `Каждые ${skill.cd} сек выпускает широкую расширяющуюся Ледяную Волну вокруг Альтухи: проносит урон (${p} + маг.) по всем задетым врагам и замедляет их бег и атаку на ${skill.dur} сек!`;
    case 'bashSlam':
      return `Каждые ${skill.cd} сек обрушивает удар молота по ближайшей цели: оглушает врагов и сбивает атаку боссам на ${skill.dur} сек!`;
    case 'shadowStrike':
      return `Каждые ${skill.cd} сек наносит теневой удар по самой сильной цели${
        skill.execPct > 0
          ? ` и МГНОВЕННО КАЗНИТ обычных врагов, у которых осталось меньше ${Math.round(
              skill.execPct * 100
            )}% ХП!`
          : '!'
      }`;
    case 'satanicSurge':
      return `Каждые ${skill.cd} сек активирует ярость Сатаника на ${skill.dur} сек: утраивает вампиризм с каждого удара!`;
    case 'soulDrain':
      return `Каждые ${skill.cd} сек вытягивает ${skill.drainPct || 6}% ХП прямо из самого жирного врага/босса и переливает в здоровье Альтухи!`;
    case 'midas':
      return `Каждые ${skill.cd} сек превращает ${skill.targets || 1} моба в золотой взрыв монет (множитель куша ×${skill.mult || 4}), а по боссам наносит мощный золотой разряд!`;
    case 'greedVortex':
      return `Каждые ${skill.cd} сек создаёт Воронку Алчности на ${skill.dur} сек: стягивает всех мобов в одну точку и перемалывает их!`;
    default:
      return `Каждые ${skill.cd} сек выпускает круговую боевую волну вокруг Альтухи (база ${p} + скейл от статов).`;
  }
}

export default function ItemInfoModal({ item, star = 0, onClose }) {
  if (!item) return null;
  const branch = BRANCHES.find((b) => b.index === item.branch) || BRANCHES[0];
  const mult = getStarMultiplier(star);
  const st = item.stats || {};

  const statLines = Object.entries(st)
    .filter(([, v]) => v !== 0 && v !== null && v !== undefined)
    .map(([k, v]) => {
      const scaled =
        k === 'critMult'
          ? v + star * 0.25
          : k === 'oneshotCapPct' || k === 'rebirthTier' || k === 'lootDropTier' || k === 'overhealShield' || k === 'clones'
          ? v
          : v * mult;
      const fn = STAT_LABELS_RU[k];
      return fn ? fn(scaled) : `${k}: +${Math.round(scaled)}`;
    });

  const nextItems = (item.nextIds || []).map((id) => ITEMS_BY_ID[id]).filter(Boolean);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="item-info-modal" onClick={(e) => e.stopPropagation()}>
        <div className="iim-head">
          <img src={getItemIconUrl(item, star)} alt={item.name} className="iim-big-icon" />
          <div className="iim-title-col">
            <div className="iim-badges">
              <span className="iim-tier">{item.tierLabel}</span>
              <span className="iim-branch">
                {branch.emoji} {branch.shortName}
              </span>
              {star > 0 && <span className="iim-stars">Пробуждение {'★'.repeat(star)}</span>}
            </div>
            <h3 className="iim-name">{item.name}</h3>
            <div className="iim-short">{item.st2}</div>
          </div>
          <button type="button" className="btn-close-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="iim-section">
          <div className="iim-sec-title">📊 ЧТО ИМЕННО ДАЁТ АЛЬТУХЕ:</div>
          <ul className="iim-stat-list">
            {statLines.map((ln, idx) => (
              <li key={idx}>{ln}</li>
            ))}
          </ul>
        </div>

        <div className="iim-section skill-box">
          <div className="iim-sec-title">
            ⚡ КАК РАБОТАЕТ В БОЮ {item.skill ? `(АВТО-СКИЛЛ • КД ${item.skill.cd}с)` : '(ПАССИВКА)'}:
          </div>
          <p className="iim-skill-desc">{describeSkillRu(item.skill, mult)}</p>
        </div>

        {nextItems.length > 0 ? (
          <div className="iim-section">
            <div className="iim-sec-title">
              ⚒️ ВО ЧТО СЛИВАЮТСЯ 2 ТАКИХ ПРЕДМЕТА{' '}
              {nextItems.length > 1 ? `(ВЫБОР ИЗ ${nextItems.length} ПУТЕЙ!):` : ':'}
            </div>
            <div className="iim-next-list">
              {nextItems.map((nx) => (
                <div key={nx.id} className="iim-next-chip">
                  <img src={getItemIconUrl(nx, 0)} alt={nx.name} />
                  <div>
                    <strong>
                      {nx.tierLabel} • {nx.name}
                    </strong>
                    <span>{nx.st1}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="iim-section">
            <div className="iim-sec-title">👑 ФИНАЛЬНЫЙ БОЖЕСТВЕННЫЙ РЕЛИКТ:</div>
            <p className="iim-skill-desc">
              Два одинаковых Божественных предмета Тира 9 можно сливать между собой в Пробуждение ★1 → ★5 (+55% ко всем статам и силе скилла за каждую звезду!).
            </p>
          </div>
        )}

        <button type="button" className="btn-menu-primary" onClick={onClose}>
          Понятно ✓
        </button>
      </div>
    </div>
  );
}
