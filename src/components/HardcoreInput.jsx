import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, Flag } from 'lucide-react';
import { searchAbilities } from '../utils/search';
import { getIconUrl } from '../utils/iconUrl';

export default function HardcoreInput({
  abilities,
  heroesMap,
  target,
  guesses,
  onGuess,
  onGiveUp,
  disabled,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    setQuery('');
    setActiveIndex(0);
    setIsOpen(false);
    if (!disabled && inputRef.current) {
      inputRef.current.focus();
    }
  }, [target.id, disabled]);

  const guessedIds = useMemo(() => new Set(guesses.map((g) => g.id)), [guesses]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchAbilities(query, abilities, heroesMap, guessedIds, 7);
  }, [query, abilities, heroesMap, guessedIds]);

  const submitAbility = (ab) => {
    if (!ab || disabled) return;
    onGuess(ab);
    setQuery('');
    setActiveIndex(0);
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
    } else if (e.key === 'Enter') {
      if (results.length > 0) {
        e.preventDefault();
        submitAbility(results[activeIndex] || results[0]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const targetHero = heroesMap.get(target.heroId);

  return (
    <div className="hardcore-box">
      {!disabled && (
        <div className="search-wrap">
          <div className="search-input-row">
            <Search size={18} className="search-icon" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
                setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder="Введите скилл или героя (например: хук, санстрайк, Pudge)..."
              className="search-input"
              autoComplete="off"
            />
            <button
              type="button"
              className="giveup-btn"
              onClick={onGiveUp}
              title="Показать правильный ответ"
            >
              <Flag size={15} />
              <span>Сдаться</span>
            </button>
          </div>

          {isOpen && query.trim().length > 0 && (
            <div className="search-dropdown">
              {results.length === 0 ? (
                <div className="search-empty">Ничего не найдено — попробуйте другое название или имя героя</div>
              ) : (
                results.map((ab, idx) => (
                  <button
                    key={ab.id}
                    type="button"
                    className={`search-item ${idx === activeIndex ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => submitAbility(ab)}
                  >
                    <span className="search-item-name">{ab.name}</span>
                    <span className="search-item-hero">{ab.heroName}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {guesses.length > 0 && (
        <div className="guesses-list">
          <div className="guesses-title">Ваши попытки ({guesses.length}):</div>
          {guesses.map((g) => {
            const gHero = heroesMap.get(g.heroId);
            const sameHero = g.heroId === target.heroId;
            const sameAttr = gHero?.attr === targetHero?.attr;
            const sameUlt = g.isUltimate === target.isUltimate;

            return (
              <div key={g.id} className={`guess-row ${g.id === target.id ? 'match-all' : ''}`}>
                <img src={getIconUrl(g.icon)} alt={g.name} className="guess-mini-icon" />
                <div className="guess-main">
                  <span className="guess-name">{g.name}</span>
                  <span className="guess-sub">{g.heroName}</span>
                </div>
                <div className="guess-tags">
                  <span className={`clue-tag ${sameHero ? 'is-match' : ''}`}>
                    {sameHero ? '✓ Тот же герой' : 'Другой герой'}
                  </span>
                  <span className={`clue-tag ${sameAttr ? 'is-match' : ''}`}>
                    {gHero?.attrRu}
                  </span>
                  <span className={`clue-tag ${sameUlt ? 'is-match' : ''}`}>
                    {g.isUltimate ? 'Ультимейт' : 'Обычный'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
