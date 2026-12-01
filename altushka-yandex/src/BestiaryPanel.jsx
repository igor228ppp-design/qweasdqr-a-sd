import React, { useState } from 'react';
import { SFX } from './soundEngine';

export const CREEPS_BESTIARY = [
  {
    id: 'runner',
    name: 'Бешеный Бегун',
    waveFrom: 1,
    role: 'Ближний бой • Быстрый рой',
    roleColor: '#f87171',
    color: '#f87171',
    ringColor: null,
    horns: false,
    shieldRim: false,
    statsText: 'ХП: низкое • Скорость: высокая • НЕ стреляет',
    whatDoes:
      'Базовый крип 1-й волны. Бежит напрямик к Альтухе и кусает только вплотную. На 1-й волне спавнятся только они, чтобы спокойно привыкнуть к джойстику.',
    counterTip:
      'Держи дистанцию на ходу — авто-атака Альтухи и любые круговые скиллы (Вихрь, Кольцо Льда, Аура Пекла) сбривают их пачками.',
  },
  {
    id: 'brute',
    name: 'Панцирный Громила',
    waveFrom: 2,
    role: 'Ближний бой • Бронированный танк',
    roleColor: '#94a3b8',
    color: '#64748b',
    ringColor: null,
    horns: false,
    shieldRim: true,
    statsText: 'ХП: высокое • Скорость: медленная • НЕ стреляет',
    whatDoes:
      'Плотный пехотинец в стальном ободе. Идёт медленно, снарядами не кидается, но больно бьёт при касании и прикрывает собой мелких крипов.',
    counterTip:
      'Отлично кайтится пешком и приносит повышенное золото (+35% монет). Быстро рассыпается от маг. урона и пробивания брони.',
  },
  {
    id: 'archer',
    name: 'Костяной Стрелок',
    waveFrom: 2,
    role: 'Редкий стрелок (лимит 2–4 на экране)',
    roleColor: '#a78bfa',
    color: '#a78bfa',
    ringColor: null,
    horns: false,
    shieldRim: false,
    statsText: 'ХП: низкое • Выстрел раз в 2.85 сек • Держит среднюю дистанцию',
    whatDoes:
      'Останавливается неподалёку и раз в ~2.9 секунды выпускает одиночный алый снаряд по прямой линии. Число стрелков на арене строго ограничено!',
    counterTip:
      'Снаряд летит по прямой без самонаведения — просто двигайся по дуге. Уворот (ветка Скорости) даёт шанс полностью избежать попадания.',
  },
  {
    id: 'charger',
    name: 'Кабаний Таран',
    waveFrom: 3,
    role: 'Ближний бой • Рывок по прямой',
    roleColor: '#fb923c',
    color: '#fb923c',
    ringColor: null,
    horns: true,
    shieldRim: false,
    statsText: 'ХП: очень высокое • Рывок раз в 3.8 сек • НЕ стреляет',
    whatDoes:
      'Крупный рогатый зверь. Подходит ближе и раз в 3.8 секунды резко разгоняется по прямой линии туда, где стояла Альтуха.',
    counterTip:
      'Уходи вбок поперёк траектории рывка! Стан (Башер), Хроносфера или превращение в жабку (Хекс) мгновенно обрывают его разгон.',
  },
  {
    id: 'shaman',
    name: 'Болотный Шаман',
    waveFrom: 4,
    role: 'Редкий маг • Сфера проклятия',
    roleColor: '#e879f9',
    color: '#e879f9',
    ringColor: '#f0abfc',
    horns: false,
    shieldRim: false,
    statsText: 'ХП: среднее • Каст раз в 3.9 сек • Замедляет на 1.1 сек',
    whatDoes:
      'Появляется только с 4-й волны и очень редко. Выпускает крупную фиолетовую сферу контроля, которая наносит урон и ненадолго замедляет шаг.',
    counterTip:
      'Водная Линка блокирует его проклятие автоматически, Зеркальный Лотос отражает хекс обратно в шамана, а Золотой Аватар (БКБ) даёт полный иммунитет!',
  },
];

