export function normalizeReplay(keys = []) {
  return keys
    .filter(({ k, t }) => typeof k === 'string' && Number.isFinite(t) && t >= 0)
    .sort((a, b) => a.t - b.t);
}

export function replayAt(keys, elapsedMs) {
  const typed = [];
  let count = 0;
  for (const { k, t } of keys) {
    if (t > elapsedMs) break;
    count += 1;
    if (k === 'Backspace') typed.pop();
    else if (Array.from(k.normalize('NFC')).length === 1) typed.push(k.normalize('NFC'));
  }
  return { typed, count };
}

export function matchedPrefix(text, typed) {
  const target = Array.from(text.normalize('NFC'));
  const mismatch = typed.findIndex((key, index) => key !== target[index]);
  return mismatch === -1 ? typed.length : mismatch;
}
