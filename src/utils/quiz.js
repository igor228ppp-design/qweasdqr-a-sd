function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createQuestion({ abilities, heroes, mode, onlyUltimates, recentIds = [] }) {
  let pool = onlyUltimates ? abilities.filter((a) => a.isUltimate) : abilities;

  // In sound mode, only pick abilities that have real audio tracks
  if (mode === 'sound') {
    pool = pool.filter((a) => Array.isArray(a.sounds) && a.sounds.length > 0);
  }

  const recentSet = new Set(recentIds);
  let candidates = pool.filter((a) => !recentSet.has(a.id));
  if (candidates.length < 5) {
    candidates = pool;
  }

  const target = candidates[Math.floor(Math.random() * candidates.length)];

  if (mode === 'hero') {
    const targetHero = heroes.find((h) => h.id === target.heroId);
    const sameAttr = heroes.filter((h) => h.id !== target.heroId && h.attr === targetHero?.attr);
    const otherHeroes = heroes.filter((h) => h.id !== target.heroId && h.attr !== targetHero?.attr);

    const distractors = [
      ...shuffle(sameAttr).slice(0, 2),
      ...shuffle(otherHeroes).slice(0, 2),
    ].slice(0, 3);

    const options = shuffle([targetHero, ...distractors]).filter(Boolean);
    return {
      target,
      options,
      correctOptionId: targetHero.id,
    };
  }

  const usedNames = new Set([target.name.toLowerCase()]);
  const usedHeroes = new Set([target.heroId]);

  const similarPool = shuffle(
    pool.filter(
      (a) =>
        a.id !== target.id &&
        !usedNames.has(a.name.toLowerCase()) &&
        a.heroId !== target.heroId &&
        (a.isUltimate === target.isUltimate || a.behavior === target.behavior)
    )
  );

  const generalPool = shuffle(
    pool.filter(
      (a) =>
        a.id !== target.id &&
        !usedNames.has(a.name.toLowerCase()) &&
        a.heroId !== target.heroId
    )
  );

  const distractors = [];
  for (const cand of [...similarPool.slice(0, 2), ...generalPool]) {
    if (distractors.length >= 3) break;
    const low = cand.name.toLowerCase();
    if (usedNames.has(low) || usedHeroes.has(cand.heroId)) continue;
    usedNames.add(low);
    usedHeroes.add(cand.heroId);
    distractors.push(cand);
  }

  const options = shuffle([target, ...distractors]);
  return {
    target,
    options,
    correctOptionId: target.id,
  };
}