export const BOSSES_BESTIARY = [
  {
    wave: 3,
    name: 'Золотой Гоблин-Казначей',
    color: '#eab308',
    reward: 'Открывает 2-й атрибут «🪙 Золото и Жадность» (Медная Монетка) + 3-й боевой слот!',
    whatDoes:
      'Первый босс забега (75 сек на убийство). Раз в 3.1 сек ставит под Альтуху красный круг обвала монет с задержкой 1.15 сек и выпускает кольцо из 6 снарядов вокруг себя.',
    counterTip:
      'Не стой в красном круге на полу! Выходи из него за секунду до взрыва и расстреливай босса на средней дистанции.',
  },
  {
    wave: 6,
    name: 'Кровавый Мясник',
    color: '#ef4444',
    reward: 'Открывает 3-й атрибут «🗡️ Урон и Криты» (Ржавый Гвоздь) + 4-й боевой слот!',
    whatDoes:
      'Тяжёлый босс ближнего преследования. Давит массой, кидает кровавые круги удара по земле и веер из 7 снарядов (каждый 3-й снаряд — проклинающий контроль).',
    counterTip:
      'Собери к 6-й волне пару предметов Тира 3–4 или активируй Руну Двойного Урона за ролик перед боем.',
  },
  {
    wave: 10,
    name: 'Крылатый Потрошитель',
    color: '#10b981',
    reward: 'Открывает 4-й атрибут «⚡ Скорость и Уворот» (Потёртый Сапог) + 5-й боевой слот!',
    whatDoes:
      'Быстрый охотник 10-й волны. Активно сокращает дистанцию, ставит ловушки под ноги и выпускает 8 веерных снарядов по спирали.',
    counterTip:
      'Отлично работают замедление (Кольцо Льда / Ледяная Шива), Хекс в жабку и вампиризм.',
  },
  {
    wave: 15,
    name: 'Каменный Титан Бездны',
    color: '#f97316',
    reward: 'Открывает 5-й атрибут «🛡️ ХП, Броня и Шипы» (Деревянная Бакля) + финальный 6-й слот!',
    whatDoes:
      'Огромный бронированный колосс с повышенной защитой от обычных тычек и плотным кольцом из 9 огненных и проклинающих сфер.',
    counterTip:
      'Его броню легко пробивают чистый маг. урон (Лазер / Метеоры), снижение брони (Ятаган Разрушения) и криты.',
  },
  {
    wave: 20,
    name: 'Кровавая Графиня',
    color: '#ec4899',
    reward: 'Открывает финальный 6-й атрибут «🌿 Хил и Призыв» (Зелёный Листок)!',
    whatDoes:
      'Хозяйка багрового зала на 20-й волне. Высокая скорость, мощные удары по площади и круговой шквал из 11 снарядов.',
    counterTip:
      'Водная Линка / Золотой Аватар (БКБ) или Авто-Блинк спасут от её кругов и проклятий в критический момент.',
  },
  {
    wave: '25, 30, 35+',
    name: 'Древние Владыки Бездны (Архонт Хаоса и др.)',
    color: '#c084fc',
    reward: 'Эндгейм-испытание каждые 5 волн + горы золота на сборку Тира 9 БОГ (★1–★5)!',
    whatDoes:
      'Бесконечные боссы высших волн для проверки божественных сборок из всех 6 открытых веток.',
    counterTip:
      'Помни: камбэк-возрождение отталкивает и оглушает боссов, но НЕ наносит им урона — боссов нужно побеждать своей сборкой!',
  },
];

