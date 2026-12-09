import React, { useMemo } from 'react';

const ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

function getHeatClass(stat) {
  if (!stat || stat.presses === 0) {
    return 'bg-background border-pending/20 text-pending';
  }
  if (stat.errorRate > 8) {
    return 'bg-error/25 border-error/70 text-error';
  }
  if (stat.errorRate > 2) {
    return 'bg-accent/20 border-accent/50 text-accent';
  }
  return 'bg-correct/10 border-correct/30 text-correct';
}

export default function KeyHeatmap({ weakKeys = [] }) {
  const keyMap = useMemo(() => {
    const map = new Map();
    for (const item of weakKeys) {
      if (item?.key) {
        const key = item.key.toLowerCase();
        const previous = map.get(key);
        const presses = (previous?.presses ?? 0) + item.presses;
        const errors = (previous?.errors ?? 0) + item.errors;
        map.set(key, { presses, errors, errorRate: presses ? Math.round(errors / presses * 1000) / 10 : 0 });
      }
    }
    return map;
  }, [weakKeys]);

  const topWeak = useMemo(() => weakKeys.filter((k) => k.errors > 0).slice(0, 6), [weakKeys]);

  return (
    <section className="rounded-xl bg-surface border border-pending/20 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-correct">Key Accuracy Heatmap</h2>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-correct/75">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded bg-correct/30 inline-block" /> ≤2% err
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded bg-accent/40 inline-block" /> 2–8% err
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded bg-error/50 inline-block" /> &gt;8% err
          </span>
        </div>
      </div>

      {!weakKeys.length && <p role="status" className="text-sm text-correct/75">Finish a race to see your key accuracy.</p>}
      <div className="space-y-1.5 pb-1">
        {ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1 sm:gap-1.5">
            {row.map((k) => {
              const stat = keyMap.get(k);
              const title = stat
                ? `${k.toUpperCase()}: ${stat.presses} presses, ${stat.errors} errors (${stat.errorRate}%)`
                : `${k.toUpperCase()}: no data`;
              return (
                <div
                  key={k}
                  title={title}
                  data-testid={`heatmap-key-${k}`}
                  className={`w-9 min-w-0 h-10 rounded-lg border flex flex-col items-center justify-center font-mono text-xs select-none ${getHeatClass(
                    stat
                  )}`}
                >
                  <span className="font-bold uppercase">{k}</span>
                  {stat && (
                    <span className="text-[9px] opacity-80">{Math.round(stat.errorRate)}%</span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        <div className="flex justify-center pt-0.5">
          {(() => {
            const spaceStat = keyMap.get(' ');
            return (
              <div
                title={
                  spaceStat
                    ? `Space: ${spaceStat.presses} presses, ${spaceStat.errors} errors (${spaceStat.errorRate}%)`
                    : 'Space: no data'
                }
                className={`w-48 h-9 rounded-lg border flex items-center justify-center font-mono text-xs ${getHeatClass(
                  spaceStat
                )}`}
              >
                SPACE {spaceStat ? `(${spaceStat.errorRate}%)` : ''}
              </div>
            );
          })()}
        </div>
      </div>

      {topWeak.length > 0 && (
        <div className="pt-2 border-t border-pending/15">
          <div className="text-xs uppercase text-pending mb-2">Weakest Keys</div>
          <div className="flex flex-wrap gap-2">
            {topWeak.map((item) => (
              <span
                key={item.key}
                className="rounded-lg bg-background border border-pending/20 px-2.5 py-1 text-xs font-mono text-correct"
              >
                <strong className="text-error">{item.key === ' ' ? 'SPACE' : item.key}</strong>{' '}
                {item.errorRate}% ({item.errors}/{item.presses})
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
