const RU_TO_EN_LAYOUT = {
  й: 'q', ц: 'w', у: 'e', к: 'r', е: 't', н: 'y', г: 'u', ш: 'i', щ: 'o', з: 'p', х: '[', ъ: ']',
  ф: 'a', ы: 's', в: 'd', а: 'f', п: 'g', р: 'h', о: 'j', л: 'k', д: 'l', ж: ';', э: "'",
  я: 'z', ч: 'x', с: 'c', м: 'v', и: 'b', т: 'n', ь: 'm', б: ',', ю: '.',
};

const EN_TO_RU_LAYOUT = Object.fromEntries(
  Object.entries(RU_TO_EN_LAYOUT).map(([ru, en]) => [en, ru])
);

function swapLayout(str, map) {
  return str
    .split('')
    .map((ch) => map[ch] || ch)
    .join('');
}

export function normalizeText(str) {
  return (str || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/['’`\-_.:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchAbilities(query, abilities, heroesMap, excludedIds = new Set(), limit = 8) {
  const raw = (query || '').trim().toLowerCase();
  if (!raw) return [];

  const qNorm = normalizeText(raw);
  const qEnLayout = normalizeText(swapLayout(raw, RU_TO_EN_LAYOUT));
  const qRuLayout = normalizeText(swapLayout(raw, EN_TO_RU_LAYOUT));
  const queries = Array.from(new Set([qNorm, qEnLayout, qRuLayout].filter(Boolean)));

  const scored = [];

  for (const ab of abilities) {
    if (excludedIds.has(ab.id)) continue;

    const nameNorm = normalizeText(ab.name);
    const rawNameNorm = normalizeText(ab.rawName);
    const heroNorm = normalizeText(ab.heroName);
    const heroObj = heroesMap.get(ab.heroId);
    const heroAliases = (heroObj?.ruAliases || []).map(normalizeText);
    const abAliases = (ab.aliases || []).map(normalizeText);

    let bestScore = 0;

    for (const q of queries) {
      if (!q) continue;
      if (rawNameNorm === q || nameNorm === q) {
        bestScore = Math.max(bestScore, 100);
      } else if (rawNameNorm.startsWith(q) || nameNorm.startsWith(q)) {
        bestScore = Math.max(bestScore, 85);
      } else if (abAliases.some((a) => a === q)) {
        bestScore = Math.max(bestScore, 92);
      } else if (abAliases.some((a) => a.startsWith(q))) {
        bestScore = Math.max(bestScore, 78);
      } else if (rawNameNorm.includes(q) || nameNorm.includes(q)) {
        bestScore = Math.max(bestScore, 68);
      } else if (abAliases.some((a) => a.includes(q))) {
        bestScore = Math.max(bestScore, 64);
      } else if (heroNorm.startsWith(q) || heroAliases.some((a) => a === q || a.startsWith(q))) {
        bestScore = Math.max(bestScore, 52);
      } else if (heroNorm.includes(q) || heroAliases.some((a) => a.includes(q))) {
        bestScore = Math.max(bestScore, 40);
      }
    }

    if (bestScore > 0) {
      scored.push({ ab, score: bestScore });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.ab.name.localeCompare(b.ab.name));
  return scored.slice(0, limit).map((x) => x.ab);
}