function MonsterPortrait({ color, horns, ringColor, shieldRim, isBoss }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className="bestiary-svg-icon"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#0d0a1c" />
      <ellipse cx="32" cy="50" rx="16" ry="6" fill="rgba(0,0,0,0.5)" />
      {ringColor && (
        <circle
          cx="32"
          cy="33"
          r="22"
          fill="none"
          stroke={ringColor}
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
      )}
      {horns && (
        <>
          <polygon points="18,22 11,8 25,16" fill="#fde047" />
          <polygon points="46,22 53,8 39,16" fill="#fde047" />
        </>
      )}
      <circle
        cx="32"
        cy="33"
        r={isBoss ? 19 : 16}
        fill={color}
        stroke={isBoss ? '#fde047' : '#110c1d'}
        strokeWidth={isBoss ? '3.5' : '2.5'}
      />
      {shieldRim && (
        <circle
          cx="32"
          cy="33"
          r="12"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="2.8"
        />
      )}
      <circle cx="26" cy="30" r="3" fill="#090714" />
      <circle cx="38" cy="30" r="3" fill="#090714" />
      {isBoss && (
        <path
          d="M25 39 Q32 44 39 39"
          stroke="#090714"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export default function BestiaryPanel({ currentWave }) {
  const [subTab, setSubTab] = useState('creeps'); // 'creeps' | 'bosses'

  return (
    <div className="bestiary-wrap">
      <div className="shop-panel bestiary-panel">
        <div className="bestiary-header">
          <div>
            <div className="panel-title">
              📂 ПАПКА БЕСТИАРИЯ: ВСЕ КРИПЫ И БОССЫ АРЕНЫ
            </div>
            <div className="panel-hint">
              Кто спавнится на волнах, чем атакует, что падает с боссов и какими шмотками их контрить
            </div>
          </div>

          <div className="bestiary-subtabs">
            <button
              type="button"
              className={`bsub-btn ${subTab === 'creeps' ? 'active' : ''}`}
              onClick={() => {
                SFX.click();
                setSubTab('creeps');
              }}
            >
              👾 Обычные Крипы ({CREEPS_BESTIARY.length})
            </button>
            <button
              type="button"
              className={`bsub-btn ${subTab === 'bosses' ? 'active' : ''}`}
              onClick={() => {
                SFX.click();
                setSubTab('bosses');
              }}
            >
              👑 Боссы Волн ({BOSSES_BESTIARY.length})
            </button>
          </div>
        </div>

        {subTab === 'creeps' && (
          <div className="bestiary-grid">
            {CREEPS_BESTIARY.map((c) => {
              const unlocked = currentWave >= c.waveFrom;
              return (
                <div
                  key={c.id}
                  className={`bestiary-card ${unlocked ? 'seen' : 'upcoming'}`}
                >
                  <div className="bc-top">
                    <MonsterPortrait
                      color={c.color}
                      horns={c.horns}
                      ringColor={c.ringColor}
                      shieldRim={c.shieldRim}
                      isBoss={false}
                    />
                    <div className="bc-head-info">
                      <div className="bc-badges">
                        <span className="bc-wave-tag">
                          С {c.waveFrom}-й волны
                        </span>
                        <span
                          className="bc-role-tag"
                          style={{ color: c.roleColor, borderColor: c.roleColor }}
                        >
                          {c.role}
                        </span>
                      </div>
                      <h4 className="bc-name">{c.name}</h4>
                      <div className="bc-stats-line">{c.statsText}</div>
                    </div>
                  </div>

                  <div className="bc-body">
                    <div className="bc-block">
                      <strong>⚔️ Что делает:</strong> {c.whatDoes}
                    </div>
                    <div className="bc-block tip">
                      <strong>🛡️ Как контрить:</strong> {c.counterTip}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {subTab === 'bosses' && (
          <>
            <div className="boss-revive-rule-note">
              ⚡ <strong>Честное правило против Боссов:</strong> при возрождении за ролик взрыв Золотого Щита убивает только обычных крипов в ближнем круге вокруг Альтухи, а <strong>Боссов лишь отталкивает и оглушает на 1.2 сек без урона</strong> — зашотать босса смертью нельзя!
            </div>

            <div className="bestiary-grid">
              {BOSSES_BESTIARY.map((b) => (
                <div key={String(b.wave)} className="bestiary-card boss-card">
                  <div className="bc-top">
                    <MonsterPortrait
                      color={b.color}
                      horns={true}
                      ringColor="#fde047"
                      shieldRim={false}
                      isBoss={true}
                    />
                    <div className="bc-head-info">
                      <div className="bc-badges">
                        <span className="bc-wave-tag boss">
                          👹 ВОЛНА {b.wave}
                        </span>
                      </div>
                      <h4 className="bc-name">{b.name}</h4>
                      <div className="bc-reward-line">🎁 {b.reward}</div>
                    </div>
                  </div>

                  <div className="bc-body">
                    <div className="bc-block">
                      <strong>🔥 Способности в бою:</strong> {b.whatDoes}
                    </div>
                    <div className="bc-block tip">
                      <strong>💡 Совет по убийству:</strong> {b.counterTip}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
