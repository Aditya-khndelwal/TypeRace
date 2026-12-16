const WORD_BANK = [
  'quick', 'quiet', 'quartz', 'quest', 'zebra', 'zero', 'zone', 'puzzle', 'fizz', 'jazz',
  'alpha', 'pixel', 'export', 'exact', 'extra', 'nexus', 'syntax', 'proxy', 'apex', 'vector',
  'rhythm', 'typing', 'steady', 'sprint', 'finish', 'keyboard', 'arcade', 'packet', 'verify',
  'window', 'margin', 'kernel', 'branch', 'commit', 'deploy', 'socket', 'stream', 'client',
  'server', 'public', 'random', 'number', 'symbol', 'double', 'filter', 'ground', 'height',
];

/**
 * Generates a targeted practice drill focusing on the user's top weakest keys.
 * @param {Array<{key: string, errorRate: number}>} weakKeys
 * @returns {{ text: string, targetKeys: string[] }}
 */
export function buildWeakKeyDrill(weakKeys = []) {
  const targetKeys = weakKeys
    .filter((item) => item && typeof item.key === 'string' && /^[a-z0-9]$/i.test(item.key))
    .slice(0, 4)
    .map((item) => item.key.toLowerCase());

  if (targetKeys.length === 0) {
    return {
      text: 'Steady practice builds muscle memory for every key on the board without rushing accuracy.',
      targetKeys: [],
    };
  }

  const scored = WORD_BANK.map((word) => {
    const hits = targetKeys.reduce((acc, k) => acc + (word.includes(k) ? 1 : 0), 0);
    return { word, hits };
  })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.word.localeCompare(b.word));

  const pool = scored.length >= 6 ? scored.map((s) => s.word) : WORD_BANK;
  const words = [];
  let idx = 0;
  while (words.join(' ').length < 95 && idx < 30) {
    words.push(pool[idx % pool.length]);
    idx += 1;
  }

  return {
    text: words.join(' '),
    targetKeys,
  };
}
