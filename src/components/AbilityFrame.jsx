import React from 'react';
import { HelpCircle, Volume2 } from 'lucide-react';
import { getIconUrl } from '../utils/iconUrl';

export default function AbilityFrame({
  ability,
  visualMods = { bw: false, blur: false, reverse: false },
  isHardcore = false,
  hidden = false,
  hiddenType = 'desc',
  isPlayingAudio = false,
  hardcoreAttempt = 0,
  isRevealed = false,
}) {
  let imgFilter = 'none';
  let imgTransform = 'scale(1)';

  if (!isRevealed && !hidden) {
    if (isHardcore) {
      const extraReverse = visualMods.reverse ? 'rotate(180deg) ' : '';
      if (hardcoreAttempt === 0) {
        imgFilter = 'grayscale(1) blur(10px) contrast(1.1)';
        imgTransform = `${extraReverse}scale(1.38)`;
      } else if (hardcoreAttempt === 1) {
        imgFilter = 'grayscale(0.8) blur(6px)';
        imgTransform = `${extraReverse}scale(1.24)`;
      } else if (hardcoreAttempt === 2) {
        imgFilter = 'blur(3.5px)';
        imgTransform = `${extraReverse}scale(1.12)`;
      } else {
        imgFilter = visualMods.bw ? 'grayscale(1) contrast(1.08)' : 'none';
        imgTransform = `${extraReverse}scale(1)`;
      }
    } else {
      const filters = [];
      const transforms = [];

      if (visualMods.bw) {
        filters.push('grayscale(1) contrast(1.08)');
      }
      if (visualMods.blur) {
        filters.push('blur(7px) saturate(0.88)');
      }
      if (visualMods.reverse) {
        transforms.push('rotate(180deg)');
      }
      if (visualMods.blur || visualMods.reverse) {
        transforms.push('scale(1.18)');
      } else {
        transforms.push('scale(1)');
      }

      imgFilter = filters.length > 0 ? filters.join(' ') : 'none';
      imgTransform = transforms.join(' ');
    }
  }

  return (
    <div className="ability-showcase">
      <div
        className={`ability-bevel ${
          ability.isUltimate && (isRevealed || !hidden) ? 'is-ult' : ''
        } ${isPlayingAudio ? 'is-audio-playing' : ''}`}
      >
        {hidden && !isRevealed ? (
          <div className="ability-mystery" aria-label="Скрытая способность">
            {hiddenType === 'sound' ? (
              <>
                <div className={`eq-bars ${isPlayingAudio ? 'is-animating' : ''}`}>
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <Volume2 size={28} strokeWidth={1.9} />
                <span>УГАДАЙ ПО ЗВУКУ</span>
              </>
            ) : (
              <>
                <HelpCircle size={44} strokeWidth={1.8} />
                <span>СКИЛЛ СКРЫТ</span>
              </>
            )}
          </div>
        ) : (
          <img
            key={ability.id}
            src={getIconUrl(ability.icon)}
            alt="Иконка способности"
            className="ability-icon-img"
            draggable={false}
            style={{
              filter: imgFilter,
              transform: imgTransform,
            }}
          />
        )}
      </div>
    </div>
  );
}
